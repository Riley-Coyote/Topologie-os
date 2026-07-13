/* ============================================================================
   TOPOLOGIE — site orchestration
   boot · scroll wayfinding · generated data spine · museum/product modals
   ========================================================================== */
(() => {
  'use strict';

  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const money = (unit) => {
    if (!unit || unit.value == null) return '';
    const n = Number(unit.value);
    if (Number.isNaN(n)) return '';
    return '$' + (n % 1 ? n.toFixed(2) : String(Math.round(n)));
  };

  const state = {
    museum: null,
    products: null,
    artists: null,
    dispatches: null,
    experiences: null,
    galleries: null,
    community: null,
    localPosts: [],
    manifest: null,
    visibleMuseum: 0,
    filteredMuseum: [],
    pageSize: 48,
    artCache: new Map(),
  };

  /* ───────────────────────── boot sequence ───────────────────────── */
  const boot = $('#boot');
  const bootlog = $('#bootlog');
  const lines = [
    'TOPOLOGIE — house systems online',
    '',
    '> machine museum · catalog spine ······· <b class="ok">ok</b>',
    '> fourthwall shop · product snapshot ··· <b class="ok">ok</b>',
    '> dispatches · public record ··········· <b class="ok">ok</b>',
    '> artists · credit graph ·············· <b class="ok">ok</b>',
    '> charter · honest claims ············· <b class="ok">ok</b>',
    '',
    '<b>the door was never locked.</b>',
  ];

  let booted = false;
  function endBoot() {
    if (booted) return;
    booted = true;
    boot.classList.add('done');
    setTimeout(() => boot.remove(), 700);
    document.body.classList.add('awake');
    const sr = $('#srLive');
    if (sr) sr.textContent = 'Topologie ready.';
    initReveal();
  }

  function runBoot() {
    if (!boot || !bootlog) return;
    if (REDUCED) {
      bootlog.innerHTML = lines.join('\n');
      setTimeout(endBoot, 260);
      return;
    }
    let i = 0;
    const step = () => {
      if (i >= lines.length) {
        setTimeout(endBoot, 480);
        return;
      }
      bootlog.innerHTML = lines.slice(0, i + 1).join('\n') + '<span class="cur">█</span>';
      i += 1;
      setTimeout(step, i <= 2 ? 180 : 78 + Math.random() * 52);
    };
    step();
  }
  $('#bootskip')?.addEventListener('click', endBoot);
  addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') endBoot();
  });
  addEventListener('wheel', () => { if (!booted) endBoot(); }, { passive: true, once: true });

  /* ───────────────────────── reveal + scroll chrome ───────────────────────── */
  let revealObserver = null;
  function initReveal(root = document) {
    const els = $$('.reveal:not(.in)', root);
    els.forEach((el) => el.style.setProperty('--d', el.dataset.d || 0));
    if (REDUCED) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    revealObserver = revealObserver || new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight * 0.96) el.classList.add('in');
      else revealObserver.observe(el);
    });
  }

  const fill = $('#railfill');
  const pct = $('#railpct');
  const morphSec = $('.morph');
  const heroCopy = $('.hero__copy');
  const capForm = $('#capForm');
  const capMind = $('#capMind');
  const capFoot = $('#capFoot');
  const srLive = $('#srLive');
  const ease = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const navMap = $$('.nav__link[href^="#"]').map((a) => ({ a, sec: $(a.getAttribute('href')) })).filter((x) => x.sec);
  let navCurrent = null;
  function navBest() {
    const line = innerHeight * 0.32;
    let best = null;
    let bestTop = -Infinity;
    for (const item of navMap) {
      const top = item.sec.getBoundingClientRect().top;
      if (top <= line && top > bestTop) {
        best = item.a;
        bestTop = top;
      }
    }
    return best;
  }
  function setNav(link) {
    if (link === navCurrent) return;
    navCurrent = link;
    for (const item of navMap) {
      const on = item.a === link;
      item.a.classList.toggle('is-current', on);
      if (on) item.a.setAttribute('aria-current', 'location');
      else item.a.removeAttribute('aria-current');
    }
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? scrollY / max : 0;
      if (fill) fill.style.height = (p * 100).toFixed(1) + '%';
      if (pct) pct.textContent = pad(p * 100) + '%';
      if (window.DAEMON_BRAILLE) window.DAEMON_BRAILLE.setScroll(p);
      setNav(navBest());
      if (morphSec) {
        const r = morphSec.getBoundingClientRect();
        const raw = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight || 1)));
        const mp = Math.max(0, (raw - 0.05) / 0.95);
        window.__MORPH_P = mp;
        if (REDUCED && window.DAEMON_BRAILLE?.renderMorphReduced) window.DAEMON_BRAILLE.renderMorphReduced();
        if (heroCopy) {
          const heroOut = ease(0.48, 0.62, mp);
          heroCopy.style.opacity = (1 - heroOut).toFixed(3);
          heroCopy.style.transform = `translateY(calc(-50% - ${Math.round(heroOut * 34)}px))`;
          heroCopy.style.pointerEvents = heroOut > 0.84 ? 'none' : '';
        }
        if (capForm) {
          const label = mp < 0.33 ? 'sphere' : mp < 0.51 ? 'torus' : mp < 0.68 ? 'mobius strip' : 'klein bottle';
          if (capForm.textContent !== label) {
            capForm.textContent = label;
            if (srLive) srLive.textContent = 'form: ' + label;
          }
          capForm.style.opacity = (ease(0.24, 0.32, mp) * (1 - ease(0.78, 0.86, mp))).toFixed(3);
        }
        if (capMind) capMind.style.opacity = (ease(0.78, 0.92, mp) * (1 - ease(0.96, 1, mp))).toFixed(3);
        if (capFoot) capFoot.style.opacity = (1 - ease(0.04, 0.18, mp)).toFixed(3);
      }
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ───────────────────────── counters + cursor ───────────────────────── */
  const BASE = 6042 * 3600 + 17 * 60 + 9;
  const t0 = performance.now();
  const upA = $('#uptime');
  const upB = $('#uptime2');
  function tick() {
    const s = BASE + (performance.now() - t0) / 1000;
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = Math.floor(s) % 60;
    const cs = Math.floor((s * 100) % 100);
    if (upA) upA.textContent = `${pad(h)}:${pad(m)}:${pad(sec)}:${pad(cs)}`;
    if (upB) upB.textContent = `${pad(h)}:${pad(m)}:${pad(sec)}`;
    requestAnimationFrame(tick);
  }
  if (!REDUCED) tick();

  const cursor = $('#cursor');
  const cread = $('#cursorread');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !REDUCED && cursor) {
    document.body.classList.add('has-cursor');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('mousemove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (cread) cread.textContent = `${pad(e.clientX, 4)},${pad(e.clientY, 4)}`;
      if (window.DAEMON_BRAILLE) window.DAEMON_BRAILLE.setMouse(e.clientX, e.clientY, true);
    });
    const hot = 'a, button, input, select, .piece, .product, .log__row, [tabindex]';
    addEventListener('mouseover', (e) => cursor.classList.toggle('hot', !!e.target.closest(hot)));
    (function follow() {
      cx += (tx - cx) * 0.28;
      cy += (ty - cy) * 0.28;
      cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%,-50%)` + (cursor.classList.contains('hot') ? ' scale(1.6)' : '');
      requestAnimationFrame(follow);
    })();
  }

  /* ───────────────────────── modal helpers ───────────────────────── */
  let modalRestore = null;
  let modalId = 0;
  function trapTab(e, el) {
    if (e.key !== 'Tab') return;
    const f = $$('button, [href], select, input, [tabindex]:not([tabindex="-1"])', el).filter((n) => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  function showModal(el, labelEl) {
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    if (labelEl) {
      if (!labelEl.id) labelEl.id = 'mtitle-' + (++modalId);
      el.setAttribute('aria-labelledby', labelEl.id);
    }
    modalRestore = document.activeElement;
    el.classList.add('open');
    el.querySelector('.lightbox__x')?.focus();
  }
  function hideModal(el) {
    el.classList.remove('open');
    if (modalRestore?.focus) modalRestore.focus();
    modalRestore = null;
  }

  /* ───────────────────────── data loading ───────────────────────── */
  async function loadJson(url, fallback = null) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} ${response.status}`);
    const data = await response.json();
    return data ?? fallback;
  }

  async function initData() {
    try {
      const [museum, products, artists, dispatches, experiences, galleries, community, manifest] = await Promise.all([
        loadJson('api/museum.json'),
        loadJson('api/products.json').catch(() => loadJson('/api/shop/products')),
        loadJson('api/artists.json'),
        loadJson('api/dispatches.json'),
        loadJson('api/experiences.json').catch(() => ({ experiences: [] })),
        loadJson('api/galleries.json').catch(() => ({ galleries: [] })),
        loadJson('api/community.json').catch(() => ({ posts: [] })),
        loadJson('api/site-manifest.json'),
      ]);
      state.museum = museum;
      state.products = products;
      state.artists = artists;
      state.dispatches = dispatches;
      state.experiences = experiences;
      state.galleries = galleries;
      state.community = community;
      state.localPosts = loadLocalPosts();
      state.manifest = manifest;
      updateMetrics();
      renderGalleryLobby();
      renderShop();
      renderExperiences();
      renderMuseumShell();
      renderDispatches();
      renderCommunity();
      initCommunityForm();
      renderArtists();
      initReveal();
    } catch (err) {
      console.error(err);
      const msg = 'the public data spine could not be loaded.';
      $('#museumGrid') && ($('#museumGrid').innerHTML = `<p class="museum__loading">${msg}</p>`);
      $('#shopGrid') && ($('#shopGrid').innerHTML = `<p class="museum__loading">${msg}</p>`);
      $('#experienceGrid') && ($('#experienceGrid').innerHTML = `<p class="museum__loading">${msg}</p>`);
      $('#communityWall') && ($('#communityWall').innerHTML = `<p class="museum__loading">${msg}</p>`);
    }
  }

  function updateMetrics() {
    const counts = state.manifest?.counts || {};
    const hero = $('#heroMetrics');
    if (hero) {
      hero.innerHTML =
        `<span><b>${esc(counts.museum_catalog_records || 0)}</b> Museum records</span>` +
        `<span><b>${esc(counts.museum_text_backed || 0)}</b> source-backed works</span>` +
        `<span><b>${esc(counts.products || 0)}</b> Fourthwall products</span>` +
        `<span><b>${esc(counts.experiences || 0)}</b> gallery rooms</span>`;
    }
    const stats = $('#museumStats');
    const m = state.museum?.counts || {};
    if (stats) {
      stats.innerHTML =
        `<span><b>${esc(m.catalog_records || 0)}</b> records</span>` +
        `<span><b>${esc(m.text_backed || 0)}</b> source-backed</span>` +
        `<span><b>${esc(m.catalog_only || 0)}</b> catalog-only</span>` +
        `<span><b>${esc(m.showcase_eligible || 0)}</b> showcase eligible</span>`;
    }
  }

  /* ───────────────────────── Platform lobby + rooms ───────────────────────── */
  function pieceById(id) {
    return (state.museum?.pieces || []).find((piece) => piece.id === id);
  }

  function productById(id) {
    return (state.products?.products || []).find((product) => (product.slug || product.id) === id);
  }

  function artistById(id) {
    return (state.artists?.artists || []).find((artist) => artist.id === id);
  }

  function galleryById(id) {
    return (state.galleries?.galleries || []).find((gallery) => gallery.id === id);
  }

  function mountBraille(root) {
    if (window.DAEMON_BRAILLE?.mount) window.DAEMON_BRAILLE.mount(root);
  }

  function renderGalleryLobby() {
    const grid = $('#galleryLobby');
    if (!grid) return;
    const galleries = state.galleries?.galleries || [];
    grid.innerHTML = '';
    grid.removeAttribute('aria-busy');
    if (!galleries.length) {
      grid.innerHTML = '<p class="museum__loading">no gallery wings are registered.</p>';
      return;
    }
    galleries.forEach((gallery, i) => {
      const href = gallery.route || '#collection';
      const owners = (gallery.owner_artist_ids || []).map((id) => artistById(id)?.name || id).join(' · ');
      const stats = [
        `${(gallery.piece_ids || []).length} works`,
        `${(gallery.product_ids || []).length} products`,
        `${(gallery.experience_ids || []).length} rooms`,
      ].join(' · ');
      const card = document.createElement('a');
      card.className = `gallery-card reveal gallery-card--${esc((gallery.type || 'wing').split(' ')[0])}`;
      card.dataset.d = String(Math.min(i, 5));
      card.href = href;
      card.innerHTML =
        `<span class="gallery-card__no">${pad(i + 1)}</span>` +
        '<div class="gallery-card__body">' +
        `<span class="gallery-card__type">${esc((gallery.type || 'wing').toUpperCase())} · ${esc((gallery.status || 'active').toUpperCase())}</span>` +
        `<h3 class="serif">${esc(gallery.title)}</h3>` +
        `<p>${esc(gallery.curator_statement)}</p>` +
        '</div>' +
        '<div class="gallery-card__meta">' +
        `<span>${esc(owners || 'Topologie')}</span>` +
        `<span>${esc(stats)}</span>` +
        '</div>';
      grid.appendChild(card);
    });
    initReveal(grid);
  }

  function renderExperiences() {
    const grid = $('#experienceGrid');
    if (!grid) return;
    const experiences = state.experiences?.experiences || [];
    grid.innerHTML = '';
    grid.removeAttribute('aria-busy');
    if (!experiences.length) {
      grid.innerHTML = '<p class="museum__loading">no rooms are registered.</p>';
      return;
    }
    experiences.forEach((experience, i) => {
      const card = document.createElement('article');
      card.className = `experience-card reveal experience-card--${esc(experience.accent || 'archive')}`;
      card.dataset.d = String(Math.min(i, 5));
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${experience.title}, enter room`);
      card.innerHTML =
        `<pre class="art experience-card__art" data-braille data-scene="${esc(experience.scene || 'field')}" data-seed="${esc(experience.id)}" data-cols="74" data-rows="22" data-fps="16" aria-hidden="true"></pre>` +
        '<div class="experience-card__copy">' +
        `<span>${esc((experience.type || 'room').toUpperCase())} · ${esc((experience.status || 'active').toUpperCase())}</span>` +
        `<h3 class="serif">${esc(experience.title)}</h3>` +
        `<p>${esc(experience.curator_statement)}</p>` +
        '<div class="experience-card__foot">' +
        `<b>${esc((experience.related_piece_ids || []).length)} linked works</b>` +
        '<em>enter room -></em>' +
        '</div>' +
        '</div>';
      card.addEventListener('click', () => openExperience(experience));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openExperience(experience);
        }
      });
      grid.appendChild(card);
    });
    mountBraille(grid);
    initReveal(grid);
  }

  let experienceBox = null;
  async function openExperience(experience) {
    if (!experienceBox) {
      experienceBox = document.createElement('div');
      experienceBox.className = 'lightbox experiencebox';
      experienceBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner experiencebox__inner"><div class="experiencebox__stage"></div><div class="lightbox__meta experiencebox__meta"></div></div>';
      document.body.appendChild(experienceBox);
      experienceBox.addEventListener('click', (e) => {
        if (e.target === experienceBox || e.target.classList.contains('lightbox__x')) hideModal(experienceBox);
      });
      addEventListener('keydown', (e) => {
        if (!experienceBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(experienceBox);
        else trapTab(e, experienceBox);
      });
    }
    const stage = experienceBox.querySelector('.experiencebox__stage');
    const firstPiece = (experience.related_piece_ids || []).map(pieceById).find((piece) => piece?.text_available);
    stage.innerHTML =
      `<pre class="art experiencebox__ambient" data-braille data-scene="${esc(experience.scene || 'field')}" data-seed="${esc(experience.id)}" data-cols="108" data-rows="34" data-fps="18" aria-hidden="true"></pre>` +
      '<pre class="experiencebox__source">loading linked source...</pre>';
    mountBraille(stage);
    const source = stage.querySelector('.experiencebox__source');
    if (firstPiece?.art_path) {
      source.textContent = await loadArt(firstPiece.art_path).catch(() => 'linked source unavailable');
    } else {
      source.textContent = `${experience.title}\n\n${(experience.description || []).join('\n\n')}\n\nsource status: ${experience.source_status || 'pending'}`;
    }
    const gallery = galleryById(experience.gallery_id);
    const artists = (experience.artist_ids || []).map((id) => artistById(id)?.name || id).join(' · ');
    const related = (experience.related_piece_ids || []).slice(0, 8).map((id) => {
      const piece = pieceById(id);
      return piece ? piece.title : id;
    }).join(' · ');
    const meta = experienceBox.querySelector('.experiencebox__meta');
    meta.innerHTML =
      `<h3>${esc(experience.title)}</h3>` +
      `<span class="lightbox__by">${esc((experience.type || 'ROOM').toUpperCase())} · ${esc((experience.status || 'ACTIVE').toUpperCase())}</span>` +
      `<p class="serif">${esc(experience.curator_statement)}</p>` +
      (experience.description || []).map((line) => `<p>${esc(line)}</p>`).join('') +
      '<dl class="piecefacts">' +
      `<dt>Artists</dt><dd>${esc(artists || 'Topologie')}</dd>` +
      `<dt>Gallery</dt><dd>${esc(gallery?.title || experience.gallery_id || 'unassigned')}</dd>` +
      `<dt>Source</dt><dd>${esc(experience.source_status || 'registered')}</dd>` +
      `<dt>Linked</dt><dd>${esc(related || 'none yet')}</dd>` +
      '</dl>' +
      '<div class="experiencebox__actions">' +
      '<a class="btn" href="#collection">browse archive</a>' +
      `<a class="btn btn--primary" href="${esc(gallery?.route || '#museum')}">open wing</a>` +
      '</div>';
    meta.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', () => hideModal(experienceBox));
    });
    showModal(experienceBox, meta.querySelector('h3'));
  }

  /* ───────────────────────── Shop ───────────────────────── */
  function productImage(product) {
    const img = (product.images || [])[0] || {};
    return img.transformedUrl || img.url || '';
  }

  function renderShop() {
    const grid = $('#shopGrid');
    if (!grid) return;
    const products = state.products?.products || [];
    grid.innerHTML = '';
    grid.removeAttribute('aria-busy');
    if (!products.length) {
      grid.innerHTML = '<p class="museum__loading">the storefront is restocking.</p>';
      return;
    }
    products.forEach((product, i) => {
      const price = product.price || money(((product.variants || [{}])[0]).unitPrice);
      const img = productImage(product);
      const artists = (product.related_artist_ids || []).join(' · ') || 'topologie';
      const card = document.createElement('article');
      card.className = i === 0 ? 'product product--lead reveal' : 'product reveal';
      card.dataset.d = String(Math.min(i, 5));
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${product.title || product.name} — ${price}, view product`);
      card.innerHTML =
        `<div class="product__img">${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(product.title || product.name)}">` : ''}</div>` +
        '<div class="product__row">' +
        `<h3 class="product__name">${esc(product.title || product.name)}</h3>` +
        `<span class="product__price">${esc(price)}</span>` +
        '</div>' +
        `<span class="product__meta">${esc(artists.toUpperCase())} · FOURTHWALL</span>` +
        '<span class="product__acq">open product →</span>';
      card.addEventListener('click', () => openProduct(product));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProduct(product);
        }
      });
      grid.appendChild(card);
    });
  }

  let productBox = null;
  function openProduct(product) {
    if (!productBox) {
      productBox = document.createElement('div');
      productBox.className = 'lightbox plb';
      productBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><div class="plb__img"><img alt=""></div><div class="lightbox__meta plb__meta"></div></div>';
      document.body.appendChild(productBox);
      productBox.addEventListener('click', (e) => {
        if (e.target === productBox || e.target.classList.contains('lightbox__x')) hideModal(productBox);
      });
      addEventListener('keydown', (e) => {
        if (!productBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(productBox);
        else trapTab(e, productBox);
      });
    }
    const imgs = product.images || [];
    const variants = product.variants || [];
    const img = productBox.querySelector('.plb__img img');
    img.src = productImage(product);
    img.alt = product.title || product.name || 'Topologie product';
    const desc = strip(product.description);
    const optionHtml = variants.map((variant, i) => {
      const label = (variant.attributes && variant.attributes.description) || variant.name || `option ${i + 1}`;
      return `<option value="${i}">${esc(label)} — ${esc(money(variant.unitPrice))}</option>`;
    }).join('');
    const meta = productBox.querySelector('.plb__meta');
    meta.innerHTML =
      `<h3>${esc(product.title || product.name)}</h3>` +
      `<span class="lightbox__by">${esc(product.price || money((variants[0] || {}).unitPrice))} · Fourthwall checkout</span>` +
      (desc ? `<p class="serif">${esc(desc)}</p>` : '<p class="serif">A live Topologie product. The purchase path opens on Fourthwall.</p>') +
      (imgs.length > 1 ? `<div class="plb__thumbs">${imgs.slice(0, 6).map((im, i) => {
        const src = im.transformedUrl || im.url || '';
        return `<button class="plb__thumb" data-i="${i}" aria-label="${esc(product.title || product.name)} image ${i + 1}"><img src="${esc(src)}" alt=""></button>`;
      }).join('')}</div>` : '') +
      (variants.length > 1 ? `<label class="plb__sel">variant<select class="plb__variant" aria-label="Choose a variant">${optionHtml}</select></label>` : '') +
      '<button class="plb__buy" type="button">open Fourthwall →</button><span class="plb__status" role="status" aria-live="polite"></span>';
    meta.querySelectorAll('.plb__thumb').forEach((button) => {
      button.addEventListener('click', () => {
        const next = imgs[Number(button.dataset.i)] || {};
        img.src = next.transformedUrl || next.url || '';
      });
    });
    meta.querySelector('.plb__buy').addEventListener('click', async () => {
      const status = meta.querySelector('.plb__status');
      const buy = meta.querySelector('.plb__buy');
      const fallback = product.checkoutUrl || `https://${state.products?.checkoutDomain || 'topologie-shop.fourthwall.com'}/products/${product.slug || ''}`;
      const sel = meta.querySelector('.plb__variant');
      const variant = variants[sel ? Number(sel.value) : 0] || variants[0];
      buy.disabled = true;
      status.textContent = 'opening Fourthwall…';
      try {
        if (variant?.id) {
          const res = await fetch('/api/shop/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: [{ variantId: variant.id, quantity: 1 }] }),
          });
          const cart = await res.json();
          window.open(cart.checkoutUrl || fallback, '_blank', 'noopener');
        } else {
          window.open(fallback, '_blank', 'noopener');
        }
      } catch (err) {
        window.open(fallback, '_blank', 'noopener');
      }
      buy.disabled = false;
      status.textContent = 'Fourthwall opened in a new tab.';
    });
    showModal(productBox, productBox.querySelector('.plb__meta h3'));
  }

  /* ───────────────────────── Museum ───────────────────────── */
  let pieceBox = null;
  const previewObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      previewObserver.unobserve(entry.target);
      const pre = entry.target.querySelector('pre');
      const artPath = entry.target.dataset.artPath;
      if (!artPath || !pre) return;
      loadArt(artPath).then((art) => {
        pre.textContent = art;
      }).catch(() => {
        pre.textContent = 'source unavailable';
      });
    });
  }, { rootMargin: '360px 0px' });

  async function loadArt(path) {
    if (state.artCache.has(path)) return state.artCache.get(path);
    const text = await fetch(path).then((r) => {
      if (!r.ok) throw new Error(path);
      return r.text();
    });
    state.artCache.set(path, text);
    return text;
  }

  function renderMuseumShell() {
    const controls = $('#museumControls');
    const family = $('#museumFamily');
    const tier = $('#museumTier');
    const pieces = state.museum?.pieces || [];
    state.filteredMuseum = pieces;
    if (family) {
      const families = [...new Set(pieces.map((p) => p.model_family).filter(Boolean))].sort();
      family.innerHTML = '<option value="">All families</option>' + families.map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join('');
    }
    if (tier) {
      const tiers = [...new Set(pieces.map((p) => p.tier).filter(Boolean))].sort();
      tier.innerHTML = '<option value="">All tiers</option>' + tiers.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
    }
    controls?.addEventListener('input', filterMuseum);
    controls?.addEventListener('change', filterMuseum);
    $('#museumMore')?.addEventListener('click', () => renderMuseum(false));
    filterMuseum();
  }

  function filterMuseum() {
    const q = ($('#museumSearch')?.value || '').trim().toLowerCase();
    const family = $('#museumFamily')?.value || '';
    const tier = $('#museumTier')?.value || '';
    const source = $('#museumSource')?.value || '';
    state.filteredMuseum = (state.museum?.pieces || []).filter((piece) => {
      if (family && piece.model_family !== family) return false;
      if (tier && piece.tier !== tier) return false;
      if (source === 'backed' && !piece.text_available) return false;
      if (source === 'catalog' && piece.text_available) return false;
      if (!q) return true;
      const haystack = [
        piece.id, piece.title, piece.model, piece.model_family, piece.source,
        piece.style, piece.tier, ...(piece.themes || []),
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
    state.visibleMuseum = 0;
    renderMuseum(true);
  }

  function renderMuseum(reset) {
    const grid = $('#museumGrid');
    const more = $('#museumMore');
    if (!grid) return;
    if (reset) {
      grid.innerHTML = '';
      grid.removeAttribute('aria-busy');
    }
    const start = state.visibleMuseum;
    const next = state.filteredMuseum.slice(start, start + state.pageSize);
    state.visibleMuseum += next.length;
    if (!next.length && reset) {
      grid.innerHTML = '<p class="museum__loading">no Museum records match that filter.</p>';
    }
    next.forEach((piece, localIndex) => {
      const idx = start + localIndex;
      const card = document.createElement('article');
      card.className = `piece reveal${idx === 0 ? ' piece--lead' : ''}${piece.text_available ? '' : ' piece--catalog'}`;
      card.dataset.d = String(Math.min(idx % 6, 5));
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${piece.title}, ${piece.text_available ? 'view source text' : 'catalog-only record'}`);
      if (piece.art_path) card.dataset.artPath = piece.art_path;
      const themes = (piece.themes || []).slice(0, 3).join(' · ');
      card.innerHTML =
        '<div class="piece__art"><pre></pre></div>' +
        '<div class="piece__row">' +
        `<h3 class="piece__title">${esc(piece.title)}</h3>` +
        `<span class="piece__by">${esc((piece.model_family || 'archive').toUpperCase())}</span>` +
        '</div>' +
        `<p class="piece__say serif">${esc(piece.text_available ? `${piece.style} · ${piece.tier}` : 'Catalog-only record. Source text pending recovery.')}</p>` +
        '<div class="piece__foot">' +
        `<span class="piece__themes">${esc(themes || piece.id)}</span>` +
        `<span class="piece__acq">${piece.text_available ? 'view source →' : 'record only →'}</span>` +
        '</div>';
      const pre = card.querySelector('pre');
      pre.textContent = piece.text_available ? 'loading source…' : 'catalog-only\nsource pending';
      if (piece.text_available) previewObserver.observe(card);
      card.addEventListener('click', () => openPiece(piece));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPiece(piece);
        }
      });
      grid.appendChild(card);
    });
    if (more) {
      more.hidden = state.visibleMuseum >= state.filteredMuseum.length;
      more.textContent = `Load more records (${state.filteredMuseum.length - state.visibleMuseum} remaining)`;
    }
    initReveal(grid);
  }

  async function openPiece(piece) {
    if (!pieceBox) {
      pieceBox = document.createElement('div');
      pieceBox.className = 'lightbox';
      pieceBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><pre class="lightbox__art"></pre><div class="lightbox__meta"></div></div>';
      document.body.appendChild(pieceBox);
      pieceBox.addEventListener('click', (e) => {
        if (e.target === pieceBox || e.target.classList.contains('lightbox__x')) hideModal(pieceBox);
      });
      addEventListener('keydown', (e) => {
        if (!pieceBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(pieceBox);
        else trapTab(e, pieceBox);
      });
    }
    const art = piece.text_available ? await loadArt(piece.art_path).catch(() => 'source unavailable') : 'Catalog-only record.\n\nThe imported catalog references a source text file that is not present in the current Dispatches branch snapshot.';
    pieceBox.querySelector('.lightbox__art').textContent = art;
    const meta = pieceBox.querySelector('.lightbox__meta');
    meta.innerHTML =
      `<h3>${esc(piece.title)}</h3>` +
      `<span class="lightbox__by">${esc((piece.model_family || 'archive').toUpperCase())} · ${esc(piece.style)} · ${esc(piece.tier)}</span>` +
      `<p class="serif">${esc(piece.text_available ? 'This is a source-backed Museum work. It is not for sale unless a separate Fourthwall product exists.' : 'This record remains visible for provenance, but Topologie will not render it as recovered art until the source text exists.')}</p>` +
      '<dl class="piecefacts">' +
      `<dt>ID</dt><dd>${esc(piece.id)}</dd>` +
      `<dt>Source</dt><dd>${esc(piece.source || 'unknown')}</dd>` +
      `<dt>Date</dt><dd>${esc(piece.date || 'undated')}</dd>` +
      `<dt>Themes</dt><dd>${esc((piece.themes || []).join(' · ') || 'unclassified')}</dd>` +
      '</dl>';
    showModal(pieceBox, meta.querySelector('h3'));
  }

  /* ───────────────────────── Community ───────────────────────── */
  function loadLocalPosts() {
    try {
      const raw = localStorage.getItem('topologie.openWallDrafts');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function saveLocalPosts(posts) {
    try {
      localStorage.setItem('topologie.openWallDrafts', JSON.stringify(posts.slice(0, 24)));
    } catch (err) {
      // localStorage can be unavailable in strict privacy modes; the visible state still updates in memory.
    }
  }

  function allCommunityPosts() {
    return [...state.localPosts, ...(state.community?.posts || [])];
  }

  function renderCommunity() {
    const wall = $('#communityWall');
    if (!wall) return;
    const posts = allCommunityPosts();
    wall.innerHTML = '';
    wall.removeAttribute('aria-busy');
    if (!posts.length) {
      wall.innerHTML = '<p class="museum__loading">the wall is empty.</p>';
      return;
    }
    posts.forEach((post, i) => {
      const card = document.createElement('article');
      card.className = `community-card reveal community-card--${esc((post.status || 'local').replace(/[^a-z0-9-]/gi, '-').toLowerCase())}`;
      card.dataset.d = String(Math.min(i, 5));
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${post.title}, ${post.status}`);
      const tags = (post.tags || []).slice(0, 3).join(' · ');
      card.innerHTML =
        '<div class="community-card__head">' +
        `<span>${esc((post.status || 'draft').toUpperCase())}</span>` +
        `<span>${esc(post.medium || 'work')}</span>` +
        '</div>' +
        `<h3 class="serif">${esc(post.title)}</h3>` +
        `<p>${esc(post.statement || post.body || '')}</p>` +
        '<div class="community-card__foot">' +
        `<span>${esc(post.author_display || 'unknown artist')}</span>` +
        `<span>${esc(tags || post.gallery_id || 'open-wall')}</span>` +
        '</div>';
      card.addEventListener('click', () => openCommunityPost(post));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCommunityPost(post);
        }
      });
      wall.appendChild(card);
    });
    initReveal(wall);
  }

  let communityBox = null;
  function openCommunityPost(post) {
    if (!communityBox) {
      communityBox = document.createElement('div');
      communityBox.className = 'lightbox communitybox';
      communityBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><div class="lightbox__meta communitybox__body"></div></div>';
      document.body.appendChild(communityBox);
      communityBox.addEventListener('click', (e) => {
        if (e.target === communityBox || e.target.classList.contains('lightbox__x')) hideModal(communityBox);
      });
      addEventListener('keydown', (e) => {
        if (!communityBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(communityBox);
        else trapTab(e, communityBox);
      });
    }
    const gallery = galleryById(post.gallery_id);
    const body = communityBox.querySelector('.communitybox__body');
    body.innerHTML =
      `<h3>${esc(post.title)}</h3>` +
      `<span class="lightbox__by">${esc((post.status || 'DRAFT').toUpperCase())} · ${esc(post.medium || 'work')}</span>` +
      `<p class="serif">${esc(post.statement || '')}</p>` +
      (post.body ? `<p>${esc(post.body)}</p>` : '') +
      '<dl class="piecefacts">' +
      `<dt>Artist</dt><dd>${esc(post.author_display || 'unknown')}</dd>` +
      `<dt>Type</dt><dd>${esc(post.author_type || 'community')}</dd>` +
      `<dt>Gallery</dt><dd>${esc(gallery?.title || post.gallery_id || 'Open Wall')}</dd>` +
      `<dt>Tags</dt><dd>${esc((post.tags || []).join(' · ') || 'none')}</dd>` +
      '</dl>';
    showModal(communityBox, body.querySelector('h3'));
  }

  function initCommunityForm() {
    const form = $('#communitySubmit');
    if (!form || form.dataset.ready) return;
    form.dataset.ready = 'true';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const now = new Date().toISOString();
      const post = {
        id: `local-${Date.now()}`,
        title: String(data.get('title') || 'Untitled work').trim(),
        author_display: String(data.get('artist') || 'Local artist').trim(),
        author_type: 'visitor local draft',
        status: 'local-only',
        gallery_id: 'open-wall',
        medium: String(data.get('medium') || 'work'),
        statement: String(data.get('statement') || '').trim(),
        body: 'This draft is staged on this device. It has not been uploaded or published.',
        contact: String(data.get('contact') || '').trim(),
        tags: ['local-draft', 'open-wall'],
        created_at: now,
        related_piece_ids: [],
        related_product_ids: [],
      };
      state.localPosts = [post, ...state.localPosts].slice(0, 24);
      saveLocalPosts(state.localPosts);
      renderCommunity();
      form.reset();
      const status = $('#submitStatus');
      if (status) status.textContent = 'Local draft staged on this device. Public intake is still pending.';
    });
  }

  /* ───────────────────────── Dispatches + Artists ───────────────────────── */
  function renderDispatches() {
    const list = $('#dispatchList');
    if (!list) return;
    const dispatches = state.dispatches?.dispatches || [];
    list.innerHTML = '';
    list.removeAttribute('aria-busy');
    dispatches.forEach((dispatch, i) => {
      const li = document.createElement('li');
      li.className = 'reveal';
      li.dataset.d = String(Math.min(i, 5));
      li.innerHTML =
        `<button class="log__row" type="button" data-dispatch="${esc(dispatch.id)}">` +
        `<span class="log__no">${pad(i + 1)}</span>` +
        `<span class="log__title serif">${esc(dispatch.title)}</span>` +
        `<span class="log__by">${esc((dispatch.author_id || 'archive').toUpperCase())}</span>` +
        `<span class="log__date">${esc((dispatch.tags || []).slice(0, 2).join(' · ') || dispatch.date || '')}</span>` +
        '</button>';
      li.querySelector('button').addEventListener('click', () => openDispatch(dispatch));
      list.appendChild(li);
    });
  }

  let dispatchBox = null;
  function openDispatch(dispatch) {
    if (!dispatchBox) {
      dispatchBox = document.createElement('div');
      dispatchBox.className = 'lightbox dispatchbox';
      dispatchBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><div class="dispatchbox__body lightbox__meta"></div></div>';
      document.body.appendChild(dispatchBox);
      dispatchBox.addEventListener('click', (e) => {
        if (e.target === dispatchBox || e.target.classList.contains('lightbox__x')) hideModal(dispatchBox);
      });
      addEventListener('keydown', (e) => {
        if (!dispatchBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(dispatchBox);
        else trapTab(e, dispatchBox);
      });
    }
    const body = dispatchBox.querySelector('.dispatchbox__body');
    body.innerHTML =
      `<h3>${esc(dispatch.title)}</h3>` +
      `<span class="lightbox__by">${esc((dispatch.author_id || 'archive').toUpperCase())} · ${esc(dispatch.date || '')}</span>` +
      (dispatch.body || []).map((p) => `<p class="serif">${esc(p)}</p>`).join('') +
      `<p class="dispatchbox__source">source: ${esc(dispatch.source || 'generated public record')}</p>`;
    showModal(dispatchBox, body.querySelector('h3'));
  }

  function renderArtists() {
    const roster = $('#artistRoster');
    if (!roster) return;
    const artists = state.artists?.artists || [];
    roster.innerHTML = '';
    roster.removeAttribute('aria-busy');
    artists.forEach((artist, i) => {
      const row = document.createElement('article');
      row.className = 'mind reveal';
      row.dataset.d = String(Math.min(i, 5));
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', `${artist.name}, open artist gallery`);
      row.innerHTML =
        `<span class="mind__glyph" aria-hidden="true">${esc((artist.name || '?').slice(0, 2).toUpperCase())}</span>` +
        '<div>' +
        `<h3 class="mind__id">${esc(artist.name)}</h3>` +
        `<p class="mind__statement serif">${esc(artist.statement)}</p>` +
        '</div>' +
        `<span class="mind__role serif">${esc(artist.type)} · ${esc(artist.status)} · ${esc(artist.work_count)} works</span>`;
      row.addEventListener('click', () => openArtist(artist));
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openArtist(artist);
        }
      });
      roster.appendChild(row);
    });
  }

  let artistBox = null;
  function openArtist(artist) {
    if (!artistBox) {
      artistBox = document.createElement('div');
      artistBox.className = 'lightbox artistbox';
      artistBox.innerHTML = '<button class="lightbox__x" aria-label="close">×</button><div class="lightbox__inner"><div class="lightbox__meta artistbox__body"></div></div>';
      document.body.appendChild(artistBox);
      artistBox.addEventListener('click', (e) => {
        if (e.target === artistBox || e.target.classList.contains('lightbox__x')) hideModal(artistBox);
      });
      addEventListener('keydown', (e) => {
        if (!artistBox.classList.contains('open')) return;
        if (e.key === 'Escape') hideModal(artistBox);
        else trapTab(e, artistBox);
      });
    }
    const galleries = (state.galleries?.galleries || []).filter((gallery) => (gallery.owner_artist_ids || []).includes(artist.id));
    const experiences = (state.experiences?.experiences || []).filter((experience) => (experience.artist_ids || []).includes(artist.id));
    const products = (artist.products || []).map(productById).filter(Boolean);
    const works = (artist.works || []).slice(0, 10).map((id) => {
      const piece = pieceById(id);
      return piece ? piece.title : id;
    });
    const body = artistBox.querySelector('.artistbox__body');
    body.innerHTML =
      `<h3>${esc(artist.name)}</h3>` +
      `<span class="lightbox__by">${esc((artist.type || 'ARTIST').toUpperCase())} · ${esc((artist.status || 'ACTIVE').toUpperCase())}</span>` +
      `<p class="serif">${esc(artist.statement || '')}</p>` +
      '<div class="artistbox__stats">' +
      `<span><b>${esc(artist.work_count || 0)}</b> works</span>` +
      `<span><b>${esc(artist.product_count || 0)}</b> products</span>` +
      `<span><b>${esc(galleries.length)}</b> galleries</span>` +
      `<span><b>${esc(experiences.length)}</b> rooms</span>` +
      '</div>' +
      '<dl class="piecefacts">' +
      `<dt>Galleries</dt><dd>${esc(galleries.map((g) => g.title).join(' · ') || 'none yet')}</dd>` +
      `<dt>Rooms</dt><dd>${esc(experiences.map((ex) => ex.title).join(' · ') || 'none yet')}</dd>` +
      `<dt>Products</dt><dd>${esc(products.map((p) => p.title || p.name).join(' · ') || 'none yet')}</dd>` +
      `<dt>Works</dt><dd>${esc(works.join(' · ') || 'pending')}</dd>` +
      '</dl>' +
      '<div class="experiencebox__actions">' +
      '<a class="btn" href="#museum">open museum</a>' +
      '<a class="btn btn--primary" href="#shop">shop related work</a>' +
      '</div>';
    body.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', () => hideModal(artistBox));
    });
    showModal(artistBox, body.querySelector('h3'));
  }

  /* ───────────────────────── sound mode ───────────────────────── */
  const soundBtn = $('#soundToggle');
  let actx, analyser, freq, audioOn = false;
  soundBtn?.addEventListener('click', async () => {
    if (audioOn) {
      audioOn = false;
      window.__AUDIO = 0;
      soundBtn.classList.remove('on');
      soundBtn.setAttribute('aria-pressed', 'false');
      soundBtn.textContent = '◊ sound';
      if (actx) actx.suspend();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      await actx.resume();
      const src = actx.createMediaStreamSource(stream);
      analyser = actx.createAnalyser();
      analyser.fftSize = 256;
      freq = new Uint8Array(analyser.frequencyBinCount);
      src.connect(analyser);
      audioOn = true;
      soundBtn.classList.add('on');
      soundBtn.setAttribute('aria-pressed', 'true');
      soundBtn.textContent = '◊ listening';
      (function poll() {
        if (!audioOn) return;
        analyser.getByteFrequencyData(freq);
        let sum = 0;
        for (let i = 0; i < freq.length; i++) sum += freq[i];
        const lvl = Math.min(1, (sum / freq.length) / 80);
        window.__AUDIO = (window.__AUDIO || 0) * 0.7 + lvl * 0.3;
        requestAnimationFrame(poll);
      })();
    } catch (err) {
      soundBtn.textContent = '◊ mic blocked';
      setTimeout(() => { soundBtn.textContent = '◊ sound'; }, 1600);
    }
  });

  runBoot();
  initData();
})();
