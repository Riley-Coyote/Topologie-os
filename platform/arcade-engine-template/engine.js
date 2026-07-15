/* ==========================================================================
   PIXEL DIORAMA ENGINE  ·  v1
   A walkable pixel-art environment: rooms, a camera, an avatar, proximity
   interaction, room transitions, and a DOM HUD. This is the un-branded,
   reusable core of the "arcade" pattern. See arcade-playbook.md for the why.

   QUICK START (see demo.html for a full example):

     Diorama.create({
       mount: '#stage',          // element containing <canvas> + HUD (see demo.html)
       start: 'lobby',
       rooms: {
         lobby: {
           name:  'THE LOBBY',
           width: 480,            // wider than the canvas ⇒ the camera pans
           spawn: { x: 240, y: 200 },
           hint:  'Arrows to walk. Press E at anything that glows.',
           items: [
             { x: 120, label: 'Painting 01', hint: 'inspect',
               onInteract: () => openMyRealThing('a') },     // ← your bridge call
             { x: 360, kind: 'door', to: 'hall', label: 'THE HALL →' }
           ],
           draw: (g, t) => {                                 // pixel art for the room
             g.wallFloor();
             g.frame(120, 74, 60, 44, g.near && g.near.label === 'Painting 01');
           }
         },
         hall: { … }
       }
     });

   An ITEM is anything the player can stand near and press E on:
     { x, label, hint?, kind?, onInteract?(engine), spawn? }
       kind:'door' + to:'roomId'  → transitions rooms (built in)
       anything else              → runs onInteract(engine)   ← inspect / buy / deep-link
   ========================================================================== */
(function (global) {
  'use strict';

  const DEFAULTS = { width: 480, height: 270, walkBand: [176, 214], speed: 1.5, frameCapMs: 23, transitionMs: 460 };
  const PALETTE = {
    ceiling: '#0c0d10', wallHi: '#3a3e45', wallLo: '#24272d',
    trim: '#2a2d33', trimHi: '#3a3e45', trimDk: '#16181c', base: '#3a3e45', baseHi: '#454952',
    floor: '#15171b', floor2: '#191c21', glow: '#cdd8ea', ink: '#e9e7e0', dim: '#5a5e66', accent: '#E0341F'
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  class Diorama {
    constructor(opts) {
      this.o = Object.assign({}, DEFAULTS, opts);
      this.P = Object.assign({}, PALETTE, opts.palette || {});
      this.rooms = opts.rooms || {};
      this.roomId = opts.start || Object.keys(this.rooms)[0];
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

      const root = (this.root = typeof opts.mount === 'string' ? document.querySelector(opts.mount) : opts.mount);
      this.cv = root.querySelector('canvas');
      this.cv.width = this.o.width; this.cv.height = this.o.height;
      this.ctx = this.cv.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      this.hud = {
        title: root.querySelector('[data-hud="title"]'), body: root.querySelector('[data-hud="body"]'),
        hint: root.querySelector('[data-hud="hint"]'), cta: root.querySelector('[data-hud="cta"]'),
        room: root.querySelector('[data-hud="room"]'), placard: root.querySelector('[data-hud="placard"]')
      };

      const band = this.o.walkBand;
      const sp = this.room().spawn || { x: this.o.width / 2, y: (band[0] + band[1]) / 2 };
      this.av = { x: sp.x, y: sp.y, dir: 1, moving: false, frame: 0, fcount: 0 };
      this.keys = { left: false, right: false, up: false, down: false };
      this.camX = 0; this.near = null; this.trans = null; this.active = false; this.typed = '';
      this.g = this.graphics();

      this._loop = this._loop.bind(this);
      this.bindInput();
      this.setRoomLabel();
      this.drawScene(performance.now());
      this.renderHud();
      this._raf = requestAnimationFrame(this._loop);
    }
    room() { return this.rooms[this.roomId]; }

    /* ---------- graphics facade handed to room.draw(g, t) ---------- */
    graphics() {
      const s = this, P = this.P, ctx = this.ctx;
      return {
        P, ctx,
        px: (x, y, w, h, c) => s.px(x, y, w, h, c),
        text: (str, x, y, c, size) => {
          ctx.fillStyle = c || P.ink; ctx.font = (size || 6) + 'px "Press Start 2P", monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        },
        wallFloor: () => s.blitBg(),                       // pre-baked static wall+floor (cheap)
        spotlight: (cx, on) => { if (on) s.spotlight(cx, true); },
        frame: (cx, cy, w, h, hot) => s.frame(cx, cy, w, h, hot),
        doorway: (cx, label, hot) => s.doorway(cx, label, hot),
        get near() { return s.near; },
        avatar: s.av
      };
    }

    /* ---------- input: keyboard + on-screen dpad + focus gating ---------- */
    bindInput() {
      const root = this.root, K = this.keys, self = this;
      const down = (dir, e) => { if (e) e.preventDefault(); self.activate(); K[dir] = true; };
      const up = (dir, e) => { if (e) e.preventDefault(); K[dir] = false; };

      root.addEventListener('keydown', (e) => {
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') down('left', e);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') down('right', e);
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') down('up', e);
        else if (k === 'ArrowDown' || k === 's' || k === 'S') down('down', e);
        else if (k === 'e' || k === 'E' || k === ' ' || k === 'Enter') { self.interact(); e.preventDefault(); }
        else if (k === 'Escape') root.blur();
      });
      root.addEventListener('keyup', (e) => {
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') up('left');
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') up('right');
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') up('up');
        else if (k === 'ArrowDown' || k === 's' || k === 'S') up('down');
      });
      root.addEventListener('focus', () => { this.active = true; root.classList.add('is-live'); this.renderHud(); });
      root.addEventListener('blur', () => { this.active = false; this.keys = { left: false, right: false, up: false, down: false }; root.classList.remove('is-live'); this.renderHud(); });

      // on-screen dpad (data-dpad="left|right|up|down") + inspect button (data-inspect)
      [['left'], ['right'], ['up'], ['down']].forEach(([dir]) => {
        const b = root.querySelector('[data-dpad="' + dir + '"]'); if (!b) return;
        b.addEventListener('pointerdown', (e) => down(dir, e));
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, (e) => up(dir, e)));
      });
      const ins = root.querySelector('[data-inspect]');
      if (ins) ins.addEventListener('pointerdown', (e) => { e.preventDefault(); this.activate(); this.interact(); });
      const cta = this.hud.cta;
      if (cta) cta.addEventListener('click', () => { this.activate(); this.interact(); });
      this.cv.addEventListener('pointerdown', () => this.activate());
    }
    activate() { if (!this.active) { try { this.root.focus(); } catch (e) {} } }

    /* ---------- proximity + interaction dispatch ---------- */
    nearest() {
      let best = null, bd = Infinity;
      for (const it of (this.room().items || [])) {
        const d = Math.abs(this.av.x - it.x), range = it.range || 26;
        if (d < range && d < bd) { bd = d; best = it; }
      }
      return best;
    }
    interact() {
      if (this.trans) return;
      const it = this.near; if (!it) return;
      if (it.kind === 'door') { this.go(it.to, it.spawn); return; }
      if (typeof it.onInteract === 'function') it.onInteract(this);   // ← YOUR bridge / deep-link
    }

    /* ---------- room transition (iris wipe) ---------- */
    go(to, spawn) {
      if (this.trans || !this.rooms[to]) return;
      this.keys = { left: false, right: false, up: false, down: false };
      this.trans = { t0: performance.now(), dur: this.reduced ? 1 : this.o.transitionMs, phase: 'out', to, spawn };
    }
    setRoomLabel() { if (this.hud.room) this.hud.room.textContent = this.room().name || ''; }
    showPlacard() {
      const p = this.hud.placard; if (!p) return;
      p.textContent = this.room().name || ''; p.classList.add('show');
      clearTimeout(this._pt); this._pt = setTimeout(() => p.classList.remove('show'), 1500);
    }

    /* ---------- HUD (DOM overlay) ---------- */
    typeOut(txt) {
      clearInterval(this._typer); this._full = txt || ''; let i = 0; this.typed = '';
      this._typer = setInterval(() => { i += 2; this.typed = this._full.slice(0, i); this.renderHud(); if (i >= this._full.length) clearInterval(this._typer); }, 22);
    }
    renderHud() {
      const h = this.hud, it = this.near; let title, body, hint, cta = '';
      if (!this.active) { title = this.room().name; body = 'Click here to take the controls.'; hint = 'click to play'; }
      else if (it) { title = it.label || this.room().name; body = this.typed || it.hint || ''; hint = it.kind === 'door' ? '[E] enter' : '[E] ' + (it.action || 'inspect'); cta = it.action || (it.kind === 'door' ? 'enter' : 'inspect'); }
      else { title = this.room().name; body = this.room().hint || ''; hint = '\u2190 \u2192 \u2191 \u2193 move'; }
      if (h.title && h.title.textContent !== title) h.title.textContent = title;
      if (h.body) h.body.textContent = body;
      if (h.hint) h.hint.textContent = hint;
      if (h.cta) { if (cta) { h.cta.textContent = cta; h.cta.hidden = false; } else h.cta.hidden = true; }
    }

    /* ---------- main loop: frame-capped + idles fully off-screen ---------- */
    isVisible(now) {
      if (now - (this._visT || 0) > 240) {
        this._visT = now;
        const r = this.cv.getBoundingClientRect(), vh = innerHeight || 800;
        this._vis = r.width > 0 && r.bottom > -40 && r.top < vh + 40;
      }
      return this._vis;
    }
    _loop(now) {
      this._raf = requestAnimationFrame(this._loop);
      if (now - (this._last || 0) < this.o.frameCapMs) return;   // ~43fps cap → less GC churn
      if (!this.isVisible(now)) { this._last = now; return; }     // idle COMPLETELY when scrolled away
      this._last = now;
      this.update(now); this.drawScene(now);
    }
    update(now) {
      if (this.trans) {
        const e = (now - this.trans.t0) / this.trans.dur;
        if (this.trans.phase === 'out' && e >= 1) {
          this.roomId = this.trans.to;
          const band = this.o.walkBand, sp = this.trans.spawn || this.room().spawn || { x: 60, y: (band[0] + band[1]) / 2 };
          this.av.x = sp.x; this.av.y = sp.y; this.av.moving = false;
          this.camX = clamp(this.av.x - this.o.width / 2, 0, Math.max(0, this.room().width - this.o.width));
          this.trans.phase = 'in'; this.trans.t0 = now;
          this.setRoomLabel(); this.showPlacard(); this.near = null; this.renderHud();
        } else if (this.trans.phase === 'in' && e >= 1) this.trans = null;
        return;
      }
      const a = this.av, band = this.o.walkBand;
      const dt = Math.min(50, now - (this._mv || now)); this._mv = now;
      const sp = this.o.speed * (dt / 16.67);                    // time-scaled ⇒ constant speed under the cap
      let mv = false;
      if (this.keys.left) { a.x -= sp; a.dir = -1; mv = true; }
      if (this.keys.right) { a.x += sp; a.dir = 1; mv = true; }
      if (this.keys.up) { a.y -= sp * 0.66; mv = true; }
      if (this.keys.down) { a.y += sp * 0.66; mv = true; }
      a.x = clamp(a.x, 22, this.room().width - 22); a.y = clamp(a.y, band[0], band[1]);
      a.moving = mv;
      if (mv) { a.fcount++; if (a.fcount % 7 === 0) a.frame = (a.frame + 1) % 4; } else a.frame = 0;
      this.camX += (clamp(a.x - this.o.width / 2, 0, Math.max(0, this.room().width - this.o.width)) - this.camX) * 0.16;
      const n = this.nearest();
      if (n !== this.near) { this.near = n; this.typeOut(n ? (n.hint || '') : ''); this.renderHud(); }
    }

    /* ---------- render ---------- */
    drawScene(now) {
      const ctx = this.ctx, t = now * 0.001, W = this.o.width, H = this.o.height;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = this.P.ceiling; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(-Math.round(this.camX), 0);
      this.room().draw(this.g, t);                               // ← your room art
      (this.room().items || []).forEach((it) => { if (it.kind === 'door' && !it._drawn && it.autoDoor !== false) this.doorway(it.x, it.label, this.near === it); });
      this.drawAvatar(t);
      if (!this.trans && this.near) this.drawPrompt(this.av.x, this.av.y - 12, t);
      ctx.restore();
      this.drawVignette(ctx);
      if (this.trans) this.drawTransition(ctx, now);
    }

    /* ---------- pixel primitives ---------- */
    px(x, y, w, h, c) { const ctx = this.ctx; ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); }

    // Static wall+floor is baked ONCE per room to an offscreen canvas and blitted.
    // (Re-drawing it every frame across a wide room is what melts performance.)
    buildBg() {
      const P = this.P, w = Math.max(this.o.width, this.room().width | 0), H = this.o.height, wB = Math.round(H * 0.55);
      let c = this._bg; if (!c) c = this._bg = document.createElement('canvas');
      if (c.width !== w || c.height !== H) { c.width = w; c.height = H; }
      const real = this.ctx; this.ctx = c.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      this.ctx.clearRect(0, 0, w, H);
      this.px(0, 0, w, H, P.ceiling);
      const g = this.ctx.createLinearGradient(0, 26, 0, wB); g.addColorStop(0, P.wallHi); g.addColorStop(1, P.wallLo);
      this.ctx.fillStyle = g; this.ctx.fillRect(0, 26, w, wB - 26);
      this.px(0, 36, w, 2, P.trim); this.px(0, 38, w, 1, P.trimDk);
      this.px(0, wB - 6, w, 6, P.base); this.px(0, wB - 6, w, 1, P.baseHi);
      this.px(0, wB, w, H - wB, P.floor);
      let bi = 0;
      for (let y = wB; y < H - 4; y += 13) { this.px(0, y, w, 12, bi % 2 ? P.floor2 : P.floor); this.px(0, y, w, 1, 'rgba(233,231,224,0.04)'); this.px(0, y + 12, w, 1, 'rgba(0,0,0,0.22)'); bi++; }
      for (let i = 0; i < 6; i++) { this.ctx.fillStyle = 'rgba(0,0,0,' + (0.18 - i * 0.028) + ')'; this.ctx.fillRect(0, wB + i, w, 1); }
      this.ctx = real; this.bgRoom = this.roomId; this.bgW = w;
    }
    blitBg() {
      if (this.bgRoom !== this.roomId || this.bgW !== Math.max(this.o.width, this.room().width | 0) || !this._bg) this.buildBg();
      const sx = Math.max(0, Math.round(this.camX)), sw = Math.min(this.o.width, this._bg.width - sx);
      if (sw > 0) this.ctx.drawImage(this._bg, sx, 0, sw, this.o.height, sx, 0, sw, this.o.height);
    }
    spotlight(cx, on) {
      const ctx = this.ctx, top = 30, bot = Math.round(this.o.height * 0.55);
      const g = ctx.createLinearGradient(cx, top, cx, bot);
      g.addColorStop(0, on ? 'rgba(205,216,234,0.16)' : 'rgba(205,216,234,0.05)'); g.addColorStop(1, 'rgba(205,216,234,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - 5, top); ctx.lineTo(cx + 5, top); ctx.lineTo(cx + 34, bot); ctx.lineTo(cx - 34, bot); ctx.closePath(); ctx.fill();
    }
    // A framed "exhibit" — swap the inner fill for your own thumbnail/art.
    frame(cx, cy, w, h, hot) {
      const P = this.P, x = cx - w / 2, y = cy;
      if (hot) this.spotlight(cx, true);
      this.px(x - 5, y - 5, w + 10, h + 10, hot ? '#9c916c' : '#7d7558'); this.px(x - 2, y - 2, w + 4, h + 4, '#0a0b0e'); this.px(x, y, w, h, '#070809');
      for (let i = 0; i < 40; i++) { const gx = x + 3 + (i * 7) % (w - 6), gy = y + 3 + Math.floor((i * 7) / (w - 6)) * 6; this.px(gx, gy, 3, 3, 'rgba(233,231,224,' + (0.12 + (i % 5) * 0.14) + ')'); }
      const py = y + h + 6; this.px(x + 6, py, w - 12, 8, P.ceiling); this.px(x + 6, py, w - 12, 1, hot ? P.glow : P.trimHi);
    }
    // A doorway to another room (auto-drawn for kind:'door' items; call manually to restyle).
    doorway(cx, label, hot) {
      const P = this.P, ctx = this.ctx, w = 56, top = 42, h = 108, x = cx - w / 2, y = top, b = y + h;
      this.px(x - 5, y - 6, w + 10, h + 6, P.trim); this.px(x - 5, y - 6, w + 10, 2, P.trimHi); this.px(x + w + 3, y - 6, 2, h + 6, P.trimDk);
      this.px(x, y, w, b - y, '#050507');
      const g = ctx.createLinearGradient(0, y, 0, b); g.addColorStop(0, hot ? 'rgba(205,216,234,0.22)' : 'rgba(205,216,234,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, b - y);
      this.px(x - 6, y - 16, w + 12, 11, P.ceiling); this.px(x - 6, y - 16, w + 12, 1, hot ? P.glow : P.trimHi);
      ctx.fillStyle = hot ? P.ink : P.dim; ctx.font = '7px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label || 'DOOR', cx, y - 10); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    drawVignette(ctx) {
      if (!this._vig) { const W = this.o.width, H = this.o.height, g = ctx.createRadialGradient(W / 2, H * 0.47, 72, W / 2, H / 2, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)'); this._vig = g; }
      ctx.fillStyle = this._vig; ctx.fillRect(0, 0, this.o.width, this.o.height);
    }
    drawTransition(ctx, now) {
      const tr = this.trans, e = clamp((now - tr.t0) / tr.dur, 0, 1);
      const cx = this.av.x - this.camX, cy = this.av.y - 12, maxR = 360, r = tr.phase === 'out' ? maxR * (1 - e) : maxR * e;
      ctx.fillStyle = '#06070a'; ctx.beginPath(); ctx.rect(0, 0, this.o.width, this.o.height); ctx.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2, true); ctx.fill('evenodd');
    }

    /* ---------- avatar (recolor via palette.accent / .ink) ---------- */
    drawAvatar(t) {
      const ctx = this.ctx, P = this.P, a = this.av, x = Math.round(a.x), y = Math.round(a.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 15, 8, 3, 0, 0, 6.2832); ctx.fill();
      ctx.save(); ctx.translate(x, y + 14); ctx.scale(a.dir, 1);
      const fr = a.moving ? a.frame : 0, off = [0, 2, 0, -2][fr], bob = a.moving ? [0, -1, 0, -1][fr] : Math.round(Math.sin(t * 2.2) * 0.5 - 0.5);
      this.px(-3 - off, -7, 3, 7, '#111316'); this.px(0 + off, -7, 3, 7, '#15171b');
      const by = -19 + bob;
      this.px(-4, by, 9, 12, '#1c1e23'); this.px(-4, by, 2, 11, '#2a2d33'); this.px(3, by, 2, 12, '#111316');
      this.px(-3, by - 1, 7, 2, P.glow);                      // scarf/collar accent
      const hy = -27 + bob;
      this.px(-2, hy, 6, 7, '#c4bfb2'); this.px(3, hy, 1, 7, '#8a8578');
      this.px(-2, hy - 1, 6, 2, '#1a1c20');
      this.px(-2, hy - 2, 6, 2, P.accent); this.px(-1, hy - 3, 4, 1, P.accent); this.px(4, hy - 1, 3, 1, P.accent);  // the single spark
      ctx.restore();
    }
    drawPrompt(sx, sy, t) {
      const P = this.P, bob = Math.round(Math.sin(t * 5) * 1.5), x = Math.round(sx) - 6, y = Math.round(sy) - 26 + bob;
      this.px(x, y, 13, 11, P.ceiling); this.px(x + 1, y + 1, 11, 9, P.ink); this.px(x + 5, y + 11, 3, 2, P.ceiling);
      this.px(x + 6, y + 3, 2, 4, P.accent); this.px(x + 6, y + 8, 2, 2, P.accent);
    }
  }

  const API = { create: (opts) => new Diorama(opts), Diorama };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.Diorama = API;
})(window);
