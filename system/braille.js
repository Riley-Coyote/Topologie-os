/* ============================================================================
   DÆMON — procedural braille / ASCII engine  · v2 "the apparatus"
   ----------------------------------------------------------------------------
   Everything visual on this site is drawn here, live, into Unicode braille
   (U+2800..U+28FF, a 2×4 dot grid per glyph) or an ASCII brightness ramp.

   New in v2:
     · canvas→braille MASK system — rasterise any text or painted shape, then
       let it materialise as living, dithering braille (the wordmark, the face)
     · mouse-ripple flow fields · scroll-scrubbed topography · dissolve reveals
     · per-canvas reveal + local-scroll + pointer state piped into every scene

   No dependencies. One shared rAF loop, throttled per-canvas, paused off-screen,
   frozen to a single settled frame under prefers-reduced-motion.
   ========================================================================== */
(() => {
  'use strict';
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // braille dot (col,row) -> bit
  const BITS = [[0x01, 0x02, 0x04, 0x40], [0x08, 0x10, 0x20, 0x80]];
  // ascii brightness ramp, sparse → dense (more ink reads brighter on the void)
  const RAMP = ' .·:-=+*o#%@';

  // 8×8 ordered Bayer threshold map (0..1) — turns continuous tone into stipple
  const BAYER = (() => {
    const m = [[0,32,8,40,2,34,10,42],[48,16,56,24,50,18,58,26],[12,44,4,36,14,46,6,38],
      [60,28,52,20,62,30,54,22],[3,35,11,43,1,33,9,41],[51,19,59,27,49,17,57,25],
      [15,47,7,39,13,45,5,37],[63,31,55,23,61,29,53,21]];
    return m.map((r) => r.map((v) => (v + 0.5) / 64));
  })();

  /* ---- value noise / fbm (deterministic) -------------------------------- */
  function hash2(x, y) {
    let n = (x | 0) * 374761393 + (y | 0) * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  function fbm(x, y, oct) {
    let s = 0, amp = 0.5, f = 1; oct = oct || 4;
    for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); f *= 2; amp *= 0.5; }
    return s;
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  // bilinear sample of a coarse Float32 sim grid → smooth upsample into braille
  function bilinear(F, w, h, fx, fy) {
    fx = clamp(fx, 0, w - 1.001); fy = clamp(fy, 0, h - 1.001);
    const x0 = fx | 0, y0 = fy | 0, dx = fx - x0, dy = fy - y0, r0 = y0 * w, r1 = r0 + w;
    const a = F[r0 + x0], b = F[r0 + x0 + 1], c = F[r1 + x0], d = F[r1 + x0 + 1];
    return a + (b - a) * dx + (c - a) * dy + (a - b - c + d) * dx * dy;
  }

  /* ---- offscreen rasteriser: paint → Float32 brightness[PW*PH] ---------- */
  function rasterise(PW, PH, draw) {
    const c = document.createElement('canvas');
    c.width = PW; c.height = PH;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, PW, PH);
    draw(ctx, PW, PH);
    const data = ctx.getImageData(0, 0, PW, PH).data;
    const out = new Float32Array(PW * PH);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4] / 255; // grayscale via R
    return out;
  }

  function drawText(ctx, PW, PH, text, weight) {
    // fit the word to ~94% width
    let size = PH; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = `${weight || 800} ${size}px "Archivo", "Helvetica Neue", Arial, sans-serif`;
    let w = ctx.measureText(text).width;
    size = Math.min(PH * 0.96, size * (PW * 0.94) / w);
    ctx.font = `${weight || 800} ${size}px "Archivo", "Helvetica Neue", Arial, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.fillText(text, PW / 2, PH / 2 + size * 0.02);
  }

  // a serene, symmetric scrying visage — grayscale, lit so it dithers to a face
  function drawVisage(ctx, PW, PH) {
    const cx = PW / 2, cy = PH * 0.50;
    const rx = PW * 0.35, ry = PH * 0.49;
    const G = (x, y, r0, r1, stops) => {
      const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
      stops.forEach(([o, c]) => g.addColorStop(o, c)); return g;
    };
    // cranium volume — high contrast so it dithers into clear lit planes
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = G(cx - rx * 0.16, cy - ry * 0.30, rx * 0.1, rx * 1.55,
      [[0, '#ffffff'], [0.34, '#cfcfcf'], [0.62, '#6a6a6a'], [0.86, '#262626'], [1, '#070707']]);
    ctx.fillRect(0, 0, PW, PH);
    // cheekbones / jaw light
    ctx.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      ctx.fillStyle = G(cx + s * rx * 0.46, cy + ry * 0.16, 2, rx * 0.7, [[0, 'rgba(190,190,190,.65)'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillRect(0, 0, PW, PH);
    }
    ctx.fillStyle = G(cx, cy + ry * 0.40, 2, rx * 0.85, [[0, 'rgba(170,170,170,.7)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(0, 0, PW, PH);
    // brow ridge shadow
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = G(cx, cy - ry * 0.10, 2, rx * 1.05, [[0, 'rgba(255,255,255,0)'], [0.52, 'rgba(255,255,255,0)'], [0.62, 'rgba(15,15,15,.9)'], [0.76, 'rgba(255,255,255,0)']]);
    ctx.fillRect(0, 0, PW, PH);
    ctx.restore();
    // nose ridge highlight
    ctx.globalCompositeOperation = 'lighter';
    const nose = ctx.createLinearGradient(cx - PW * 0.025, 0, cx + PW * 0.03, 0);
    nose.addColorStop(0, 'rgba(0,0,0,0)'); nose.addColorStop(0.5, 'rgba(225,225,225,.7)'); nose.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nose; ctx.fillRect(cx - PW * 0.025, cy - ry * 0.12, PW * 0.055, ry * 0.46);
    // lips
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(35,35,35,.55)';
    ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.44, rx * 0.32, ry * 0.045, 0, 0, Math.PI * 2); ctx.fill();
    // eye sockets — gently recessed so the live eyes read as set into the face
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(cx + s * rx * 0.42, cy - ry * 0.10, rx * 0.32, ry * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // one procedural eye in local coords (lx,ly ~ [-1,1]); returns intensity 0..1
  function eyeAt(lx, ly, gx, gy, t, lid) {
    if (lx < -1.15 || lx > 1.15) return 0;
    const open = 0.92 * (1 - lid * 0.97);
    const top = -open * (1 - lx * lx), bot = open * (1 - lx * lx);
    if (ly < top || ly > bot) return 0;
    const dx = lx - gx, dy = (ly - gy) * 1.15;
    const r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const dilate = 0.26 + 0.04 * Math.sin(t * 1.1);
    if (r < dilate) { return Math.hypot(dx + 0.05, dy + 0.06) < 0.07 ? 1 : 0; } // pupil + catchlight
    let v;
    if (r < 0.74) {
      const rot = t * 0.18;
      const rings = 0.5 + 0.5 * Math.cos((r - dilate) * 40 - t * 0.7);
      const fib = fbm(Math.cos(ang + rot) * 3 + r * 4, Math.sin(ang + rot) * 3 + t * 0.2, 3);
      v = (0.34 + rings * 0.32 + (0.5 + 0.5 * Math.sin(ang * 20 + fib * 6)) * 0.34) * (0.7 + fib * 0.55);
      v *= 1 - smooth(0.64, 0.74, r) * 0.6;
    } else {
      v = 0.16 + 0.08 * fbm(lx * 5 + 7, ly * 5, 2);
    }
    return clamp01(v * smooth(0, 0.06, ly - top) * smooth(0, 0.06, bot - ly));
  }

  // shared scrying-eye field in normalized eye space X,Y ∈ [-1,1]; pupilR drives dilation.
  // used by both the standalone oracle and the scroll-metamorphosis.
  function scryEye(X, Y, t, lid, gx, gy, pupilR) {
    if (X < -1.03 || X > 1.03) return 0;
    const open = 0.56 * (1 - lid * 0.97);
    const lidTop = -open * (1 - X * X * 0.92), lidBot = open * (1 - X * X * 0.92);
    if (Y < lidTop || Y > lidBot) {                       // lashes / dissolve beyond the lid
      const dd = Y < lidTop ? lidTop - Y : Y - lidBot;
      const lash = Math.exp(-dd * 8) * fbm(X * 15, Y * 15 + t * 0.1, 2);
      return (dd < 0.17 && lash > 0.42) ? 0.6 : 0;
    }
    const dx = X - gx, dy = Y - gy, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const irisR = 0.44;
    let v;
    if (r < pupilR) {                                     // pupil — dark, with a catchlight
      v = Math.hypot(dx + 0.045, dy + 0.05) < 0.05 ? 1 : 0.04 * fbm(dx * 22, dy * 22, 2);
    } else if (r < irisR) {                               // iris — fibers + striations + flow
      const rot = t * 0.12;
      const fib = fbm(Math.cos(ang + rot) * 4 + r * 5, Math.sin(ang + rot) * 4 + t * 0.15, 3);
      const rings = 0.5 + 0.5 * Math.cos((r - pupilR) * 60 - t * 0.7);
      const spokes = 0.5 + 0.5 * Math.cos(ang * 30 + fib * 6 + rot * 2);
      v = (0.30 + rings * 0.30 + spokes * 0.30) * (0.7 + fib * 0.6);
      v *= 1 - smooth(irisR - 0.07, irisR, r) * 0.72;
    } else {                                              // sclera + faint veins
      v = 0.46 - (r - irisR) * 0.5 + fbm(X * 6 + 3, Y * 8, 2) * 0.10;
    }
    v *= smooth(0, 0.05, Y - lidTop) * smooth(0, 0.05, lidBot - Y);
    return clamp01(v);
  }

  /* ======================================================================
     SCENES :: maker(seed) -> shade(px,py,t,env)->[0..1]
     env = { W, H, aspect, mouse:{x,y,active}, scroll, local, reveal }
     ====================================================================== */
  const SCENES = {};

  // living letterforms — text rasterised, filled with flowing braille, dissolving in
  SCENES.text = function (text) {
    let mask = null, PW = 0;
    return function (px, py, t, env) {
      if (!mask || PW !== env.W) { PW = env.W; mask = rasterise(env.W, env.H, (c) => drawText(c, env.W, env.H, text || 'DÆMON')); }
      let m = mask[py * PW + px];
      if (m < 0.04) return 0;
      let x = px, y = py;
      if (env.mouse.active) { // letters shiver under the cursor
        const mx = env.mouse.x * env.W, my = env.mouse.y * env.H;
        const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) + 1e-3;
        const a = Math.exp(-d * 0.014) * 7 * Math.sin(d * 0.18 - t * 5);
        x += dx / d * a; y += dy / d * a;
      }
      const tex = 0.72 + 0.5 * (fbm(x * 0.05 + t * 0.18, y * 0.06 - t * 0.1, 3) - 0.35);
      let v = clamp01(m * tex + m * 0.25);
      const grow = fbm(px * 0.05 + 11, py * 0.05, 2);   // dissolve-in
      if (grow > env.reveal * 1.2) v = 0;
      return v;
    };
  };

  // the oracle: painted visage + two living eyes + surface shimmer
  SCENES.face = function () {
    let mask = null, PW = 0; let blink = 0, nextBlink = 2.8;
    return function (px, py, t, env) {
      if (!mask || PW !== env.W) { PW = env.W; mask = rasterise(env.W, env.H, drawVisage); }
      let base = mask[py * PW + px];
      if (base > 0.02) base *= 0.96 + 0.26 * (fbm(px * 0.05 + t * 0.16, py * 0.05 - t * 0.1, 3) - 0.5);
      // eyes
      if (t > nextBlink) { blink = 1; nextBlink = t + 3.0 + hash2((t * 7) | 0, 3) * 4; }
      blink *= 0.85; if (blink < 0.01) blink = 0;
      const gx = (env.mouse.active ? (env.mouse.x * 2 - 1) : Math.sin(t * 0.3) * 0.35) * 0.45;
      const gy = (env.mouse.active ? (env.mouse.y * 2 - 1) : Math.cos(t * 0.21) * 0.2) * 0.22;
      const nx = px / env.W * 2 - 1, ny = py / env.H * 2 - 1;
      const ex = 0.29, ey = -0.10, sx = 0.225, sy = 0.12;
      let eye = 0;
      for (const s of [-1, 1]) eye = Math.max(eye, eyeAt((nx - s * ex) / sx, (ny - ey) / sy, gx, gy, t, blink));
      let v = Math.max(base, eye);
      const grow = fbm(px * 0.045 + 5, py * 0.045, 2);
      if (grow > env.reveal * 1.22) v = 0;
      return clamp01(v);
    };
  };

  // standalone eye (kept for accents)
  SCENES.eye = function () {
    let blink = 0, nextBlink = 2.4;
    return function (px, py, t, env) {
      const { aspect } = env;
      if (t > nextBlink) { blink = 1; nextBlink = t + 2.4 + hash2((t * 11) | 0, 7) * 3.5; }
      blink *= 0.86; if (blink < 0.01) blink = 0;
      const gx = (env.mouse.active ? (env.mouse.x * 2 - 1) : Math.sin(t * 0.3) * 0.12) * 0.28;
      const gy = (env.mouse.active ? (env.mouse.y * 2 - 1) : Math.cos(t * 0.23) * 0.1) * 0.16;
      const x = (px / env.W * 2 - 1) * aspect * 1.34, y = (py / env.H * 2 - 1) * 1.5;
      return eyeAt(x / 0.8, y / 0.8, gx, gy, t, blink);
    };
  };

  // THE ORACLE — a hero-scale scrying eye. Rich procedural iris (concentric
  // fibers + radial striations + flowing noise + limbal ring), dark pupil that
  // dilates & tracks the cursor, sclera, lashes dissolving into particles,
  // occasional blink. The whole thing materialises on reveal.
  SCENES.oracle = function () {
    let blink = 0, nextBlink = 2.6;
    return function (px, py, t, env) {
      const { W, H, aspect } = env;
      if (t > nextBlink) { blink = 1; nextBlink = t + 2.6 + hash2((t * 11) | 0, 7) * 4; }
      blink *= 0.87; if (blink < 0.01) blink = 0;
      if (fbm(px * 0.04 + 7, py * 0.04, 2) > env.reveal * 1.25) return 0; // dissolve-in
      const div = 0.94 * (W / 2) * aspect;
      const X = (px - W / 2) * aspect / div, Y = (py - H / 2) / div;
      const gx = (env.mouse.active ? (env.mouse.x * 2 - 1) : Math.sin(t * 0.25) * 0.4) * 0.22;
      const gy = (env.mouse.active ? (env.mouse.y * 2 - 1) : Math.cos(t * 0.2) * 0.3) * 0.10;
      const pupilR = 0.12 + 0.025 * Math.sin(t * 0.9) + env.scroll * 0.06;
      return scryEye(X, Y, t, blink, gx, gy, pupilR);
    };
  };

  // DOMAIN-WARPED FLUID — flowing marbled contours that ripple away from the cursor
  SCENES.field = function () {
    return function (px, py, t, env) {
      const { W, H } = env;
      let x = px, y = py;
      if (env.mouse.active) {
        const mx = env.mouse.x * W, my = env.mouse.y * H;
        const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) + 1e-3;
        const a = Math.exp(-d * 0.011) * (13 + (window.__AUDIO || 0) * 34) * Math.sin(d * 0.16 - t * 5);
        x += dx / d * a; y += dy / d * a;
      }
      const AU = window.__AUDIO || 0;
      const k = 0.011;
      const q = fbm(x * k * 1.7 + t * 0.05, y * k * 1.7 - t * 0.03, 3);          // warp field
      let v = fbm(x * k + 1.5 * q + t * 0.06, y * k + 1.5 * q * 0.6 - t * 0.04, 4); // warped
      const band = Math.pow(1 - Math.abs(Math.sin((v * 6 + t * 0.25) * Math.PI)), 4); // contour bands
      const fade = smooth(0, 0.12, py / H) * smooth(0, 0.12, 1 - py / H);
      return clamp01((band * 0.85 + Math.pow(v, 1.3) * 0.25) * fade * (1 + AU * 0.8));
    };
  };

  // LIVING BACKGROUND — a faint domain-warped fluid behind the whole page; scroll drifts it
  SCENES.bg = function () {
    return function (px, py, t, env) {
      const k = 0.0095, dr = t * 0.035 + env.scroll * 2.2;
      const q = fbm(px * k * 1.7 + dr, py * k * 1.7, 3);
      const v = fbm(px * k + 1.7 * q + dr * 0.5, py * k + 1.7 * q * 0.6, 4);
      return clamp01(Math.pow(1 - Math.abs(Math.sin((v * 5 + dr) * Math.PI)), 5) * (1 + (window.__AUDIO || 0) * 0.9));
    };
  };

  // REACTION-DIFFUSION (Gray-Scott) — an unsupervised organic skin; scroll changes the pattern
  const RD_PATTERNS = [[0.0545, 0.062], [0.0367, 0.0649], [0.029, 0.057], [0.030, 0.062]]; // coral · mitosis · maze · solitons
  SCENES.rd = function (seed) {
    let A, B, A2, B2, sw, sh, ready = false, acc = 0;
    function init(env) {
      sw = Math.max(48, Math.min(240, env.W >> 1)); sh = Math.max(28, Math.min(150, env.H >> 1));
      const n = sw * sh; A = new Float32Array(n).fill(1); B = new Float32Array(n);
      A2 = new Float32Array(n); B2 = new Float32Array(n);
      for (let s = 0; s < 18; s++) {
        const cx = (hash2(s * 7 + 1, 3) * sw) | 0, cy = (hash2(s * 11 + 5, 9) * sh) | 0;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) B[((cy + j + sh) % sh) * sw + ((cx + i + sw) % sw)] = 1;
      }
      ready = true;
    }
    return {
      step(env) {
        if (!ready) init(env);
        const sel = Math.min(RD_PATTERNS.length - 1, (env.local * RD_PATTERNS.length) | 0);
        const F0 = RD_PATTERNS[sel][0], K0 = RD_PATTERNS[sel][1];
        // autonomous re-seeding: keep injecting catalyst so the reaction always grows a visible pattern and
        // never sticks in the dead uniform state. NO pointer dependency — this section is scroll-driven, not hover-driven.
        if (++acc % 36 === 0) {
          for (let s = 0; s < 3; s++) {
            const cx = (hash2(acc + s * 7 + 1, 3) * sw) | 0, cy = (hash2(acc + s * 13 + 5, 9) * sh) | 0;
            for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) B[((cy + j + sh) % sh) * sw + ((cx + i + sw) % sw)] = 1;
          }
        }
        for (let s = 0; s < 6; s++) {
          for (let y = 0; y < sh; y++) { const ym = ((y - 1 + sh) % sh) * sw, yp = ((y + 1) % sh) * sw, y0 = y * sw;
            for (let x = 0; x < sw; x++) { const xm = (x - 1 + sw) % sw, xp = (x + 1) % sw, kk = y0 + x;
              const la = A[y0 + xm] + A[y0 + xp] + A[ym + x] + A[yp + x] - 4 * A[kk];
              const lb = B[y0 + xm] + B[y0 + xp] + B[ym + x] + B[yp + x] - 4 * B[kk];
              const a = A[kk], b = B[kk], abb = a * b * b;
              // diffusion lowered off the 0.25 explicit-stability edge + hard clamp → cannot blow up to NaN (which froze the field blank)
              A2[kk] = clamp01(a + (0.19 * la - abb + F0 * (1 - a)));
              B2[kk] = clamp01(b + (0.09 * lb + abb - (K0 + F0) * b)); } }
          let tA = A; A = A2; A2 = tA; let tB = B; B = B2; B2 = tB;
        }
        this._sw = sw; this._sh = sh; this._F = B;
      },
      shade(px, py, t, env) {
        if (!this._F) return 0;
        return clamp01(bilinear(this._F, this._sw, this._sh, px / env.W * this._sw, py / env.H * this._sh) * 3.2);
      },
    };
  };

  // PHYSARUM — slime-mold swarm; thousands of agents grow living transport networks, reaching for the cursor
  SCENES.physarum = function (seed) {
    let ag, trail, tmp, sw, sh, ready = false;
    function init(env) {
      sw = Math.max(60, Math.min(280, env.W >> 1)); sh = Math.max(40, Math.min(170, env.H >> 1));
      const n = sw * sh; trail = new Float32Array(n); tmp = new Float32Array(n);
      const count = Math.min(5200, (sw * sh * 0.16) | 0);
      ag = Array.from({ length: count }, (_, i) => ({ x: hash2(i + 1, 2) * sw, y: hash2(i + 3, 7) * sh, a: hash2(i + 5, 11) * 6.2832 }));
      ready = true;
    }
    return {
      step(env) {
        if (!ready) init(env);
        const sd = 8, sa = (20 + env.local * 34) * Math.PI / 180, tn = 16 * Math.PI / 180, dep = 0.24, ev = 0.93;
        const at = (x, y) => trail[(((y | 0) % sh + sh) % sh) * sw + (((x | 0) % sw + sw) % sw)];
        for (let q = 0; q < ag.length; q++) { const g = ag[q];
          const f = at(g.x + Math.cos(g.a) * sd, g.y + Math.sin(g.a) * sd);
          const l = at(g.x + Math.cos(g.a - sa) * sd, g.y + Math.sin(g.a - sa) * sd);
          const r = at(g.x + Math.cos(g.a + sa) * sd, g.y + Math.sin(g.a + sa) * sd);
          if (f > l && f > r) { } else if (l > r) g.a -= tn; else if (r > l) g.a += tn; else g.a += (Math.random() - 0.5) * tn;
          g.x = ((g.x + Math.cos(g.a) * 1.15) % sw + sw) % sw;
          g.y = ((g.y + Math.sin(g.a) * 1.15) % sh + sh) % sh;
          trail[(g.y | 0) * sw + (g.x | 0)] += dep;
        }
        if (env.mouse.active) { const mx = (env.mouse.x * sw) | 0, my = (env.mouse.y * sh) | 0;
          for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = mx + i, y = my + j; if (x >= 0 && x < sw && y >= 0 && y < sh) trail[y * sw + x] += 0.7; } }
        for (let y = 0; y < sh; y++) { const ym = ((y - 1 + sh) % sh) * sw, yp = ((y + 1) % sh) * sw, y0 = y * sw;
          for (let x = 0; x < sw; x++) { const xm = (x - 1 + sw) % sw, xp = (x + 1) % sw;
            tmp[y0 + x] = (trail[y0 + x] + trail[y0 + xm] + trail[y0 + xp] + trail[ym + x] + trail[yp + x]) * 0.2 * ev; } }
        const t2 = trail; trail = tmp; tmp = t2;
        this._sw = sw; this._sh = sh; this._F = trail;
      },
      shade(px, py, t, env) {
        if (!this._F) return 0;
        return clamp01(bilinear(this._F, this._sw, this._sh, px / env.W * this._sw, py / env.H * this._sh) * 1.5);
      },
    };
  };

  // scroll-scrubbed ridgeline landscape (builds up as you descend)
  SCENES.topo = function () {
    return function (px, py, t, env) {
      const { W, H, local } = env;
      const x = px / W, yN = py / H, ridges = 8;
      let v = 0;
      for (let i = 0; i < ridges; i++) {
        const base = 0.14 + i * 0.10;
        const amp = 0.04 + i * 0.010;
        const hgt = base - (fbm(x * 4 + i * 13 + t * 0.02, i * 3, 3) - 0.5) * 2 * amp - amp * 0.6 * Math.sin(x * 9 + i);
        const appear = smooth(i / ridges - 0.04, i / ridges + 0.14, local);
        const d = Math.abs(yN - hgt);
        const line = d < 0.006 ? 1 : smooth(0.055, 0, d) * 0.45;
        const fill = yN > hgt ? 0.09 * (1 - smooth(hgt, hgt + 0.4, yN)) : 0;
        v = Math.max(v, line * appear, fill * appear * 0.7);
      }
      return clamp01(v);
    };
  };

  // CONWAY'S LIFE — a cellular automaton with ghost-trails; the field plays a game with itself.
  SCENES.life = function () {
    let g, g2, ghost, sw, sh, ready = false, acc = 0;
    function init(env) {
      sw = Math.max(60, Math.min(240, env.W >> 1)); sh = Math.max(20, Math.min(90, env.H >> 1));
      const n = sw * sh; g = new Uint8Array(n); g2 = new Uint8Array(n); ghost = new Float32Array(n);
      for (let i = 0; i < n; i++) g[i] = hash2(i + 1, 3) < 0.18 ? 1 : 0;
      ready = true;
    }
    return {
      step(env, dt) {
        if (!ready) init(env);
        if (env.mouse.active) { const mx = (env.mouse.x * sw) | 0, my = (env.mouse.y * sh) | 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = mx + i, y = my + j; if (x >= 0 && x < sw && y >= 0 && y < sh && Math.random() < 0.5) g[y * sw + x] = 1; } }
        acc += dt;
        if (acc > 1 / 11) { acc = 0; let pop = 0;
          for (let y = 0; y < sh; y++) { const ym = ((y - 1 + sh) % sh) * sw, yp = ((y + 1) % sh) * sw, y0 = y * sw;
            for (let x = 0; x < sw; x++) { const xm = (x - 1 + sw) % sw, xp = (x + 1) % sw;
              const n8 = g[ym + xm] + g[ym + x] + g[ym + xp] + g[y0 + xm] + g[y0 + xp] + g[yp + xm] + g[yp + x] + g[yp + xp];
              const k = y0 + x, alive = g[k] ? (n8 === 2 || n8 === 3) : (n8 === 3); g2[k] = alive ? 1 : 0; pop += alive; } }
          const tmp = g; g = g2; g2 = tmp;
          if (pop < sw * sh * 0.02) for (let i = 0; i < sw * sh; i++) if (Math.random() < 0.1) g[i] = 1; }
        for (let k = 0; k < sw * sh; k++) { if (g[k]) ghost[k] = 1; else ghost[k] *= 0.90; }
        this._F = ghost; this._sw = sw; this._sh = sh;
      },
      shade(px, py, t, env) {
        if (!this._F) return 0;
        const v = bilinear(this._F, this._sw, this._sh, px / env.W * this._sw, py / env.H * this._sh);
        return clamp01(v * 0.9);
      },
    };
  };

  // METAMORPHOSIS — the centerpiece. Driven by window.__MORPH_P (0..1, set from scroll).
  //   p≈0    the scrying eye, gazing
  //   p≈0.3  pupil dilates open; the eye begins to disperse
  //   p≈0.5  the iris scatters into drifting dust along a flow field
  //   p≈0.8  the dust reorganises into the living physarum network
  // a single canvas, one continuous topological deformation: points conserved, shape transformed.
  // ── topological SDFs (one parametric "twisted-tube" family) ──
  function lemniscateDist(u, v, scale) {            // distance-ish to a figure-8 (lemniscate of Bernoulli)
    const u2 = u * u, v2 = v * v, s2 = scale * scale;
    const f = (u2 + v2) * (u2 + v2) - s2 * (u2 - v2);
    const gx = 4 * u * (u2 + v2) - 2 * s2 * u, gy = 4 * v * (u2 + v2) + 2 * s2 * v;
    return f / (Math.hypot(gx, gy) + 1e-4) - 0.045;
  }
  // M = {R, tube, twist, fig8, scale}: sphere(R→0) → torus → Möbius(twist) → Klein(fig8)
  function sdMorph(x, y, z, M) {
    const a = Math.atan2(z, x);
    const rho = Math.hypot(x, z) - M.R;
    const tw = a * M.twist, c = Math.cos(tw), s = Math.sin(tw);
    const u = rho * c + y * s, v = -rho * s + y * c;          // twisted local frame
    const circle = Math.hypot(u, v) - M.tube;
    if (M.fig8 <= 0.001) return circle;
    const lem = lemniscateDist(u, v, M.scale);
    return Math.max(circle + (lem - circle) * M.fig8, -0.08);  // clamp guards the lemniscate crossing
  }

  // THE METAMORPHOSIS — eye → sphere → torus → Möbius → Klein → mind-network.
  // ONE raymarched parametric surface (never a blend of two fields), driven by window.__MORPH_P.
  // Topology = what's preserved as a shape continuously deforms; the brand's whole idea, made literal.
  SCENES.morph = function () {
    let ag, trail, tmp, sw, sh, ready = false, blink = 0, nextBlink = 2.6;
    let RF, gw, gh, rfReady = false;
    const LX = 0.50, LY = 0.66, LZ = -0.56;
    function init(env) {
      sw = Math.max(60, Math.min(220, env.W >> 1)); sh = Math.max(40, Math.min(150, env.H >> 1));
      const n = sw * sh; trail = new Float32Array(n); tmp = new Float32Array(n);
      const count = Math.min(5000, (sw * sh * 0.16) | 0);
      ag = Array.from({ length: count }, (_, i) => ({ x: hash2(i + 1, 2) * sw, y: hash2(i + 3, 7) * sh, a: hash2(i + 5, 11) * 6.2832 }));
      ready = true;
    }
    function initRF(env) {
      gw = Math.max(48, Math.min(120, env.W >> 1)); gh = Math.max(30, Math.min(72, env.H >> 1));
      RF = new Float32Array(gw * gh); rfReady = true;
    }
    function stepPhys(env) {
      const sd = 8, sa = 24 * Math.PI / 180, tn = 16 * Math.PI / 180, dep = 0.24 * (1 + (window.__AUDIO || 0) * 1.5), ev = 0.90; // faster evaporation → thinner, more legible filaments
      const at = (x, y) => trail[(((y | 0) % sh + sh) % sh) * sw + (((x | 0) % sw + sw) % sw)];
      for (let q = 0; q < ag.length; q++) { const g = ag[q];
        const f = at(g.x + Math.cos(g.a) * sd, g.y + Math.sin(g.a) * sd);
        const l = at(g.x + Math.cos(g.a - sa) * sd, g.y + Math.sin(g.a - sa) * sd);
        const r = at(g.x + Math.cos(g.a + sa) * sd, g.y + Math.sin(g.a + sa) * sd);
        if (f > l && f > r) { } else if (l > r) g.a -= tn; else if (r > l) g.a += tn; else g.a += (Math.random() - 0.5) * tn;
        g.x = ((g.x + Math.cos(g.a) * 1.15) % sw + sw) % sw; g.y = ((g.y + Math.sin(g.a) * 1.15) % sh + sh) % sh;
        trail[(g.y | 0) * sw + (g.x | 0)] += dep;
      }
      if (env.mouse.active) { const mx = (env.mouse.x * sw) | 0, my = (env.mouse.y * sh) | 0;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = mx + i, y = my + j; if (x >= 0 && x < sw && y >= 0 && y < sh) trail[y * sw + x] += 0.7; } }
      for (let y = 0; y < sh; y++) { const ym = ((y - 1 + sh) % sh) * sw, yp = ((y + 1) % sh) * sw, y0 = y * sw;
        for (let x = 0; x < sw; x++) { const xm = (x - 1 + sw) % sw, xp = (x + 1) % sw;
          tmp[y0 + x] = (trail[y0 + x] + trail[y0 + xm] + trail[y0 + xp] + trail[ym + x] + trail[yp + x]) * 0.2 * ev; } }
      const t2 = trail; trail = tmp; tmp = t2;
    }
    function paramsFor(p) {
      const q = clamp01((p - 0.15) / 0.72);                 // object life 0.15 → 0.87
      const R = 0.74 * smooth(0.0, 0.30, q);                // hole opens: sphere → torus (larger ring)
      let tube = 0.27 + 0.80 * (1 - smooth(0.0, 0.30, q));  // 1.07 (sphere) → 0.27 (thin tube → clear hole)
      tube += 0.10 * smooth(0.30, 0.55, q) * (1 - smooth(0.62, 0.86, q)); // widen to a ribbon mid (Möbius)
      const twist = 0.5 * smooth(0.30, 0.60, q);            // half-twist (Möbius/Klein)
      const fig8 = smooth(0.52, 0.80, q);                   // circle → figure-8 cross-section (Klein) — earlier & fuller so the marquee form gets a readable plateau
      return { q, M: { R, tube, twist, fig8, scale: 0.5 * fig8 } };
    }
    function raymarch(env, t, p) {
      const { q, M } = paramsFor(p), asp = gw / gh;
      const a = t * 0.13 + q * 1.05, ca = Math.cos(a), sa = Math.sin(a);              // slower, less scroll-whip — each form rotates contemplatively so it reads (still deterministic + alive)
      const torusEmph = smooth(0.30, 0.46, q) * (1 - smooth(0.55, 0.72, q));          // face-on through the torus window so the hole projects OPEN, not an edge-on slit
      const mobiusEmph = smooth(0.52, 0.62, q) * (1 - smooth(0.70, 0.80, q));          // ease toward the same ~26° face-angle the torus reads at (NOT edge-on) so the half-twist projects, not an oblate disc
      const tilt = 0.86 - 0.40 * torusEmph - 0.40 * mobiusEmph + (env.local - 0.5) * 0.10, ct = Math.cos(tilt), st = Math.sin(tilt);
      const b = q * 0.9 + t * 0.1 * (1 - mobiusEmph) + 0.7 * mobiusEmph, cb = Math.cos(b), sb = Math.sin(b); // tumble scroll-led; during the möbius beat the time term fades so the twist exposure is deterministic
      const oz = -(1.72 + 0.34 * smooth(0.0, 0.55, q));                               // framing: pull in so the form fills the frame
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const uvx = (i / gw * 2 - 1) * asp, uvy = (j / gh * 2 - 1);
        let dx = uvx, dy = uvy, dz = 2.0; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
        let tt = 0, hit = 0;
        for (let s2 = 0; s2 < 56; s2++) {
          const px = dx * tt, py = dy * tt, pz = oz + dz * tt;
          const rx = px * ca + pz * sa, rz = -px * sa + pz * ca, ry = py;
          const ry2 = ry * ct - rz * st, rz2 = ry * st + rz * ct;
          const ry3 = ry2 * cb - rz2 * sb, rz3 = ry2 * sb + rz2 * cb;
          const d = sdMorph(rx, ry3, rz3, M);
          if (d < 0.006) { hit = 1; break; }
          tt += d * 0.5; if (tt > 7) break;                  // step factor 0.5: non-Lipschitz SDFs, no holes
        }
        let val = 0;
        if (hit) {
          const px = dx * tt, py = dy * tt, pz = oz + dz * tt;
          const rx = px * ca + pz * sa, rz = -px * sa + pz * ca, ry = py;
          const ry2 = ry * ct - rz * st, rz2 = ry * st + rz * ct;
          const ry3 = ry2 * cb - rz2 * sb, rz3 = ry2 * sb + rz2 * cb;
          const e = 0.06;
          const nx = sdMorph(rx + e, ry3, rz3, M) - sdMorph(rx - e, ry3, rz3, M);
          const ny = sdMorph(rx, ry3 + e, rz3, M) - sdMorph(rx, ry3 - e, rz3, M);
          const nz = sdMorph(rx, ry3, rz3 + e, M) - sdMorph(rx, ry3, rz3 - e, M);
          const nl = Math.hypot(nx, ny, nz) || 1;
          const diff = Math.max(0, (nx * LX + ny * LY + nz * LZ) / nl);
          const rim = Math.pow(1 - Math.max(0, -(nx * dx + ny * dy + nz * dz) / nl), 2);
          const depth = clamp01(1.25 - tt * 0.40);            // far limb dims → dot density itself sculpts depth (donut reads 3D, not a flat disc)
          val = clamp01((Math.pow(diff, 0.85) * 0.96 + rim * 0.55 + 0.10) * (0.55 + 0.45 * depth)); // luminous lit faces that never clip to a solid █ block — the braille stipple keeps describing the form
        }
        RF[j * gw + i] = val;
      }
    }
    return {
      step(env, dt, t) {
        if (!ready) init(env);
        if (!rfReady) initRF(env);
        const p = clamp01(window.__MORPH_P != null ? window.__MORPH_P : 0.40);
        if (p > 0.62) stepPhys(env);                          // start later → less random pre-haze before the form seeds it
        if (p > 0.08 && p < 0.94) raymarch(env, t, p); else if (RF) RF.fill(0);
        if (p > 0.72 && RF) {                                 // seed the network FROM the object's silhouette, harder, so it radiates OUT of the Klein form
          for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
            const rv = bilinear(RF, gw, gh, x / sw * gw, y / sh * gh);
            if (rv > 0.4) trail[y * sw + x] += rv * 0.34;
          }
        }
        if (t > nextBlink) { blink = 1; nextBlink = t + 2.6 + hash2((t * 11) | 0, 7) * 4; }
        blink *= 0.87; if (blink < 0.01) blink = 0;
        this._lid = blink; this._sw = sw; this._sh = sh; this._F = trail; this._RF = RF; this._gw = gw; this._gh = gh;
      },
      shade(px, py, t, env) {
        const p = clamp01(window.__MORPH_P != null ? window.__MORPH_P : 0.40);
        const { W, H, aspect } = env;
        const eyeW = 1 - smooth(0.08, 0.20, p);                          // eye holds, then fades
        const objW = smooth(0.12, 0.24, p) * (1 - smooth(0.86, 0.96, p)); // the topological object — held longer so the Klein bottle gets its own beat
        const netW = smooth(0.78, 0.94, p);                              // unfolds into the mind-network after the Klein plateau
        let v = 0;
        if (eyeW > 0.01) {
          const div = 0.94 * (W / 2) * aspect;
          const X = (px - W / 2) * aspect / div, Y = (py - H / 2) / div;
          const gx = (env.mouse.active ? (env.mouse.x * 2 - 1) : Math.sin(t * 0.25) * 0.4) * 0.22;
          const gy = (env.mouse.active ? (env.mouse.y * 2 - 1) : Math.cos(t * 0.2) * 0.3) * 0.10;
          const pupilR = 0.12 + p * 1.6;                                 // pupil dilates open → dark disc the sphere inflates from
          v = Math.max(v, scryEye(X, Y, t, this._lid || 0, gx, gy, pupilR) * eyeW);
        }
        if (objW > 0.01 && this._RF) {
          v = Math.max(v, clamp01(bilinear(this._RF, this._gw, this._gh, px / W * this._gw, py / H * this._gh)) * objW);
        }
        if (netW > 0.01 && this._F) {
          v = Math.max(v, clamp01(bilinear(this._F, this._sw, this._sh, px / W * this._sw, py / H * this._sh) * 1.65) * netW); // open filament network — dense enough to read, not a saturated blot
        }
        return clamp01(v);
      },
    };
  };

  // RAYMARCHED 3D — a slowly turning, noise-displaced sphere lit by its surface normal,
  // resolved to braille density. "THE CORE." Marches a coarse field, bilinear-sampled up.
  // scroll tilts it. genuinely 3-dimensional: the light wraps the form as it turns.
  SCENES.orb = function () {
    let F, gw, gh, ready = false;
    const LX = 0.50, LY = 0.66, LZ = -0.56;
    function sdf(x, y, z, t) {
      const r = Math.sqrt(x * x + y * y + z * z);
      const disp = (fbm(x * 1.9 + z * 0.7 + t * 0.18, y * 1.9 - z * 0.7 - t * 0.12, 3) - 0.5) * (0.80 + (window.__AUDIO || 0) * 0.6);
      return r - 1.0 - disp;
    }
    return {
      step(env, dt, t) {
        gw = Math.max(48, Math.min(132, env.W >> 1)); gh = Math.max(30, Math.min(80, env.H >> 1));
        if (!ready || !F || F.length !== gw * gh) { F = new Float32Array(gw * gh); ready = true; }
        const asp = gw / gh, a = t * 0.35, ca = Math.cos(a), sa = Math.sin(a);
        const tilt = 0.30 + (env.local - 0.5) * 0.6, ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
          const uvx = (i / gw * 2 - 1) * asp, uvy = (j / gh * 2 - 1);
          let dx = uvx, dy = uvy, dz = 2.0; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
          const ox = 0, oy = 0, oz = -3.0; let tt = 0, hit = 0;
          for (let s = 0; s < 36; s++) {
            const px = ox + dx * tt, py = oy + dy * tt, pz = oz + dz * tt;
            const rx = px * ca + pz * sa, rz = -px * sa + pz * ca, ry = py;
            const ry2 = ry * ct - rz * st, rz2 = ry * st + rz * ct;
            const d = sdf(rx, ry2, rz2, t);
            if (d < 0.004) { hit = 1; break; }
            tt += d * 0.8; if (tt > 6) break;   // step-factor < 1 keeps the displaced SDF from overshooting (no holes)
          }
          let v = 0;
          if (hit) {
            const px = ox + dx * tt, py = oy + dy * tt, pz = oz + dz * tt;
            const rx = px * ca + pz * sa, rz = -px * sa + pz * ca, ry = py;
            const ry2 = ry * ct - rz * st, rz2 = ry * st + rz * ct;
            const e = 0.06;
            const nx = sdf(rx + e, ry2, rz2, t) - sdf(rx - e, ry2, rz2, t);
            const ny = sdf(rx, ry2 + e, rz2, t) - sdf(rx, ry2 - e, rz2, t);
            const nz = sdf(rx, ry2, rz2 + e, t) - sdf(rx, ry2, rz2 - e, t);
            const nl = Math.hypot(nx, ny, nz) || 1;
            const diff = Math.max(0, (nx * LX + ny * LY + nz * LZ) / nl);
            const rim = Math.pow(1 - Math.max(0, -(nx * dx + ny * dy + nz * dz) / nl), 2);
            v = clamp01(Math.pow(diff, 0.8) * 1.05 + rim * 0.6 + 0.05);
          }
          F[j * gw + i] = v;
        }
        this._F = F; this._sw = gw; this._sh = gh;
      },
      shade(px, py, t, env) {
        if (!this._F) return 0;
        return clamp01(bilinear(this._F, this._sw, this._sh, px / env.W * this._sw, py / env.H * this._sh));
      },
    };
  };

  // generative emblem per artifact (seeded sigil)
  SCENES.glyph = function (seed) {
    let s = 2166136261; const k = seed || 'x';
    for (let i = 0; i < k.length; i++) { s ^= k.charCodeAt(i); s = Math.imul(s, 16777619); }
    const A = (s >>> 0) / 4294967295, B = ((s >> 7) >>> 0) / 4294967295, C = ((s >> 13) >>> 0) / 4294967295;
    const arms = 4 + Math.floor(A * 5), twist = 1.4 + B * 5.5, spin = 0.08 + C * 0.16;
    const shellR = 0.46 + B * 0.16, ringR = 0.80 + A * 0.08;
    return function (px, py, t, env) {
      const x = (px / env.W * 2 - 1) * env.aspect, y = py / env.H * 2 - 1;
      const r = Math.hypot(x, y);
      if (r > 1.02) return 0;
      const ang = Math.atan2(y, x) + t * spin + r * twist;
      const flower = 0.5 + 0.5 * Math.cos(ang * arms);
      const shell = Math.exp(-Math.pow((r - shellR) * 4.2, 2));
      const ring = (1 - smooth(0, 0.05, Math.abs(r - ringR))) * (0.55 + 0.45 * Math.abs(Math.cos(Math.atan2(y, x) * arms * 2)));
      const core = smooth(0.12, 0, r) + smooth(0.04, 0, Math.abs(r - 0.22)) * 0.5;
      let v = flower * shell * 1.25 + ring * 0.8 + core;
      v *= smooth(1.04, 0.62, r);
      const grow = fbm(px * 0.06 + 3, py * 0.06, 2);
      if (grow > env.reveal * 1.25) v = 0;
      return clamp01(v);
    };
  };

  // thinking signal — stacked oscillations
  SCENES.wave = function () {
    return function (px, py, t, env) {
      const x = px / env.W;
      const yc = 0.5 + 0.20 * Math.sin(x * 18 + t * 2) + 0.10 * Math.sin(x * 47 - t * 3.1)
        + 0.07 * Math.sin(x * 5 + t * 0.8) + 0.05 * (fbm(x * 8 + t * 0.5, 3, 2) - 0.5) * 2;
      const d = Math.abs(py / env.H - yc);
      return d < 0.012 ? 1 : smooth(0.09, 0, d) * 0.5;
    };
  };

  /* ======================================================================
     CANVAS
     ====================================================================== */
  class Canvas {
    constructor(el) {
      this.el = el;
      this.mode = el.dataset.mode === 'ascii' ? 'ascii' : 'braille';
      this.cols = +el.dataset.cols || 60;
      this.rows = +el.dataset.rows || 24;
      this.fps = +el.dataset.fps || 26;
      this.W = this.mode === 'ascii' ? this.cols : this.cols * 2;   // pixel grid
      this.H = this.mode === 'ascii' ? this.rows : this.rows * 4;
      this.aspect = 0.5;
      this.scroll = 0; this.local = 0; this.reveal = REDUCED ? 1 : 0;
      this.mouse = { x: 0.5, y: 0.5, active: false };
      this.visible = false; this.staticT = null; this._revealT0 = 0;
      this._last = 0; this._interval = 1000 / this.fps;
      const made = (SCENES[el.dataset.scene] || SCENES.field)(el.dataset.text || el.dataset.seed);
      if (typeof made === 'function') { this.shade = made; this.stepFn = null; }
      else { this.shade = made.shade.bind(made); this.stepFn = made.step.bind(made); } // stateful sim
      this.render(0); this._measure();
    }
    _measure() {
      requestAnimationFrame(() => {
        const r = this.el.getBoundingClientRect();
        if (r.width && r.height) {
          const cw = r.width / this.cols, ch = r.height / this.rows;
          this.aspect = this.mode === 'ascii' ? (cw / ch) : (cw / 2) / (ch / 4) || 0.5;
        }
        if (this.staticT !== null) this.render(this.staticT);
      });
    }
    env() { return { W: this.W, H: this.H, aspect: this.aspect, mouse: this.mouse, scroll: this.scroll, local: this.local, reveal: this.reveal }; }
    render(t) {
      const e = this.env(), shade = this.shade;
      let out = '';
      if (this.mode === 'ascii') {
        for (let y = 0; y < this.rows; y++) {
          let line = '';
          for (let x = 0; x < this.cols; x++) {
            const v = clamp01(shade(x, y, t, e));
            line += RAMP[Math.min(RAMP.length - 1, (v * RAMP.length) | 0)];
          }
          out += y < this.rows - 1 ? line + '\n' : line;
        }
      } else {
        for (let cy = 0; cy < this.rows; cy++) {
          const rb = cy * 4; let line = '';
          for (let cx = 0; cx < this.cols; cx++) {
            const cb = cx * 2; let mask = 0;
            for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 4; dy++) {
              const px = cb + dx, py = rb + dy;
              // jitter the ordered-dither threshold (blue-noise-ish) so flat luminance plateaus don't show 8×8 Bayer diagonals
              if (shade(px, py, t, e) > BAYER[py & 7][px & 7] + (hash2(px, py) - 0.5) * 0.05) mask |= BITS[dx][dy];
            }
            line += String.fromCharCode(0x2800 + mask);
          }
          out += cy < this.rows - 1 ? line + '\n' : line;
        }
      }
      this.el.textContent = out;
    }
    // split into read-phase (framePrep) + write-phase (frameStep) so the shared loop can batch
    // ALL getBoundingClientRect reads before ANY textContent write — no inter-canvas forced reflow
    framePrep(now) {
      this._tick = false;
      if (!this.visible || now - this._last < this._interval) return;
      this._last = now; this._tick = true;
      if (this.reveal < 1) {
        if (!this._revealT0) this._revealT0 = now;
        const p = clamp01((now - this._revealT0) / 1300);
        this.reveal = p * p * (3 - 2 * p);
      }
      const r = this.el.getBoundingClientRect();
      this.local = clamp01((innerHeight - r.top) / (innerHeight + r.height * 0.4));
      // resolve pointer against this same rect (one BCR/frame instead of one per pointermove)
      this.mouse.x = clamp01((ptr.x - r.left) / r.width);
      this.mouse.y = clamp01((ptr.y - r.top) / r.height);
      this.mouse.active = ptr.active && ptr.x >= r.left - 60 && ptr.x <= r.right + 60 && ptr.y >= r.top - 60 && ptr.y <= r.bottom + 60;
    }
    frameStep(now) {
      if (!this._tick) return;
      if (this.stepFn) this.stepFn(this.env(), 0.033, now / 1000); // advance the simulation
      this.render(now / 1000);                                     // builds string + writes textContent
    }
    settle() { // reduced-motion: develop a sim to a settled frame, then freeze
      // raymarch (orb) needs only one frame; emergent sims need time to develop
      const n = (this.el.dataset.scene === 'orb' || this.el.dataset.scene === 'morph') ? 1 : 90;
      if (this.stepFn) { const e = this.env(); for (let i = 0; i < n; i++) this.stepFn(e, 0.033, i * 0.033); }
      this.reveal = 1; this.render(this.staticT != null ? this.staticT : 1.6);
    }
  }

  const canvases = [];
  const ptr = { x: -9999, y: -9999, active: false };   // latest pointer, resolved per-frame (no layout thrash on move)
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { const c = canvases.find((c) => c.el === e.target); if (c) c.visible = e.isIntersecting; });
  }, { rootMargin: '60px' });

  // One bad scene must NEVER freeze the rest. Every canvas's prep+step runs inside a
  // guard so a thrown frame can't escape loop() and stop the shared rAF from being
  // rescheduled (the original failure mode: one throw froze every canvas). A canvas
  // that throws repeatedly is flagged dead and skipped — its last good frame stays on
  // screen — while everything else keeps animating.
  const MAX_ERRORS = 8;
  function safeFrame(c, phase, now) {
    if (c._dead) return;
    try { c[phase](now); }
    catch (err) {
      c._errs = (c._errs || 0) + 1;
      if (c._errs <= 2) console.warn(`[DÆMON] scene "${c.el.dataset.scene}" threw in ${phase}`, err);
      if (c._errs >= MAX_ERRORS) { c._dead = true; console.warn(`[DÆMON] scene "${c.el.dataset.scene}" disabled after ${MAX_ERRORS} errors`); }
    }
  }
  function loop(now) {
    for (let i = 0; i < canvases.length; i++) safeFrame(canvases[i], 'framePrep', now);   // read phase: all layout reads
    for (let i = 0; i < canvases.length; i++) safeFrame(canvases[i], 'frameStep', now);   // write phase: all sim + textContent
    requestAnimationFrame(loop);                                                          // ALWAYS reschedule — the loop is now unkillable
  }

  function mount(root) {
    (root || document).querySelectorAll('[data-braille]').forEach((el) => {
      if (el.__daemonCanvas) return;
      try {                                          // a scene that throws at construction can't block its neighbours from mounting
        const c = new Canvas(el); canvases.push(c);
        el.__daemonCanvas = c;
        if (REDUCED) { c.staticT = 1.6; c.settle(); return; }
        io.observe(el);
      } catch (err) {
        console.warn(`[DÆMON] failed to mount scene "${el.dataset.scene || '?'}"`, err);
      }
    });
  }

  function boot() {
    mount(document);
    if (!REDUCED) requestAnimationFrame(loop);
  }

  window.DAEMON_BRAILLE = {
    canvases,
    mount,
    setScroll(v) { for (const c of canvases) c.scroll = v; },
    // reduced-motion: re-render only the morph on scroll so the deformation stays scroll-linked
    renderMorphReduced() {
      const c = canvases.find((c) => c.el.dataset.scene === 'morph');
      if (!c) return;
      if (c.stepFn) c.stepFn(c.env(), 0.033, 1.6);
      c.render(1.6);
    },
    setMouse(x, y, active) {
      // just stash raw coords — frame() resolves them against the rect it already reads (no per-move layout thrash)
      ptr.x = x; ptr.y = y; ptr.active = active;
    },
    reduced: REDUCED,
  };

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
