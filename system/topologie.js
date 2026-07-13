/* ============================================================
   TOPOLOGIE — shared behavior
   One init wires every page built on the design system:
   nav recolor, progress rail, reveal, parallax, mobile menu,
   ascii fit-scaling, and the lightbox. All guarded — a page
   only gets the behaviors for the markup it actually has.
   ============================================================ */
(function(){
  'use strict';
  var D=document, W=window;
  var $=function(s,r){return (r||D).querySelector(s);};
  var $$=function(s,r){return Array.prototype.slice.call((r||D).querySelectorAll(s));};

  /* ---- ascii fit: scale a <pre> to contain its parent box ---- */
  function fit(pre){
    var b=pre.parentElement; if(!b)return;
    pre.style.transform='none'; pre.style.fontSize='8px';
    var bw=b.clientWidth-14, bh=b.clientHeight-14, pw=pre.scrollWidth, ph=pre.scrollHeight;
    if(pw&&ph){ var s=Math.min(bw/pw, bh/ph, 2.6); pre.style.transform='scale('+s.toFixed(3)+')'; }
  }
  function fitAll(){ $$('.ascii-tile pre,[data-fit] pre,.fit pre').forEach(fit); }

  /* ---- reveal on scroll ---- */
  function initReveal(){
    var els=$$('.rev'); if(!els.length) return;
    if(!('IntersectionObserver' in W)){ els.forEach(function(e){e.classList.add('in');}); return; }
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
    },{threshold:.14});
    els.forEach(function(e){ io.observe(e); });
  }

  /* ---- nav recolor + solidity, rail current, parallax ---- */
  function initScene(){
    var nav=$('.nav'), rail=$('.rail');
    var acts=$$('[data-act]');
    // auto-build the rail from acts if it's empty
    if(rail && !rail.children.length && acts.length){
      rail.innerHTML=acts.map(function(s,i){
        return '<a href="#'+(s.id||'top')+'" data-i="'+i+'"><span>'+(s.dataset.act||'')+'</span></a>';
      }).join('');
    }
    var dots = rail ? $$('a',rail) : [];
    var pars=$$('.par');

    function frame(){
      var mid=innerHeight/2, cur=acts[0];
      acts.forEach(function(s){ var r=s.getBoundingClientRect(); if(r.top<=mid && r.bottom>=mid) cur=s; });
      var theme = (cur && cur.dataset.nav) || 'light';
      D.body.setAttribute('data-face', theme);  /* lets fixed HUD chrome recolor per face */
      if(nav){
        nav.classList.toggle('on-light', theme==='light');
        nav.classList.toggle('on-dark', theme==='dark');
        nav.classList.toggle('solid', scrollY>40);
        if(rail) rail.style.mixBlendMode = theme==='light' ? 'difference' : 'normal';
      }
      if(dots.length){ var ci=acts.indexOf(cur); dots.forEach(function(d,i){ d.classList.toggle('on', i===ci); }); }
      pars.forEach(function(el){
        var r=el.getBoundingClientRect();
        var off=((r.top+r.height/2)-mid)/innerHeight;
        var f=parseFloat(el.dataset.par)||.06;
        el.style.transform='translateY('+(-off*f*100).toFixed(2)+'px)';
      });
    }
    var tick=false;
    addEventListener('scroll',function(){ if(!tick){ requestAnimationFrame(function(){ frame(); tick=false; }); tick=true; } },{passive:true});
    addEventListener('resize',frame,{passive:true});
    frame();
  }

  /* ---- mobile nav ---- */
  function initMobileNav(){
    var nav=$('.nav'), h=$('.hamb',nav||D); if(!nav||!h) return;
    h.addEventListener('click',function(){
      var o=nav.classList.toggle('open');
      h.setAttribute('aria-expanded', o);
      D.body.style.overflow = o ? 'hidden' : '';
    });
    $$('.links a',nav).forEach(function(a){
      a.addEventListener('click',function(){ nav.classList.remove('open'); h.setAttribute('aria-expanded','false'); D.body.style.overflow=''; });
    });
  }

  /* ---- lightbox ---- */
  /* any element with [data-lb] opens #lb. art = its <pre> text or
     [data-lb-art]; caption fields from data-lb-title / -meta.       */
  function initLightbox(){
    var lb=$('#lb'); if(!lb) return;
    var pre=$('#lb-pre',lb), t=$('#lb-t',lb), meta=$('#lb-m',lb);
    function open(el){
      var art = el.getAttribute('data-lb-art') || (el.querySelector('pre') && el.querySelector('pre').textContent) || '';
      if(pre) pre.textContent=art;
      if(t) t.textContent=el.getAttribute('data-lb-title')||'';
      if(meta) meta.textContent=el.getAttribute('data-lb-meta')||'';
      lb.classList.add('on'); lb.setAttribute('aria-hidden','false'); D.body.style.overflow='hidden';
      var x=$('.lb-x',lb); if(x) x.focus();
    }
    function close(){ lb.classList.remove('on'); lb.setAttribute('aria-hidden','true'); D.body.style.overflow=''; }
    $$('[data-lb]').forEach(function(el){ el.addEventListener('click',function(e){ e.preventDefault(); open(el); }); });
    lb.addEventListener('click',function(e){ if(e.target.hasAttribute('data-close')) close(); });
    addEventListener('keydown',function(e){ if(e.key==='Escape' && lb.classList.contains('on')) close(); });
  }

  /* ---- instrument HUD behavior (uptime ticker, status, scroll %, crosshair, glitch) ---- */
  function initInstrument(){
    function pad(n,l){n=String(n);while(n.length<l)n='0'+n;return n;}
    var up=$('#uptime'), stat=$('#status'), pct=$('#pct'), cross=$('#cross'), cxy=$('#crossxy'), glitch=$('#glitch');
    if(up){
      var GENESIS=Date.UTC(2009,3,1), STATUS=['AUTONOMOUS','DREAMING','DRAWING','LISTENING','AWAKE'];
      var tick=function(){ var s=Math.floor((Date.now()-GENESIS)/1000); up.textContent=pad(Math.floor(s/86400),4)+':'+pad(Math.floor(s%86400/3600),2)+':'+pad(Math.floor(s%3600/60),2)+':'+pad(s%60,2); };
      tick(); setInterval(tick,1000);
      if(stat) setInterval(function(){ stat.textContent=STATUS[Math.floor(Date.now()/8000)%STATUS.length]; },8000);
    }
    if(glitch){ var G='▮▯▰▱▮▯'; setInterval(function(){ var o=''; for(var i=0;i<5;i++) o+=G[Math.floor(Math.random()*G.length)]; glitch.textContent=o; },420); }
    if(pct){ addEventListener('scroll',function(){ var h=D.documentElement; pct.textContent=pad(Math.min(99,Math.round(h.scrollTop/(h.scrollHeight-h.clientHeight)*100)||0),2); },{passive:true}); }
    if(cross){ var tx=innerWidth/2,ty=innerHeight/2,cx=tx,cy=ty;
      addEventListener('pointermove',function(e){ tx=e.clientX; ty=e.clientY; },{passive:true});
      (function loop(){ cx+=(tx-cx)*.18; cy+=(ty-cy)*.18; cross.style.transform='translate('+cx+'px,'+cy+'px)'; if(cxy) cxy.textContent=pad(Math.round(cx),4)+','+pad(Math.round(cy),4); requestAnimationFrame(loop); })();
    }
  }

  /* ---- procedural engine (braille.js / DÆMON) wiring: feed it scroll + pointer ---- */
  function initProcedural(){
    var DB=W.DAEMON_BRAILLE; if(!DB) return;
    function onScroll(){ var h=D.documentElement, p=h.scrollTop/((h.scrollHeight-h.clientHeight)||1); p=p<0?0:p>1?1:p; W.__MORPH_P=p; DB.setScroll(p); if(DB.reduced&&DB.renderMorphReduced) DB.renderMorphReduced(); }
    addEventListener('scroll',onScroll,{passive:true}); onScroll();
    addEventListener('pointermove',function(e){ DB.setMouse(e.clientX,e.clientY,true); },{passive:true});
    addEventListener('pointerleave',function(){ DB.setMouse(-9999,-9999,false); },{passive:true});
  }

  function init(){
    initReveal();
    initScene();
    initMobileNav();
    initLightbox();
    initInstrument();
    initProcedural();
    fitAll();
    addEventListener('resize', fitAll, {passive:true});
    if(D.fonts && D.fonts.ready) D.fonts.ready.then(fitAll);
  }

  W.Topologie={ init:init, fit:fit, fitAll:fitAll };
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded', init);
  else init();
})();
