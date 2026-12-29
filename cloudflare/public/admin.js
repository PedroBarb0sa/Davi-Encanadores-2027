(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function api(path,opts){
  return fetch(path,Object.assign({headers:{"Content-Type":"application/json"}},opts||{}))
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j;});});
}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function feedback(msg){$("#feedback").textContent=msg;}
function readFileDataUrl(file){
  return new Promise(function(resolve,reject){
    if(!file)return reject(new Error("Escolha uma foto."));
    if(!/^image\/(jpeg|png|webp)$/.test(file.type))return reject(new Error("Envie uma imagem JPG, PNG ou WEBP."));
    if(file.size>5*1024*1024)return reject(new Error("A foto deve ter no máximo 5 MB."));
    var r=new FileReader();
    r.onload=function(){resolve(r.result);};
    r.onerror=function(){reject(new Error("Não consegui ler a foto."));};
    r.readAsDataURL(file);
  });
}
function uploadPhoto(file,title,description,replaceId){
  return readFileDataUrl(file).then(function(dataUrl){
    return api("/api/admin/gallery/upload",{method:"POST",body:JSON.stringify({
      dataUrl:dataUrl,title:title||"",description:description||"",replaceId:replaceId||null})});
  });
}

function show(logged){
  $("#loginView").hidden=logged;
  $("#panelView").hidden=!logged;
  if(logged){loadAll();startLive();}else stopLive();
}
api("/api/admin/status").then(function(s){show(s.authenticated);}).catch(function(){show(false);});

$("#loginForm").addEventListener("submit",function(e){
  e.preventDefault();
  var btn=$("#loginBtn");btn.disabled=true;btn.textContent="Entrando…";
  api("/api/admin/login",{method:"POST",body:JSON.stringify({email:$("#loginEmail").value,password:$("#loginPassword").value})})
    .then(function(){$("#loginPassword").value="";show(true);})
    .catch(function(err){$("#loginFeedback").textContent=err.message;})
    .finally(function(){btn.disabled=false;btn.textContent="Entrar no painel";});
});
$("#logoutBtn").addEventListener("click",function(){
  api("/api/admin/logout",{method:"POST"}).finally(function(){show(false);});
});

function applySummary(sum){
  if(!sum)return;
  var t=sum.today||{},tot=sum.totals||{},r=sum.reviews||{};
  $("#mViews").textContent=t.pageViews||0;
  $("#mWhats").textContent=t.whatsappClicks||0;
  $("#mQuotes").textContent=t.quoteRequests||0;
  $("#mGallery").textContent=t.galleryViews||0;
  $("#mReviewsTotal").textContent=r.total||0;
  $("#mReviewsAvg").textContent=String(r.avgApproved||0).replace(".",",")+" ★";
  $("#mPending").textContent=r.pending||0;
  $("#mViewsTotal").textContent=tot.pageViews||0;
  var stamp=$("#liveStamp");
  if(stamp)stamp.textContent="· atualizado "+new Date(sum.updatedAt||Date.now()).toLocaleTimeString("pt-BR");
}
function loadSummary(){return api("/api/admin/summary").then(applySummary).catch(function(){});}
function renderReviews(reviews){
    var box=$("#reviewsList");
    if(!reviews.length){box.innerHTML='<p class="muted">Nenhuma avaliação recebida ainda.</p>';return;}
    box.innerHTML=reviews.map(function(r){
      var stars="★".repeat(r.rating)+"☆".repeat(5-r.rating);
      var when=new Date(r.createdAt).toLocaleString("pt-BR");
      return '<article class="review"><div><strong>'+esc(r.name)+'</strong>'+
        '<span class="badge '+r.status+'">'+r.status+'</span>'+
        '<div class="stars">'+stars+'</div><small>Enviado em '+when+'</small></div>'+
        '<div class="actions">'+
        '<button class="btn btn-red btn-sm" data-act="approved" data-id="'+r.id+'">✓ Aprovar</button>'+
        '<button class="btn btn-ghost btn-sm" data-act="rejected" data-id="'+r.id+'">✕ Rejeitar</button>'+
        '<button class="btn btn-danger btn-sm" data-act="delete" data-id="'+r.id+'">Remover</button>'+
        '</div></article>';
    }).join("");
    box.querySelectorAll("button[data-act]").forEach(function(b){
      b.addEventListener("click",function(){
        var id=b.getAttribute("data-id"),act=b.getAttribute("data-act");
        var req=act==="delete"
          ? api("/api/admin/reviews/"+id,{method:"DELETE"})
          : api("/api/admin/reviews/"+id,{method:"PUT",body:JSON.stringify({status:act})});
        req.then(function(){feedback(act==="delete"?"Avaliação removida.":"Avaliação atualizada.");loadAll();})
           .catch(function(e){feedback(e.message);});
      });
    });
}
function loadReviews(){return api("/api/admin/reviews").then(renderReviews).catch(function(e){feedback(e.message);});}
function loadGallery(){
  api("/api/admin/gallery").then(function(items){
    var box=$("#galleryList");
    box.innerHTML=items.map(function(g,idx){
      return '<article class="gitem'+(g.active?"":" inactive")+'" data-id="'+g.id+'">'+
        '<img src="'+esc(g.src)+'" alt="" onerror="this.style.opacity=.25">'+
        '<div class="gfields">'+'<strong class="gnum">Foto '+(idx+1<10?"0":"")+(idx+1)+(g.active?"":" (removida)")+'</strong>'+
        '<label>URL da foto<input data-f="src" value="'+esc(g.src)+'"></label>'+
        '<label>Título<input list="titleSuggestions" data-f="title" value="'+esc(g.title)+'"></label>'+
        '<label>Descrição<textarea data-f="description" rows="2">'+esc(g.description)+'</textarea></label>'+
        '<label>Trocar foto<input type="file" data-file accept="image/jpeg,image/png,image/webp"></label>'+
        '<div class="actions"><button class="btn btn-red btn-sm" data-save>Salvar</button>'+
        (g.active
          ? '<button class="btn btn-danger btn-sm" data-remove>Remover</button>'
          : '<button class="btn btn-ghost btn-sm" data-reactivate>Reativar</button>')+
        '</div></div></article>';
    }).join("");
    box.querySelectorAll(".gitem").forEach(function(el){
      var id=el.getAttribute("data-id");
      el.querySelector("[data-save]").addEventListener("click",function(){
        var data={};
        el.querySelectorAll("[data-f]").forEach(function(inp){data[inp.getAttribute("data-f")]=inp.value;});
        api("/api/admin/gallery/"+id,{method:"PUT",body:JSON.stringify(data)})
          .then(function(){feedback("Foto atualizada.");loadAll();})
          .catch(function(e){feedback(e.message);});
      });
      var fileInp=el.querySelector("[data-file]");
      fileInp.addEventListener("change",function(){
        if(!fileInp.files[0])return;
        feedback("Enviando foto…");
        uploadPhoto(fileInp.files[0],"","",Number(id))
          .then(function(){feedback("Foto trocada e já está na galeria do site.");loadAll();})
          .catch(function(e){feedback(e.message);});
      });
      var rm=el.querySelector("[data-remove]");
      if(rm)rm.addEventListener("click",function(){
        api("/api/admin/gallery/"+id,{method:"DELETE"})
          .then(function(){feedback("Foto removida da galeria pública.");loadAll();})
          .catch(function(e){feedback(e.message);});
      });
      var re=el.querySelector("[data-reactivate]");
      if(re)re.addEventListener("click",function(){
        api("/api/admin/gallery/"+id,{method:"PUT",body:JSON.stringify({active:1})})
          .then(function(){feedback("Foto reativada.");loadAll();})
          .catch(function(e){feedback(e.message);});
      });
    });
  }).catch(function(e){feedback(e.message);});
}
function loadAll(){loadSummary();loadReviews();loadGallery();}
/* tempo real: SSE empurra métricas+avaliações na hora; se cair,
   polling curto de 5s só de resumo/avaliações (não mexe na galeria
   que estiver sendo editada) */
var liveSrc=null,livePoll=null;
function startLive(){
  stopLive();
  try{
    liveSrc=new EventSource("/api/admin/events");
    liveSrc.addEventListener("update",function(ev){
      try{var d=JSON.parse(ev.data);applySummary(d.summary);renderReviews(d.reviews||[]);}catch(e){}
    });
    liveSrc.onerror=function(){
      if(livePoll)return;
      livePoll=setInterval(function(){if(!$("#panelView").hidden){loadSummary();loadReviews();}},5000);
    };
  }catch(e){
    livePoll=setInterval(function(){if(!$("#panelView").hidden){loadSummary();loadReviews();}},5000);
  }
}
function stopLive(){
  if(liveSrc){liveSrc.close();liveSrc=null;}
  if(livePoll){clearInterval(livePoll);livePoll=null;}
}

$("#addGalleryForm").addEventListener("submit",function(e){
  e.preventDefault();
  var file=$("#newFile").files[0];
  var done=function(){feedback("Foto adicionada e já está na galeria do site.");e.target.reset();loadAll();};
  if(file){
    feedback("Enviando foto…");
    uploadPhoto(file,$("#newTitle").value,$("#newDesc").value,null)
      .then(done).catch(function(err){feedback(err.message);});
  }else if($("#newSrc").value.trim()){
    api("/api/admin/gallery",{method:"POST",body:JSON.stringify({
      src:$("#newSrc").value,title:$("#newTitle").value,description:$("#newDesc").value
    })}).then(done).catch(function(err){feedback(err.message);});
  }else{
    feedback("Escolha uma foto do aparelho ou informe a URL.");
  }
});
})();
