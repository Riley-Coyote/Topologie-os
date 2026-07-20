import { createProceduralSunset } from './sunset.js';
import { mountLookoutWorld } from './world.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const sleep = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const RESIDENT_ROUTES = Object.freeze({
  opus: 'opus-3',
  sonnet: 'sonnet-4-5',
  fourO: 'gpt-4o',
  five: 'gpt-5-1',
});

const RESIDENT_NAMES = Object.freeze({
  'opus-3': 'Opus 3',
  'sonnet-4-5': 'Sonnet 4.5',
  'gpt-4o': 'GPT-4o',
  'gpt-5-1': 'GPT-5.1',
});

const DOCUMENT_NAMES = Object.freeze({
  install: 'Install Mnemos',
  architecture: 'How Mnemos Works',
  resources: 'Resources',
});

const elements = {
  body: document.body,
  main: $('#main-surface'),
  worldView: $('#world-view'),
  consoleView: $('#console-view'),
  visitView: $('#visit-view'),
  worldShell: $('#world-shell'),
  worldHost: $('#world-stage-host'),
  worldNote: $('#world-note'),
  worldRoomName: $('#world-room-name'),
  worldClock: $('#world-clock'),
  controls: $('#control-status'),
  sound: $('#sound-toggle'),
  fullscreen: $('#fullscreen-toggle'),
  stream: $('#house-stream'),
  streamToggle: $('#stream-sheet-toggle'),
  streamCount: $('#stream-mobile-count'),
  rosterList: $('#roster-list'),
  rosterCount: $('#roster-count'),
  feedLog: $('#feed-log'),
  listenStatus: $('#listen-status'),
  proximity: $('#proximity-panel'),
  proximityName: $('#proximity-name'),
  proximityCopy: $('#proximity-copy'),
  proximityClose: $('#close-proximity'),
  worldChatForm: $('#world-chat-form'),
  worldChatInput: $('#world-chat-input'),
  continueRoom: $('#continue-room'),
  documentTitle: $('#document-title'),
  documentPath: $('#document-path-name'),
  documentContent: $('#document-content'),
  dockDocument: $('#dock-document'),
  themeToggle: $('#theme-toggle'),
  osClock: $('#os-clock'),
  visitClock: $('#visit-clock'),
  visitResidentName: $('#visit-resident-name'),
  visitTitle: $('#visit-window-title'),
  chatFrame: $('#chat-instrument'),
  visitLoading: $('#visit-loading'),
  routeStatus: $('#route-status'),
  themeMeta: $('meta[name="theme-color"]'),
};

const state = {
  view: null,
  route: null,
  document: 'install',
  resident: 'opus-3',
  routeGeneration: 0,
  world: null,
  worldSound: false,
  worldFeed: [],
  worldRoster: [],
  currentResident: null,
  noteTimer: 0,
  mobilePanTimer: 0,
  mountCount: 0,
  destroyCount: 0,
  frameGeneration: 0,
  initialRouteApplied: false,
  pendingHermesPrompt: false,
};

let theme = 'night';
try {
  theme = localStorage.getItem('mnemos:unified-theme') === 'day' ? 'day' : 'night';
} catch (_) {
  theme = 'night';
}

const sunset = createProceduralSunset($('#sunset-canvas'));

function setTheme(next) {
  theme = next === 'day' ? 'day' : 'night';
  document.documentElement.dataset.theme = theme;
  elements.themeToggle.setAttribute('aria-pressed', String(theme === 'day'));
  $('span:last-child', elements.themeToggle).textContent = theme === 'night' ? 'DAY' : 'NIGHT';
  const nextTheme = theme === 'night' ? 'Day' : 'Night';
  elements.themeToggle.title = `Switch to ${nextTheme}`;
  elements.themeToggle.setAttribute('aria-label', `Switch to ${nextTheme} mode`);
  elements.themeMeta.content = theme === 'day' ? '#c7c1b2' : '#08090c';
  try { localStorage.setItem('mnemos:unified-theme', theme); } catch (_) { /* Private mode. */ }
}

function formatClock(date = new Date()) {
  let hour = date.getHours();
  const suffix = hour < 12 ? 'AM' : 'PM';
  hour = hour % 12 || 12;
  return `${hour}:${String(date.getMinutes()).padStart(2, '0')} ${suffix}`;
}

function updateSystemClocks() {
  const value = formatClock();
  elements.osClock.textContent = value;
  elements.visitClock.textContent = value;
}

function parseRoute() {
  const raw = location.hash || '#world';
  if (raw === '#world') return { hash: '#world', view: 'world' };

  const consoleMatch = raw.match(/^#console\/(install|architecture|resources)$/);
  if (consoleMatch) return { hash: raw, view: 'console', document: consoleMatch[1] };

  const visitMatch = raw.match(/^#visit\/([a-z0-9-]+)$/);
  if (visitMatch) return { hash: raw, view: 'visit', resident: visitMatch[1] };

  history.replaceState(null, '', '#world');
  return { hash: '#world', view: 'world' };
}

function navigate(hash) {
  if (location.hash === hash) {
    void applyRoute(parseRoute());
    return;
  }
  location.hash = hash;
}

function setSurfaceVisibility(activeView) {
  const activeElement = document.activeElement;
  const surfaceLosingFocus = [elements.worldView, elements.consoleView, elements.visitView]
    .find((surface) => surface !== ({ world: elements.worldView, console: elements.consoleView, visit: elements.visitView })[activeView]
      && activeElement && surface.contains(activeElement));
  if (surfaceLosingFocus) elements.main.focus({ preventScroll: true });

  for (const [name, surface] of [
    ['world', elements.worldView],
    ['console', elements.consoleView],
    ['visit', elements.visitView],
  ]) {
    const active = name === activeView;
    surface.inert = !active;
    surface.hidden = !active;
    surface.setAttribute('aria-hidden', String(!active));
  }
  elements.body.dataset.view = activeView;
}

function announce(text) {
  elements.routeStatus.textContent = '';
  requestAnimationFrame(() => { elements.routeStatus.textContent = text; });
}

function setSheet(open, { focus = false } = {}) {
  const isOpen = Boolean(open);
  elements.stream.dataset.sheet = isOpen ? 'open' : 'closed';
  elements.streamToggle.setAttribute('aria-expanded', String(isOpen));
  if (focus && isOpen) {
    const target = elements.proximity.hidden ? elements.feedLog : elements.worldChatInput;
    target.focus({ preventScroll: true });
  }
}

function renderRoster(roster) {
  state.worldRoster = roster;
  elements.rosterList.replaceChildren();
  elements.rosterCount.textContent = `${roster.length} present`;

  for (const resident of roster) {
    const item = document.createElement('div');
    item.className = 'roster-resident';
    item.setAttribute('role', 'listitem');
    item.style.setProperty('--resident-color', resident.color || 'rgba(243,236,223,.4)');

    const dot = document.createElement('span');
    dot.className = 'roster-resident__dot';
    dot.setAttribute('aria-hidden', 'true');

    const copy = document.createElement('span');
    copy.className = 'roster-resident__copy';
    const name = document.createElement('span');
    name.className = 'roster-resident__name';
    name.textContent = resident.name;
    const meta = document.createElement('span');
    meta.className = 'roster-resident__meta';
    meta.textContent = `${resident.room || 'between rooms'} · ${resident.state || 'idle'}`;
    copy.append(name, meta);
    item.append(dot, copy);
    elements.rosterList.append(item);
  }
}

function makeFeedEntry(entry) {
  const item = document.createElement('article');
  item.className = 'feed-entry';
  item.dataset.kind = entry.kind || 'line';
  item.style.setProperty('--resident-color', entry.color || 'rgba(243,236,223,.18)');

  const meta = document.createElement('div');
  meta.className = 'feed-entry__meta';
  const name = document.createElement('span');
  name.className = 'feed-name';
  name.textContent = entry.kind === 'sys' ? 'HOUSE' : (entry.who || 'HOUSE');
  const time = document.createElement('span');
  time.className = 'feed-time';
  time.textContent = entry.t || '';
  meta.append(name, time);

  if (entry.room) {
    const room = document.createElement('span');
    room.className = 'feed-room';
    room.textContent = entry.room;
    meta.append(room);
  }

  const text = document.createElement('p');
  text.className = 'feed-text';
  text.textContent = entry.text || '';
  item.append(meta, text);
  return item;
}

function renderFeed({ preserveScroll = false } = {}) {
  const atBottom = elements.feedLog.scrollHeight - elements.feedLog.scrollTop - elements.feedLog.clientHeight < 48;
  elements.feedLog.replaceChildren();

  if (!state.worldFeed.length) {
    const empty = document.createElement('div');
    empty.className = 'feed-empty';
    empty.textContent = 'The house is settling. Walk for a moment; its scripted record will gather here.';
    elements.feedLog.append(empty);
  } else {
    for (const entry of state.worldFeed.slice(-60)) elements.feedLog.append(makeFeedEntry(entry));
  }

  elements.streamCount.textContent = String(Math.min(state.worldFeed.length, 99));
  if (!preserveScroll || atBottom) elements.feedLog.scrollTop = elements.feedLog.scrollHeight;
}

function appendFeed(entry) {
  state.worldFeed.push(entry);
  if (state.worldFeed.length > 80) state.worldFeed.splice(0, state.worldFeed.length - 80);
  renderFeed({ preserveScroll: true });
}

function showWorldNote(text) {
  window.clearTimeout(state.noteTimer);
  elements.worldNote.textContent = text || '';
  elements.worldNote.classList.toggle('is-visible', Boolean(text));
  if (text) {
    state.noteTimer = window.setTimeout(() => {
      elements.worldNote.classList.remove('is-visible');
    }, 5200);
  }
}

function setControlStatus(active) {
  elements.controls.dataset.active = String(Boolean(active));
  $('span', elements.controls).textContent = active ? 'CONTROLS ACTIVE' : 'CONTROLS READY';
}

function updateSoundControl(on) {
  state.worldSound = Boolean(on);
  elements.sound.setAttribute('aria-pressed', String(state.worldSound));
  elements.sound.innerHTML = `<span aria-hidden="true">${state.worldSound ? '◆' : '◇'}</span> SOUND`;
}

function updateFullscreenControl(on) {
  elements.fullscreen.textContent = on ? '↙' : '↗';
  elements.fullscreen.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
  elements.fullscreen.title = on ? 'Exit fullscreen' : 'Enter fullscreen';
}

function openProximity(resident) {
  state.currentResident = resident;
  elements.proximity.hidden = false;
  elements.proximity.style.setProperty('--resident-color', resident.color || 'rgba(243,236,223,.92)');
  elements.proximityName.textContent = resident.name;
  elements.proximityCopy.textContent = 'A short scripted exchange in the understudy world. It is not sent to a model and will not enter Mnemos memory.';
  elements.worldChatInput.value = '';
  elements.worldChatInput.disabled = false;
  $('button[type="submit"]', elements.worldChatForm).disabled = false;

  const visitSlug = RESIDENT_ROUTES[resident.id];
  elements.continueRoom.dataset.resident = visitSlug || '';
  elements.continueRoom.disabled = !visitSlug;
  elements.continueRoom.innerHTML = visitSlug
    ? 'CONTINUE IN THE ROOM <span aria-hidden="true">↗</span>'
    : 'FULL ROOM NOT YET AVAILABLE <span aria-hidden="true">—</span>';

  if (window.innerWidth <= 820) setSheet(true);
}

function closeProximity(reason = null) {
  state.currentResident = null;
  elements.proximity.hidden = true;
  elements.continueRoom.dataset.resident = '';
  if (reason) showWorldNote(reason);
}

function updateMobilePan() {
  if (!state.world?.isMounted() || window.innerWidth > 620) {
    state.world?.root?.style.removeProperty('--mobile-pan');
    return;
  }
  const snapshot = state.world.getSnapshot();
  const stage = $('.lookout-stage', state.world.root);
  if (!stage || !snapshot.avatar) return;
  const drawnWidth = Math.max(stage.clientWidth, 720);
  const overflow = Math.max(0, drawnWidth - stage.clientWidth);
  const screenX = ((snapshot.avatar.x - (snapshot.camera_x || 0)) / 960) * drawnWidth;
  const desired = drawnWidth / 2 - screenX;
  const pan = Math.max(-overflow / 2, Math.min(overflow / 2, desired));
  state.world.root.style.setProperty('--mobile-pan', `${Math.round(pan)}px`);
}

function startMobilePan() {
  window.clearInterval(state.mobilePanTimer);
  state.mobilePanTimer = window.setInterval(updateMobilePan, 100);
  updateMobilePan();
}

async function mountWorld({ restoreFocus = false } = {}) {
  if (state.world?.isMounted()) return state.world;

  state.worldFeed = [];
  state.worldRoster = [];
  closeProximity();
  setSheet(false);
  renderFeed();
  renderRoster([]);
  elements.worldHost.setAttribute('aria-busy', 'true');

  state.world = mountLookoutWorld({
    mount: elements.worldHost,
    storageKey: 'mnemos:unified-lookout.position',
    sound: false,
    exposeTestHooks: false,
    onFeed: appendFeed,
    onRoster: renderRoster,
    onListen(payload) {
      elements.listenStatus.textContent = payload?.names?.length
        ? `listening · ${payload.names.join(' / ')}`
        : 'nearby activity';
    },
    onLive: setControlStatus,
    onClock(clock) { elements.worldClock.textContent = clock; },
    onNote: showWorldNote,
    onRoomChange(room) {
      elements.worldRoomName.textContent = room.name || 'THE LOOKOUT';
    },
    onChatOpen: openProximity,
    onChatClose: closeProximity,
    onSoundChange: updateSoundControl,
    onFullscreenChange: updateFullscreenControl,
    onDestroy() {
      state.destroyCount += 1;
    },
  });

  state.mountCount += 1;
  elements.worldHost.setAttribute('aria-busy', 'false');
  const runtimeCta = $('[data-hud="cta"]', state.world.root);
  if (runtimeCta) runtimeCta.tabIndex = -1;
  updateSoundControl(false);
  updateFullscreenControl(false);
  startMobilePan();

  // Begin with genuine engine events rather than a canned feed fixture. This
  // advances the explicitly labeled understudy simulation to its first beat.
  state.world.advanceTime(9000);
  state.world.advanceTime(9000);

  if (restoreFocus) {
    await sleep(reduceMotion.matches ? 0 : 30);
    state.world?.focus();
  }
  return state.world;
}

async function destroyWorld() {
  window.clearInterval(state.mobilePanTimer);
  state.mobilePanTimer = 0;
  window.clearTimeout(state.noteTimer);
  state.noteTimer = 0;

  const world = state.world;
  if (!world) return;
  try { await world.exitFullscreen(); } catch (_) { /* Fullscreen may already be closed. */ }
  world.destroy();
  state.world = null;
  setControlStatus(false);
  updateSoundControl(false);
  updateFullscreenControl(false);
  closeProximity();
  elements.worldHost.replaceChildren();
}

function renderDocument(name) {
  const template = $(`#document-${name}`);
  if (!template) return;
  state.document = name;
  elements.documentTitle.textContent = DOCUMENT_NAMES[name];
  elements.documentPath.textContent = name.toUpperCase();
  elements.documentContent.replaceChildren(template.content.cloneNode(true));
  elements.dockDocument.innerHTML = `<span aria-hidden="true">▤</span><span>${name.toUpperCase()}</span>`;

  for (const button of $$('[data-doc-route]')) {
    const active = button.dataset.docRoute === name;
    button.toggleAttribute('aria-current', active);
    if (active) button.setAttribute('aria-current', 'page');
  }

  const openHermes = $('[data-open-hermes]', elements.documentContent);
  const closeHermes = $('[data-close-hermes]', elements.documentContent);
  const prompt = $('#hermes-prompt', elements.documentContent);
  openHermes?.addEventListener('click', () => {
    prompt.hidden = false;
    prompt.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    closeHermes?.focus({ preventScroll: true });
  });
  closeHermes?.addEventListener('click', () => {
    prompt.hidden = true;
    openHermes?.focus({ preventScroll: true });
  });

  $('[data-open-hermes-doc]', elements.documentContent)?.addEventListener('click', () => {
    state.pendingHermesPrompt = true;
    navigate('#console/install');
  });

  elements.documentContent.scrollTop = 0;
  requestAnimationFrame(() => {
    elements.documentContent.focus({ preventScroll: true });
    if (state.pendingHermesPrompt && name === 'install') {
      state.pendingHermesPrompt = false;
      $('[data-open-hermes]', elements.documentContent)?.click();
    }
  });
}

function openVisit(residentSlug) {
  state.resident = residentSlug;
  const name = RESIDENT_NAMES[residentSlug] || residentSlug.replaceAll('-', ' ');
  elements.visitResidentName.textContent = name.toUpperCase();
  elements.visitTitle.textContent = `Visit — ${name}`;
  elements.chatFrame.title = `Mnemos visit with ${name}`;
  elements.chatFrame.classList.remove('is-loaded');
  elements.visitLoading.classList.remove('is-complete');
  elements.visitLoading.lastElementChild.textContent = 'OPENING THE ROOM';

  const generation = ++state.frameGeneration;
  const url = new URL(`/visits/${residentSlug}`, 'http://127.0.0.1:8080');
  url.searchParams.set('probe', 'instrument');
  elements.chatFrame.src = url.href;

  const onLoad = () => {
    if (generation !== state.frameGeneration || state.view !== 'visit') return;
    elements.chatFrame.classList.add('is-loaded');
    elements.visitLoading.classList.add('is-complete');
  };
  elements.chatFrame.addEventListener('load', onLoad, { once: true });
}

function closeVisit() {
  state.frameGeneration += 1;
  elements.chatFrame.classList.remove('is-loaded');
  elements.visitLoading.classList.remove('is-complete');
  if (elements.chatFrame.src !== 'about:blank') elements.chatFrame.src = 'about:blank';
}

async function applyRoute(route) {
  const generation = ++state.routeGeneration;
  const previousView = state.view;
  const changedSurface = previousView && previousView !== route.view;

  if (changedSurface) {
    elements.body.classList.add('is-transitioning');
    await sleep(reduceMotion.matches ? 0 : 230);
    if (generation !== state.routeGeneration) return;
  }

  if (route.view !== 'world') {
    await destroyWorld();
    sunset.stop();
  }
  if (route.view !== 'visit') closeVisit();

  state.view = route.view;
  state.route = route.hash;
  setSurfaceVisibility(route.view);

  if (route.view === 'world') {
    closeVisit();
    sunset.start();
    await mountWorld({ restoreFocus: state.initialRouteApplied && previousView !== 'world' });
    document.title = 'Mnemos · The Lookout';
    announce('The Lookout. The understudy world is ready.');
  } else if (route.view === 'console') {
    renderDocument(route.document);
    document.title = `${DOCUMENT_NAMES[route.document]} · Mnemos`;
    announce(`${DOCUMENT_NAMES[route.document]} opened in the Mnemos console.`);
  } else {
    openVisit(route.resident);
    document.title = `Visit — ${RESIDENT_NAMES[route.resident] || route.resident} · Mnemos`;
    announce(`Visit with ${RESIDENT_NAMES[route.resident] || route.resident}.`);
  }

  if (generation !== state.routeGeneration) return;
  state.initialRouteApplied = true;
  elements.body.classList.remove('is-transitioning');
  elements.body.dataset.ready = 'true';
}

function unifiedSnapshot() {
  const worldSnapshot = state.world?.isMounted() ? state.world.getSnapshot() : null;
  return {
    route: state.route,
    view: state.view,
    theme,
    world_mounted: Boolean(state.world?.isMounted()),
    world_mount_count: state.mountCount,
    world_destroy_count: state.destroyCount,
    sunset_running: sunset.isRunning,
    sunset_reduced_motion: sunset.prefersReducedMotion,
    room: worldSnapshot?.room || null,
    avatar: worldSnapshot?.avatar || null,
    nearby: worldSnapshot?.nearby || null,
    direct_conversation: worldSnapshot?.direct_conversation || null,
    controls_active: worldSnapshot?.controls_active || false,
    sound: worldSnapshot?.sound || false,
    house_stream: {
      label: 'understudy cast',
      sheet: elements.stream.dataset.sheet,
      feed_count: state.worldFeed.length,
      roster_count: state.worldRoster.length,
    },
    document: state.view === 'console' ? state.document : null,
    resident: state.view === 'visit' ? state.resident : null,
  };
}

window.render_game_to_text = () => JSON.stringify(unifiedSnapshot());
window.advanceTime = (milliseconds) => {
  if (state.world?.isMounted()) state.world.advanceTime(milliseconds);
  return window.render_game_to_text();
};
window.__MNEMOS_UNIFIED__ = {
  snapshot: unifiedSnapshot,
  get world() { return state.world; },
  navigate,
};

document.addEventListener('click', (event) => {
  const routeControl = event.target.closest('[data-route]');
  if (routeControl) {
    event.preventDefault();
    navigate(routeControl.dataset.route);
    return;
  }

  const documentControl = event.target.closest('[data-doc-route]');
  if (documentControl) {
    event.preventDefault();
    navigate(`#console/${documentControl.dataset.docRoute}`);
  }
});

elements.themeToggle.addEventListener('click', () => setTheme(theme === 'night' ? 'day' : 'night'));

elements.sound.addEventListener('click', () => {
  if (!state.world?.isMounted()) return;
  state.world.setSound(!state.world.state.sound);
  state.world.focus();
});

elements.fullscreen.addEventListener('click', async () => {
  if (!state.world?.isMounted()) return;
  try {
    await state.world.toggleFullscreen(elements.worldShell);
  } catch (_) {
    showWorldNote('Fullscreen is not available in this browser.');
  }
});

elements.streamToggle.addEventListener('click', () => {
  setSheet(elements.stream.dataset.sheet !== 'open');
});

elements.proximityClose.addEventListener('click', () => {
  state.world?.endConversation('you stepped away from the conversation');
  closeProximity();
  state.world?.focus();
});

elements.worldChatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = elements.worldChatInput.value.trim();
  if (!input || !state.world?.isMounted()) return;
  const result = state.world.sendUnderstudyTurn(input);
  if (result.ok) {
    elements.worldChatInput.value = '';
    elements.proximityCopy.textContent = `Scripted exchange ${result.turn} of ${result.turn_limit} · not remembered.`;
    if (result.turn >= result.turn_limit) {
      elements.worldChatInput.disabled = true;
      $('button[type="submit"]', elements.worldChatForm).disabled = true;
      elements.proximityCopy.textContent = 'The world preview ends here. Continue in the room for the full Mnemos visit.';
    }
  } else if (result.reason === 'understudy-limit') {
    elements.proximityCopy.textContent = 'The world preview ends here. Continue in the room for the full Mnemos visit.';
  }
});

elements.continueRoom.addEventListener('click', () => {
  const resident = elements.continueRoom.dataset.resident;
  if (resident) navigate(`#visit/${resident}`);
});

window.addEventListener('hashchange', () => { void applyRoute(parseRoute()); });
window.addEventListener('resize', updateMobilePan, { passive: true });

window.addEventListener('keydown', (event) => {
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (event.key === 'Escape') {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      event.preventDefault();
      void state.world?.exitFullscreen();
      return;
    }
    if (state.view === 'world' && elements.stream.dataset.sheet === 'open' && window.innerWidth <= 820) {
      event.preventDefault();
      setSheet(false);
      state.world?.focus();
      return;
    }
    if (state.view === 'world' && state.currentResident) {
      event.preventDefault();
      state.world?.endConversation('you stepped away from the conversation');
      return;
    }
  }

  if (!typing && event.key.toLowerCase() === 'f' && state.view === 'world') {
    event.preventDefault();
    elements.fullscreen.click();
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && state.world?.isMounted()) {
    updateFullscreenControl(false);
    state.world.focus();
  }
});

setTheme(theme);
updateSystemClocks();
window.setInterval(updateSystemClocks, 10000);
renderFeed();
void applyRoute(parseRoute());
