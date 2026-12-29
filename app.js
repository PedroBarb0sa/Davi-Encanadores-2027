(function(){
"use strict";
var $=function(s,c){return (c||document).querySelector(s)};
var $$=function(s,c){return Array.prototype.slice.call((c||document).querySelectorAll(s))};
var reduced=false; /* animações suaves são o pedido central do site */

/* ---------- tela de carregamento (boas-vindas, 1,5–2s) ----------
   Some suave revelando o site. Trava de segurança: some sozinha
   mesmo se algo falhar; não repete em cliques internos. */
(function initLoader(){
  var loader=$("#loader");if(!loader)return;
  var shownAt=performance.now(),hidden=false;
  function hide(){
    if(hidden)return;hidden=true;
    loader.classList.add("done");
    document.body.classList.add("loaded");
    setTimeout(function(){if(loader.parentNode)loader.parentNode.removeChild(loader);},750);
  }
  function schedule(){
    var wait=Math.max(0,(reduced?350:1650)-(performance.now()-shownAt));
    setTimeout(hide,wait);
  }
  if(document.readyState==="complete")schedule();
  else{addEventListener("load",schedule);setTimeout(schedule,1400);}
  setTimeout(hide,2800); /* nunca trava o site */
})();

/* clique: parafusinhos/porquinhas saindo rápido do ponto clicado.
   Leve: poucos elementos, só transform/opacity, some em <0,8s. */
function spawnBurst(x,y){
  if(reduced)return;
  var layer=$("#ripples");if(!layer||layer.childElementCount>70)return;
  var kinds=["nut","bolt","dot","dot"];
  for(var i=0;i<11;i++){
    var p=document.createElement("span");
    p.className="burst-piece burst-"+kinds[i%kinds.length];
    var ang=(i/11)*Math.PI*2+Math.random()*.5;
    var dist=44+Math.random()*72;
    p.style.left=x+"px";p.style.top=y+"px";
    p.style.setProperty("--bx",(Math.cos(ang)*dist).toFixed(1)+"px");
    p.style.setProperty("--by",(Math.sin(ang)*dist-26).toFixed(1)+"px");
    p.style.setProperty("--br",(Math.random()*540-270).toFixed(0)+"deg");
    p.style.animationDelay=(Math.random()*40)+"ms";
    layer.appendChild(p);
    setTimeout(function(el){return function(){if(el.parentNode)el.parentNode.removeChild(el);};}(p),900);
  }
}

/* ---------- água no fundo do site (referência: CodePen WBKOpW) ----------
   Simulação de água WebGL própria (heightfield ping-pong, mesma técnica
   do efeito de referência): o fundo escuro do site é a superfície, a
   gota deforma/refrata esse fundo com brilho, em pé, 2D, de frente.
   Só no BACKGROUND: clique/mouse no fundo do hero/contato dispara;
   botões, chave 3D, cards, header e modais NÃO disparam nem recebem
   o efeito (canvas fica atrás do conteúdo). Sem som. */
(function initWater(){
  var canvas=$("#water");if(!canvas)return;
  var ctx=canvas.getContext("2d");if(!ctx)return;
  var W=0,H=0,rings=[],raf=0,bgGrad=null;
  function resize(){
    var dpr=Math.min(devicePixelRatio||1,1.5);
    W=innerWidth;H=innerHeight;
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    bgGrad=ctx.createLinearGradient(0,0,W*.35,H);
    bgGrad.addColorStop(0,"#141417");bgGrad.addColorStop(.55,"#0d0d10");bgGrad.addColorStop(1,"#09090b");
    draw(performance.now());
  }
  function draw(now){
    ctx.fillStyle=bgGrad;ctx.fillRect(0,0,W,H);
    /* brilho vermelho/cinza do fundo, parado (sem piscar) */
    var g=ctx.createRadialGradient(W*.88,-H*.12,0,W*.88,-H*.12,W*.62);
    g.addColorStop(0,"rgba(225,6,0,.20)");g.addColorStop(1,"rgba(225,6,0,0)");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    g=ctx.createRadialGradient(-W*.08,H*1.08,0,-W*.08,H*1.08,W*.5);
    g.addColorStop(0,"rgba(110,120,135,.14)");g.addColorStop(1,"rgba(110,120,135,0)");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    /* ondulação EM PÉ: círculos de frente pra tela, como gota caindo
       numa parede de água (referência CodePen WBKOpW), só no fundo */
    rings=rings.filter(function(r){
      var p=(now-r.born)/r.dur;if(p<0)return true;if(p>=1)return false;
      var ease=1-Math.pow(1-p,3),rad=4+r.max*ease;
      ctx.beginPath();ctx.arc(r.x,r.y,rad,0,Math.PI*2);
      ctx.strokeStyle="rgba(165,218,255,"+(r.a*Math.pow(1-p,1.4)).toFixed(3)+")";
      ctx.lineWidth=2.2;ctx.stroke();
      ctx.beginPath();ctx.arc(r.x,r.y,rad*.72,0,Math.PI*2);
      ctx.strokeStyle="rgba(255,150,140,"+(r.a*.5*Math.pow(1-p,1.4)).toFixed(3)+")";
      ctx.lineWidth=1.4;ctx.stroke();
      return true;
    });
    if(rings.length)raf=requestAnimationFrame(draw);else raf=0;
  }
  function drop(x,y,strong){
    if(reduced)return;
    var now=performance.now(),n=strong?4:3;
    for(var i=0;i<n;i++)rings.push({x:x,y:y,born:now+i*150,
      dur:1500+i*220,max:(strong?175:120)+i*52,a:.62-i*.11});
    if(rings.length>40)rings.splice(0,rings.length-40);
    if(!raf)raf=requestAnimationFrame(draw);
  }
  resize();addEventListener("resize",resize);
  function canDrop(e){
    return e.target&&e.target.closest&&
      !e.target.closest(".modal-backdrop,input,textarea,select");
  }
  document.addEventListener("pointerdown",function(e){
    if(!canDrop(e))return;
    drop(e.clientX,e.clientY,true);   /* água ondulando no fundo */
    spawnBurst(e.clientX,e.clientY);   /* parafusinhos no clique */
  },{passive:true});
  /* gotinha ocasional no hero pra água parecer viva, sem exagero */
  if(!reduced)setInterval(function(){
    if(document.hidden)return;
    var hero=$(".hero");if(!hero)return;
    var r=hero.getBoundingClientRect();
    if(r.bottom<0||r.top>innerHeight)return;
    drop(W*(.15+Math.random()*.7),Math.max(110,Math.min(H-110,r.top+Math.random()*r.height)),false);
  },9000);
})();

/* ---------- scroll com vida: parallax suave (sem hijack da rodinha) ---------- */
(function initParallax(){
  if(reduced)return;
  var ticking=false;
  function update(){
    ticking=false;
    var bar=$("#scrollProgress");
    if(bar){
      var max=document.documentElement.scrollHeight-innerHeight;
      bar.style.transform="scaleX("+(max>0?Math.min(1,scrollY/max):0)+")";
    }
  }
  addEventListener("scroll",function(){
    if(!ticking){ticking=true;requestAnimationFrame(update);}
  },{passive:true});
  addEventListener("resize",update);update();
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
/* menu/âncoras: desliza suave até a seção, compensando o header fixo */
document.addEventListener("click",function(e){
  var a=e.target.closest('a[href^="#"]');if(!a)return;
  var id=a.getAttribute("href");if(id.length<2)return;
  var target=document.querySelector(id);if(!target)return;
  e.preventDefault();
  var y=target.getBoundingClientRect().top+window.scrollY-96;
  window.scrollTo({top:Math.max(0,y),behavior:"smooth"});
  history.replaceState(null,"",id);
});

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
        el.style.transitionDelay=Math.min(i*0.12,0.6)+"s";
    });
  });
})();
var io=("IntersectionObserver" in window&&!reduced)?new IntersectionObserver(function(entries){
  entries.forEach(function(en){
    if(en.isIntersecting){io.unobserve(en.target);revealNow(en.target);}
  });
},{threshold:.06,rootMargin:"0px 0px -4% 0px"}):null;
var revealPending=new Set();
function revealNow(el){
  revealPending.delete(el);
  if(el.classList.contains("in"))return;
  el.classList.add("in");
  var delay=parseFloat(el.style.transitionDelay||"0")*1000;
  setTimeout(function(){
    /* tira o reveal do caminho: hover/tilt voltam a ter transição própria,
       sem piscar nem pular (nada de transition:none permanente) */
    el.classList.remove("reveal","in","from-left","from-right","zoom","settled");
    el.style.transitionDelay="";
  },1400+delay);
}
function observeReveal(el){
  if(!io){el.classList.remove("reveal","from-left","from-right","zoom");return;}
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

/* ---------- hover rico: tilt 3D suave + brilho que segue o mouse ---------- */
if(!reduced&&matchMedia("(hover:hover)").matches){
  $$(".tilt,.diff,.info-card,.review-score,.review-form-wrap").forEach(function(card){
    var raf=0,tx=0,ty=0,cx=0,cy=0,inside=false;
    function tiltLoop(){
      cx+=(tx-cx)*.16;cy+=(ty-cy)*.16;
      if(Math.abs(tx-cx)>.01||Math.abs(ty-cy)>.01||inside){
        card.style.transform="perspective(950px) rotateY("+cx.toFixed(2)+"deg) rotateX("+cy.toFixed(2)+"deg) translateY("+(-7*Math.min(1,Math.abs(cx)+Math.abs(cy))).toFixed(1)+"px)";
        raf=requestAnimationFrame(tiltLoop);
      }else{raf=0;card.style.transform="";}
    }
    card.addEventListener("pointermove",function(e){
      var r=card.getBoundingClientRect();
      var px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
      card.style.setProperty("--mx",(px*100)+"%");
      card.style.setProperty("--my",(py*100)+"%");
      if(!card.classList.contains("tilt"))return;
      inside=true;tx=(px-.5)*8;ty=(.5-py)*8;
      if(!raf)raf=requestAnimationFrame(tiltLoop);
    });
    card.addEventListener("pointerleave",function(){
      inside=false;tx=0;ty=0;
      if(card.classList.contains("tilt")&&!raf)raf=requestAnimationFrame(tiltLoop);
    });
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
      fig.style.setProperty("--mx",((x+.5)*100)+"%");
      fig.style.setProperty("--my",((y+.5)*100)+"%");
      fig.style.transform="perspective(900px) rotateY("+(x*8).toFixed(2)+"deg) rotateX("+(-y*8).toFixed(2)+"deg) translateY(-6px)";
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
var RATING_LABELS=["","Ruim","Regular","Bom","Muito bom","Excelente"];
function paintRatingLabel(v){
  var el=$("#ratingLabel");if(!el)return;
  el.textContent=RATING_LABELS[v]||"";
  el.classList.remove("bump");void el.offsetWidth;el.classList.add("bump");
}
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
    paintRatingLabel(v);
  });
  b.addEventListener("mouseleave",function(){
    $$("button",ratingBox).forEach(function(x){x.classList.remove("preview");});
    paintRatingLabel(rating);
  });
  b.addEventListener("click",function(){
    rating=v;paintRating();paintRatingLabel(v);
    /* pulso de brilho saindo da estrela clicada */
    var pulse=document.createElement("span");pulse.className="star-pulse";b.appendChild(pulse);
    setTimeout(function(){if(pulse.parentNode)pulse.parentNode.removeChild(pulse);},750);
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
    btn.classList.add("sent");setTimeout(function(){btn.classList.remove("sent");},1600);
    var ok=$("#reviewSuccess");
    if(ok){ok.classList.remove("show");void ok.offsetWidth;ok.classList.add("show");
      setTimeout(function(){ok.classList.remove("show");},2200);}
    $$("button",ratingBox).forEach(function(x,i){
      x.classList.remove("pop");void x.offsetWidth;
      x.style.animationDelay=(i*70)+"ms";x.classList.add("pop");
    });
    if(scoreEl){scoreEl.classList.remove("bump");void scoreEl.offsetWidth;scoreEl.classList.add("bump");}
    fb.className="feedback ok";
    fb.textContent="Recebemos sua avaliação. Ela ficará pendente até a aprovação da equipe.";
    $("#reviewName").value="";rating=5;paintRating();paintRatingLabel(5);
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
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.32+Math.random()*.22,rot:.35,drop:true});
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
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.27,rot:0,baseZ:rz,baseX:.35});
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
    floaters.push({o:g,y:y,ph:Math.random()*6.28,sp:.3,rot:0,baseZ:rz,baseX:rx});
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
  var BASE_SPIN=reduced?0:.12; /* giro lento sozinha, tipo globo de mesa */
  var dragging=false,lastX=0,lastY=0,lastMoveT=0;
  var vel=new THREE.Vector2(0,BASE_SPIN); /* rad/s: x=vertical, y=horizontal */
  var _dq=new THREE.Quaternion(),_e=new THREE.Euler();
  function applySpin(radX,radY){
    _e.set(radX,radY,0,"YXZ");_dq.setFromEuler(_e);
    rig.quaternion.premultiply(_dq);
  }
  stage.addEventListener("pointerdown",function(e){
    dragging=true;
    lastX=e.clientX;lastY=e.clientY;lastMoveT=performance.now();
    vel.set(0,0);
    if(stage.setPointerCapture&&e.pointerId!==undefined){try{stage.setPointerCapture(e.pointerId);}catch(err){}}
  });
  stage.addEventListener("pointermove",function(e){
    if(!dragging)return;
    var now=performance.now(),dt=Math.max(8,now-lastMoveT)/1000;lastMoveT=now;
    var radY=(e.clientX-lastX)*.007,radX=(e.clientY-lastY)*.0055;
    lastX=e.clientX;lastY=e.clientY;
    applySpin(radX,radY);
    /* velocidade instantânea suavizada pra inércia sair natural */
    vel.x+=(radX/dt-vel.x)*.22;
    vel.y+=(radY/dt-vel.y)*.22;
    var sp=vel.length();if(sp>1.6)vel.multiplyScalar(1.6/sp);
  });
  function endDrag(){
    if(!dragging)return;
    dragging=false;
    var sp=vel.length();if(sp>1.6)vel.multiplyScalar(1.6/sp);
    /* solta e continua rodando, desacelerando aos poucos (ventilador) */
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


  var clock=new THREE.Clock();
  (function loop(){
    requestAnimationFrame(loop);
    if(document.hidden){clock.getDelta();return;}
    var dt=Math.min(clock.getDelta(),.1),t=clock.elapsedTime;
    if(!dragging){
      /* inércia de ventilador/globo: gira com a velocidade que soltou e
         desacelera devagar até o giro lento de base — sem voltar de
         repente pra posição original, sem salto, sem travar */
      applySpin(vel.x*dt,vel.y*dt);
      var decay=Math.exp(-.35*dt);
      vel.x*=decay;
      vel.y=BASE_SPIN+(vel.y-BASE_SPIN)*decay;
    }
    rig.position.y=Math.sin(t*.55)*.16;
    heroModel.rotation.z=heroModelBaseZ+(reduced?0:Math.sin(t*.42)*.025);
    floaters.forEach(function(f){
      f.o.position.y=f.y+Math.sin(t*f.sp+f.ph)*.17;
      if(f.baseZ!==undefined){
        /* ferragem: balanço suave no próprio ângulo, sem girar sem parar */
        f.o.rotation.z=f.baseZ+(reduced?0:Math.sin(t*f.sp*.7+f.ph)*.1);
        f.o.rotation.x=f.baseX+(reduced?0:Math.cos(t*f.sp*.6+f.ph)*.08);
      }else{
        f.o.rotation.y+=dt*.12*f.rot;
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


/* ---------- fundo vivo: partículas + ferragens boiando por seção ----------
   Cada seção ganha uma camada própria (atrás do conteúdo, sem clique),
   com conjunto diferente de peças pra página não se repetir. Pausa
   fora da tela (IntersectionObserver) e respeita reduced-motion. */
(function initLivingBg(){
  var mobile=innerWidth<=760;
  var sets={
    inicio:[["nut",54,"4%","16%",.20,-10,14],["drop",30,"90%","24%",.30,18,10],["ring",74,"84%","66%",.14,0,7],["bolt",20,"12%","74%",.18,12,11]],
    servicos:[["bolt",22,"3%","12%",.20,10,13],["nut",66,"92%","10%",.16,14,8],["drop red",26,"88%","82%",.26,16,11],["pipe",150,"-3%","88%",.15,-14,6],["ring",52,"46%","4%",.12,0,9]],
    diferenciais:[["nut",46,"6%","78%",.18,12,10],["wrench",40,"93%","18%",.16,-16,12],["drop",24,"50%","90%",.26,14,9],["bolt",18,"88%","76%",.18,-10,13]],
    galeria:[["ring",86,"-2%","8%",.13,0,6],["nut",40,"94%","44%",.18,16,11],["drop",28,"6%","58%",.28,-14,10],["pipe",170,"78%","92%",.14,10,6]],
    avaliacoes:[["drop red",30,"8%","14%",.26,18,10],["nut",58,"90%","76%",.17,-12,8],["bolt",20,"94%","16%",.18,8,13],["ring",60,"3%","82%",.13,0,7]],
    contato:[["pipe",190,"-4%","10%",.16,-12,6],["nut",50,"92%","20%",.19,14,10],["drop",26,"86%","84%",.28,16,11],["wrench",44,"5%","80%",.15,12,12]]
  };
  var layers=[];
  Object.keys(sets).forEach(function(id,idx){
    var sec=document.getElementById(id);if(!sec)return;
    var layer=document.createElement("div");
    layer.className="living-layer"+(idx%2?" alt":"");layer.setAttribute("aria-hidden","true");
    var dots=mobile?9:18;
    for(var i=0;i<dots;i++){
      var d=document.createElement("span");
      var size=(4+Math.random()*7).toFixed(1);
      d.className="bg-dot"+(Math.random()<.28?" red":"");
      d.style.width=size+"px";d.style.height=size+"px";
      d.style.left=(Math.random()*98)+"%";d.style.top=(58+Math.random()*42)+"%";
      d.style.setProperty("--dot-x",((Math.random()*44-22).toFixed(0))+"px");
      d.style.setProperty("--dot-a",(.45+Math.random()*.4).toFixed(2));
      d.style.animationDuration=(19+Math.random()*12).toFixed(1)+"s";
      d.style.animationDelay=(-Math.random()*30).toFixed(1)+"s";
      layer.appendChild(d);
    }
    sets[id].forEach(function(f,j){
      var w=document.createElement("span");
      w.className="floater"+(j>2?" hide-mobile":"")+(f[6]<8?" blur":"");
      w.style.left=f[2];w.style.top=f[3];
      w.style.setProperty("--fl-a",f[4]);
      w.style.setProperty("--depth",f[6]);
      var inner=document.createElement("span");
      inner.className="floater-inner fl-"+f[0];
      var h=f[0]==="bolt"?f[1]*2.6:(f[0]==="pipe"?f[1]*.24:(f[0]==="wrench"?f[1]*1.9:f[1]));
      inner.style.width=f[1]+"px";inner.style.height=h+"px";
      if(f[0]==="ring")inner.style.borderWidth=Math.max(7,f[1]*.16)+"px";
      inner.style.setProperty("--rot",f[5]+"deg");
      inner.style.animationDuration=(11+Math.random()*6).toFixed(1)+"s";
      inner.style.animationDelay=(-Math.random()*12).toFixed(1)+"s";
      w.appendChild(inner);layer.appendChild(w);
    });
    sec.insertBefore(layer,sec.firstChild);
    layers.push({sec:sec,layer:layer});
  });
  if(!layers.length||reduced)return;
  /* pausa fora da tela + parallax de scroll por seção */
  var visible={};
  if("IntersectionObserver" in window){
    var io=new IntersectionObserver(function(en){
      en.forEach(function(e){
        visible[e.target.id]=e.isIntersecting;
      });
    },{rootMargin:"120px"});
    layers.forEach(function(o){io.observe(o.sec);});
  }
  var ticking=false;
  function parallax(){
    ticking=false;
    layers.forEach(function(o){
      if(visible[o.sec.id]===false)return;
      var r=o.sec.getBoundingClientRect();
      if(r.bottom<0||r.top>innerHeight)return;
      var p=((r.top+r.height/2)-innerHeight/2)/innerHeight; /* -1..1 aprox */
      o.layer.style.setProperty("--psy",(-p).toFixed(3));
    });
  }
  addEventListener("scroll",function(){
    if(!ticking){ticking=true;requestAnimationFrame(parallax);}
  },{passive:true});
  parallax();
  /* parallax de mouse (só desktop, leve) */
  if(!mobile&&matchMedia("(pointer:fine)").matches){
    layers.forEach(function(o){
      o.sec.addEventListener("pointermove",function(e){
        var r=o.sec.getBoundingClientRect();
        o.layer.style.setProperty("--pmx",(((e.clientX-r.left)/r.width)-.5).toFixed(3));
        o.layer.style.setProperty("--pmy",(((e.clientY-r.top)/r.height)-.5).toFixed(3));
      },{passive:true});
    });
  }
})();


})();
