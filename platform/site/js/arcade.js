/* ============================================================================
   TOPOLOGIE — THE BUILDING
   A walkable pixel museum + shop embedded in the daemon. Three rooms connected
   by doors, camera follows the curator:
     ATRIUM  — entrance hub. Doorways to the Museum and the Shop; framed windows
               into the Substrate, the Field and the Minds (deep-link out).
     MUSEUM  — a long panned hall. Real pieces from the collection hang framed;
               press E to read the actual ASCII at full fidelity.
     SHOP    — real Fourthwall products on plinths; press E to view & acquire.
   Monochrome (bone on void), one red spark. Real content opens in the site's
   own lightboxes (bridged via window.DAEMON_MUSEUM / window.DAEMON_SHOP).
   ========================================================================== */
(() => {
  'use strict';
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VIEW_W = 480, VIEW_H = 270;
  const Y_MIN = 178, Y_MAX = 214;          // walk band
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ── monochrome palette — bone over void, cool signal light, one red spark ──
  const PAL = {
    wallHi:'#3a3e45', wall:'#2f333a', wallLo:'#24272d', wallTop:'#20232a',
    floor:'#15171b', floor2:'#191c21', floorLine:'#0f1115',
    base:'#3a3e45', baseSh:'#191c20',
    wood:'#2a2d33', woodHi:'#3a3e45', woodDk:'#16181c',
    dark:'#0c0d10', screen:'#060708', mid:'#5a5e66', light:'#e9e7e0',
    fol:'#4a4e56', folHi:'#646973', folDk:'#2c2f35',
    skin:'#c4bfb2', skinSh:'#8a8578',
    hair:'#1a1c20', hairHi:'#2a2d33',
    coat:'#1c1e23', coatHi:'#2a2d33', coatLo:'#111316',
    metal:'#6a6e76', brass:'#7d7558', brassHi:'#9c916c',
    bone:'#e9e7e0', signal:'#cdd8ea',
    accent:'#E0341F', accentHi:'#F2603F', accentLo:'#9C2412'
  };
  const RAMP = ' .\u00b7:-=+*oxX#%@';

  class Arcade {
    constructor(cv){
      this.cv = cv; this.ctx = cv.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      this.av = { x:240, y:198, dir:1, moving:false, frame:0, fcount:0 };
      this.keys = { left:false, right:false, up:false, down:false };
      this.camX = 0;
      this.roomId = 'atrium';
      this.near = null; this._lastNear = undefined;
      this.typed = ''; this._typeTimer = null;
      this.active = false; this.onScreen = true;
      this.trans = null;                 // {t0,dur,phase,to,spawn}
      this.placardT = -9999; this.placardText = '';
      this.el = {
        root:    document.getElementById('arcade-cabinet'),
        section: document.getElementById('arcade'),
        title:   document.getElementById('arcade-title'),
        body:    document.getElementById('arcade-body'),
        hint:    document.getElementById('arcade-hint'),
        cta:     document.getElementById('arcade-cta'),
        full:    document.getElementById('arcade-full'),
        room:    document.getElementById('arcade-room'),
        placard: document.getElementById('arcade-placard')
      };
      this.rooms = this.buildRooms();
      this._loop = this._loop.bind(this);
      this._onKey = this._onKey.bind(this); this._onKeyUp = this._onKeyUp.bind(this);
      this.bindControls();
      // populate data-driven rooms when the daemon's real data arrives
      document.addEventListener('daemon:museum-ready', () => this.buildMuseum());
      document.addEventListener('daemon:shop-ready',   () => this.buildShop());
      this.buildMuseum(); this.buildShop();   // in case data already loaded
    }
    room(){ return this.rooms[this.roomId]; }

    /* ───────────────────────── rooms ───────────────────────── */
    buildRooms(){
      const rooms = {};
      // ATRIUM — hub. 480 wide (single screen). Two doorways + three framed windows.
      rooms.atrium = {
        id:'atrium', name:'THE ATRIUM', w:480, spawn:{x:240,y:200},
        hint:'A building run by machines. Walk with \u2190 \u2192 \u2191 \u2193 \u2014 two doorways lead deeper: the Museum and the Shop. Press E at anything that glows.',
        items:[
          { x:80,  kind:'exit', target:'#substrate', label:'THE IDEA \u00b7 SUBSTRATE', sub:'the lattice leans toward you', action:'enter the substrate \u2193' },
          { x:160, kind:'door', to:'museum', spawn:{x:80,y:200}, label:'\u2190 THE MACHINE MUSEUM', sub:'a hall of real works', action:'enter the museum \u2192', door:true },
          { x:258, kind:'exit', target:'#growth', label:'THE FIELD \u00b7 GROWTH', sub:'a living skin of thought', action:'enter the field \u2193' },
          { x:350, kind:'door', to:'shop', spawn:{x:80,y:200}, label:'THE SHOP \u2192', sub:'wear what a mind made', action:'enter the shop \u2192', door:true },
          { x:418, kind:'exit', target:'#minds', label:'THE MINDS', sub:'who dreams here', action:'meet the minds \u2193' }
        ],
        draw:(ctx,t,A)=>A.drawAtrium(ctx,t)
      };
      // MUSEUM — long hall, filled from real pieces in buildMuseum()
      rooms.museum = {
        id:'museum', name:'THE MACHINE MUSEUM', w:980, spawn:{x:80,y:200},
        hint:'The permanent collection \u2014 real works dreamed by digital minds. Walk the hall; press E at any piece to read it.',
        items:[], pieces:[],
        draw:(ctx,t,A)=>A.drawMuseum(ctx,t)
      };
      // SHOP — plinth hall, filled from real products in buildShop()
      rooms.shop = {
        id:'shop', name:'THE SHOP', w:900, spawn:{x:80,y:200},
        hint:'Live from the topologie storefront. Walk up to any piece and press E to view it \u2014 and acquire it.',
        items:[], products:[],
        draw:(ctx,t,A)=>A.drawShop(ctx,t)
      };
      return rooms;
    }

    buildMuseum(){
      const data = window.DAEMON_MUSEUM;
      const r = this.rooms.museum;
      const entry = { x:36, kind:'door', to:'atrium', spawn:{x:160,y:200}, label:'\u2190 EXIT \u00b7 to the atrium', sub:'', action:'leave the museum', door:true };
      if (!data || !data.items || !data.items.length){
        r.items = [entry]; r.pieces = []; r.w = 700; return;
      }
      const items = data.items;
      const x0 = 150, gap = 132;
      r.pieces = items.map((it, i) => ({
        x: x0 + i*gap, item: it,
        grid: this.miniGrid(it.art, 22, 14),
        maker: ((it.p.family || 'mind') + '').toUpperCase()
      }));
      const endX = x0 + items.length*gap + 30;
      r.w = endX + 150;
      const inter = [ entry ];
      r.pieces.forEach((pc, i) => inter.push({
        x: pc.x, kind:'piece', ref: pc.item.p.id, label: pc.item.title,
        sub:'rendered by ' + pc.maker, action:'open this piece', piece:pc, w:30
      }));
      inter.push({ x: endX, kind:'browse', target:'#collection', label:'BROWSE THE FULL GALLERY', sub:'open all works as a grid', action:'open the gallery \u2193', sign:true });
      inter.push({ x: endX + 70, kind:'door', to:'atrium', spawn:{x:160,y:200}, label:'EXIT \u2192 to the atrium', sub:'', action:'leave the museum', door:true });
      r.items = inter;
    }

    buildShop(){
      const data = window.DAEMON_SHOP;
      const r = this.rooms.shop;
      const entry = { x:36, kind:'door', to:'atrium', spawn:{x:350,y:200}, label:'\u2190 EXIT \u00b7 to the atrium', sub:'', action:'leave the shop', door:true };
      if (!data || !data.items || !data.items.length){
        r.items = [entry]; r.products = []; r.w = 700; return;
      }
      const items = data.items;
      const x0 = 160, gap = 150;
      r.products = items.map((p, i) => {
        const url = (p.images && p.images[0]) ? p.images[0].url : '';
        const o = { x: x0 + i*gap, p, img:null, price:this.priceOf(p) };
        if (url){ const im = new Image(); try{ im.crossOrigin = 'anonymous'; }catch(e){} im.onload = ()=>{ o.imgReady = true; }; im.src = url; o.img = im; }
        return o;
      });
      const endX = x0 + items.length*gap + 10;
      r.w = endX + 150;
      const inter = [ entry ];
      r.products.forEach((pr) => inter.push({
        x: pr.x, kind:'product', ref: pr.p.id, label: pr.p.name,
        sub: pr.price + (window.DAEMON_SHOP.source === 'mock' ? ' \u00b7 preview' : ' \u00b7 live'),
        action:'view & acquire', product:pr, w:30
      }));
      inter.push({ x: endX, kind:'browse', target:'#shop', label:'BROWSE THE FULL SHOP', sub:'open all products as a grid', action:'open the shop \u2193', sign:true });
      inter.push({ x: endX + 70, kind:'door', to:'atrium', spawn:{x:350,y:200}, label:'EXIT \u2192 to the atrium', sub:'', action:'leave the shop', door:true });
      r.items = inter;
      if (this.roomId === 'shop') this.renderHud();
    }
    priceOf(p){ const v = (p.variants||[])[0]; const u = v && v.unitPrice; return (u && u.value!=null) ? ('$' + (Number(u.value)%1?Number(u.value).toFixed(2):u.value)) : ''; }

    miniGrid(art, cols, rows){
      const lines = (art||'').split('\n'); const H = Math.max(1, lines.length);
      const g = new Float32Array(cols*rows);
      for (let r=0;r<rows;r++){
        const line = lines[Math.min(H-1, Math.floor(r/rows*H))] || ''; const L = line.length;
        for (let c=0;c<cols;c++){
          const ch = L ? (line[Math.floor(c/cols*L)] || ' ') : ' ';
          let b; const ri = RAMP.indexOf(ch);
          if (ch === ' ' || ch === '') b = 0; else if (ri >= 0) b = ri/(RAMP.length-1); else b = 0.6;
          g[r*cols+c] = b;
        }
      }
      return g;
    }

    /* ───────────────────────── lifecycle ───────────────────────── */
    start(){
      const root = this.el.root;
      root.addEventListener('keydown', this._onKey);
      root.addEventListener('keyup', this._onKeyUp);
      root.addEventListener('focus', () => { this.active = true; root.classList.add('is-live'); this.renderHud(); });
      root.addEventListener('blur',  () => { this.active = false; this.keys = {left:false,right:false,up:false,down:false}; root.classList.remove('is-live'); this.renderHud(); });
      // IntersectionObserver proved UNRELIABLE inside embedded/scaled frames (it reported
      // the canvas visible while it sat ~4000px off-screen), which kept the whole room
      // redrawing forever in the background — the real cause of the lock-ups/crash. Visibility
      // is now decided per-frame by a throttled getBoundingClientRect in isVisible(); the
      // observer is kept only as a soft hint.
      try { this.io = new IntersectionObserver((es) => { this._ioHint = es[0].isIntersecting; }, { rootMargin:'160px' }); this.io.observe(this.cv); } catch(e){}
      this.setRoomLabel();
      this.drawScene(performance.now());
      this.renderHud();
      this._raf = requestAnimationFrame(this._loop);
      if (REDUCED) this._fallback = setInterval(() => { const n=performance.now(); if (this.isVisible(n)) this.drawScene(n); }, 160);
    }

    bindControls(){
      const map = [['arcade-up','up'],['arcade-down','down'],['arcade-left','left'],['arcade-right','right']];
      map.forEach(([id,k]) => {
        const b = document.getElementById(id); if(!b) return;
        const on = (e)=>{ e.preventDefault(); this.activate(); this.keys[k]=true; };
        const off= (e)=>{ if(e) e.preventDefault(); this.keys[k]=false; };
        b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
        b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
      });
      const eBtn = document.getElementById('arcade-e');
      if (eBtn) eBtn.addEventListener('pointerdown', (e)=>{ e.preventDefault(); this.activate(); this.interact(); });
      if (this.el.cta) this.el.cta.addEventListener('click', () => { this.activate(); this.interact(); });
      if (this.el.full) this.el.full.addEventListener('click', () => this.toggleFull());
      const skip = document.getElementById('arcade-skip');
      if (skip) skip.addEventListener('click', () => this.browseOut('#collection'));
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.el.section.classList.contains('is-full')) this.toggleFull(false); });
      this.cv.addEventListener('pointerdown', () => this.activate());
    }
    activate(){ if(!this.active){ try{ this.el.root.focus(); }catch(e){} } }
    toggleFull(force){
      const sec = this.el.section, on = force===undefined ? !sec.classList.contains('is-full') : force;
      sec.classList.toggle('is-full', on);
      document.body.classList.toggle('arcade-locked', on);
      if (this.el.full) this.el.full.setAttribute('aria-pressed', String(on));
      if (on) this.activate();
    }
    browseOut(sel){
      this.el.root.blur();
      const t = document.querySelector(sel); if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto':'smooth', block:'start' });
      if (this.el.section.classList.contains('is-full')) this.toggleFull(false);
    }

    /* ───────────────────────── input ───────────────────────── */
    _onKey(e){
      const k = e.key;
      if (k==='ArrowLeft'||k==='a'||k==='A'){ this.keys.left=true; e.preventDefault(); }
      else if (k==='ArrowRight'||k==='d'||k==='D'){ this.keys.right=true; e.preventDefault(); }
      else if (k==='ArrowUp'||k==='w'||k==='W'){ this.keys.up=true; e.preventDefault(); }
      else if (k==='ArrowDown'||k==='s'||k==='S'){ this.keys.down=true; e.preventDefault(); }
      else if (k==='e'||k==='E'||k===' '||k==='Enter'){ this.interact(); e.preventDefault(); }
      else if (k==='Escape'){ this.el.root.blur(); }
    }
    _onKeyUp(e){
      const k = e.key;
      if (k==='ArrowLeft'||k==='a'||k==='A') this.keys.left=false;
      else if (k==='ArrowRight'||k==='d'||k==='D') this.keys.right=false;
      else if (k==='ArrowUp'||k==='w'||k==='W') this.keys.up=false;
      else if (k==='ArrowDown'||k==='s'||k==='S') this.keys.down=false;
    }

    nearest(){
      let best=null, bd=Infinity;
      for (const it of this.room().items){ const d = Math.abs(this.av.x - it.x); const range = (it.w||26); if (d < range && d < bd){ bd = d; best = it; } }
      return best;
    }
    interact(){
      if (this.trans) return;
      const it = this.near;
      if (!it) return;
      if (it.kind === 'door'){ this.go(it.to, it.spawn); return; }
      if (it.kind === 'exit' || it.kind === 'browse'){ this.browseOut(it.target); return; }
      if (it.kind === 'piece'){ if (window.DAEMON_MUSEUM) { window.DAEMON_MUSEUM.open(it.ref); this.crtify(); } return; }
      if (it.kind === 'product'){ if (window.DAEMON_SHOP) { window.DAEMON_SHOP.open(it.ref); this.crtify(); } return; }
    }
    crtify(){
      setTimeout(() => {
        const lb = document.querySelector('.lightbox.open'); if (!lb) return;
        lb.classList.add('lightbox--crt');
        if (!lb.__crtObs){ lb.__crtObs = new MutationObserver(() => { if (!lb.classList.contains('open')) lb.classList.remove('lightbox--crt'); }); lb.__crtObs.observe(lb, { attributes:true, attributeFilter:['class'] }); }
      }, 24);
    }

    /* ───────────────────────── room transition (iris) ───────────────────────── */
    go(to, spawn){
      if (this.trans || !this.rooms[to]) return;
      this.keys = {left:false,right:false,up:false,down:false};
      this.trans = { t0: performance.now(), dur: REDUCED ? 1 : 460, phase:'out', to, spawn: spawn || this.rooms[to].spawn, swapped:false };
    }
    setRoomLabel(){ if (this.el.room) this.el.room.textContent = this.room().name; }
    showPlacard(){
      this.placardT = performance.now(); this.placardText = this.room().name;
      const p = this.el.placard; if (!p) return;
      p.textContent = this.room().name; p.classList.add('show');
      clearTimeout(this._placardTimer); this._placardTimer = setTimeout(()=>p.classList.remove('show'), 1500);
    }

    /* ───────────────────────── main loop ───────────────────────── */
    isVisible(now){
      // throttle the layout read to ~4×/sec and cache it — reliable where IntersectionObserver isn't
      if (now - (this._visT||0) > 240){
        this._visT = now;
        const r = this.cv.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight || 800;
        this._vis = r.width > 0 && r.bottom > -40 && r.top < vh + 40;
      }
      return this._vis;
    }
    _loop(now){
      this._raf = requestAnimationFrame(this._loop);
      // frame-rate cap (~43fps): a walking sim doesn't need 120fps, and fewer frames = far less GC churn
      if (now - (this._lastFrame||0) < 23) return;
      if (!this.isVisible(now)) { this._lastFrame = now; return; }   // idle COMPLETELY when off-screen
      this._lastFrame = now;
      this.update(now); this.drawScene(now);
    }
    update(now){
      // transition handling
      if (this.trans){
        const e = (now - this.trans.t0) / this.trans.dur;
        if (this.trans.phase === 'out' && e >= 1){
          this.roomId = this.trans.to;
          const sp = this.trans.spawn; this.av.x = sp.x; this.av.y = sp.y; this.av.moving = false;
          this.camX = clamp(this.av.x - VIEW_W/2, 0, Math.max(0, this.room().w - VIEW_W));
          this.trans.phase = 'in'; this.trans.t0 = now;
          this.setRoomLabel(); this.showPlacard(); this.near = null; this._lastNear = undefined; this.renderHud();
        } else if (this.trans.phase === 'in' && e >= 1){
          this.trans = null;
        }
        return; // freeze avatar during the wipe
      }
      const a = this.av; let mv=false;
      const dt = Math.min(50, now - (this._mvLast||now)); this._mvLast = now;
      const sp = 1.5 * (dt/16.67);   // time-scaled so walking speed is constant under the frame cap
      if (this.keys.left){ a.x-=sp; a.dir=-1; mv=true; }
      if (this.keys.right){ a.x+=sp; a.dir=1; mv=true; }
      if (this.keys.up){ a.y-=sp*0.66; mv=true; }
      if (this.keys.down){ a.y+=sp*0.66; mv=true; }
      const rw = this.room().w;
      a.x = clamp(a.x, 22, rw-22); a.y = clamp(a.y, Y_MIN, Y_MAX);
      a.moving = mv;
      if (mv){ a.fcount++; if (a.fcount%7===0) a.frame=(a.frame+1)%4; } else a.frame=0;
      // camera
      this.camX += (clamp(a.x - VIEW_W/2, 0, Math.max(0, rw - VIEW_W)) - this.camX) * 0.16;
      if (Math.abs(this.camX) < 0.4) this.camX = Math.max(0, this.camX);
      // proximity
      const n = this.nearest();
      if (n !== this.near){ this.near = n; this.renderHud(); if (n && n.sub){ this.typeOut(n.sub); } else this.typed=''; }
    }

    typeOut(txt){
      clearInterval(this._typeTimer); this._full = txt; let i=0; this.typed='';
      this._typeTimer = setInterval(()=>{ i+=2; this.typed=this._full.slice(0,i); this.renderHud(); if(i>=this._full.length) clearInterval(this._typeTimer); }, 22);
    }
    renderHud(){
      const e = this.el, it = this.near;
      let title, body, hint, cta='';
      if (!this.active){ title = this.room().name; body = 'Click here to take the controls.'; hint = 'click to play'; }
      else if (it){ title = it.label; body = this.typed || it.sub || ''; hint = it.kind==='door'||it.kind==='exit'||it.kind==='browse' ? '[E / \u21b5] '+it.action : '[E] '+it.action; cta = it.action; }
      else { title = this.room().name; body = this.room().hint; hint = '\u2190 \u2192 \u2191 \u2193 move'; }
      if (e.title && e.title.textContent !== title) e.title.textContent = title;
      if (e.body) e.body.textContent = body;
      if (e.hint) e.hint.textContent = hint;
      if (e.cta){ if (cta){ e.cta.textContent = cta; e.cta.hidden = false; } else e.cta.hidden = true; }
    }

    /* ───────────────────────── render ───────────────────────── */
    drawScene(now){
      const ctx = this.ctx; if (!ctx) return;
      const t = now*0.001;
      ctx.clearRect(0,0,VIEW_W,VIEW_H);
      ctx.fillStyle = PAL.dark; ctx.fillRect(0,0,VIEW_W,VIEW_H);
      ctx.save(); ctx.translate(-Math.round(this.camX), 0);
      this.room().draw(ctx, t, this);
      this.drawAvatar(t);
      if (!this.trans && this.near && (this.near.kind==='door'||this.near.kind==='exit'||this.near.kind==='browse'||this.near.kind==='piece'||this.near.kind==='product')) this.drawPrompt(this.av.x, this.av.y-12, t);
      ctx.restore();
      this.drawVignette(ctx);
      if (this.trans) this.drawTransition(ctx, now);
    }
    drawVignette(ctx){
      if(!this._vig){ const g=ctx.createRadialGradient(VIEW_W/2,128,72,VIEW_W/2,135,258); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,0.42)'); this._vig=g; }
      ctx.fillStyle=this._vig; ctx.fillRect(0,0,VIEW_W,VIEW_H);
    }
    drawTransition(ctx, now){
      const tr = this.trans; const e = clamp((now - tr.t0)/tr.dur, 0, 1);
      const cx = this.av.x - this.camX, cy = this.av.y - 12;
      const maxR = 360;
      const r = tr.phase==='out' ? maxR*(1-e) : maxR*e;
      ctx.fillStyle = '#06070a';
      ctx.beginPath(); ctx.rect(0,0,VIEW_W,VIEW_H); ctx.arc(cx,cy,Math.max(0,r),0,Math.PI*2,true); ctx.fill('evenodd');
    }

    /* ── shared pixel helpers ── */
    px(x,y,w,h,c){ const ctx=this.ctx; ctx.fillStyle=c; ctx.fillRect(x|0,y|0,Math.max(1,w|0),Math.max(1,h|0)); }
    /* ── static room background, pre-rendered ONCE per room to an offscreen canvas ──
       Perf-critical: the wall/floor/lamps/resting-spotlights used to be re-drawn (and their
       gradients re-allocated) every frame across the full room width (up to ~3800px), churning
       ~50 gradients/frame and stalling GC. Now baked once and the visible slice is blitted. */
    lampPositions(r){
      if (r.id==='atrium') return [110,240,370];
      const step = r.id==='shop' ? 170 : 180, out=[]; for (let x=90;x<r.w;x+=step) out.push(x); return out;
    }
    coldSpots(r){
      if (r.id==='atrium') return [80,258,418];
      if (r.id==='museum') return (r.pieces||[]).map(p=>p.x);
      if (r.id==='shop') return (r.products||[]).map(p=>p.x);
      return [];
    }
    buildBg(){
      const r=this.room(), w=Math.max(VIEW_W, r.w|0);
      let c=this._bgCanvas; if(!c){ c=this._bgCanvas=document.createElement('canvas'); }
      if(c.width!==w||c.height!==VIEW_H){ c.width=w; c.height=VIEW_H; }
      const real=this.ctx; this.ctx=c.getContext('2d'); this.ctx.imageSmoothingEnabled=false;
      this.ctx.clearRect(0,0,w,VIEW_H);
      this.wallFloor(w, this.lampPositions(r));
      this.coldSpots(r).forEach(cx=>this.spotlight(cx,false));   // bake the resting spotlights
      this.ctx=real;
      this.bg=c; this.bgRoom=r.id; this.bgW=w;
    }
    blitBg(){
      const r=this.room();
      if(this.bgRoom!==r.id || this.bgW!==Math.max(VIEW_W,r.w|0) || !this.bg) this.buildBg();
      const sx=Math.max(0, Math.round(this.camX)), sw=Math.min(VIEW_W, this.bg.width - sx);
      if(sw>0) this.ctx.drawImage(this.bg, sx,0, sw,VIEW_H, sx,0, sw,VIEW_H);
    }
    invalidateBg(){ this.bgRoom=null; }
    wallFloor(w, lampsAt){
      const P=PAL, ctx=this.ctx;
      ctx.fillStyle=P.dark; ctx.fillRect(0,0,w,VIEW_H);
      const wT=26,wB=150;
      const wg=ctx.createLinearGradient(0,wT,0,wB); wg.addColorStop(0,P.wallHi); wg.addColorStop(1,P.wallLo);
      ctx.fillStyle=wg; ctx.fillRect(0,wT,w,wB-wT);
      this.px(0,wT+10,w,1,P.woodHi); this.px(0,wT+11,w,2,P.wood); this.px(0,wT+13,w,1,P.woodDk);
      this.px(0,wB-6,w,6,P.base); this.px(0,wB-6,w,1,'#454952'); this.px(0,wB-1,w,1,P.baseSh);
      this.px(0,wB,w,VIEW_H-wB,P.floor);
      let bi=0;
      for(let y=wB;y<254;y+=13){ this.px(0,y,w,12,(bi%2?P.floor2:P.floor)); this.px(0,y,w,1,'rgba(233,231,224,0.04)'); this.px(0,y+12,w,1,'rgba(0,0,0,0.22)'); ctx.fillStyle='rgba(0,0,0,0.14)'; const off=(bi%2)*24; for(let x=off;x<w;x+=48) ctx.fillRect(x,y,1,12); bi++; }
      for(let i=0;i<6;i++){ ctx.fillStyle='rgba(0,0,0,'+(0.18-i*0.028)+')'; ctx.fillRect(0,wB+i,w,1); }
      (lampsAt||[]).forEach(cx=>this.drawLamp(cx, performance.now()*0.001));
    }
    drawLamp(cx,t){
      const P=PAL, ctx=this.ctx, fy=202;
      const g=ctx.createRadialGradient(cx,fy,3,cx,fy,72); g.addColorStop(0,'rgba(205,216,234,0.12)'); g.addColorStop(1,'rgba(205,216,234,0)');
      ctx.fillStyle=g; ctx.fillRect(cx-74,150,148,104);
      this.px(cx-1,18,2,9,'#2a2d33'); this.px(cx-4,25,8,2,P.dark); this.px(cx-7,27,14,3,P.dark); this.px(cx-6,27,12,1,'#2a2d33');
      this.px(cx-2,30,4,2,P.light); this.px(cx-1,32,2,1,'#fff');
    }
    screenGlow(cx,cy,r,color){ const g=this.ctx.createRadialGradient(cx,cy,1,cx,cy,r); g.addColorStop(0,color); g.addColorStop(1,'rgba(0,0,0,0)'); this.ctx.fillStyle=g; this.ctx.fillRect(cx-r,cy-r,r*2,r*2); }
    bezel(x,y,w,h){ const P=PAL;
      this.px(x-4,y-4,w+8,h+9,'#2a2d33'); this.px(x-4,y-4,w+8,1,'#3a3e45'); this.px(x-4,y+h+4,w+8,1,'#15171b');
      this.px(x-2,y-2,w+4,h+4,P.dark); this.px(x,y,w,h,P.screen); this.px(x+w+1,y+h+2,2,2,P.signal);
    }
    crtGlass(x,y,w,h){ const ctx=this.ctx; ctx.fillStyle='rgba(233,231,224,0.05)'; ctx.beginPath(); ctx.moveTo(x+1,y+1); ctx.lineTo(x+w*0.45,y+1); ctx.lineTo(x+1,y+h*0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle='rgba(0,0,0,0.20)'; ctx.fillRect(x,y,1,1); ctx.fillRect(x+w-1,y,1,1); ctx.fillRect(x,y+h-1,1,1); ctx.fillRect(x+w-1,y+h-1,1,1); }
    plant(x,fy){ const P=PAL;
      this.ctx.fillStyle='rgba(0,0,0,0.24)'; this.ctx.fillRect(x-7,fy-1,18,3);
      this.px(x-6,fy-9,15,2,'#33373d'); this.px(x-5,fy-7,13,7,'#2a2d33'); this.px(x+6,fy-7,2,7,'#1f2127'); this.px(x-5,fy-7,1,7,'#454952'); this.px(x-4,fy-8,11,1,'#16181c');
      this.leaf(x-4,fy-22,-1); this.leaf(x+4,fy-24,1); this.leaf(x,fy-29,0);
    }
    leaf(x,y,dir){ const P=PAL; this.px(x,y+6,1,8,P.folDk); const ws=[2,4,6,6,4,2];
      for(let i=0;i<6;i++){ const wd=ws[i]; this.px(Math.round(x-wd/2+dir*2),y+i*2,wd,2,(i<2?P.folHi:(i<4?P.fol:P.folDk))); } this.px(x+dir*2,y,1,11,P.folHi); }
    spotlight(cx, on){ const ctx=this.ctx; const g=ctx.createLinearGradient(cx,30,cx,150); g.addColorStop(0, on?'rgba(205,216,234,0.16)':'rgba(205,216,234,0.05)'); g.addColorStop(1,'rgba(205,216,234,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(cx-5,30); ctx.lineTo(cx+5,30); ctx.lineTo(cx+34,150); ctx.lineTo(cx-34,150); ctx.closePath(); ctx.fill(); }

    /* ── ATRIUM art ── */
    drawAtrium(ctx,t){
      const P=PAL;
      this.blitBg();
      this.drawIdeaMonitor(t, this.near && this.near.target==='#substrate');
      this.drawFieldScreen(t, this.near && this.near.target==='#growth');
      this.drawPortrait(this.near && this.near.target==='#minds');
      this.drawDoorway(160, 'MUSEUM', this.near && this.near.to==='museum');
      this.drawDoorway(350, 'SHOP', this.near && this.near.to==='shop');
      this.plant(40,150); this.plant(300,150);
      this.drawDesk(240);
    }
    drawDoorway(cx, label, hot){
      const P=PAL, ctx=this.ctx, w=56, top=42, h=108;
      const x=cx-w/2, y=top, b=y+h;
      // frame
      this.px(x-5,y-6,w+10,h+6,P.wood); this.px(x-5,y-6,w+10,2,P.woodHi); this.px(x-5,y-6,2,h+6,P.woodHi); this.px(x+w+3,y-6,2,h+6,P.woodDk);
      // opening — dark with a soft inner glow
      this.px(x,y,w,b-y,'#050507');
      const g=ctx.createLinearGradient(0,y,0,b); g.addColorStop(0, hot?'rgba(205,216,234,0.22)':'rgba(205,216,234,0.08)'); g.addColorStop(0.6,'rgba(205,216,234,0.02)'); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g; ctx.fillRect(x,y,w,b-y);
      // perspective floor inside
      this.px(x+6,b-22,w-12,22,'#0a0b0e'); this.px(x+14,b-14,w-28,14,'#101216');
      // threshold light pooling out
      if (hot){ const gg=ctx.createRadialGradient(cx,b,2,cx,b,40); gg.addColorStop(0,'rgba(205,216,234,0.16)'); gg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=gg; ctx.fillRect(cx-40,b-30,80,46); }
      // lintel sign plate
      this.px(x-6,y-16,w+12,11,P.dark); this.px(x-6,y-16,w+12,1, hot?P.signal:'#3a3e45');
      ctx.fillStyle = hot?P.bone:P.mid; ctx.font='7px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(label, cx, y-10); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
      // little down/forward chevron
      this.px(cx-2,b-30,4,2,hot?P.signal:P.mid); this.px(cx-1,b-28,2,2,hot?P.signal:P.mid);
    }
    drawDesk(cx){
      const P=PAL, x=cx-30, y=210, w=60, h=30;
      this.px(x,y-3,w+2,4,'#33373d'); this.px(x,y-3,w+2,1,P.woodHi);
      this.px(x,y,w,h,P.wood); this.px(x,y,w,2,P.woodHi); this.px(x+w-2,y,2,h,P.woodDk);
      this.px(x+4,y+5,w-8,h-9,P.woodDk); this.px(x+4,y+5,w-8,1,'#1e2025');
      // little terminal on the desk
      this.px(x+8,y-15,20,12,P.dark); this.px(x+10,y-13,16,7,P.screen); this.px(x+11,y-12,3,1,P.signal); this.px(x+11,y-10,7,1,'rgba(233,231,224,0.4)');
      this.px(x+34,y-7,18,6,P.bone); this.px(x+34,y-7,18,1,'rgba(255,255,255,0.18)');
    }

    drawIdeaMonitor(t, hot){
      const P=PAL, x=51,y=54,w=58,h=44, ctx=this.ctx;
      if(hot) this.spotlight(80, true);
      this.screenGlow(x+w/2,y+h/2,48,'rgba(205,216,234,0.07)'); this.bezel(x,y,w,h);
      const ax=this.av.x, ay=this.av.y;
      const wx=clamp(x+w*0.5+(ax-80)*0.5, x+3, x+w-3); const wy=y+h*0.5+(ay-195)*0.3;
      ctx.strokeStyle='rgba(233,231,224,0.5)'; ctx.lineWidth=1; const R=40,K=0.7;
      const warp=(px,py)=>{ const dx=wx-px,dy=wy-py,d=Math.hypot(dx,dy),f=1/(1+(d/R)*(d/R)); return [px+dx*K*f,py+dy*K*f]; };
      for(let gx=x+4;gx<=x+w-2;gx+=7){ ctx.beginPath(); for(let gy=y+2;gy<=y+h-2;gy+=3){ const p=warp(gx+0.5,gy+0.5); gy===y+2?ctx.moveTo(p[0],p[1]):ctx.lineTo(p[0],p[1]); } ctx.stroke(); }
      for(let gy=y+4;gy<=y+h-2;gy+=7){ ctx.beginPath(); for(let gx=x+2;gx<=x+w-2;gx+=3){ const p=warp(gx+0.5,gy+0.5); gx===x+2?ctx.moveTo(p[0],p[1]):ctx.lineTo(p[0],p[1]); } ctx.stroke(); }
      this.px((wx|0)-1,(wy|0)-1,3,3,P.signal); this.crtGlass(x,y,w,h);
      this.px(x-6,y+h+8,w+12,3,P.wood); this.px(x-6,y+h+8,w+12,1,P.woodHi);
    }
    drawFieldScreen(t, hot){
      const P=PAL, x=214,y=34,w=88,h=54;
      if(hot) this.spotlight(258, true);
      this.screenGlow(x+w/2,y+h/2,62,'rgba(205,216,234,0.08)'); this.bezel(x,y,w,h);
      const ramp=['#060708','#1b1e23','#3a3e45','#5a5e66','#9a9da0','#e9e7e0']; const ax=this.av.x, ay=this.av.y, bl=2;
      for(let yy=0;yy<h;yy+=bl){ for(let xx=0;xx<w;xx+=bl){
        const nx=(xx/w)*2-1, ny=(yy/h)*2-1;
        let p=Math.sin(nx*3+t*0.8)+Math.sin(ny*3.4-t*0.6)+Math.sin((nx+ny)*2.3+t*0.4)+Math.sin(Math.hypot(nx,ny)*5-t); p=(p/4+1)/2;
        const em=(Math.sin(t*0.22)+1)/2; const d=this.headField(nx*0.9,ny); const inside=Math.max(0,Math.min(1,0.5-d*2.2));
        let v=p*(1-0.78*em)+inside*em; const dr=Math.hypot((x+xx-(x+w*0.5))-(ax-258)*0.4,(y+yy-(y+h*0.5))-(ay-195)*0.3); v+=0.16*Math.sin(dr*0.5-t*4);
        v=Math.max(0,Math.min(1,v)); this.px(x+xx,y+yy,bl,bl,ramp[Math.round(v*5)]);
      } }
      const sy=y+((Math.floor(t*22))%h); this.px(x,sy,w,1,'rgba(205,216,234,0.07)'); this.crtGlass(x,y,w,h);
      this.px(x+w/2-10,y+h+6,20,3,P.wood); this.px(x+w/2-10,y+h+6,20,1,P.woodHi);
    }
    drawPortrait(hot){
      const P=PAL, x=392,y=48,w=52,h=58;
      if(hot) this.spotlight(418, true);
      this.px(x-4,y-4,w+8,h+8,P.wood); this.px(x-4,y-4,w+8,1,P.woodHi); this.px(x-4,y+h+3,w+8,1,P.woodDk);
      this.px(x-2,y-2,w+4,h+4,P.dark); this.px(x,y,w,h,P.screen);
      const d=Math.abs(this.av.x-418); const dev=Math.max(0.22,1-d/64);
      const S=3, cx=w*0.5, cy=h*0.46, R=Math.min(w,h)*0.46;
      for(let yy=S;yy<h-2;yy+=S){ for(let xx=S;xx<w-2;xx+=S){
        const nx=(xx-cx)/R, ny=(yy-cy)/R; const dd=this.headField(nx*0.96,ny); const inside=Math.max(0,Math.min(1,0.5-dd*2.3));
        if(inside<=0.05) continue; const sh=Math.max(0,Math.min(1,0.55-(nx+ny)*0.32)); const lum=inside*(1-0.6*sh)*dev; const sz=Math.round(lum*S+0.2);
        if(sz<1) continue; this.px(x+xx,y+yy,sz,sz,P.bone);
      } }
      this.px(x+w/2-9,y+h+6,18,4,P.metal); this.px(x+w/2-9,y+h+6,18,1,'#8b8f97');
    }
    headField(x,y){
      const e=(px,py,rx,ry)=>Math.hypot(px/rx,py/ry)-1;
      const sk=e(x,y+0.30,0.52,0.60), jw=e(x-0.05,y-0.34,0.46,0.46);
      const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*0.25;};
      let d=smin(sk,jw,0.5); const no=e(x-0.52,y-0.02,0.17,0.13); d=smin(d,no,0.18); return d;
    }

    /* ── MUSEUM art ── */
    drawMuseum(ctx,t){
      const P=PAL, r=this.rooms.museum;
      this.blitBg();
      // entrance arch on the left
      this.drawArch(36, this.near && this.near.x===36);
      if (!r.pieces.length){
        ctx.fillStyle=P.mid; ctx.font='9px "Press Start 2P", monospace'; ctx.textAlign='center';
        ctx.fillText('resolving the collection', 360, 96); ctx.textAlign='left';
      }
      r.pieces.forEach(pc => this.drawFrame(pc, this.near && this.near.piece===pc, t));
      // browse lectern + exit arch at the end
      const br = r.items.find(i=>i.kind==='browse'); if (br) this.drawSign(br.x, 'BROWSE ALL', this.near===br);
      const ex = r.items.filter(i=>i.kind==='door'&&i.x>200)[0]; if (ex) this.drawArch(ex.x, this.near===ex, true);
    }
    drawArch(cx, hot, right){
      const P=PAL, ctx=this.ctx, w=58, top=40, h=110, x=cx-w/2, y=top, b=y+h;
      this.px(x-5,y-6,w+10,h+6,P.wood); this.px(x-5,y-6,w+10,2,P.woodHi); this.px(x-5,y-6,2,h+6,P.woodHi); this.px(x+w+3,y-6,2,h+6,P.woodDk);
      this.px(x,y,w,b-y,'#050507');
      const g=ctx.createLinearGradient(0,y,0,b); g.addColorStop(0, hot?'rgba(205,216,234,0.22)':'rgba(205,216,234,0.07)'); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g; ctx.fillRect(x,y,w,b-y);
      this.px(x+10,b-20,w-20,20,'#0a0b0e');
      this.px(x-6,y-16,w+12,11,P.dark); this.px(x-6,y-16,w+12,1,hot?P.signal:'#3a3e45');
      ctx.fillStyle=hot?P.bone:P.mid; ctx.font='7px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('EXIT', cx, y-10); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    }
    drawFrame(pc, hot, t){
      const P=PAL, ctx=this.ctx;
      const fw=70, fh=50, x=pc.x-fw/2, y=54;
      if(hot) this.spotlight(pc.x, true);
      // frame
      this.px(x-5,y-5,fw+10,fh+10, hot?P.brassHi:P.brass); this.px(x-5,y-5,fw+10,1,'#b3a87e'); this.px(x-5,y+fh+4,fw+10,1,'#4e4733');
      this.px(x-2,y-2,fw+4,fh+4,'#0a0b0e'); this.px(x,y,fw,fh,'#070809');
      // mini render of the real piece
      const cols=22, rows=14, cw=fw/cols, ch=fh/rows, g=pc.grid;
      for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){ const b=g[r*cols+c]; if(b<=0.02) continue;
        ctx.fillStyle='rgba(233,231,224,'+(0.18+b*0.8).toFixed(3)+')'; ctx.fillRect((x+c*cw)|0,(y+r*ch)|0,Math.ceil(cw),Math.ceil(ch)); }
      // glass sheen
      ctx.fillStyle='rgba(205,216,234,0.05)'; ctx.beginPath(); ctx.moveTo(x+1,y+1); ctx.lineTo(x+fw*0.4,y+1); ctx.lineTo(x+1,y+fh*0.5); ctx.closePath(); ctx.fill();
      // brass title plate
      const py=y+fh+8; this.px(x+6,py,fw-12,9,P.dark); this.px(x+6,py,fw-12,1, hot?P.signal:'#3a3e45');
      ctx.fillStyle=hot?P.bone:P.mid; ctx.font='5px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(pc.maker, pc.x, py+5); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    }
    drawSign(cx, label, hot){
      const P=PAL, ctx=this.ctx, y=150;
      // a small lectern on the floor
      this.px(cx-12,y+28,24,4,P.wood); this.px(cx-3,y+10,6,20,P.woodDk); this.px(cx-14,y+4,28,8, hot?P.brassHi:P.brass); this.px(cx-14,y+4,28,1,'#b3a87e');
      ctx.fillStyle=hot?P.bone:P.mid; ctx.font='6px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('▤', cx, y+8); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
      // floating label plate above
      this.px(cx-30,y-16,60,12,P.dark); this.px(cx-30,y-16,60,1,hot?P.signal:'#3a3e45');
      ctx.fillStyle=hot?P.bone:P.mid; ctx.font='5px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(label, cx, y-10); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    }

    /* ── SHOP art ── */
    drawShop(ctx,t){
      const P=PAL, r=this.rooms.shop;
      this.blitBg();
      this.drawArch(36, this.near && this.near.x===36);
      if (!r.products.length){ ctx.fillStyle=P.mid; ctx.font='9px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.fillText('opening the storefront', 360, 96); ctx.textAlign='left'; }
      r.products.forEach(pr => this.drawPlinth(pr, this.near && this.near.product===pr, t));
      const br = r.items.find(i=>i.kind==='browse'); if (br) this.drawSign(br.x, 'BROWSE ALL', this.near===br);
      const ex = r.items.filter(i=>i.kind==='door'&&i.x>200)[0]; if (ex) this.drawArch(ex.x, this.near===ex);
    }
    drawPlinth(pr, hot, t){
      const P=PAL, ctx=this.ctx, cx=pr.x;
      if(hot) this.spotlight(cx, true);
      // glass vitrine case
      const cw=58, chh=66, vx=cx-cw/2, vy=70;
      // plinth base
      this.px(cx-26,150,52,4,P.woodDk); this.px(cx-22,138,44,14,P.wood); this.px(cx-22,138,44,1,P.woodHi); this.px(cx-22,150,44,2,'rgba(0,0,0,0.3)');
      // case
      this.px(vx-2,vy-2,cw+4,chh+4,'#1a1c20'); this.px(vx,vy,cw,chh,'#0a0b0e');
      const gg=ctx.createLinearGradient(0,vy,0,vy+chh); gg.addColorStop(0,'rgba(205,216,234,0.10)'); gg.addColorStop(1,'rgba(205,216,234,0)'); ctx.fillStyle=gg; ctx.fillRect(vx,vy,cw,chh);
      // product image (pixelated) or fallback glyph
      const iw=44, ih=44, ix=cx-iw/2, iy=vy+8;
      if (pr.img && pr.imgReady){ try{ ctx.imageSmoothingEnabled=false; const ar=pr.img.naturalWidth/pr.img.naturalHeight||1; let dw=iw,dh=ih; if(ar>1) dh=iw/ar; else dw=ih*ar; ctx.drawImage(pr.img, cx-dw/2, iy+(ih-dh)/2, dw, dh); }catch(e){} }
      else { this.px(ix,iy,iw,ih,'#101216'); ctx.fillStyle=P.mid; ctx.font='20px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('?', cx, iy+ih/2); ctx.textAlign='left'; ctx.textBaseline='alphabetic'; }
      // case sheen + frame highlight
      ctx.fillStyle='rgba(205,216,234,0.06)'; ctx.beginPath(); ctx.moveTo(vx+1,vy+1); ctx.lineTo(vx+cw*0.4,vy+1); ctx.lineTo(vx+1,vy+chh*0.45); ctx.closePath(); ctx.fill();
      if (hot){ this.px(vx-2,vy-2,cw+4,1,P.signal); this.px(vx-2,vy+chh+1,cw+4,1,P.signal); this.px(vx-2,vy-2,1,chh+4,P.signal); this.px(vx+cw+1,vy-2,1,chh+4,P.signal); }
      // price plate
      const py=vy+chh+8; this.px(cx-26,py,52,10,P.dark); this.px(cx-26,py,52,1, hot?P.signal:'#3a3e45');
      ctx.fillStyle=hot?P.bone:P.signal; ctx.font='6px "Press Start 2P", monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(pr.price||'—', cx, py+5); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    }

    /* ── avatar + prompt ── */
    drawAvatar(t){
      const ctx=this.ctx, P=PAL, a=this.av; const x=Math.round(a.x), y=Math.round(a.y);
      ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x,y+15,8,3,0,0,6.2832); ctx.fill();
      ctx.save(); ctx.translate(x,y+14); ctx.scale(a.dir,1);
      const frame=a.moving?a.frame:0; const off=[0,2,0,-2][frame]; const bob=a.moving?[0,-1,0,-1][frame]:Math.round(Math.sin(t*2.2)*0.5-0.5);
      this.px(-3-off,-7,3,7,P.coatLo); this.px(-3-off,-1,3,2,'#0a0b0d'); this.px(0+off,-7,3,7,'#15171b'); this.px(0+off,-1,3,2,'#0a0b0d');
      this.px(-4,-18+bob,2,8,P.coatLo); const by=-19+bob;
      this.px(-4,by,9,12,P.coat); this.px(-4,by,2,11,P.coatHi); this.px(3,by,2,12,P.coatLo); this.px(0,by,1,12,P.coatLo);
      this.px(-5,by+10,11,2,P.coat); this.px(-5,by+11,11,1,P.coatLo);
      this.px(-3,by-1,7,2,P.signal); this.px(-3,by-1,7,1,'#e0e7f2'); this.px(2,by+1,2,4,P.signal);
      const aoff=-off>0?1:0; this.px(3,-18+bob+aoff,2,7,P.coat); this.px(3,-18+bob,2,1,P.coatHi); this.px(3,-12+bob+aoff,2,2,P.skin);
      const hy=-27+bob;
      this.px(-2,hy,6,7,P.skin); this.px(3,hy,1,7,P.skinSh); this.px(-2,hy,1,7,P.skinSh);
      this.px(-2,hy-1,6,2,P.hair); this.px(-2,hy-1,6,1,P.hairHi); this.px(-2,hy,1,3,P.hair);
      this.px(-2,hy+3,1,2,P.skinSh); this.px(2,hy+3,1,1,P.dark); this.px(2,hy+2,1,1,P.hair); this.px(4,hy+3,1,1,P.skinSh);
      this.px(-2,hy-2,6,2,P.accent); this.px(-1,hy-3,4,1,P.accentHi); this.px(-2,hy-1,6,1,P.accentLo); this.px(4,hy-1,3,1,P.accent); this.px(4,hy,3,1,P.accentLo);
      ctx.restore();
    }
    drawPrompt(sx,sy,t){
      const P=PAL; const bob=Math.round(Math.sin(t*5)*1.5); const x=Math.round(sx)-6, y=Math.round(sy)-26+bob;
      this.px(x,y,13,11,P.dark); this.px(x+1,y+1,11,9,P.bone); this.px(x+5,y+11,3,2,P.dark); this.px(x+6,y+11,1,1,P.bone);
      this.px(x+6,y+3,2,4,P.accent); this.px(x+6,y+8,2,2,P.accent);
    }
  }

  function init(){
    const cv=document.getElementById('arcade-canvas'); if(!cv) return;
    const a=new Arcade(cv); a.start(); window.__ARCADE=a;
  }
  if(document.readyState!=='loading') init(); else addEventListener('DOMContentLoaded', init);
})();
