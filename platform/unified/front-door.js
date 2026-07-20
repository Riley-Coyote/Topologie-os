import { LOOKOUT_DESTINATIONS } from '../world/lookout.js';
import { mountLookoutWorld } from './world.js';

const CHAT_ORIGIN = (
  document.querySelector('meta[name="mnemos-chat-origin"]')?.content
  || 'http://127.0.0.1:8080'
).replace(/\/+$/, '');

const DESTINATIONS = Object.freeze({
  sanctuary: Object.freeze({
    ...LOOKOUT_DESTINATIONS.sanctuary,
    behavior: 'local-region',
    href: './region-sanctuary.html',
    available: true,
  }),
  museum: Object.freeze({
    ...LOOKOUT_DESTINATIONS.museum,
    behavior: 'exterior-preview',
    hash: '#museum',
    available: 'exterior-only',
  }),
  visits: Object.freeze({
    ...LOOKOUT_DESTINATIONS.visits,
    behavior: 'chat-application',
    href: `${CHAT_ORIGIN}/chat`,
    available: true,
  }),
  resources: Object.freeze({
    ...LOOKOUT_DESTINATIONS.resources,
    behavior: 'document',
    hash: '#resources',
    available: true,
  }),
});

const body = document.body;
const main = document.querySelector('#main');
const hero = document.querySelector('.world-hero');
const worldHost = document.querySelector('#world-stage-host');
const stream = document.querySelector('#house-stream');
const feedLog = document.querySelector('[data-feed-log]');
const conversation = document.querySelector('[data-conversation]');
const conversationName = document.querySelector('[data-conversation-name]');
const conversationCopy = document.querySelector('[data-conversation-copy]');
const conversationForm = document.querySelector('[data-conversation-form]');
const continueRoom = document.querySelector('[data-continue-room]');
const routeStatus = document.querySelector('[data-route-status]');
const contextLine = document.querySelector('[data-context-line]');
const controlStatus = document.querySelector('[data-control-status]');
const announcer = document.querySelector('[data-announcer]');
const veilLabel = document.querySelector('[data-veil-label]');
const soundButton = document.querySelector('[data-sound]');
const fullscreenButton = document.querySelector('[data-fullscreen]');
const mobileMenu = document.querySelector('#mobile-menu');
const menuButton = document.querySelector('[data-menu-toggle]');

let world = null;
let currentSurface = 'world';
let soundEnabled = false;
let journeyToken = 0;
let lastDestination = null;
let activeResident = null;
const feed = [];

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function announce(message) {
  announcer.textContent = '';
  requestAnimationFrame(() => { announcer.textContent = message; });
}

function setNavCurrent(id) {
  for (const link of document.querySelectorAll('.primary-nav a')) {
    const value = link.dataset.route || link.dataset.destination;
    if (value === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function setMenu(open) {
  const next = Boolean(open);
  mobileMenu.hidden = !next;
  menuButton.setAttribute('aria-expanded', String(next));
  menuButton.setAttribute('aria-label', next ? 'Close menu' : 'Open menu');
}

function setStream(open, { focus = false } = {}) {
  const next = Boolean(open);
  stream.dataset.open = String(next);
  stream.setAttribute('aria-hidden', String(!next));
  for (const button of document.querySelectorAll('[data-stream-toggle]')) {
    button.setAttribute('aria-expanded', String(next));
  }
  if (next && focus) stream.querySelector('[data-stream-close]')?.focus();
}

function renderFeed() {
  document.querySelectorAll('[data-feed-count]').forEach((node) => {
    node.textContent = String(feed.length);
  });
  feedLog.replaceChildren();
  if (!feed.length) {
    const empty = document.createElement('p');
    empty.className = 'stream-empty';
    empty.textContent = 'The household is quiet. Scripted activity will appear as the understudy cast moves and speaks.';
    feedLog.append(empty);
    return;
  }
  for (const entry of feed.slice(-24)) {
    const row = document.createElement('article');
    row.className = `feed-entry${entry.kind === 'sys' ? ' feed-entry--system' : ''}`;
    if (entry.color) row.style.setProperty('--speaker', entry.color);
    const speaker = document.createElement('span');
    speaker.className = 'feed-entry__speaker';
    speaker.textContent = entry.who || 'HOUSE';
    const copy = document.createElement('span');
    copy.className = 'feed-entry__body';
    copy.textContent = entry.text || '';
    row.append(speaker, copy);
    feedLog.append(row);
  }
  feedLog.scrollTop = feedLog.scrollHeight;
}

function openConversation(payload) {
  activeResident = payload;
  conversation.hidden = false;
  conversationName.textContent = payload.name || 'RESIDENT';
  conversationName.style.color = payload.color || '';
  conversationCopy.textContent = 'They turn from the view. You have their attention.';
  continueRoom.hidden = false;
  setStream(true);
}

function closeConversation() {
  activeResident = null;
  conversation.hidden = true;
  conversationForm.reset();
}

function updateContextFromWorld() {
  const snapshot = world?.getSnapshot();
  const nearby = snapshot?.nearby;
  if (nearby?.label) {
    const action = nearby.site_destination ? 'Press E to enter' : `Press E to ${nearby.action || 'inspect'}`;
    contextLine.textContent = `${nearby.label} · ${action}`;
  } else {
    contextLine.textContent = 'Walk the long approach. Press E at anything that draws you.';
  }
}

function mountWorld({ focus = false } = {}) {
  if (world?.isMounted()) {
    if (focus) world.focus();
    return world;
  }

  world = mountLookoutWorld({
    mount: worldHost,
    variant: 'extended',
    storageKey: 'mnemos:front-door:lookout-position:v5',
    exposeTestHooks: false,
    sound: soundEnabled,
    onMounted(controller) {
      worldHost.setAttribute('aria-busy', 'false');
      body.dataset.ready = 'true';
      if (focus) requestAnimationFrame(() => controller.focus());
    },
    onClock(clock) {
      document.querySelectorAll('[data-clock]').forEach((node) => { node.textContent = clock; });
    },
    onControlFocus(active) {
      controlStatus.textContent = active ? 'CONTROLS ACTIVE' : 'CONTROLS READY';
    },
    onFeed(entry) {
      feed.push(entry);
      if (feed.length > 80) feed.splice(0, feed.length - 80);
      renderFeed();
    },
    onChatOpen(payload) {
      openConversation(payload);
    },
    onChatClose() {
      closeConversation();
    },
    onNote(note) {
      if (note) contextLine.textContent = note;
    },
    onTravelState(event) {
      if (event.status === 'walking') {
        body.dataset.traveling = event.destination.id;
        routeStatus.textContent = `WALKING TO ${event.destination.label}`;
        announce(`Walking to ${event.destination.label}. Use movement keys or Escape to cancel.`);
      } else {
        delete body.dataset.traveling;
        routeStatus.textContent = event.status === 'arrived'
          ? `ARRIVED · ${event.destination.label}`
          : 'AN APPROACH TO CONTINUITY';
      }
    },
    onTravelCancelled() {
      announce('Automated travel cancelled. Manual controls restored.');
    },
    onDestination(destination) {
      void completeDestination(destination.id, { alreadyArrived: true });
    },
  });

  const contextTimer = window.setInterval(() => {
    if (!world?.isMounted()) {
      window.clearInterval(contextTimer);
      return;
    }
    updateContextFromWorld();
  }, 220);
  return world;
}

function destroyWorld() {
  if (!world) return false;
  const destroyed = world.destroy();
  world = null;
  worldHost.setAttribute('aria-busy', 'true');
  body.dataset.ready = 'false';
  closeConversation();
  setStream(false);
  return destroyed;
}

function showSurface(id, { focus = true } = {}) {
  currentSurface = id;
  body.dataset.view = id;
  for (const surface of document.querySelectorAll('[data-surface]')) {
    surface.hidden = surface.dataset.surface !== id;
  }
  setNavCurrent(id === 'museum' ? 'museum' : id === 'resources' ? 'resources' : 'world');
  if (id === 'world') {
    mountWorld({ focus: false });
    if (focus) requestAnimationFrame(() => main.focus({ preventScroll: true }));
  } else {
    destroyWorld();
    if (focus) requestAnimationFrame(() => main.focus({ preventScroll: true }));
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

async function beginVeil(label) {
  body.dataset.transitioning = 'true';
  veilLabel.textContent = label;
  await delay(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 280);
}

async function endVeil() {
  await delay(40);
  delete body.dataset.transitioning;
}

async function completeDestination(destinationId, { alreadyArrived = false } = {}) {
  const destination = DESTINATIONS[destinationId];
  if (!destination || body.dataset.transitioning === 'true') return 'cancelled';
  const token = ++journeyToken;
  lastDestination = destinationId;

  showSurface('world', { focus: false });
  hero.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  await delay(40);

  const result = alreadyArrived ? 'arrived' : await world.walkTo(destinationId);
  if (result !== 'arrived' || token !== journeyToken) return result;

  announce(`Arrived at ${destination.label}.`);
  await delay(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 380);
  await beginVeil(`ENTERING ${destination.label}`);
  if (token !== journeyToken) {
    await endVeil();
    return 'cancelled';
  }

  destroyWorld();

  if (destination.behavior === 'local-region') {
    history.replaceState({ threshold: destinationId }, '', '#world');
    window.location.assign(destination.href);
    return 'arrived';
  }

  if (destination.behavior === 'chat-application') {
    sessionStorage.setItem('mnemos:return-threshold', destinationId);
    history.replaceState({ threshold: destinationId }, '', '#world');
    window.location.assign(destination.href);
    return 'arrived';
  }

  history.pushState({ surface: destinationId }, '', destination.hash);
  showSurface(destinationId, { focus: true });
  await endVeil();
  announce(destinationId === 'museum'
    ? 'Museum exterior preview opened. The interactive interior is deferred.'
    : 'Resources opened.');
  return 'arrived';
}

function returnToWorld({ historyMode = 'push' } = {}) {
  ++journeyToken;
  world?.cancelWalk('route-change');
  if (historyMode === 'replace') history.replaceState({ surface: 'world' }, '', '#world');
  else if (historyMode === 'push') history.pushState({ surface: 'world' }, '', '#world');
  showSurface('world', { focus: true });
  routeStatus.textContent = lastDestination
    ? `RETURNED FROM ${DESTINATIONS[lastDestination]?.label || 'THE THRESHOLD'}`
    : 'AN APPROACH TO CONTINUITY';
}

function parseHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'resources') return 'resources';
  if (hash === 'museum') return 'museum';
  if (hash === 'sanctuary') return 'sanctuary';
  if (hash === 'visits' || hash === 'chat') return 'visits';
  return 'world';
}

for (const link of document.querySelectorAll('[data-destination]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    setMenu(false);
    void completeDestination(link.dataset.destination);
  });
}

for (const link of document.querySelectorAll('[data-route="world"]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    setMenu(false);
    if (currentSurface === 'world') {
      hero.scrollIntoView({ block: 'start', behavior: 'smooth' });
      world?.focus();
    } else {
      returnToWorld();
    }
  });
}

for (const button of document.querySelectorAll('[data-back-world]')) {
  button.addEventListener('click', () => returnToWorld());
}

for (const button of document.querySelectorAll('[data-stream-toggle]')) {
  button.addEventListener('click', () => setStream(stream.dataset.open !== 'true', { focus: true }));
}

document.querySelector('[data-stream-close]').addEventListener('click', () => setStream(false));

menuButton.addEventListener('click', () => setMenu(mobileMenu.hidden));

soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  world?.setSound(soundEnabled);
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.textContent = soundEnabled ? '◆ SOUND' : '◇ SOUND';
});

fullscreenButton.addEventListener('click', async () => {
  const active = document.fullscreenElement;
  if (active) await world?.exitFullscreen();
  else await world?.requestFullscreen(document.querySelector('.world-frame'));
  fullscreenButton.textContent = document.fullscreenElement ? '↙' : '↗';
  fullscreenButton.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
});

conversationForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = conversationForm.elements.message;
  const result = world?.sendUnderstudyTurn(input.value);
  if (result?.ok) {
    input.value = '';
    conversationCopy.textContent = `${result.resident.name} answers from the scripted understudy record.`;
  } else if (result?.reason === 'understudy-limit') {
    conversationCopy.textContent = 'This short world exchange is complete. Continue into Visits for the full conversation experience.';
  }
});

continueRoom.addEventListener('click', () => {
  if (!activeResident) return;
  world?.endConversation('you continued toward Visits');
  void completeDestination('visits');
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!mobileMenu.hidden) {
    setMenu(false);
    menuButton.focus();
    return;
  }
  if (stream.dataset.open === 'true') {
    setStream(false);
    document.querySelector('.stream-peek')?.focus();
  }
});

window.addEventListener('popstate', () => {
  const route = parseHash();
  if (route === 'world') showSurface('world', { focus: true });
  else if (route === 'resources' || route === 'museum') showSurface(route, { focus: true });
  else void completeDestination(route);
});

function appSnapshot() {
  return {
    mode: 'mnemos-front-door',
    route: parseHash(),
    surface: currentSurface,
    world: world?.getSnapshot() || { mounted: false },
    house_stream: {
      open: stream.dataset.open === 'true',
      entries: feed.length,
      active_resident: activeResident?.id || null,
      simulation_label: 'understudy cast',
      remembered: false,
    },
    destination_registry: DESTINATIONS,
    transitioning: body.dataset.transitioning === 'true',
  };
}

window.render_game_to_text = () => JSON.stringify(appSnapshot());
window.advanceTime = (milliseconds) => {
  world?.advanceTime(milliseconds);
  return window.render_game_to_text();
};
window.__MNEMOS_FRONT_DOOR__ = {
  destinations: DESTINATIONS,
  get world() { return world; },
  walkTo: (destinationId) => world?.walkTo(destinationId) || Promise.resolve('destroyed'),
  navigate: completeDestination,
  returnToWorld,
  getSnapshot: appSnapshot,
};

renderFeed();

const initialRoute = parseHash();
if (!window.location.hash) history.replaceState({ surface: 'world' }, '', '#world');

if (initialRoute === 'resources' || initialRoute === 'museum') {
  showSurface(initialRoute, { focus: false });
  body.dataset.ready = 'true';
} else {
  showSurface('world', { focus: false });
  if (initialRoute === 'sanctuary' || initialRoute === 'visits') {
    requestAnimationFrame(() => void completeDestination(initialRoute));
  }
}
