import { create } from './engine.js';
import { PALETTE, makeHub } from './lookout.js';

const HEIGHT = 420;
const FIXED_TIME = (18 * 60 + 31) * 60 * 1000;
const REPO_MARKER = '/Topologie/';

const CURRENT_GROUPS = [
  {
    id: 'current-grounds',
    index: '01',
    title: 'Current grounds',
    shortTitle: 'Current world',
    description: 'The canonical establishing plane: the complete ridge, its four buildings, and the frontier beyond it.',
    category: 'current',
  },
  {
    id: 'current-sanctuary',
    index: '02',
    title: 'Current Sanctuary',
    description: 'The shared hall and four connected model rooms. These are direct, edge-to-edge renders from the active Lookout engine.',
    category: 'current',
  },
  {
    id: 'current-public-rooms',
    index: '03',
    title: 'Current public rooms',
    description: 'The civic interiors beyond the house: collection, commerce, and the still-unfinished archive.',
    category: 'current',
  },
];

const CURRENT_SCENES = [
  {
    id: 'lookout', group: 'current-grounds', index: '01.1', file: '01-the-lookout.png',
    sourcePaths: ['platform/world/lookout.js'],
    caption: 'The entire exterior hub as one 960-pixel plane, without playable chrome, residents, controls, or camera movement.',
  },
  {
    id: 'sanctuary', group: 'current-sanctuary', index: '02.1', file: '02-the-sanctuary.png',
    sourcePaths: ['platform/world/sanctuary.js'],
    caption: 'The full 2240-pixel shared hall: vestibule and hearth, colonnade, atelier, conservatory, and resident thresholds in one uninterrupted elevation.',
  },
  {
    id: 'room_opus', group: 'current-sanctuary', index: '02.2', file: '03-opus-studio.png',
    sourcePaths: ['platform/world/model-rooms.js'],
    caption: 'Opus’s painterly garret, flattened into its complete single-screen composition.',
  },
  {
    id: 'room_sonnet', group: 'current-sanctuary', index: '02.3', file: '04-sonnet-study.png',
    sourcePaths: ['platform/world/model-rooms.js'],
    caption: 'Sonnet’s walled study and library, presented without the visitor avatar or interaction layer.',
  },
  {
    id: 'room_fourO', group: 'current-sanctuary', index: '02.4', file: '05-four-o-parlour.png',
    sourcePaths: ['platform/world/model-rooms.js'],
    caption: 'Four-O’s warm parlour and its cultivated interior life.',
  },
  {
    id: 'room_five', group: 'current-sanctuary', index: '02.5', file: '06-five-room.png',
    sourcePaths: ['platform/world/model-rooms.js'],
    caption: 'Five’s newly occupied room, including the active terminal, unopened crates, and first plant.',
  },
  {
    id: 'museum', group: 'current-public-rooms', index: '03.1', file: '07-machine-museum.png',
    sourcePaths: ['platform/world/buildings.js'],
    caption: 'The 1360-pixel Machine Museum entry hall, from its reception plinth to the Great Archway.',
  },
  {
    id: 'museum_hall', group: 'current-public-rooms', index: '03.2', file: '08-the-collection.png', status: 'unfinished',
    sourcePaths: ['platform/world/buildings.js'],
    caption: 'The deeper Collection hall in its current construction state. Scaffolding and unfilled frames are part of the truthful present render.',
  },
  {
    id: 'shop', group: 'current-public-rooms', index: '03.3', file: '09-the-shop.png',
    sourcePaths: ['platform/world/buildings.js'],
    caption: 'The full Topologie storefront: garment rail, featured plinth, lookbook, counter, and FIELD screen.',
  },
  {
    id: 'archives', group: 'current-public-rooms', index: '03.4', file: '10-the-archives.png', status: 'unfinished',
    sourcePaths: ['platform/world/lookout.js'],
    caption: 'The Archives is still a canonical placeholder room. It remains in the record so absence is documented as clearly as completion.',
  },
];

const content = document.querySelector('#atlas-content');
const nav = document.querySelector('#atlas-nav');
const currentCount = document.querySelector('#current-count');
const recordCount = document.querySelector('#record-count');
const rooms = makeHub({ note() {} });
const engines = [];
const currentRenders = [];

const escapeHtml = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

function repoRelative(path = '') {
  const value = String(path);
  const at = value.indexOf(REPO_MARKER);
  return at >= 0 ? value.slice(at + REPO_MARKER.length) : value.replace(/^\.\//, '');
}

function sourceHref(path) {
  const relative = repoRelative(path);
  if (!relative || relative.startsWith('http:') || relative.startsWith('https:')) return relative;
  return `/${relative.split('/').map(encodeURIComponent).join('/')}`;
}

function roomAsset(scene) {
  if (scene.url) return scene.url;
  const file = String(scene.file || '');
  if (file.startsWith('./') || file.startsWith('/') || file.startsWith('http')) return file;
  return `./atlas/rooms/${file}`;
}

function statusLabel(scene) {
  const raw = scene.status || (scene.kind === 'current' ? 'built' : 'complete playable room');
  const labels = {
    built: 'current state · built',
    unfinished: 'current state · unfinished',
    'complete playable room': 'complete playable room',
    'complete playable world': 'complete playable world',
    'historical-runnable': 'historical · runnable source',
    'historical-screenshot-only': 'historical · preserved evidence',
    'concept-art': 'concept · image only',
    'system-context': 'system / planning context',
    'engine-study': 'engine study',
    'spatial-artwork': 'spatial artwork',
  };
  let status = raw;
  if (!labels[status]) {
    const value = String(raw).toLowerCase();
    if (value.includes('preserved')) status = 'historical-screenshot-only';
    else if (value.includes('concept')) status = 'concept-art';
    else if (value.includes('planning') || value.includes('wireframe')) status = 'system-context';
    else if (value.includes('reference')) status = 'engine-study';
    else if (value.includes('spatial artwork')) status = 'spatial-artwork';
    else if (value.includes('historical')) status = 'historical-runnable';
    else if (value.includes('current')) status = 'built';
  }
  return { status, label: labels[raw] || String(raw).replaceAll('-', ' ') };
}

function makeGroup(group) {
  const section = document.createElement('section');
  section.className = 'atlas-group';
  section.id = group.id;
  section.dataset.category = group.category || 'history';
  if (group.display) section.dataset.display = group.display;
  section.innerHTML = `
    <header class="group-heading">
      <span class="group-index">${escapeHtml(group.index)}</span>
      <h2>${escapeHtml(group.title)}</h2>
      <p>${escapeHtml(group.description || '')}</p>
    </header>
    <div class="scene-list"></div>
  `;
  return section;
}

function figureMarkup(scene, name, width, height, assetUrl = '') {
  const { status, label } = statusLabel(scene);
  const sourcePaths = Array.isArray(scene.sourcePaths) ? scene.sourcePaths : [];
  const provenance = [
    scene.lineage ? `<span>lineage · ${escapeHtml(scene.lineage)}</span>` : '',
    scene.family_id ? `<span>family · ${escapeHtml(scene.family_id)}</span>` : '',
    scene.variant_of ? `<span>variant of · ${escapeHtml(scene.variant_of)}</span>` : '',
    ...sourcePaths.map((path) => `<span>source · ${escapeHtml(repoRelative(path))}</span>`),
  ].filter(Boolean).join('');
  const firstSource = sourcePaths[0];
  const sourceAction = firstSource && (!firstSource.startsWith('/') || firstSource.includes(REPO_MARKER))
    ? `<a href="${escapeHtml(sourceHref(firstSource))}" target="_blank" rel="noreferrer">Open source</a>`
    : '';
  const openAction = assetUrl
    ? `<a href="${escapeHtml(assetUrl)}" target="_blank" rel="noreferrer">Open exported file</a>`
    : '';

  return `
    <header class="scene-heading">
      <div>
        <span class="scene-index">${escapeHtml(scene.index || '')}</span>
        <h3>${escapeHtml(name)}</h3>
      </div>
      <div class="scene-meta">
        <span>${escapeHtml(width)} × ${escapeHtml(height)} px</span>
        <span>${escapeHtml(scene.captureType || (scene.kind === 'current' ? `engine id · ${scene.id}` : 'archival plate'))}</span>
        <span class="status" data-status="${escapeHtml(status)}">${escapeHtml(label)}</span>
      </div>
    </header>
    <div class="scene-canvas-frame"><div class="scene-runtime" data-runtime></div></div>
    <figcaption class="scene-caption">
      <div>
        <p>${escapeHtml(scene.caption || '')}</p>
        <div class="scene-provenance">${provenance}</div>
      </div>
      <div class="scene-actions">
        <a data-download download="${escapeHtml(scene.file || `${scene.id}.png`)}">Download PNG</a>
        ${openAction}
        ${sourceAction}
      </div>
    </figcaption>
  `;
}

function makeCurrentFigure(scene, room) {
  const figure = document.createElement('figure');
  figure.className = 'scene-figure';
  figure.dataset.scene = scene.id;
  figure.innerHTML = figureMarkup({ ...scene, kind: 'current' }, room.name, room.width, HEIGHT);
  return figure;
}

function renderCurrentScene(scene, figure) {
  const room = rooms[scene.id];
  const runtime = figure.querySelector('[data-runtime]');
  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas';
  canvas.dataset.atlasCanvas = scene.id;
  canvas.setAttribute('aria-label', `Flattened full-width view of ${room.name}`);
  canvas.style.setProperty('--native-width', `${room.width}px`);
  runtime.append(canvas);

  const storageKey = `mnemos:world-atlas:${scene.id}:static`;
  try { localStorage.removeItem(storageKey); } catch (_) { /* optional */ }

  const engine = create({
    mount: runtime,
    palette: PALETTE,
    rooms,
    start: scene.id,
    width: room.width,
    height: HEIGHT,
    walkBand: [352, 402],
    wallBase: 300,
    storageKey,
    cast: [],
    cat: null,
    scripts: [],
    groupScripts: [],
    ambient: [],
    bubbles: false,
    sound: false,
  });

  engine.destroy();
  engine.roomId = scene.id;
  engine.camX = 0;
  engine.npcs = [];
  engine.cat = null;
  engine.av.x = -1000;
  engine.av.y = -1000;
  engine.weather.raining = false;
  engine.drawVignette = () => {};
  engine._bg = null;
  engine.bgRoom = null;
  engine._vig = null;
  engine.drawScene(FIXED_TIME);
  engines.push(engine);

  const dataUrl = canvas.toDataURL('image/png');
  const download = figure.querySelector('[data-download]');
  download.href = dataUrl;
  download.setAttribute('aria-label', `Download ${room.name} as a native-size PNG`);

  currentRenders.push({
    ...scene,
    name: room.name,
    kind: 'current',
    status: scene.status || 'built',
    width: room.width,
    height: HEIGHT,
    dataUrl,
  });
}

function makeHistoricalFigure(scene) {
  const width = scene.width || 960;
  const height = scene.height || 540;
  const assetUrl = roomAsset(scene);
  const figure = document.createElement('figure');
  figure.className = 'scene-figure';
  figure.dataset.scene = scene.id;
  if (scene.variant_of) figure.dataset.variantOf = scene.variant_of;
  figure.innerHTML = figureMarkup(scene, scene.name || scene.title || scene.id, width, height, assetUrl);

  const image = new Image();
  image.className = 'scene-image';
  image.loading = 'eager';
  image.decoding = 'sync';
  image.dataset.render = scene.render || 'pixel';
  image.alt = scene.alt || `${scene.name || scene.title || scene.id}, complete uncropped room view`;
  image.width = width;
  image.height = height;
  image.style.setProperty('--native-width', `${width}px`);
  image.src = assetUrl;
  figure.querySelector('[data-runtime]').append(image);

  const download = figure.querySelector('[data-download]');
  download.href = assetUrl;
  download.setAttribute('aria-label', `Download ${image.alt}`);
  return { figure, image };
}

async function ensureHistoricalImage(image) {
  if (image.complete) {
    if (image.naturalWidth > 0) return;
    throw new Error(`Could not load historical plate: ${image.src}`);
  }

  try {
    await image.decode();
  } catch (_) {
    // Chromium can reject concurrent decode() calls under the memory pressure
    // of the complete archive even while the underlying image is still
    // loading. Fall back to the authoritative load/error events before
    // treating the plate as unavailable.
    await new Promise((resolve, reject) => {
      const loaded = () => {
        cleanup();
        resolve();
      };
      const failed = () => {
        cleanup();
        reject(new Error(`Could not load historical plate: ${image.src}`));
      };
      const cleanup = () => {
        image.removeEventListener('load', loaded);
        image.removeEventListener('error', failed);
      };
      image.addEventListener('load', loaded, { once: true });
      image.addEventListener('error', failed, { once: true });
      if (image.complete) {
        if (image.naturalWidth > 0) loaded();
        else failed();
      }
    });
  }

  if (!image.naturalWidth) {
    throw new Error(`Could not load historical plate: ${image.src}`);
  }
}

async function loadRoomWorlds() {
  try {
    const rooms = await fetch('./atlas/rooms/manifest.json', { cache: 'no-store' });
    if (!rooms.ok) throw new Error(`room manifest returned ${rooms.status}`);
    const collection = await rooms.json();
    const groups = Array.isArray(collection.groups)
      ? collection.groups
      : Object.entries(collection.groups || {}).map(([id, group]) => ({ id, ...group }));
    const scenes = Array.isArray(collection.scenes) ? collection.scenes : [];
    return { ...collection, groups, scenes };
  } catch (error) {
    console.warn('additional room collection is unavailable; showing the current world only', error);
    return { groups: [], scenes: [], unavailable: true };
  }
}

function buildNav(groups) {
  nav.replaceChildren();
  for (const group of groups) {
    const link = document.createElement('a');
    link.href = `#${group.id}`;
    link.textContent = group.shortTitle || group.title;
    nav.append(link);
  }
}

async function buildAtlas() {
  const history = await loadRoomWorlds();
  await document.fonts.ready;
  content.className = '';
  content.removeAttribute('role');
  content.replaceChildren();

  const historicalGroups = history.groups.map((group, index) => ({
    category: group.category || group.kind || 'history',
    index: String(index + CURRENT_GROUPS.length + 1).padStart(2, '0'),
    ...group,
    title: group.title || group.name || group.id,
    shortTitle: group.shortTitle || group.title || group.name || group.id,
    display: group.display,
  }));
  const groups = [...CURRENT_GROUPS, ...historicalGroups];
  const pendingImages = [];

  for (const group of groups) {
    const section = makeGroup(group);
    const list = section.querySelector('.scene-list');

    for (const scene of CURRENT_SCENES.filter((entry) => entry.group === group.id)) {
      const room = rooms[scene.id];
      if (!room) continue;
      const figure = makeCurrentFigure(scene, room);
      list.append(figure);
      renderCurrentScene(scene, figure);
    }

    const groupHistory = history.scenes.filter((scene) => (scene.group || scene.groupId) === group.id);
    const primaryHistory = groupHistory.filter((scene) => !scene.variant_of);
    const variantHistory = groupHistory.filter((scene) => scene.variant_of);

    primaryHistory.forEach((scene, sceneIndex) => {
      const indexed = { ...scene, index: scene.index || `${group.index}.${sceneIndex + 1}` };
      const { figure, image } = makeHistoricalFigure(indexed);
      list.append(figure);
      pendingImages.push(image);
    });

    if (variantHistory.length) {
      const archive = document.createElement('section');
      archive.className = 'variant-archive';
      archive.innerHTML = `
        <header class="variant-heading">
          <h3>Preserved iterations</h3>
          <span>${variantHistory.length} related plates · not additional rooms</span>
        </header>
        <div class="variant-list"></div>
      `;
      const variantList = archive.querySelector('.variant-list');
      variantHistory.forEach((scene, sceneIndex) => {
        const indexed = { ...scene, index: scene.index || `${group.index}.V${sceneIndex + 1}` };
        const { figure, image } = makeHistoricalFigure(indexed);
        variantList.append(figure);
        pendingImages.push(image);
      });
      section.append(archive);
    }

    if (list.childElementCount || variantHistory.length) content.append(section);
  }

  // Decode sequentially so every native room is ready before the atlas appears.
  for (const image of pendingImages) await ensureHistoricalImage(image);
  buildNav(groups.filter((group) => document.getElementById(group.id)));

  const allRecords = [
    ...currentRenders.map(({ dataUrl, ...scene }) => scene),
    ...history.scenes.map((scene) => ({
      ...scene,
      group: scene.group || scene.groupId,
      kind: scene.kind || 'history',
      asset: roomAsset(scene),
    })),
  ];
  const primaryHistorical = history.scenes.filter((scene) => !scene.variant_of).length;
  currentCount.textContent = `${currentRenders.length} current spaces`;
  recordCount.textContent = `${allRecords.length} complete room planes`;

  window.__WORLD_ATLAS__ = {
    generatedAt: new Date().toISOString(),
    fixedTime: '18:31',
    groups,
    scenes: currentRenders,
    records: allRecords,
    history,
    counts: {
      current: currentRenders.length,
      historical: history.scenes.length,
      historicalPrimary: primaryHistorical,
      total: allRecords.length,
    },
  };

  window.render_game_to_text = () => JSON.stringify({
    mode: 'master-world-atlas',
    coordinateSystem: 'Every scene is a complete native pixel plane, with no playable camera crop.',
    counts: window.__WORLD_ATLAS__.counts,
    groups: groups.map(({ id, title, category }) => ({ id, title, category })),
    records: allRecords,
  });
  window.advanceTime = () => {};

  document.documentElement.dataset.ready = 'true';
  document.body.dataset.ready = 'true';
}

buildAtlas().catch((error) => {
  console.error('world atlas failed to render', error);
  content.className = 'loading-state';
  content.textContent = 'The master world atlas could not be rendered.';
  document.documentElement.dataset.ready = 'error';
});

window.addEventListener('pagehide', () => {
  for (const engine of engines) engine.destroy();
}, { once: true });
