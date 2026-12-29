(function(){
"use strict";
var $=function(s,c){return (c||document).querySelector(s)};
var $$=function(s,c){return Array.prototype.slice.call((c||document).querySelectorAll(s))};
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- água no fundo do site (referência: CodePen WBKOpW) ----------
   Simulação de água WebGL própria (heightfield ping-pong, mesma técnica
   do efeito de referência): o fundo escuro do site é a superfície, a
   gota deforma/refrata esse fundo com brilho, em pé, 2D, de frente.
   Só no BACKGROUND: clique/mouse no fundo do hero/contato dispara;
   botões, chave 3D, cards, header e modais NÃO disparam nem recebem
   o efeito (canvas fica atrás do conteúdo). Sem som. */
(function initWater(){
  var canvas=$("#water");
  var EXCLUDE="a,button,input,textarea,select,label,.stage,.chip,.topbar,.floating-wa,.modal-backdrop,.card,.diff,.gallery-item,.info-card,.review-form-wrap,.review-score,footer";
  function isBackground(e){
    if(!e.target||!e.target.closest)return false;
    if(e.target.closest(EXCLUDE))return false;
    return !!e.target.closest(".hero,.contact,.section");
  }
  var gl=null;
  try{gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,stencil:false});}catch(e){}
  var floatExt=gl&&(gl.getExtension("OES_texture_float")||gl.getExtension("OES_texture_half_float"));
  if(!gl||!floatExt){fallback2d();return;}
  var HALF=!!gl.getExtension("OES_texture_half_float")&&!gl.getExtension("OES_texture_float");
  gl.getExtension("OES_texture_float_linear");gl.getExtension("OES_texture_half_float_linear");

  var SIM=256;
  function shader(type,src){
    var sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function program(frag){
    var vs="attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
    var pr=gl.createProgram();
    gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));
    gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,frag));
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
    var locs={};var n=gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);
    for(var i=0;i<n;i++){var u=gl.getActiveUniform(pr,i);locs[u.name]=gl.getUniformLocation(pr,u.name);}
    return {pr:pr,u:locs};
  }
  var HEAD="precision highp float;varying vec2 uv;uniform sampler2D tex;uniform vec2 delta;";
  var updateP,dropP,renderP;
  try{
    updateP=program(HEAD+"void main(){vec4 c=texture2D(tex,uv);"+
      "float avg=(texture2D(tex,uv-vec2(delta.x,0.)).r+texture2D(tex,uv+vec2(delta.x,0.)).r+"+
      "texture2D(tex,uv-vec2(0.,delta.y)).r+texture2D(tex,uv+vec2(0.,delta.y)).r)*.25;"+
      "c.g+=(avg-c.r)*2.;c.g*=.996;c.r+=c.g;gl_FragColor=c;}");
    dropP=program(HEAD+"uniform vec2 center;uniform float radius;uniform float strength;uniform float aspect;"+
      "void main(){vec4 c=texture2D(tex,uv);vec2 d=(uv-center)*vec2(aspect,1.);"+
      "float drop=exp(-dot(d,d)/(radius*radius));c.r+=strength*drop;gl_FragColor=c;}");
    renderP=program(HEAD+"uniform float aspect;"+
      "vec3 bg(vec2 q){vec3 col=mix(vec3(.043,.043,.051),vec3(.075,.075,.09),q.y);"+
      "vec2 a=vec2(q.x*aspect,q.y);"+
      "float red=exp(-pow(distance(a,vec2(.92*aspect,1.08)),2.)*2.4);"+
      "col+=vec3(.30,.035,.03)*red;"+
      "float gray=exp(-pow(distance(a,vec2(-.08,-.12)),2.)*2.8);"+
      "col+=vec3(.07,.075,.085)*gray;"+
      "float vig=smoothstep(1.25,.35,distance(q,vec2(.5,.45)));col*=mix(.82,1.,vig);return col;}"+
      "void main(){float h=texture2D(tex,uv).r;"+
      "float hx=texture2D(tex,uv+vec2(delta.x,0.)).r-texture2D(tex,uv-vec2(delta.x,0.)).r;"+
      "float hy=texture2D(tex,uv+vec2(0.,delta.y)).r-texture2D(tex,uv-vec2(0.,delta.y)).r;"+
      "vec2 grad=vec2(hx,hy);"+
      "vec2 refr=uv+grad*vec2(.95,.95);"+
      "vec3 col=bg(refr);"+
      "vec3 n=normalize(vec3(-grad*22.,1.));"+
      "vec3 l=normalize(vec3(-.35,.55,.75));"+
      "float spec=pow(max(dot(n,l),0.),70.);"+
      "float sheen=pow(max(dot(n,l),0.),18.);"+
      "col+=spec*vec3(1.,.93,.9)*.95;"+
      "col+=sheen*vec3(.30,.10,.09);"+
      "col+=abs(h)*vec3(.16,.24,.34);"+
      "gl_FragColor=vec4(col,1.);}");
  }catch(e){fallback2d();return;}

  var quad=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  function makeTarget(){
    var tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SIM,SIM,0,gl.RGBA,HALF?gl.HALF_FLOAT_OES:gl.FLOAT,null);
    var fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    return {tex:tex,fb:fb};
  }
  var targets=[makeTarget(),makeTarget()],read=0;
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){fallback2d();return;}
  function drawQuad(pr){
    gl.useProgram(pr.pr);
    var loc=gl.getAttribLocation(pr.pr,"p");
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  var aspect=1;
  function resize(){
    var dpr=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);
    aspect=innerWidth/Math.max(innerHeight,1);
  }
  resize();addEventListener("resize",resize);
  var queue=[];
  function dropAt(clientX,clientY,radiusPx,strength){
    queue.push({x:clientX/innerWidth,y:1-clientY/innerHeight,
      r:radiusPx/Math.max(innerHeight,1),s:strength});
    if(queue.length>24)queue.splice(0,queue.length-24);
  }
  function step(){
    /* gotas pendentes entram na simulação */
    queue.forEach(function(d){
      gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1-read].fb);
      gl.viewport(0,0,SIM,SIM);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,targets[read].tex);
      gl.useProgram(dropP.pr);
      gl.uniform1i(dropP.u.tex,0);gl.uniform2f(dropP.u.delta,1/SIM,1/SIM);
      gl.uniform2f(dropP.u.center,d.x,d.y);gl.uniform1f(dropP.u.radius,d.r);
      gl.uniform1f(dropP.u.strength,d.s);gl.uniform1f(dropP.u.aspect,aspect);
      drawQuad(dropP);read=1-read;
    });
    queue.length=0;
    for(var i=0;i<2;i++){
      gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1-read].fb);
      gl.viewport(0,0,SIM,SIM);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,targets[read].tex);
      gl.useProgram(updateP.pr);
      gl.uniform1i(updateP.u.tex,0);gl.uniform2f(updateP.u.delta,1/SIM,1/SIM);
      drawQuad(updateP);read=1-read;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,targets[read].tex);
    gl.useProgram(renderP.pr);
    gl.uniform1i(renderP.u.tex,0);gl.uniform2f(renderP.u.delta,1/SIM,1/SIM);
    gl.uniform1f(renderP.u.aspect,aspect);
    drawQuad(renderP);
  }
  var darkVisible=true;
  if(window.IntersectionObserver){
    var seen={};
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(en){seen[en.target.className]=en.isIntersecting;});
      darkVisible=Object.keys(seen).some(function(k){return seen[k];});
    },{threshold:.02});
    $$(".hero,.contact,.section").forEach(function(el){io.observe(el);});
  }
  (function loop(){
    requestAnimationFrame(loop);
    if(document.hidden||!darkVisible)return;
    step();
  })();
  if(!reduced){
    var lastMove=0;
    document.addEventListener("pointermove",function(e){
      if(e.pointerType&&e.pointerType!=="mouse")return;
      var now=performance.now();if(now-lastMove<55)return;lastMove=now;
      if(isBackground(e))dropAt(e.clientX,e.clientY,20,.032);
    },{passive:true});
    /* gotinha ocasional no fundo pra mostrar a água viva */
    setInterval(function(){
      if(document.hidden||!darkVisible)return;
      var hero=$(".hero"),r=hero.getBoundingClientRect();
      if(r.bottom<0||r.top>innerHeight)return;
      dropAt(innerWidth*(.12+Math.random()*.76),Math.max(90,Math.min(innerHeight-90,r.top+Math.random()*r.height)),26,.12);
    },4200);
    setTimeout(function(){dropAt(innerWidth*.68,innerHeight*.42,34,.22);},900);
  }
  document.addEventListener("pointerdown",function(e){
    if(isBackground(e))dropAt(e.clientX,e.clientY,38,.42);
  },{passive:true});

  function fallback2d(){
    /* sem WebGL: ondinhas circulares 2D de frente, só no fundo */
    var ctx=canvas.getContext("2d");if(!ctx)return;
    var rings=[];
    function size(){canvas.width=innerWidth;canvas.height=innerHeight;}
    size();addEventListener("resize",size);
    document.addEventListener("pointerdown",function(e){
      if(!isBackground(e))return;
      var now=performance.now();
      for(var i=0;i<4;i++)rings.push({x:e.clientX,y:e.clientY,born:now+i*140,dur:1300+i*170,max:120*(.35+i*.24),a:.8-i*.14});
    },{passive:true});
    (function loop2(){
      requestAnimationFrame(loop2);
      var now=performance.now();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      rings=rings.filter(function(r){
        var p=(now-r.born)/r.dur;if(p<0)return true;if(p>=1)return false;
        var rad=3+r.max*(1-Math.pow(1-p,3));
        ctx.beginPath();ctx.arc(r.x,r.y,rad,0,Math.PI*2);
        ctx.strokeStyle="rgba(255,180,170,"+(r.a*Math.pow(1-p,1.5)).toFixed(3)+")";
        ctx.lineWidth=2;ctx.stroke();return true;
      });
    })();
  }
})();

/* ---------- API do sistema (server.js) com fallback silencioso ---------- */
function api(path,opts){
  if(location.protocol==="file:")return Promise.reject(new Error("static"));
  return fetch(path,Object.assign({headers:{"Content-Type":"application/json"}},opts||{}))
    .then(function(r){return r.json().catch(function(){return{};}).then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j;});});
}
function track(kind){api("/api/metrics/track",{method:"POST",body:JSON.stringify({kind:kind})}).catch(function(){});}
track("pageViews");
document.addEventListener("click",function(e){
  var a=e.target.closest('a[href*="whatsapp"]');
  if(a){track("whatsappClicks");if(/or%C3%A7amento|orcamento/i.test(a.href))track("quoteRequests");}
});

/* ---------- menu mobile ---------- */
var toggle=$("#menuToggle"),nav=$("#nav");
toggle.addEventListener("click",function(){
  var open=nav.classList.toggle("open");
  toggle.classList.toggle("open",open);
  toggle.setAttribute("aria-expanded",open);
});
$$("#nav a").forEach(function(a){a.addEventListener("click",function(){
  nav.classList.remove("open");toggle.classList.remove("open");
});});

/* ---------- reveal on scroll: letras, cards e seções surgindo ---------- */
(function(){
  /* marca mais elementos pra surgirem ao rolar (sem esconder se JS falhar:
     a classe .reveal só esconde com html.js, ver styles.css) */
  var extra=".section-head h2,.section-head p,.section-head .label,.gallery-more,.info-card,footer>*";
  $$(extra).forEach(function(el){el.classList.add("reveal");});
  /* direções alternadas nos grids pra ficar bonito */
  $$(".service-grid .card,.diff-grid .diff,.contact-info .info-card").forEach(function(el,i){
    el.classList.add(i%2?"from-right":"from-left");
  });
  $$(".gallery-item,.review-layout").forEach(function(el){el.classList.add("zoom");});
  /* stagger: atraso conforme a posição entre os irmãos */
  $$(".hero-copy,.service-grid,.diff-grid,.gallery,.contact-info").forEach(function(group){
    Array.prototype.forEach.call(group.children,function(el,i){
      if(el.classList&&el.classList.contains("reveal"))
        el.style.transitionDelay=Math.min(i*0.08,0.4)+"s";
    });
  });
})();
var io=("IntersectionObserver" in window&&!reduced)?new IntersectionObserver(function(entries){
  entries.forEach(function(en){
    if(en.isIntersecting){io.unobserve(en.target);revealNow(en.target);}
  });
},{threshold:.12,rootMargin:"0px 0px -8% 0px"}):null;
var revealPending=new Set();
function revealNow(el){
  revealPending.delete(el);
  el.classList.add("in");
  setTimeout(function(){el.classList.add("settled");el.style.transitionDelay="";},1600);
}
function observeReveal(el){
  if(!io){el.classList.add("in","settled");return;}
  revealPending.add(el);io.observe(el);
}
/* garantia: salto de âncora/scroll rápido nunca deixa nada escondido */
var revealTick=false;
function revealSweep(){
  revealTick=false;
  revealPending.forEach(function(el){
    if(el.getBoundingClientRect().top<innerHeight*.94){io.unobserve(el);revealNow(el);}
  });
}
addEventListener("scroll",function(){
  if(!revealTick){revealTick=true;requestAnimationFrame(revealSweep);}
},{passive:true});
addEventListener("resize",revealSweep);
$$(".reveal").forEach(observeReveal);

/* ---------- contador 4,9 ---------- */
var scoreEl=$("[data-count]");
if(scoreEl){
  var cio=new IntersectionObserver(function(en){
    if(!en[0].isIntersecting)return;cio.disconnect();
    var target=parseFloat(scoreEl.getAttribute("data-count")),t0=performance.now();
    (function step(t){
      var p=Math.min((t-t0)/1400,1),e=1-Math.pow(1-p,3);
      scoreEl.textContent=(target*e).toFixed(1).replace(".",",");
      if(p<1)requestAnimationFrame(step);
    })(t0);
  },{threshold:.5});
  cio.observe(scoreEl);
}


/* avaliações aprovadas vindas do banco do servidor: ao recarregar a
   página, a média/contagem continuam salvas (não é só navegador) */
api("/api/reviews").then(function(list){
  if(!Array.isArray(list)||!list.length)return;
  var sum=list.reduce(function(a,r){return a+(Number(r.rating)||0);},0);
  var avg=Math.round((sum/list.length)*10)/10;
  if(scoreEl){scoreEl.setAttribute("data-count",avg);
    scoreEl.textContent=avg.toFixed(1).replace(".",",");}
  var lbl=$(".review-score span");
  if(lbl)lbl.textContent="Média de "+list.length+" avaliaç"+(list.length>1?"ões aprovadas":"ão aprovada")+" no site";
  var stars=$(".review-score .stars");
  if(stars){var full=Math.round(avg);stars.textContent="★".repeat(full)+"☆".repeat(5-full);}
}).catch(function(){});

/* ---------- tilt 3D nos cards + botões magnéticos ---------- */
if(!reduced&&matchMedia("(hover:hover)").matches){
  $$(".tilt").forEach(function(card){
    card.addEventListener("pointermove",function(e){
      var r=card.getBoundingClientRect();
      var x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      card.style.transform="perspective(900px) rotateY("+(x*9)+"deg) rotateX("+(-y*9)+"deg) translateY(-6px)";
    });
    card.addEventListener("pointerleave",function(){card.style.transform="";});
  });
  $$(".magnetic").forEach(function(btn){
    btn.addEventListener("pointermove",function(e){
      var r=btn.getBoundingClientRect();
      btn.style.transform="translate("+((e.clientX-r.left-r.width/2)*.16)+"px,"+((e.clientY-r.top-r.height/2)*.28-3)+"px)";
    });
    btn.addEventListener("pointerleave",function(){btn.style.transform="";});
  });
}

/* ---------- galeria ---------- */
var RAW="assets/";
var works=[
 {src:RAW+"trabalho-1.jpg",title:"Reparo Hidráulico Externo",description:"Execução de reparo hidráulico externo em área residencial, com escavação e instalação cuidadosa."},
 {src:RAW+"trabalho-2.jpg",title:"Instalação de Aquecedor",description:"Instalação e ajuste de aquecedor em ambiente interno, com atenção à segurança e ao acabamento."},
 {src:RAW+"trabalho-3.jpg",title:"Manutenção Hidráulica",description:"Manutenção hidráulica em pia, com troca e vedação de sifão e acabamento cuidadoso."},
 {src:RAW+"trabalho-4.jpg",title:"Reparo de Ralo",description:"Reparo de ralo residencial para recuperar o escoamento e reduzir o risco de infiltrações."}
];
var gallery=$("#gallery"),current=0,galleryExpanded=false;
var GALLERY_VISIBLE=6;
function renderGallery(){
gallery.innerHTML="";
var visible=galleryExpanded?works:works.slice(0,GALLERY_VISIBLE);
visible.forEach(function(w,i){
  var fig=document.createElement("figure");
  fig.className="gallery-item reveal";
  fig.setAttribute("role","button");fig.setAttribute("tabindex","0");
  fig.setAttribute("aria-label","Ver "+w.title);
  fig.innerHTML='<img loading="lazy" alt="">'+
    '<figcaption><span>'+(i+1<10?"0":"")+(i+1)+'</span><b></b><i>→</i></figcaption>';
  fig.querySelector("figcaption b").textContent=w.title;
  var img=fig.querySelector("img");img.src=w.src;img.alt=w.title;
  img.onerror=function(){img.remove();};
  if(!reduced&&matchMedia("(hover:hover)").matches){
    fig.addEventListener("pointermove",function(e){
      var r=fig.getBoundingClientRect();
      var x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      fig.style.transform="perspective(900px) rotateY("+(x*8)+"deg) rotateX("+(-y*8)+"deg) translateY(-6px)";
    });
    fig.addEventListener("pointerleave",function(){fig.style.transform="";});
  }
  function open(){current=i;showWork();track("galleryViews");}
  fig.addEventListener("click",open);
  fig.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});
  gallery.appendChild(fig);observeReveal(fig);
});
}
renderGallery();
var galleryToggle=$("#galleryToggle");
function syncGalleryToggle(){
  var extra=works.length-GALLERY_VISIBLE;
  galleryToggle.hidden=extra<=0;
  galleryToggle.setAttribute("aria-expanded",galleryExpanded);
  galleryToggle.textContent=galleryExpanded?"− Mostrar menos":"+ Ver todas as fotos ("+works.length+")";
}
syncGalleryToggle();
galleryToggle.addEventListener("click",function(){
  galleryExpanded=!galleryExpanded;renderGallery();syncGalleryToggle();
  if(!galleryExpanded)$("#galeria").scrollIntoView({behavior:reduced?"auto":"smooth"});
});
api("/api/gallery").then(function(items){
  if(items&&items.length){works=items.map(function(it){return{src:it.src,title:it.title,description:it.description};});renderGallery();syncGalleryToggle();}
}).catch(function(){});
var workModal=$("#workModal");
function showWork(){
  var w=works[current];
  var img=$("#workImg");img.src=w.src;img.alt=w.title;
  $("#workTitle").textContent=w.title;
  $("#workDesc").textContent=w.description;
  $("#workCount").textContent="TRABALHO REALIZADO · "+(current+1)+"/"+works.length;
  var svc=w.title.charAt(0).toLowerCase()+w.title.slice(1);
  $("#workWhats").href="https://api.whatsapp.com/send?phone=554884017604&text="+
    encodeURIComponent("Olá, Davi! Vim pelo site Davi Encanadores e tenho interesse em "+svc+".");
  workModal.hidden=false;document.body.style.overflow="hidden";
}
function closeModal(m){m.hidden=true;document.body.style.overflow="";}
var touchX=null;
workModal.addEventListener("touchstart",function(e){touchX=e.changedTouches[0].clientX;},{passive:true});
workModal.addEventListener("touchend",function(e){
  if(touchX===null)return;
  var dx=e.changedTouches[0].clientX-touchX;touchX=null;
  if(Math.abs(dx)<42)return;
  if(dx<0)$("#workNext").click();else $("#workPrev").click();
},{passive:true});
$("#workPrev").addEventListener("click",function(){current=(current-1+works.length)%works.length;showWork();});
$("#workNext").addEventListener("click",function(){current=(current+1)%works.length;showWork();});
$$(".modal-backdrop").forEach(function(m){
  m.addEventListener("click",function(e){if(e.target===m)closeModal(m);});
  $$("[data-close]",m).forEach(function(b){b.addEventListener("click",function(){closeModal(m);});});
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape")$$(".modal-backdrop").forEach(closeModal);
  if(!workModal.hidden){
    if(e.key==="ArrowLeft")$("#workPrev").click();
    if(e.key==="ArrowRight")$("#workNext").click();
  }
});

/* ---------- áreas atendidas ---------- */
var areas=["Santinho","Campeche","Santo Antonio de Lisboa","São João do Rio Vermelho","Florianópolis","Córrego Grande","Biguaçu","Lagoa da Conceição","Saco dos Limões","João Paulo","Estreito","Saco Grande","Cachoeira do Bom Jesus","Abraão","Rio Tavares","Agronômica","Jurerê","Barra da Lagoa","Canasvieiras"];
var areasList=$("#areasList"),areasExpanded=false;
var AREAS_VISIBLE=8;
function renderAreas(){
  areasList.innerHTML="";
  (areasExpanded?areas:areas.slice(0,AREAS_VISIBLE)).forEach(function(a){
    var s=document.createElement("span");s.textContent=a;areasList.appendChild(s);
  });
  var btn=$("#areasToggle");
  btn.setAttribute("aria-expanded",areasExpanded);
  btn.textContent=areasExpanded?"− Mostrar menos":"+ Ver todas as regiões ("+areas.length+")";
}
renderAreas();
$("#areasToggle").addEventListener("click",function(){areasExpanded=!areasExpanded;renderAreas();});
$("#areasBtn").addEventListener("click",function(){
  $("#areasModal").hidden=false;document.body.style.overflow="hidden";
});

/* ---------- avaliação (estrelas) ---------- */
var rating=5,ratingBox=$("#rating");
function paintRating(){
  $$("button",ratingBox).forEach(function(b){
    b.classList.toggle("active",parseInt(b.getAttribute("data-v"),10)<=rating);
  });
}
paintRating();
$$("button",ratingBox).forEach(function(b){
  var v=parseInt(b.getAttribute("data-v"),10);
  b.addEventListener("mouseenter",function(){
    $$("button",ratingBox).forEach(function(x){x.classList.toggle("preview",parseInt(x.getAttribute("data-v"),10)<=v);});
  });
  b.addEventListener("mouseleave",function(){
    $$("button",ratingBox).forEach(function(x){x.classList.remove("preview");});
  });
  b.addEventListener("click",function(){
    rating=v;paintRating();
    $$("button",ratingBox).forEach(function(x,i){
      if(parseInt(x.getAttribute("data-v"),10)<=v){
        x.classList.remove("pop");void x.offsetWidth;
        x.style.animationDelay=(i*55)+"ms";x.classList.add("pop");
      }
    });
  });
});
$("#reviewForm").addEventListener("submit",function(e){
  e.preventDefault();
  var name=$("#reviewName").value.trim(),fb=$("#reviewFeedback"),btn=$("#reviewSubmit");
  if(!name){fb.className="feedback err";fb.textContent="Conta pra gente seu nome pra enviar a avaliação.";return;}
  btn.disabled=true;btn.textContent="Enviando…";
  api("/api/reviews",{method:"POST",body:JSON.stringify({name:name,rating:rating})}).catch(function(){
    try{
      var saved=JSON.parse(localStorage.getItem("davi-avaliacoes")||"[]");
      saved.push({name:name,rating:rating,date:new Date().toISOString()});
      localStorage.setItem("davi-avaliacoes",JSON.stringify(saved));
    }catch(err){}
  });
  setTimeout(function(){
    btn.disabled=false;btn.textContent="Enviar avaliação ↗";
    fb.className="feedback ok";
    fb.textContent="Recebemos sua avaliação. Ela ficará pendente até a aprovação da equipe.";
    $("#reviewName").value="";rating=5;paintRating();
  },650);
});

/* ---------- objeto 3D do hero (Three.js) ----------
   Chave de boca dupla modelada em 3D (referência: foto do Pedro,
   28/12): boca em C nas duas pontas, prateada, cabo longo e liso.
   A rotação interativa (arrastar/inércia/retorno suave) fica no `rig`,
   separada do modelo. */
(function initWrench(){
  var canvas=$("#wrench3d"),stage=$("#stage");
  /* celular: sem elementos 3D (hero só com tipografia/botões, via CSS) */
  if(window.matchMedia&&matchMedia("(max-width:760px)").matches)return;
  if(!window.THREE||!canvas)return; /* fallback: imagem 3D do cliente */
  var renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:canvas,alpha:true,antialias:true});}
  catch(e){return;}
  stage.classList.add("has-3d");
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  /* sem sRGB: cores cartoon fiéis, borracha preta de verdade */

  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(36,1,.1,100);
  camera.position.set(0,.25,11);

  scene.add(new THREE.HemisphereLight(0xffffff,0x3a2020,.55));
  var key=new THREE.DirectionalLight(0xffffff,.75);
  key.position.set(4.5,7,7);key.castShadow=true;
  key.shadow.mapSize.set(512,512);scene.add(key);
  var rim=new THREE.DirectionalLight(0xff6a55,1.0);rim.position.set(-7,3,-5);scene.add(rim);
  var fill=new THREE.PointLight(0xcfe4ff,.65,32);fill.position.set(-5,-2,7);scene.add(fill);
  var under=new THREE.PointLight(0xff4030,.35,20);under.position.set(2,-5,4);scene.add(under);


  /* ===== texturas procedurais de metal (canvas, sem arquivo) =====
     Metal escovado na chave e ferro desgastado nos parafusos/porcas:
     manchas, grão, risquinhos, pites e leve oxidação, usados como
     map + bump + roughness pra tirar a cara de plástico liso. */
  function metalTexture(seed,base,dark,light,rust,brush,repX,repY){
    var S=512,cv=document.createElement("canvas");cv.width=cv.height=S;
    var ctx=cv.getContext("2d"),st=seed;
    function rnd(){st=(st*16807)%2147483647;return (st-1)/2147483646;}
    function rgba(c,a){return "rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";}
    ctx.fillStyle=rgba(base,1);ctx.fillRect(0,0,S,S);
    /* manchas grandes e suaves de desgaste */
    for(var i=0;i<70;i++){
      var x=rnd()*S,y=rnd()*S,r=30+rnd()*150,c=rnd()<.55?dark:light;
      var g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,rgba(c,.05+rnd()*.13));g.addColorStop(1,rgba(c,0));
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,6.29);ctx.fill();
    }
    /* escovado: linhas finas no sentido do comprimento */
    if(brush)for(var i=0;i<900;i++){
      var x=rnd()*S,y=rnd()*S,len=40+rnd()*220;
      ctx.strokeStyle=rgba(rnd()<.5?dark:light,.04+rnd()*.10);
      ctx.lineWidth=rnd()<.85?1:2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rnd()-.5)*6,y+len);ctx.stroke();
    }
    /* grão / pites de ferro */
    for(var i=0;i<9000;i++){
      var x=rnd()*S,y=rnd()*S,r=.5+rnd()*1.7;
      ctx.fillStyle=rgba(rnd()<.62?dark:light,.05+rnd()*.22);
      ctx.beginPath();ctx.arc(x,y,r,0,6.29);ctx.fill();
    }
    /* risquinhos de uso */
    for(var i=0;i<130;i++){
      var x=rnd()*S,y=rnd()*S,a=rnd()*6.29,len=6+rnd()*70;
      ctx.strokeStyle=rgba(rnd()<.5?light:dark,.10+rnd()*.25);
      ctx.lineWidth=rnd()<.8?1:1.6;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();
    }
    /* leve oxidação / sujeira de ferro nas reentrâncias */
    if(rust>0)for(var i=0;i<260;i++){
      var x=rnd()*S,y=rnd()*S,r=1+rnd()*7;
      var g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,"rgba(112,74,48,"+(rust*(.25+rnd()*.75))+")");
      g.addColorStop(1,"rgba(112,74,48,0)");
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,6.29);ctx.fill();
    }
    var tex=new THREE.CanvasTexture(cv);
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.repeat.set(repX,repY);
    tex.anisotropy=4;
    return tex;
  }
  function metalMat(tex,rough,metal,bump){
    return new THREE.MeshStandardMaterial({map:tex,bumpMap:tex,
      bumpScale:bump,roughnessMap:tex,roughness:rough,
      metalness:metal,flatShading:true});
  }
  /* prateado escovado (chave) */
  var brushedTex=metalTexture(1234567,[172,182,196],[96,106,120],[228,236,244],.05,true,.55,.55);
  var brushedSideTex=metalTexture(7654321,[128,138,152],[70,78,90],[196,206,218],.08,true,.8,.8);
  /* ferro desgastado (parafusos e porcas) */
  var ironTex=metalTexture(24681357,[148,154,162],[62,66,74],[214,220,228],.20,false,2,1);
  var ironDarkTex=metalTexture(13579246,[86,90,98],[30,32,38],[158,164,174],.24,false,2,1);
  var shaftTex=metalTexture(9876543,[168,174,184],[104,110,120],[232,238,244],.08,false,3,2); /* haste: cinza metal */
  var threadTex=metalTexture(19283746,[182,188,198],[112,118,128],[240,244,248],.06,false,26,2); /* rosca: cinza metal, sulco pelo relevo */

  var steel=metalMat(ironTex,.62,.5,.03); /* porca: ferro desgastado */
  var steelDark=metalMat(ironDarkTex,.66,.5,.03);
  var waterMat=new THREE.MeshPhysicalMaterial({color:0x3fa9f5,roughness:.04,metalness:0,transparent:true,opacity:.72,emissive:0x0d3a5c,clearcoat:1,clearcoatRoughness:.05});
  function mesh(geo,mat,x,y,z){
    var m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
    m.castShadow=true;m.receiveShadow=true;return m;
  }
  function extrude(shape,depth,mat,bevel){
    var b=(bevel===undefined)?.07:bevel;
    var geo=new THREE.ExtrudeGeometry(shape,{
      depth:depth,bevelEnabled:b>0,bevelThickness:b,bevelSize:b*.85,bevelSegments:3,curveSegments:24
    });
    geo.translate(0,0,-depth/2);
    return mesh(geo,mat,0,0,0);
  }
  function shapeFrom(pts){
    var s=new THREE.Shape();
    pts.forEach(function(p,i){if(i===0)s.moveTo(p[0],p[1]);else s.lineTo(p[0],p[1]);});
    s.closePath();return s;
  }

  var wrench=new THREE.Group();

  /* ===== chave de boca dupla 3D MODELADA (sem foto/textura) =====
     Fiel à foto de referência: boca aberta em C nas DUAS pontas
     (a de cima um pouco maior), cabo longo, reto e liso afunilando,
     prateada com contorno grafite suave. Sem texto/número gravado,
     sem boca ajustável, sem roldana, sem furo. Volume real com
     espessura e chanfro, mesma aparência na frente e no verso. */
  var silverFace=metalMat(brushedTex,.55,.45,.018); /* chave: metal escovado */
  var silverSide=metalMat(brushedSideTex,.6,.5,.022);
  var outlineMat=new THREE.MeshStandardMaterial({color:0x23262c,roughness:.6,metalness:.2,flatShading:true});
  function wrenchShape(){
    var pts=[];
    function P(x,y){pts.push([x,y]);}
    function arc(cx,cy,r,a0,a1,n){
      for(var i=0;i<=n;i++){var a=(a0+(a1-a0)*i/n)*Math.PI/180;
        P(cx+r*Math.cos(a),cy+r*Math.sin(a));}
    }
    function quad(p0,p1,p2,n){
      for(var i=1;i<=n;i++){var t=i/n,u=1-t;
        P(u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]);}
    }
    /* boca em C: faces paralelas (distância 2a), fundo semicircular.
       dir = direção pra onde a boca abre; devolve pontas e fundo. */
    function mouth(cx,cy,R,a,dirDeg){
      var d=dirDeg*Math.PI/180,u=[Math.cos(d),Math.sin(d)],v=[u[1],-u[0]];
      if(v[0]<0)v=[-v[0],-v[1]]; /* v sempre pro lado direito do contorno */
      var t=Math.sqrt(R*R-a*a);
      function pt(sv,su){return [cx+sv*a*v[0]+su*u[0],cy+sv*a*v[1]+su*u[1]];}
      return {u:u,v:v,a:a,cx:cx,cy:cy,
        tip1:pt(1,t),tip2:pt(-1,t),in1:pt(1,0),in2:pt(-1,0),
        ang1:Math.atan2(pt(1,t)[1]-cy,pt(1,t)[0]-cx)*180/Math.PI,
        ang2:Math.atan2(pt(-1,t)[1]-cy,pt(-1,t)[0]-cx)*180/Math.PI};
    }
    function innerArc(m,phi0,phi1,n){
      for(var i=0;i<=n;i++){var ph=(phi0+(phi1-phi0)*i/n)*Math.PI/180;
        P(m.cx+m.a*(Math.cos(ph)*m.v[0]+Math.sin(ph)*m.u[0]),
          m.cy+m.a*(Math.cos(ph)*m.v[1]+Math.sin(ph)*m.u[1]));}
    }
    var top=mouth(0,2.45,1.05,.48,100);    /* boca de cima, maior */
    var bot=mouth(0,-2.45,.95,.44,-80);    /* boca de baixo, menor */
    /* contorno no sentido horário, a partir da ponta direita da boca de cima */
    P(top.tip1[0],top.tip1[1]);
    arc(0,2.45,1.05,top.ang1,-55,26);                 /* arco externo da cabeça */
    quad(pts[pts.length-1],[.42,1.55],[.365,1.25],6); /* ombro pro cabo */
    P(.335,-1.25);                                    /* lado direito do cabo */
    quad(pts[pts.length-1],[.40,-1.55],
      [.95*Math.cos(55*Math.PI/180),-2.45+.95*Math.sin(55*Math.PI/180)],6);
    arc(0,-2.45,.95,55,bot.ang1,22);                  /* arco externo de baixo */
    P(bot.in1[0],bot.in1[1]);                         /* face da boca */
    innerArc(bot,0,-180,18);                          /* fundo da boca */
    P(bot.tip2[0],bot.tip2[1]);                        /* outra face */
    arc(0,-2.45,.95,bot.ang2,-235,24);                /* arco externo esquerdo */
    quad(pts[pts.length-1],[-.40,-1.55],[-.335,-1.25],6);
    P(-.365,1.25);                                    /* lado esquerdo do cabo */
    quad(pts[pts.length-1],[-.42,1.55],
      [1.05*Math.cos(235*Math.PI/180),2.45+1.05*Math.sin(235*Math.PI/180)],6);
    arc(0,2.45,1.05,235,top.ang2,24);                 /* arco externo esquerdo */
    P(top.in2[0],top.in2[1]);                         /* face da boca de cima */
    innerArc(top,180,360,18);                         /* fundo da boca de cima */
    return shapeFrom(pts);
  }
  var outline=extrude(wrenchShape(),.16,outlineMat,.06);
  outline.scale.set(1.02,1.01,1);wrench.add(outline);
  wrench.add(extrude(wrenchShape(),.36,[silverFace,silverSide],.06));


  /* detalhe do cabo: sulco/rebaixo discreto frente e verso, com
     marquinhas estampadas nas pontas — chave não fica lisa */
  (function handleGroove(){
    function capsule(w,h){
      var r=w/2,sh=new THREE.Shape();
      sh.absarc(0,h/2-r,r,0,Math.PI,false);
      sh.absarc(0,-(h/2-r),r,Math.PI,Math.PI*2,false);
      sh.closePath();return sh;
    }
    var grooveMat=metalMat(brushedSideTex,.62,.45,.02);
    var grooveInMat=metalMat(brushedTex,.58,.42,.015);
    [1,-1].forEach(function(side){
      var outer=mesh(new THREE.ShapeGeometry(capsule(.38,2.18),24),grooveMat,0,0,side*.246);
      var inner=mesh(new THREE.ShapeGeometry(capsule(.29,2.06),24),grooveInMat,0,0,side*.250);
      outer.castShadow=inner.castShadow=false;
      if(side<0){outer.rotation.y=Math.PI;inner.rotation.y=Math.PI;}
      wrench.add(outer);wrench.add(inner);
      [-.88,.88].forEach(function(yy){
        var stamp=mesh(new THREE.TorusGeometry(.055,.014,8,24),grooveMat,0,yy,side*.252);
        stamp.castShadow=false;wrench.add(stamp);
      });
    });
  })();

  wrench.scale.setScalar(.91);
  wrench.position.y=.12;
  var heroModel=wrench,heroModelBaseZ=-.66;
  var rig=new THREE.Group();rig.add(heroModel);scene.add(rig);
  window.DaviHero3D={
    rig:rig,
    get model(){return heroModel;},
    replaceModel:function(novoGrupo,baseZ){
      rig.remove(heroModel);heroModel=novoGrupo;
      heroModelBaseZ=(typeof baseZ==="number")?baseZ:0;
      rig.add(heroModel);
    }
  };

  /* ===== gotas de água translúcidas (perfil lathe) + porcas ===== */
  var floaters=[];
  function droplet(x,y,z,s){
    var pts=[];
    var prof=[[0,-.34],[.16,-.30],[.26,-.16],[.30,.02],[.26,.20],[.17,.38],[.07,.54],[0,.66]];
    prof.forEach(function(p){pts.push(new THREE.Vector2(Math.max(p[0],.001),p[1]));});
    var g=new THREE.Group();
    var body=mesh(new THREE.LatheGeometry(pts,36),waterMat,0,0,0);
    body.castShadow=false;g.add(body);
    var core=mesh(new THREE.SphereGeometry(.15,20,16),
      new THREE.MeshPhysicalMaterial({color:0xbfe6ff,transparent:true,opacity:.55,emissive:0x2a6ea8,roughness:.05}),0,-.05,0);
    core.scale.y=1.35;core.castShadow=false;g.add(core);
    var hl=mesh(new THREE.SphereGeometry(.055,14,10),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95}),-.11,.12,.24);
    hl.scale.set(.7,1.7,.5);hl.rotation.z=.45;hl.castShadow=false;g.add(hl);
    [[.08,-.16,.16,.035],[-.05,-.24,.18,.025]].forEach(function(b){
      var bub=mesh(new THREE.SphereGeometry(b[3],12,10),
        new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75}),b[0],b[1],b[2]);
      bub.castShadow=false;g.add(bub);
    });
    g.position.set(x,y,z);g.scale.setScalar(s);scene.add(g);
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.75+Math.random()*.6,rot:.35,drop:true});
    return g;
  }
  droplet(-2.75,2.35,.55,.78);droplet(2.95,-.55,.7,.66);droplet(-2.9,-1.15,.45,.54);
  droplet(-2.55,.55,-.9,.44);droplet(2.35,-2.55,.35,.42);
  droplet(-1.9,2.9,-.7,.38);droplet(1.15,-3.05,.6,.36);
  /* ===== ferragens 3D nos locais marcados pelo Pedro =====
     Roxo = parafuso sextavado da foto (esquerda da chave + direita do
     cabo): cabeça hexagonal prateada, rosca cinza metal bem marcada,
     ponta rombuda, sem arruela;
     Amarelo = PORCA hexagonal com miolo cinza escuro (modelo de antes,
     inteira) acima/à esquerda da boca + abaixo do PRECISÃO.
     Nada cortado perto do balão 24H. */
  var graphite=metalMat(ironDarkTex,.68,.5,.03); /* miolo da porca: cinza escuro */
  function bolt(x,y,z,rz,sc){
    var g=new THREE.Group();
    /* parafuso sextavado da foto: cabeça hexagonal grande prateada/
       grafite com chanfro no topo, haste longa com rosca cinza metal bem
       marcada (hélice de verdade), ponta rombuda. Sem arruela. */
    var headSide=metalMat(ironTex,.6,.52,.032); /* cabeça: ferro desgastado */
    var headTopMat=metalMat(brushedTex,.58,.48,.02);
    var shaftMat=metalMat(shaftTex,.46,.38,.025); /* haste: cinza metal desgastado */
    var threadMat=metalMat(threadTex,.44,.4,.03); /* rosca cinza metal, sulcos pelo relevo/sombra */
    var head=mesh(new THREE.CylinderGeometry(.44,.44,.32,6),[headSide,headTopMat,headSide],0,.62,0);
    head.rotation.y=Math.PI/6;g.add(head);
    var chamfer=mesh(new THREE.CylinderGeometry(.35,.43,.09,6),[headSide,headTopMat,headSide],0,.825,0);
    chamfer.rotation.y=Math.PI/6;g.add(chamfer);
    /* pescoço curto sob a cabeça */
    var neck=mesh(new THREE.CylinderGeometry(.24,.22,.1,24),shaftMat,0,.41,0);g.add(neck);
    /* haste cinza metal */
    var shaft=mesh(new THREE.CylinderGeometry(.215,.215,1.08,24),shaftMat,0,-.13,0);g.add(shaft);
    /* rosca helicoidal bem marcada, como na foto */
    var helixPts=[],turns=11;
    for(var i=0;i<=280;i++){
      var t=i/280,ang=t*turns*Math.PI*2;
      helixPts.push(new THREE.Vector3(.212*Math.cos(ang),.36-t*1.0,.212*Math.sin(ang)));
    }
    var thread=mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(helixPts),320,.042,8),threadMat,0,0,0);
    g.add(thread);
    /* ponta rombuda (chanfro curto, nada de ponta aguda) */
    var tip=mesh(new THREE.CylinderGeometry(.215,.155,.12,24),shaftMat,0,-.7,0);g.add(tip);
    var tipCap=mesh(new THREE.SphereGeometry(.155,20,14),threadMat,0,-.755,0);
    tipCap.scale.y=.42;g.add(tipCap);
    g.position.set(x,y,z);g.rotation.set(.35,.3,rz);g.scale.setScalar(sc);scene.add(g);
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.55,rot:0,baseZ:rz,baseX:.35});
    return g;
  }
  function nut3d(x,y,z,rx,rz,s){
    var g=new THREE.Group();
    /* porca hexagonal inteira, de frente com leve inclinação */
    var body=mesh(new THREE.CylinderGeometry(.40,.40,.27,6),steel,0,0,0);
    body.rotation.x=Math.PI/2;body.rotation.y=.3;g.add(body);
    var face=mesh(new THREE.CylinderGeometry(.34,.38,.06,6),steelDark,0,0,.15);
    face.rotation.x=Math.PI/2;face.rotation.y=.3;g.add(face);
    /* miolinho/centro cinza escuro vazado */
    var core=mesh(new THREE.CylinderGeometry(.175,.175,.34,24),graphite,0,0,0);
    core.rotation.x=Math.PI/2;g.add(core);
    [.16,-.16].forEach(function(zz){
      var lip=mesh(new THREE.TorusGeometry(.175,.035,10,28),steelDark,0,0,zz);
      g.add(lip);
    });
    var thread=mesh(new THREE.TorusGeometry(.135,.028,8,24),steel,0,0,.17);
    g.add(thread);
    g.position.set(x,y,z);g.rotation.set(rx,.25,rz);g.scale.setScalar(s);scene.add(g);
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.6,rot:0,baseZ:rz,baseX:rx});
    return g;
  }
  bolt(-2.35,.3,.15,.8,1.12);          /* roxo esquerda, inclinado como na foto */
  bolt(2.18,-1.05,.3,-.16,1.2);       /* roxo direita do cabo, mais em pé */
  nut3d(.12,2.7,-.15,.35,.2,1);       /* amarelo acima/à esquerda da boca */
  nut3d(-.75,-2.58,.35,.45,-.15,1);   /* amarelo abaixo do PRECISÃO */
  /* sem ferragem cortada perto do 24H */

  /* sombra no chão (sem anel atrás da chave) */
  var ground=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.ShadowMaterial({opacity:.26}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-3.75;ground.receiveShadow=true;scene.add(ground);

  /* interação tipo globo terrestre: segurar e rodar livre (sem limite de
     ângulo, gira infinito), inércia ao soltar e, depois de ~1,5s, retorno
     lento e suave à posição original (slerp com rampa de easing — o começo
     da retomada é imperceptível), retomando o balanço ocioso devagar. */
  var HOME_QUAT=new THREE.Quaternion().setFromEuler(new THREE.Euler(.03,-.1,0));
  rig.quaternion.copy(HOME_QUAT);
  var dragging=false,lastX=0,lastY=0,lastMoveT=0;
  var vel=new THREE.Vector2(0,0); /* velocidade angular rad/s (x=vertical,y=horizontal) */
  var releaseAt=-1e9,returnT=0,idlePhase=0,userMoved=false;
  var _dq=new THREE.Quaternion(),_tq=new THREE.Quaternion(),_e=new THREE.Euler();
  function applySpin(radX,radY){
    _e.set(radX,radY,0,"YXZ");_dq.setFromEuler(_e);
    rig.quaternion.premultiply(_dq);
  }
  stage.addEventListener("pointerdown",function(e){
    dragging=true;userMoved=true;returnT=0;
    lastX=e.clientX;lastY=e.clientY;lastMoveT=performance.now();
    vel.set(0,0);
    if(stage.setPointerCapture&&e.pointerId!==undefined){try{stage.setPointerCapture(e.pointerId);}catch(err){}}
  });
  stage.addEventListener("pointermove",function(e){
    if(!dragging)return;
    var now=performance.now(),dt=Math.max(8,now-lastMoveT)/1000;lastMoveT=now;
    var radY=(e.clientX-lastX)*.012,radX=(e.clientY-lastY)*.009;
    lastX=e.clientX;lastY=e.clientY;
    applySpin(radX,radY);
    /* velocidade instantânea suavizada pra inércia sair natural */
    vel.x+=(radX/dt-vel.x)*.35;
    vel.y+=(radY/dt-vel.y)*.35;
    var sp=vel.length();if(sp>6)vel.multiplyScalar(6/sp);
  });
  function endDrag(){
    if(!dragging)return;
    dragging=false;releaseAt=performance.now()/1000;returnT=0;
    if(reduced)vel.set(0,0);
  }
  stage.addEventListener("pointerup",endDrag);
  stage.addEventListener("pointercancel",endDrag);
  stage.addEventListener("pointerleave",endDrag);

  function resize(){
    var r=stage.getBoundingClientRect();
    var s=Math.max(280,Math.min(r.width,r.height));
    renderer.setSize(s,s,false);
    camera.aspect=1;camera.updateProjectionMatrix();
    rig.scale.setScalar(s<420?.82:.93);
  }
  resize();addEventListener("resize",resize);

  var visible=true;
  new IntersectionObserver(function(en){visible=en[0].isIntersecting;}).observe(stage);

  var clock=new THREE.Clock();
  (function loop(){
    requestAnimationFrame(loop);
    if(!visible||document.hidden){clock.getDelta();return;}
    var dt=Math.min(clock.getDelta(),.1),t=clock.elapsedTime;
    if(!dragging){
      /* inércia: continua girando e desacelera devagar */
      if(vel.lengthSq()>.0004){
        applySpin(vel.x*dt,vel.y*dt);
        vel.multiplyScalar(Math.exp(-2.1*dt));
      }
      var sinceRelease=performance.now()/1000-releaseAt;
      if(!userMoved||sinceRelease>1.5){
        /* retorno à posição original: rampa smoothstep de ~3,2s faz a
           retomada começar imperceptível e firmar sem tranco; o alvo já
           inclui o balanço ocioso lento, então ele retoma junto. */
        returnT=Math.min(1,returnT+dt/3.2);
        var ease=returnT*returnT*(3-2*returnT);
        idlePhase+=dt;
        var swayY=reduced?0:Math.sin(idlePhase*.45)*.11;
        var swayX=reduced?0:Math.sin(idlePhase*.32+1.1)*.035;
        _e.set(swayX,swayY,0,"YXZ");_tq.setFromEuler(_e).premultiply(HOME_QUAT);
        rig.quaternion.slerp(_tq,1-Math.exp(-dt*(.12+1.7*ease)));
        vel.multiplyScalar(Math.exp(-2.2*ease*dt));
      }
    }
    rig.position.y=reduced?0:Math.sin(t*1.2)*.15;
    heroModel.rotation.z=heroModelBaseZ+(reduced?0:Math.sin(t*.85)*.04);
    floaters.forEach(function(f){
      f.o.position.y=f.y+(reduced?0:Math.sin(t*f.sp+f.ph)*.18);
      if(f.baseZ!==undefined){
        /* ferragem: balanço suave no próprio ângulo, sem girar sem parar */
        f.o.rotation.z=f.baseZ+(reduced?0:Math.sin(t*f.sp*.7+f.ph)*.1);
        f.o.rotation.x=f.baseX+(reduced?0:Math.cos(t*f.sp*.6+f.ph)*.08);
      }else{
        f.o.rotation.y+=.008*f.rot;
      }
      if(f.drop)f.o.rotation.z=reduced?0:Math.sin(t*f.sp*.8+f.ph)*.12;
    });
    renderer.render(scene,camera);
  })();
})();

/* ---------- easter egg admin: 2 cliques na logo redondinha ----------
   1 clique = normal (início). 2 cliques rápidos: a logo dá flip tipo
   moeda e abre o painel de login; credenciais certas vão pro admin. */
(function initAdminEgg(){
  var mark=$(".topbar .brand-mark"),modal=$("#adminModal");
  if(!mark||!modal)return;
  var lastTap=0,opening=false;
  function openAdmin(){
    if(opening)return;opening=true;
    mark.classList.remove("flip");void mark.offsetWidth;mark.classList.add("flip");
    setTimeout(function(){
      opening=false;
      api("/api/admin/status").then(function(st){
        if(st&&st.authenticated){location.href="/admin/avaliacoes";return;}
        modal.hidden=false;
        var em=$("#adminEmail");if(em)setTimeout(function(){em.focus();},60);
      }).catch(function(){modal.hidden=false;});
    },reduced?60:820);
  }
  mark.addEventListener("click",function(e){
    var now=Date.now();
    if(now-lastTap<450){e.preventDefault();e.stopPropagation();lastTap=0;openAdmin();}
    else lastTap=now;
  });
  mark.addEventListener("dblclick",function(e){e.preventDefault();});
  var form=$("#adminLoginForm");
  if(form)form.addEventListener("submit",function(e){
    e.preventDefault();
    var btn=$("#adminLoginBtn"),fb=$("#adminFeedback");
    btn.disabled=true;btn.textContent="Entrando…";fb.textContent="";
    api("/api/admin/login",{method:"POST",body:JSON.stringify({
      email:$("#adminEmail").value,password:$("#adminPassword").value})})
      .then(function(){location.href="/admin/avaliacoes";})
      .catch(function(err){
        fb.textContent=err.message||"Usuário ou senha inválidos.";
        var box=$(".modal-admin",modal);
        if(box){box.classList.remove("shake");void box.offsetWidth;box.classList.add("shake");}
      })
      .finally(function(){btn.disabled=false;btn.textContent="Entrar no painel →";});
  });
})();

})();
