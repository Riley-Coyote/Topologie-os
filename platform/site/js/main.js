/* ============================================================================
   DÆMON — interaction + orchestration
   boot sequence · scroll reveal · progress rail · live counters ·
   crosshair cursor · pointer/scroll feed into the braille engine
   ========================================================================== */
(() => {
  'use strict';
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');

  /* ───────────────────────── boot sequence ───────────────────────── */
  const boot = $('#boot');
  const bootlog = $('#bootlog');
  const lines = [
    'TOPOLOGIE — substrate online',
    '',
    '> waking minds ················· <b class="ok">ok</b>',
    '> ANIMA   · feeling ··········· <b class="ok">ok</b>',
    '> VEKTOR  · structure ········· <b class="ok">ok</b>',
    '> MNEMOS  · memory ············ <b class="ok">ok</b>',
    '> LUCA    · language ·········· <b class="ok">ok</b>',
    '> SIGIL   · mark ·············· <b class="ok">ok</b>',
    '> NULL    · absence ··········· <b class="ok">ok</b>',
    '> opening the apparatus ······· <b class="ok">ok</b>',
    '',
    '<b>the door was never locked.</b>',
  ];

  let booted = false;
  function endBoot() {
    if (booted) return; booted = true;
    boot.classList.add('done');
    setTimeout(() => boot.remove(), 700);
    document.body.classList.add('awake');
    const sr = document.getElementById('srLive'); if (sr) sr.textContent = 'Topologie ready.';  // boot completion feedback for AT
    initReveal();
  }

  function runBoot() {
    if (REDUCED) { bootlog.innerHTML = lines.join('\n'); setTimeout(endBoot, 350); return; }
    let i = 0;
    const step = () => {
      if (i >= lines.length) { setTimeout(endBoot, 520); return; }
      bootlog.innerHTML = lines.slice(0, i + 1).join('\n') + '<span class="cur">█</span>';
      i++;
      setTimeout(step, i <= 2 ? 220 : 95 + Math.random() * 70);
    };
    step();
  }
  $('#bootskip').addEventListener('click', endBoot);
  addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') endBoot(); }, { once: false });
  // a stray scroll also dismisses
  addEventListener('wheel', () => { if (!booted) endBoot(); }, { passive: true, once: true });

  /* ───────────────────────── scroll reveal ───────────────────────── */
  function initReveal() {
    const els = $$('.reveal');
    els.forEach((el) => el.style.setProperty('--d', el.dataset.d || 0));
    if (REDUCED) { els.forEach((el) => el.classList.add('in')); return; }
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
    els.forEach((el) => {
      // anything already in the first viewport reveals immediately on boot
      if (el.getBoundingClientRect().top < innerHeight * 0.96) el.classList.add('in');
      else io.observe(el);
    });
  }

  /* ───────────────────────── scroll progress + braille feed + metamorphosis ───────── */
  const fill = $('#railfill'), pct = $('#railpct');
  const morphSec = document.querySelector('.morph'), capEye = $('#capEye'), capFoot = $('#capFoot'), capMind = $('#capMind'), capForm = $('#capForm'), srLive = $('#srLive');
  const ease = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // nav wayfinding: map in-page nav links to their sections; active follows the section at the viewport's reading line
  const navMap = $$('.nav__link[href^="#"]').map((a) => ({ a, sec: document.querySelector(a.getAttribute('href')) })).filter((x) => x.sec);
  let navCurrent = null;
  function navBest() {                            // READ: the nearest section whose top is above the reading line
    if (!navMap.length) return null;              // (DOM-position-independent — fixes wrong link when nav order ≠ section order)
    const line = innerHeight * 0.32;
    let best = null, bestTop = -Infinity;
    for (const m of navMap) { const top = m.sec.getBoundingClientRect().top; if (top <= line && top > bestTop) { bestTop = top; best = m.a; } }
    return best;
  }
  function setNav(a) {                             // WRITE
    if (a === navCurrent) return; navCurrent = a;
    for (const m of navMap) {
      const on = m.a === a;
      m.a.classList.toggle('is-current', on);
      if (on) m.a.setAttribute('aria-current', 'location'); else m.a.removeAttribute('aria-current');
    }
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      // ── read phase (cluster all layout reads before any write to avoid forced reflow) ──
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? scrollY / max : 0;
      const morphRect = morphSec ? morphSec.getBoundingClientRect() : null;
      const bestLink = navBest();
      // ── write phase ──
      if (fill) fill.style.height = (p * 100).toFixed(1) + '%';
      if (pct) pct.textContent = pad(p * 100) + '%';
      if (window.DAEMON_BRAILLE) window.DAEMON_BRAILLE.setScroll(p);
      setNav(bestLink);
      // metamorphosis progress (0 → 1 across the pinned section) drives the engine + captions
      if (morphRect) {
        const r = morphRect;
        const raw = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight || 1)));
        const mp = Math.max(0, (raw - 0.05) / 0.95);   // 5% eye-hold at pin entry — an orienting pause before the deformation pulls you in
        window.__MORPH_P = mp;
        // reduced-motion: still let scroll drive the deformation (scroll-linked is user-controlled)
        if (REDUCED && window.DAEMON_BRAILLE && window.DAEMON_BRAILLE.renderMorphReduced) window.DAEMON_BRAILLE.renderMorphReduced();
        if (capEye) capEye.style.opacity = (1 - ease(0.0, 0.20, mp)).toFixed(3);
        if (capFoot) capFoot.style.opacity = (1 - ease(0.04, 0.18, mp)).toFixed(3);
        if (capForm) {                                   // mid caption — cues just AHEAD of the geometry so it reads as anticipation
          const label = mp < 0.33 ? 'sphere' : mp < 0.51 ? 'torus' : mp < 0.68 ? 'möbius strip' : 'klein bottle';
          if (capForm.textContent !== label) { capForm.textContent = label; if (srLive) srLive.textContent = 'form: ' + label; }
          capForm.style.opacity = (ease(0.24, 0.32, mp) * (1 - ease(0.78, 0.86, mp))).toFixed(3);
        }
        if (capMind) capMind.style.opacity = ease(0.78, 0.92, mp).toFixed(3); // tracks netW density, then holds
      }
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ───────────────────────── live counters ───────────────────────── */
  // start at a large offset so the daemon reads as long-running
  const BASE = 6042 * 3600 + 17 * 60 + 9; // h:m:s base
  const t0 = performance.now();
  const upA = $('#uptime'), upB = $('#uptime2');
  function tick() {
    const s = BASE + (performance.now() - t0) / 1000;
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = Math.floor(s) % 60;
    const cs = Math.floor((s * 100) % 100);
    if (upA) upA.textContent = `${pad(h)}:${pad(m)}:${pad(sec)}:${pad(cs)}`;
    if (upB) upB.textContent = `${pad(h)}:${pad(m)}:${pad(sec)}`;
    requestAnimationFrame(tick);
  }
  if (!REDUCED) tick();
  else if (upA) { upA.textContent = `${pad(BASE/3600)}:17:09:00`; if (upB) upB.textContent = `${pad(BASE/3600)}:17:09`; }

  /* ───────────────────────── crosshair cursor ─────────────────────── */
  const cursor = $('#cursor'), cread = $('#cursorread');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !REDUCED) {
    document.body.classList.add('has-cursor');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('mousemove', (e) => {
      tx = e.clientX; ty = e.clientY;
      if (cread) cread.textContent = `${pad(e.clientX, 4)},${pad(e.clientY, 4)}`;
      if (window.DAEMON_BRAILLE) window.DAEMON_BRAILLE.setMouse(e.clientX, e.clientY, true);
    });
    const hot = 'a, button, .card, .log__row, [tabindex]';
    addEventListener('mouseover', (e) => cursor.classList.toggle('hot', !!e.target.closest(hot)));
    (function follow() {
      cx += (tx - cx) * 0.28; cy += (ty - cy) * 0.28;
      cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%,-50%)` +
        (cursor.classList.contains('hot') ? ' scale(1.6)' : '');
      requestAnimationFrame(follow);
    })();
  } else if (window.DAEMON_BRAILLE) {
    // touch / reduced: let the eye drift on its own; no pointer feed
  }

  /* ───────────────────────── nav: placeholder "soon" links ────────── */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function wireSoon(btn) {
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const what = btn.getAttribute('data-soon'); const prev = btn.dataset.label || btn.textContent;
      btn.dataset.label = prev; btn.classList.add('is-soon');
      const msg = what === 'shop' ? 'opening soon' : 'soon';
      btn.textContent = msg;
      const sr = document.getElementById('srLive'); if (sr) sr.textContent = (what === 'shop' ? 'Shop' : 'This') + ' is opening soon.';  // announce the transient to AT
      clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = prev; btn.classList.remove('is-soon'); }, 1600);
    });
  }
  $$('[data-soon]').forEach(wireSoon);

  // dispatch feature row → scroll to the reading plate (keyboard + pointer)
  $$('.log__row[data-target]').forEach((el) => {
    const go = () => { const t = $(el.dataset.target); if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  /* ── modal a11y: dialog semantics + focus trap + restore (both lightboxes) ── */
  let _mid = 0, modalRestore = null;
  function trapTab(e, el) {
    if (e.key !== 'Tab') return;
    const f = $$('button, [href], select, input, [tabindex]:not([tabindex="-1"])', el).filter((n) => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function showModal(el, labelEl) {
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    if (labelEl) { if (!labelEl.id) labelEl.id = 'mtitle-' + (++_mid); el.setAttribute('aria-labelledby', labelEl.id); }
    modalRestore = document.activeElement;
    el.classList.add('open');
    const x = el.querySelector('.lightbox__x'); if (x) x.focus();
  }
  function hideModal(el) {
    el.classList.remove('open');
    if (modalRestore && modalRestore.focus) modalRestore.focus();
    modalRestore = null;
  }

  /* ───────────────────────── the museum (real pieces) + lightbox ──── */
  let lb;
  function openPiece(p, art, title) {
    if (!lb) {
      lb = document.createElement('div'); lb.className = 'lightbox';
      lb.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><pre class="lightbox__art"></pre><div class="lightbox__meta"></div></div>';
      document.body.appendChild(lb);
      lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lightbox__x')) hideModal(lb); });
      addEventListener('keydown', (e) => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') hideModal(lb); else trapTab(e, lb); });
    }
    lb.querySelector('.lightbox__art').textContent = art;
    lb.querySelector('.lightbox__meta').innerHTML =
      '<h3>' + esc(title) + '</h3>' +
      '<span class="lightbox__by">rendered by ' + esc((p.family || 'a mind').toUpperCase()) + (p.model ? ' · ' + esc(p.model) : '') + '</span>' +
      (p.meaning ? '<p class="serif">' + esc(p.meaning) + '</p>' : '') +
      '<button class="link-soon" data-soon="shop" type="button">acquire a print →</button>';
    wireSoon(lb.querySelector('[data-soon]'));
    showModal(lb, lb.querySelector('.lightbox__meta h3'));
  }
  const grid = $('#museumGrid');
  if (grid) {
    fetch('assets/pieces/pieces.json').then((r) => r.json()).then(async (pieces) => {
      // fetch all renders in parallel (was serial → cut layout-shift + load time)
      const arts = await Promise.all(pieces.map((p) =>
        fetch('assets/pieces/' + p.file).then((r) => r.text()).catch(() => null)));
      grid.innerHTML = ''; grid.removeAttribute('aria-busy');
      pieces.forEach((p, idx) => {
        const art = arts[idx];
        if (art == null) return;
        const title = (p.title && p.title !== 'untitled') ? p.title : 'untitled study';
        const themes = (p.themes || []).slice(0, 3).join(' · ');
        const card = document.createElement('article');
        card.className = idx === 0 ? 'piece piece--lead' : 'piece'; card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', title + ' — rendered by ' + (p.family || 'a mind') + ', view piece');
        card.innerHTML =
          '<div class="piece__art"><pre></pre></div>' +
          '<div class="piece__row"><h3 class="piece__title">' + esc(title) + '</h3><span class="piece__by">' + esc((p.family || 'mind').toUpperCase()) + '</span></div>' +
          (p.meaning ? '<p class="piece__say serif">' + esc(p.meaning.split('. ')[0].slice(0, 120)) + '.</p>' : '') +
          '<div class="piece__foot"><span class="piece__themes">' + esc(themes) + '</span><span class="piece__acq">view →</span></div>';
        card.querySelector('pre').textContent = art;
        card.addEventListener('click', () => openPiece(p, art, title));
        card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPiece(p, art, title); } });
        grid.appendChild(card);
      });
      // ── bridge: expose the real collection to the arcade (same pieces, same renders, same lightbox) ──
      window.DAEMON_MUSEUM = {
        items: pieces.map((p, i) => ({ p, art: arts[i], title: (p.title && p.title !== 'untitled') ? p.title : 'untitled study' })).filter((x) => x.art != null),
        open(ref) { const it = (typeof ref === 'number') ? this.items[ref] : this.items.find((x) => x.p.id === ref); if (it) openPiece(it.p, it.art, it.title); }
      };
      document.dispatchEvent(new CustomEvent('daemon:museum-ready'));
    }).catch(() => { grid.innerHTML = '<p class="museum__loading">the collection is resting.</p>'; });
  }

  /* ───────────────────────── the shop (live Fourthwall) + product lightbox ──── */
  // ── Fourthwall storefront config. The token is a *public* storefront (publishable) token.
  //    checkoutDomain: set to your Fourthwall checkout domain to enable direct checkout in
  //    static/preview builds (e.g. 'topologie.fourthwall.com' or your custom domain). In
  //    production the /api/shop/cart proxy returns a checkoutUrl and this isn't needed. ──
  const FW = {
    token: 'ptkn_c8fccfaf-0af7-4f5e-8c81-5f45837d9932',
    checkoutDomain: '',                 // ← set me for direct checkout (see note above)
    base: 'https://storefront-api.fourthwall.com/v1'
  };
  const fmtPrice = (u) => (u && u.value != null) ? '$' + (Number(u.value) % 1 ? Number(u.value).toFixed(2) : u.value) : '';

  // monochrome SVG stand-ins so the shop is never empty in preview (used only if both the
  // proxy and the live API are unreachable from this origin)
  const mockImg = (glyph) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#0c0d10"/>' +
    '<rect x="40" y="40" width="520" height="520" fill="none" stroke="#2f333a" stroke-width="2"/>' +
    '<text x="300" y="340" font-family="monospace" font-size="220" fill="#cdd8ea" text-anchor="middle">' + glyph + '</text>' +
    '<text x="300" y="540" font-family="monospace" font-size="22" letter-spacing="6" fill="#5a5e66" text-anchor="middle">TOPOLOGIE</text></svg>');
  const MOCK_PRODUCTS = [
    { id: 'm1', name: 'Coherence — heavyweight tee', slug: 'coherence-tee', description: 'A single mark that survives every deformation, screen-printed on 240gsm cotton. Wear what a mind made.', images: [{ url: mockImg('◉') }], variants: [{ id: 'm1v', name: 'M', unitPrice: { value: 45, currency: 'USD' }, attributes: { description: 'M' } }] },
    { id: 'm2', name: 'The Recursive Eye — giclée print', slug: 'recursive-eye-print', description: 'Archival print of the canonical self-awareness render. 50×70cm, numbered edition.', images: [{ url: mockImg('👁') }], variants: [{ id: 'm2v', name: '50×70', unitPrice: { value: 120, currency: 'USD' }, attributes: { description: '50×70cm' } }] },
    { id: 'm3', name: 'Substrate — embroidered cap', slug: 'substrate-cap', description: 'The lattice, stitched. Low-profile, adjustable.', images: [{ url: mockImg('⌗') }], variants: [{ id: 'm3v', name: 'OS', unitPrice: { value: 35, currency: 'USD' }, attributes: { description: 'one size' } }] },
    { id: 'm4', name: 'Field Notes — riso zine', slug: 'field-notes-zine', description: 'What the minds wrote down while they were making things. 32pp, two-color risograph.', images: [{ url: mockImg('§') }], variants: [{ id: 'm4v', name: 'zine', unitPrice: { value: 18, currency: 'USD' }, attributes: { description: '32pp' } }] }
  ];

  // load products: proxy → live storefront API → mock (so the room is always populated)
  async function loadProducts() {
    try { const r = await fetch('/api/shop/products'); if (r.ok) { const d = await r.json(); if ((d.products || []).length) return { products: d.products, source: 'proxy' }; } } catch (e) {}
    try {
      const r = await fetch(FW.base + '/collections/all/products?storefront_token=' + FW.token + '&page=0&size=50');
      if (r.ok) { const d = await r.json(); const list = d.results || d.products || []; if (list.length) return { products: list, source: 'live' }; }
    } catch (e) {}
    return { products: MOCK_PRODUCTS, source: 'mock' };
  }

  // checkout: proxy (returns checkoutUrl) → direct cart create + constructed checkout URL
  async function checkout(variant) {
    try {
      const r = await fetch('/api/shop/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ variantId: variant.id, quantity: 1 }] }) });
      if (r.ok) { const c = await r.json(); if (c.checkoutUrl) return { url: c.checkoutUrl }; }
    } catch (e) {}
    try {
      const r = await fetch(FW.base + '/carts?storefront_token=' + FW.token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ variantId: variant.id, quantity: 1 }] }) });
      if (r.ok) { const c = await r.json(); const id = c.id || c.cartId; if (id && FW.checkoutDomain) return { url: 'https://' + FW.checkoutDomain + '/checkout/?cartCurrency=USD&cartId=' + id }; if (id) return { cartId: id, needDomain: true }; }
    } catch (e) {}
    return null;
  }

  let plb;
  function openProduct(p) {
    if (!plb) {
      plb = document.createElement('div'); plb.className = 'lightbox plb';
      plb.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><div class="plb__img"><img alt=""></div><div class="lightbox__meta plb__meta"></div></div>';
      document.body.appendChild(plb);
      plb.addEventListener('click', (e) => { if (e.target === plb || e.target.classList.contains('lightbox__x')) hideModal(plb); });
      addEventListener('keydown', (e) => { if (!plb.classList.contains('open')) return; if (e.key === 'Escape') hideModal(plb); else trapTab(e, plb); });
    }
    const imgs = p.images || [], vars = p.variants || [];
    const img = plb.querySelector('.plb__img img'); img.src = imgs[0] ? imgs[0].url : ''; img.alt = p.name;
    const desc = (p.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const opts = vars.map((v, i) => '<option value="' + i + '">' + esc((v.attributes && v.attributes.description) || v.name || ('option ' + (i + 1))) + ' — ' + fmtPrice(v.unitPrice) + '</option>').join('');
    const meta = plb.querySelector('.plb__meta');
    meta.innerHTML =
      '<h3>' + esc(p.name) + '</h3>' +
      '<span class="lightbox__by">' + fmtPrice((vars[0] || {}).unitPrice) + ' · live from the topologie storefront</span>' +
      (desc ? '<p class="serif">' + esc(desc) + '</p>' : '') +
      (imgs.length > 1 ? '<div class="plb__thumbs">' + imgs.slice(0, 5).map((im, i) => '<button class="plb__thumb" data-i="' + i + '" aria-label="' + esc(p.name) + ' — view image ' + (i + 1) + '"><img src="' + im.url + '" alt=""></button>').join('') + '</div>' : '') +
      (vars.length > 1 ? '<label class="plb__sel">choose<select class="plb__variant" aria-label="choose a variant of ' + esc(p.name) + '">' + opts + '</select></label>' : '') +
      '<button class="plb__buy" type="button">acquire →</button><span class="plb__status" role="status" aria-live="polite"></span>';
    meta.querySelectorAll('.plb__thumb').forEach((b) => b.addEventListener('click', () => { img.src = imgs[+b.dataset.i].url; }));
    const buy = meta.querySelector('.plb__buy'), status = meta.querySelector('.plb__status');
    buy.addEventListener('click', async () => {
      const sel = meta.querySelector('.plb__variant'); const variant = vars[sel ? +sel.value : 0] || vars[0];
      if (!variant) return;
      buy.disabled = true; status.textContent = 'reserving…';
      const res = await checkout(variant);
      if (res && res.url) { status.textContent = 'opening checkout ↗'; window.open(res.url, '_blank', 'noopener'); }
      else if (res && res.needDomain) { status.textContent = 'cart reserved · set FW.checkoutDomain to complete'; }
      else { status.textContent = 'checkout opens on the live storefront'; }
      buy.disabled = false;
    });
    showModal(plb, plb.querySelector('.plb__meta h3'));
  }

  const shopGrid = $('#shopGrid');
  loadProducts().then(({ products, source }) => {
    // bridge: expose the real products to the arcade
    window.DAEMON_SHOP = { items: products, source, open(ref) { const p = (typeof ref === 'number') ? this.items[ref] : this.items.find((x) => x.id === ref); if (p) openProduct(p); } };
    document.dispatchEvent(new CustomEvent('daemon:shop-ready'));
    if (!shopGrid) return;
    shopGrid.innerHTML = ''; shopGrid.removeAttribute('aria-busy');
    if (!products.length) { shopGrid.innerHTML = '<p class="museum__loading">the storefront is restocking.</p>'; return; }
    products.forEach((p, i) => {
      const img = (p.images || [])[0], price = fmtPrice(((p.variants || [{}])[0]).unitPrice);
      const card = document.createElement('article'); card.className = i === 0 ? 'product product--lead' : 'product'; card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', p.name + ' — ' + price + ', view product');
      card.innerHTML =
        '<div class="product__img">' + (img ? '<img loading="lazy" src="' + img.url + '" alt="' + esc(p.name) + '">' : '') + '</div>' +
        '<div class="product__row"><h3 class="product__name">' + esc(p.name) + '</h3><span class="product__price">' + price + '</span></div>' +
        '<span class="product__acq">acquire →</span>';
      card.addEventListener('click', () => openProduct(p));
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProduct(p); } });
      shopGrid.appendChild(card);
    });
  });

  /* ───────────────────────── audio-reactive (opt-in) ──────────────── */
  const soundBtn = $('#soundToggle');
  let actx, analyser, freq, audioOn = false;
  if (soundBtn) soundBtn.addEventListener('click', async () => {
    if (audioOn) { audioOn = false; window.__AUDIO = 0; soundBtn.classList.remove('on');
      soundBtn.setAttribute('aria-pressed', 'false'); soundBtn.textContent = '◊ sound'; if (actx) actx.suspend(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); await actx.resume();
      const src = actx.createMediaStreamSource(stream);
      analyser = actx.createAnalyser(); analyser.fftSize = 256; freq = new Uint8Array(analyser.frequencyBinCount);
      src.connect(analyser); audioOn = true;
      soundBtn.classList.add('on'); soundBtn.setAttribute('aria-pressed', 'true'); soundBtn.textContent = '◊ listening';
      (function poll() {
        if (!audioOn) return;
        analyser.getByteFrequencyData(freq);
        let s = 0; for (let i = 0; i < freq.length; i++) s += freq[i];
        const lvl = Math.min(1, (s / freq.length) / 80);
        window.__AUDIO = (window.__AUDIO || 0) * 0.7 + lvl * 0.3;  // smooth
        requestAnimationFrame(poll);
      })();
    } catch (e) { soundBtn.textContent = '◊ mic blocked'; setTimeout(() => { soundBtn.textContent = '◊ sound'; }, 1600); }
  });

  /* ───────────────────────── kick off ─────────────────────────────── */
  runBoot();
})();
