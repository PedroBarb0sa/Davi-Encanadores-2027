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
  $("#mViews").textContent=tot.pageViews||0;
  $("#mWhats").textContent=tot.whatsappClicks||0;
  $("#mQuotes").textContent=tot.quoteRequests||0;
  $("#mGallery").textContent=tot.galleryViews||0;
  $("#mViewsToday").textContent=t.pageViews||0;
  $("#mWhatsToday").textContent=t.whatsappClicks||0;
  $("#mQuotesToday").textContent=t.quoteRequests||0;
  $("#mGalleryToday").textContent=t.galleryViews||0;
  $("#mReviewsTotal").textContent=r.combinedCount!=null?r.combinedCount:(r.total||0);
  $("#mReviewsAvg").textContent=String(r.combinedAvg!=null?r.combinedAvg:(r.avgApproved||0)).replace(".",",")+" ★";
  if(r.googleCount!=null){
    $("#googleCount").value=r.googleCount;$("#googleAvg").value=r.googleAvg;
    $("#googleBaseInfo").textContent=r.googleCount+" avaliações no Google (média "+String(r.googleAvg).replace(".",",")+") + "+r.siteCount+" aprovadas no site = "+r.combinedCount+" no total, média "+String(r.combinedAvg).replace(".",",")+".";
  }
  $("#mPending").textContent=r.pending||0;
  $("#mSiteApproved").textContent=r.siteCount||0;
  var stamp=$("#liveStamp");
  if(stamp)stamp.textContent="· atualizado "+new Date(sum.updatedAt||Date.now()).toLocaleTimeString("pt-BR");
}
$("#googleForm").addEventListener("submit",function(e){
  e.preventDefault();
  api("/api/admin/google-reviews",{method:"PUT",body:JSON.stringify({count:$("#googleCount").value,avg:$("#googleAvg").value})})
    .then(function(sum){applySummary(sum);feedback("Base do Google salva e somada com o site.");})
    .catch(function(err){feedback(err.message);});
});
function loadSummary(){return api("/api/admin/summary").then(applySummary).catch(function(){});}
var allReviewsCache=[],reviewFilter="pending";
var STATUS_PT={pending:"Pendente",approved:"Aprovada",rejected:"Rejeitada"};
function renderReviews(reviews){
    allReviewsCache=reviews||[];
    var counts={pending:0,approved:0,rejected:0};
    allReviewsCache.forEach(function(r){if(counts[r.status]!=null)counts[r.status]++;});
    $("#cPending").textContent=counts.pending;
    $("#cApproved").textContent=counts.approved;
    $("#cRejected").textContent=counts.rejected;
    $("#cAll").textContent=allReviewsCache.length;
    var list=reviewFilter==="all"?allReviewsCache
      :allReviewsCache.filter(function(r){return r.status===reviewFilter;});
    var box=$("#reviewsList");
    if(!list.length){
      box.innerHTML='<p class="muted">'+(reviewFilter==="pending"
        ?"Nenhuma avaliação aguardando aprovação. 🎉"
        :"Nenhuma avaliação aqui ainda.")+'</p>';
      return;
    }
    box.innerHTML=list.map(function(r){
      var stars="★".repeat(r.rating)+"☆".repeat(5-r.rating);
      var when=new Date(r.createdAt).toLocaleString("pt-BR");
      var acts="";
      if(r.status!=="approved")acts+='<button class="btn btn-red btn-sm" data-act="approved" data-id="'+r.id+'">✓ Aprovar</button>';
      if(r.status!=="rejected")acts+='<button class="btn btn-ghost btn-sm" data-act="rejected" data-id="'+r.id+'">✕ Rejeitar</button>';
      if(r.status!=="pending")acts+='<button class="btn btn-ghost btn-sm" data-act="pending" data-id="'+r.id+'">↩ Pendente</button>';
      acts+='<button class="btn btn-danger btn-sm" data-act="delete" data-id="'+r.id+'">Remover</button>';
      return '<article class="review"><div><strong>'+esc(r.name)+'</strong>'+
        '<span class="badge '+r.status+'">'+(STATUS_PT[r.status]||r.status)+'</span>'+
        '<div class="stars">'+stars+'</div><small>Enviado em '+when+'</small></div>'+
        '<div class="actions">'+acts+'</div></article>';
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
$("#reviewTabs").querySelectorAll("button[data-filter]").forEach(function(b){
  b.addEventListener("click",function(){
    reviewFilter=b.getAttribute("data-filter");
    $("#reviewTabs").querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b);});
    renderReviews(allReviewsCache);
  });
});
function loadReviews(){return api("/api/admin/reviews").then(renderReviews).catch(function(e){feedback(e.message);});}
function loadGallery(){
  api("/api/admin/gallery").then(function(items){
    var box=$("#galleryList");
    if(!items.length){box.innerHTML='<p class="muted">Nenhuma foto ainda. Toque em “＋ Adicionar foto”.</p>';return;}
    /* agrupa por título = categoria, na ordem da galeria */
    var cats=[],byCat={};
    items.forEach(function(g,idx){
      var cat=(g.title||"Sem categoria").trim()||"Sem categoria";
      if(!byCat[cat]){byCat[cat]=[];cats.push(cat);}
      byCat[cat].push({g:g,idx:idx});
    });
    box.innerHTML=cats.map(function(cat,ci){
      var list=byCat[cat];
      var active=list.filter(function(x){return x.g.active;}).length;
      return '<div class="gcat'+(ci===0?"":" closed")+'">'+
        '<button type="button" class="gcat-head"><span>'+esc(cat)+
        ' <small>'+active+' ativa'+(active===1?"":"s")+' de '+list.length+'</small></span>'+
        '<span class="chev">▾</span></button>'+
        '<div class="gcat-body">'+list.map(function(x){
          var g=x.g,idx=x.idx;
          return '<article class="gitem'+(g.active?"":" inactive")+'" data-id="'+g.id+'">'+
            '<img src="'+esc(g.src)+'" alt="" loading="lazy" onerror="this.style.opacity=.25">'+
            '<div class="gfields"><strong class="gnum">Foto '+(idx+1<10?"0":"")+(idx+1)+(g.active?"":" (removida)")+'</strong>'+
            '<div class="actions"><button class="btn btn-ghost btn-sm" data-edit>✏️ Editar</button>'+
            (g.active
              ? '<button class="btn btn-danger btn-sm" data-remove>Remover</button>'
              : '<button class="btn btn-ghost btn-sm" data-reactivate>Reativar</button>')+
            '</div>'+
            '<div class="gedit">'+
            '<label>URL da foto<input data-f="src" value="'+esc(g.src)+'"></label>'+
            '<label>Título (categoria)<input list="titleSuggestions" data-f="title" value="'+esc(g.title)+'"></label>'+
            '<label>Descrição<textarea data-f="description" rows="2">'+esc(g.description)+'</textarea></label>'+
            '<label>Trocar foto<input type="file" data-file accept="image/jpeg,image/png,image/webp"></label>'+
            '<div class="actions"><button class="btn btn-red btn-sm" data-save>Salvar</button></div>'+
            '</div></div></article>';
        }).join("")+'</div></div>';
    }).join("");
    box.querySelectorAll(".gcat-head").forEach(function(h){
      h.addEventListener("click",function(){h.parentNode.classList.toggle("closed");});
    });
    box.querySelectorAll(".gitem").forEach(function(el){
      var id=el.getAttribute("data-id");
      el.querySelector("[data-edit]").addEventListener("click",function(){el.classList.toggle("open");});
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
$("#addPhotoBtn").addEventListener("click",function(){
  var f=$("#addGalleryForm");
  f.hidden=!f.hidden;
  if(!f.hidden){f.scrollIntoView({behavior:"smooth",block:"start"});$("#newFile").focus();}
});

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


/* ---------- gráfico ao clicar num card ---------- */
var chartMetric=null,chartPeriod="day",chartTitleText="";
function drawChart(series,isAvg){
  var cv=$("#chartCanvas"),dpr=window.devicePixelRatio||1;
  var W=cv.clientWidth||600,H=260;
  cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+"px";
  var ctx=cv.getContext("2d");ctx.scale(dpr,dpr);ctx.clearRect(0,0,W,H);
  var max=isAvg?5:Math.max.apply(null,series.map(function(s){return s.value;}).concat([1]));
  var padL=34,padB=30,padT=24,chartW=W-padL-8,chartH=H-padB-padT;
  ctx.font="11px Inter,sans-serif";ctx.fillStyle="#9aa1ab";ctx.strokeStyle="rgba(255,255,255,.12)";
  for(var g=0;g<=4;g++){
    var y=padT+chartH-(chartH*g/4),v=max*g/4;
    ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(W-8,y);ctx.stroke();
    ctx.textAlign="right";ctx.fillText(isAvg?v.toFixed(1).replace(".",","):String(Math.round(v)),padL-6,y+4);
  }
  var n=series.length,slot=chartW/n,bw=Math.max(3,Math.min(38,slot*.62));
  var every=Math.ceil(n/Math.max(4,Math.floor(W/64)));
  series.forEach(function(s,i){
    var h=chartH*(s.value/max),x=padL+slot*i+(slot-bw)/2,y=padT+chartH-h;
    var grad=ctx.createLinearGradient(0,y,0,padT+chartH);
    grad.addColorStop(0,"#ff4a3d");grad.addColorStop(1,"#a30400");
    ctx.fillStyle=s.value?grad:"rgba(255,255,255,.14)";
    var hh=Math.max(h,2);
    if(ctx.roundRect){ctx.beginPath();ctx.roundRect(x,padT+chartH-hh,bw,hh,4);ctx.fill();}
    else ctx.fillRect(x,padT+chartH-hh,bw,hh);
    if(s.value&&(n<=14||i%every===0)){
      ctx.fillStyle="#fff";ctx.textAlign="center";ctx.font="700 11px Inter,sans-serif";
      ctx.fillText(isAvg?String(s.value).replace(".",","):String(s.value),x+bw/2,y-6);
    }
    if(i%every===0||i===n-1){
      ctx.fillStyle="#9aa1ab";ctx.textAlign="center";ctx.font="11px Inter,sans-serif";
      ctx.fillText(s.label,x+bw/2,H-10);
    }
  });
}
function loadChart(){
  if(!chartMetric)return;
  api("/api/admin/stats?metric="+chartMetric+"&period="+chartPeriod).then(function(d){
    var nomes={day:"últimos 30 dias",month:"últimos 12 meses",year:"últimos 5 anos"};
    $("#chartSub").textContent=chartTitleText+" — "+nomes[chartPeriod]+
      " · card (total geral): "+String(d.cardTotal).replace(".",",")+
      (chartMetric==="avgApproved"?" · gráfico: média das aprovadas no site por período":" · no período do gráfico: "+d.total);
    drawChart(d.series,chartMetric==="avgApproved");
  }).catch(function(e){feedback(e.message);});
}
document.querySelectorAll(".metrics article[data-metric]").forEach(function(card){
  card.addEventListener("click",function(){
    chartMetric=card.getAttribute("data-metric");
    chartTitleText=card.getAttribute("data-title")||"Gráfico";
    $("#chartTitle").textContent="📊 "+chartTitleText;
    $("#chartCard").hidden=false;
    loadChart();
    $("#chartCard").scrollIntoView({behavior:"smooth",block:"start"});
  });
});
$("#chartPeriods").querySelectorAll("button[data-period]").forEach(function(b){
  b.addEventListener("click",function(){
    chartPeriod=b.getAttribute("data-period");
    $("#chartPeriods").querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b);});
    loadChart();
  });
});
$("#chartClose").addEventListener("click",function(){$("#chartCard").hidden=true;chartMetric=null;});
var chartResizeT=null;
addEventListener("resize",function(){
  if(!chartMetric||$("#chartCard").hidden)return;
  clearTimeout(chartResizeT);chartResizeT=setTimeout(loadChart,250);
});

$("#addGalleryForm").addEventListener("submit",function(e){
  e.preventDefault();
  var file=$("#newFile").files[0];
  var done=function(){feedback("Foto adicionada e já está na galeria do site.");e.target.reset();e.target.hidden=true;loadAll();};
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
