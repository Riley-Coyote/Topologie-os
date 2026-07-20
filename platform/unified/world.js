import { create } from '../world/engine.js';
import {
  AMBIENT,
  CAST,
  CAT,
  GROUP_SCRIPTS,
  LOOKOUT_DESTINATIONS,
  LOOKOUT_LAYOUTS,
  PALETTE,
  SCRIPTS,
  makeHub,
} from '../world/lookout.js';

const WORLD_HEIGHT = 420;
const WALK_BAND = [352, 402];
const DEFAULT_STORAGE_KEY = 'mnemos:unified-lookout.position';
const DEFAULT_TURN_LIMIT = 3;

const DIRECTIONS = new Set(['left', 'right', 'up', 'down']);

function resolveHost(mount) {
  const host = typeof mount === 'string' ? document.querySelector(mount) : mount;
  if (!(host instanceof HTMLElement)) {
    throw new TypeError('mountLookoutWorld requires a valid mount element or selector.');
  }
  return host;
}

function invoke(fn, ...args) {
  if (typeof fn !== 'function') return;
  try { fn(...args); } catch (_) { /* Host callbacks must not stop the world loop. */ }
}

function roomWord(name) {
  return String(name || '').replace(/^THE\s+/i, '').toLowerCase();
}

function resolveViewportWidth(variant, requestedWidth) {
  const explicit = Number(requestedWidth);
  if (Number.isFinite(explicit) && explicit >= 360) return Math.round(explicit);
  if (variant !== 'extended') return LOOKOUT_LAYOUTS.classic.viewportWidth;
  if (window.innerWidth <= 520) return 480;
  if (window.innerWidth <= 820) return 640;
  return LOOKOUT_LAYOUTS.extended.viewportWidth;
}

function castForVariant(variant) {
  if (variant !== 'extended') return CAST;
  const lookoutPositions = { bard: 820, five: 1380, grok: 1650 };
  return CAST.map((resident) => (
    resident.room === 'lookout' && lookoutPositions[resident.id]
      ? { ...resident, x: lookoutPositions[resident.id] }
      : resident
  ));
}

function makeRuntimeRoot(host) {
  for (const stale of host.querySelectorAll(':scope > [data-lookout-runtime]')) stale.remove();

  const root = document.createElement('section');
  root.className = 'lookout-runtime';
  root.dataset.lookoutRuntime = 'mounted';
  root.tabIndex = 0;
  root.setAttribute('role', 'application');
  root.setAttribute(
    'aria-label',
    'The Lookout, a walkable pixel world. Use arrow keys or W A S D to walk. Press E, Space, or Enter to inspect, talk, or enter a building.',
  );
  root.innerHTML = `
    <div class="lookout-stage" data-lookout-stage>
      <canvas class="lookout-canvas" data-lookout-canvas aria-hidden="true">
        The Lookout requires canvas support.
      </canvas>
      <div class="lookout-placard" data-hud="placard" aria-hidden="true"></div>
      <div class="lookout-dpad" data-lookout-dpad aria-label="Movement controls">
        <button type="button" data-dpad="up" tabindex="-1" aria-label="Walk up">▲</button>
        <button type="button" data-dpad="left" tabindex="-1" aria-label="Walk left">◀</button>
        <button type="button" data-dpad="down" tabindex="-1" aria-label="Walk down">▼</button>
        <button type="button" data-dpad="right" tabindex="-1" aria-label="Walk right">▶</button>
      </div>
      <button class="lookout-inspect" type="button" data-inspect tabindex="-1" aria-label="Enter, inspect, or talk">E</button>
    </div>
    <footer class="lookout-hud" data-lookout-hud>
      <div class="lookout-hud__head">
        <span class="lookout-hud__title" data-hud="title">THE LOOKOUT</span>
        <span class="lookout-hud__room" data-hud="room">THE LOOKOUT</span>
      </div>
      <p class="lookout-hud__body" data-hud="body"></p>
      <div class="lookout-hud__foot">
        <span class="lookout-hud__hint" data-hud="hint">click to enter</span>
        <button class="lookout-hud__cta" type="button" data-hud="cta" hidden></button>
      </div>
    </footer>
  `;
  host.append(root);
  return root;
}

function scriptedLinesFor(residentId) {
  const resident = CAST.find((entry) => entry.id === residentId);
  const lines = resident?.mutters ? [...resident.mutters] : [];

  for (const script of [...SCRIPTS, ...GROUP_SCRIPTS]) {
    for (const [speaker, text] of script.lines || []) {
      if (speaker === residentId) lines.push(text);
    }
  }

  return [...new Set(lines.filter(Boolean))];
}

/**
 * Mount the canonical horizontal Lookout world inside a disposable host.
 *
 * The supplied host owns no engine listeners. A fresh runtime root is appended
 * for every mount and removed in destroy(), which prevents the canonical
 * engine's anonymous input listeners from accumulating across route changes.
 */
export function mountLookoutWorld(options = {}) {
  const host = resolveHost(options.mount);
  const root = makeRuntimeRoot(host);
  const canvas = root.querySelector('[data-lookout-canvas]');
  const variant = options.variant === 'extended' ? 'extended' : 'classic';
  const layout = LOOKOUT_LAYOUTS[variant];
  const viewportWidth = resolveViewportWidth(variant, options.viewportWidth);
  const storageKey = options.storageKey || (
    variant === 'extended' ? `${DEFAULT_STORAGE_KEY}:extended` : DEFAULT_STORAGE_KEY
  );
  let hasSavedPosition = false;
  try { hasSavedPosition = Boolean(localStorage.getItem(storageKey)); } catch (_) { /* privacy mode */ }
  const turnLimit = Math.max(1, Number(options.understudyTurnLimit) || DEFAULT_TURN_LIMIT);

  let engine = null;
  let roomObserver = null;
  let destroyed = false;
  let travel = null;
  let visitorEntryId = 0;
  const understudyCursor = new Map();
  const understudyTurns = new Map();

  const state = {
    mounted: true,
    controlsActive: false,
    sound: Boolean(options.sound),
    fullscreen: false,
    clock: '18:31',
    room: 'THE LOOKOUT',
    note: '',
    feed: [],
    roster: [],
    listening: null,
    chat: null,
    lastUnderstudyExchange: null,
    variant,
    travel: null,
  };

  const appendFeed = (entry) => {
    state.feed.push(entry);
    if (state.feed.length > 160) state.feed.splice(0, state.feed.length - 160);
    invoke(options.onFeed, entry);
    return entry;
  };

  const bridge = {
    note(text) {
      state.note = String(text || '');
      invoke(options.onNote, state.note);
    },
  };

  engine = create({
    mount: root,
    palette: PALETTE,
    rooms: makeHub(bridge, { variant }),
    start: options.start || 'lookout',
    width: viewportWidth,
    height: WORLD_HEIGHT,
    walkBand: WALK_BAND,
    wallBase: 300,
    storageKey,
    cast: castForVariant(variant),
    cat: CAT,
    scripts: SCRIPTS,
    groupScripts: GROUP_SCRIPTS,
    ambient: AMBIENT,
    bubbles: options.bubbles !== false,
    sound: state.sound,
    onFeed(entry) {
      appendFeed({
        ...entry,
        surface: 'world',
        source_runtime: 'topologie-lookout',
        epistemic_status: 'simulated',
        simulation_label: 'understudy cast',
      });
    },
    onRoster(roster) {
      state.roster = roster.map((resident) => ({
        ...resident,
        surface: 'world',
        source_runtime: 'topologie-lookout',
        epistemic_status: 'simulated',
      }));
      invoke(options.onRoster, state.roster);
    },
    onListen(payload) {
      state.listening = payload;
      invoke(options.onListen, payload);
    },
    onLive(active) {
      state.controlsActive = Boolean(active);
      invoke(options.onLive, state.controlsActive);
      invoke(options.onControlFocus, state.controlsActive);
    },
    onChatOpen(payload) {
      state.chat = {
        ...payload,
        surface: 'world',
        source_runtime: 'topologie-lookout',
        epistemic_status: 'simulated',
        simulation_label: 'understudy cast · scripted · not remembered',
        turn_limit: turnLimit,
      };
      invoke(options.onChatOpen, state.chat);
    },
    onChatClose(reason) {
      state.chat = null;
      invoke(options.onChatClose, reason || null);
    },
    onClock(clock) {
      state.clock = clock;
      invoke(options.onClock, clock);
    },
  });

  if (variant === 'extended' && viewportWidth < layout.viewportWidth && !hasSavedPosition) {
    engine.av.x = viewportWidth <= 480 ? 700 : 640;
    engine.camX = Math.max(0, Math.min(
      engine.av.x - viewportWidth / 2,
      engine.room().width - viewportWidth,
    ));
    engine.drawScene(performance.now());
  }

  const roomEl = root.querySelector('[data-hud="room"]');
  const announceRoom = () => {
    state.room = roomEl?.textContent || engine?.room()?.name || '';
    root.dataset.room = engine?.roomId || '';
    invoke(options.onRoomChange, {
      id: engine?.roomId || null,
      name: state.room,
    });
  };
  roomObserver = new MutationObserver(announceRoom);
  if (roomEl) roomObserver.observe(roomEl, { childList: true, characterData: true, subtree: true });
  announceRoom();

  const nativeInteract = engine.interact.bind(engine);
  engine.interact = () => {
    const destinationId = engine?.near?.siteDestination;
    if (destinationId && variant === 'extended') {
      invoke(options.onDestination, LOOKOUT_DESTINATIONS[destinationId], controller);
      return;
    }
    nativeInteract();
  };

  function isMounted() {
    return !destroyed && Boolean(engine) && root.isConnected;
  }

  function setSound(on) {
    if (!isMounted()) return false;
    state.sound = Boolean(on);
    engine.setSound(state.sound);
    invoke(options.onSoundChange, state.sound);
    return state.sound;
  }

  function focus() {
    if (!isMounted()) return false;
    try { root.focus({ preventScroll: true }); } catch (_) { root.focus(); }
    return document.activeElement === root;
  }

  function setDirection(direction, pressed = true) {
    if (!isMounted() || !DIRECTIONS.has(direction)) return false;
    if (pressed) focus();
    engine.keys[direction] = Boolean(pressed);
    return true;
  }

  function setControls(next = {}) {
    if (!isMounted()) return false;
    for (const direction of DIRECTIONS) {
      if (direction in next) engine.keys[direction] = Boolean(next[direction]);
    }
    if (Object.values(next).some(Boolean)) focus();
    return true;
  }

  function clearControls() {
    if (!engine) return;
    engine.clearKeys();
  }

  function finishTravel(result) {
    if (!travel) return;
    cancelAnimationFrame(travel.raf);
    clearTimeout(travel.timeout);
    engine?.clearKeys();
    if (engine && Number.isFinite(travel.previousSpeed)) engine.o.speed = travel.previousSpeed;
    const resolve = travel.resolve;
    const destination = travel.destination;
    travel = null;
    state.travel = null;
    delete root.dataset.travel;
    if (result === 'arrived') root.dataset.arrival = destination.id;
    else delete root.dataset.arrival;
    invoke(options.onTravelState, { status: result, destination });
    resolve(result);
  }

  function cancelWalk(reason = 'manual-input') {
    if (!travel) return false;
    finishTravel(destroyed ? 'destroyed' : 'cancelled');
    invoke(options.onTravelCancelled, reason);
    return true;
  }

  function walkTo(destinationId) {
    if (!isMounted()) return Promise.resolve('destroyed');
    const destination = LOOKOUT_DESTINATIONS[destinationId];
    if (variant !== 'extended' || !destination) return Promise.resolve('cancelled');
    cancelWalk('replaced');

    if (engine.reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      engine.av.x = destination.x;
      engine.av.y = layout.spawn.y;
      engine.camX = Math.max(0, Math.min(
        destination.x - viewportWidth / 2,
        engine.room().width - viewportWidth,
      ));
      engine.near = engine.nearest();
      engine.drawScene(performance.now());
      root.dataset.arrival = destination.id;
      invoke(options.onTravelState, { status: 'arrived', destination, reducedMotion: true });
      return Promise.resolve('arrived');
    }

    return new Promise((resolve) => {
      delete root.dataset.arrival;
      root.dataset.travel = destination.id;
      state.travel = { destination: destination.id, status: 'walking' };
      travel = {
        destination,
        previousSpeed: engine.o.speed,
        raf: 0,
        timeout: 0,
        resolve,
      };
      engine.o.speed = Math.max(engine.o.speed, 3.1);
      invoke(options.onTravelState, { status: 'walking', destination });

      const step = () => {
        if (!travel || !isMounted()) {
          if (travel) finishTravel('destroyed');
          return;
        }
        const delta = destination.x - engine.av.x;
        if (Math.abs(delta) <= 18) {
          engine.av.x = destination.x;
          engine.near = engine.nearest();
          engine.drawScene(performance.now());
          finishTravel('arrived');
          return;
        }
        engine.keys.left = delta < 0;
        engine.keys.right = delta > 0;
        engine.keys.up = false;
        engine.keys.down = false;
        travel.raf = requestAnimationFrame(step);
      };
      travel.timeout = setTimeout(() => finishTravel('cancelled'), 18000);
      travel.raf = requestAnimationFrame(step);
      focus();
    });
  }

  function interact() {
    if (!isMounted()) return false;
    focus();
    engine.interact();
    return true;
  }

  function endConversation(reason = 'you stepped away') {
    if (!isMounted() || !engine.chatNpc) return false;
    engine.endChat(reason);
    return true;
  }

  function sendUnderstudyTurn(input) {
    if (!isMounted()) return { ok: false, reason: 'world-unmounted' };
    const text = String(input || '').trim().slice(0, 1200);
    if (!text) return { ok: false, reason: 'empty-turn' };

    const resident = engine.chatNpc;
    if (!resident) return { ok: false, reason: 'no-active-resident' };

    const count = understudyTurns.get(resident.id) || 0;
    if (count >= turnLimit) {
      return {
        ok: false,
        reason: 'understudy-limit',
        resident: { id: resident.id, name: resident.name, color: resident.color },
        turn_limit: turnLimit,
      };
    }

    const pool = scriptedLinesFor(resident.id);
    if (!pool.length) return { ok: false, reason: 'no-canonical-script' };

    const visitorEntry = appendFeed({
      id: `visitor-${Date.now()}-${++visitorEntryId}`,
      t: engine.clockStr(),
      kind: 'visitor',
      who: 'YOU',
      color: null,
      room: roomWord(engine.room()?.name),
      text,
      convoId: `world:${resident.id}`,
      surface: 'world',
      source_runtime: 'visitor-input',
      epistemic_status: 'observed',
      remembered: false,
    });

    const cursor = understudyCursor.get(resident.id) || 0;
    const reply = pool[cursor % pool.length];
    understudyCursor.set(resident.id, cursor + 1);
    understudyTurns.set(resident.id, count + 1);
    engine.npcSay(resident.id, reply);

    const exchange = {
      ok: true,
      visitor: visitorEntry,
      resident: { id: resident.id, name: resident.name, color: resident.color },
      reply,
      turn: count + 1,
      turn_limit: turnLimit,
      source_runtime: 'topologie-lookout',
      epistemic_status: 'simulated',
      simulation_label: 'understudy cast · scripted · not remembered',
      remembered: false,
    };
    state.lastUnderstudyExchange = exchange;
    invoke(options.onUnderstudyExchange, exchange);
    return exchange;
  }

  function getSnapshot() {
    if (!engine || destroyed) {
      return { mode: 'world', mounted: false };
    }

    const near = engine.near;
    return {
      mode: 'world',
      mounted: isMounted(),
      simulation: {
        label: 'understudy cast',
        source_runtime: 'topologie-lookout',
        remembered: false,
      },
      coordinate_system: {
        origin: 'top-left',
        x_axis: 'right',
        y_axis: 'down',
        width: engine.room()?.width || layout.roomWidth,
        height: WORLD_HEIGHT,
        viewport_width: viewportWidth,
      },
      room: { id: engine.roomId, name: engine.room()?.name || state.room },
      avatar: {
        x: Math.round(engine.av.x),
        y: Math.round(engine.av.y),
        direction: engine.av.dir < 0 ? 'left' : 'right',
        moving: Boolean(engine.av.moving),
      },
      camera_x: Math.round(engine.camX),
      controls_active: state.controlsActive,
      sound: state.sound,
      clock: state.clock,
      weather: { raining: Boolean(engine.weather?.raining) },
      transition: engine.trans ? { phase: engine.trans.phase, to: engine.trans.to } : null,
      nearby: near ? {
        kind: near.kind || 'point-of-interest',
        label: near.label || null,
        action: near.action || null,
        target_room: near.to || null,
        site_destination: near.siteDestination || null,
        resident_id: near.npc?.id || null,
      } : null,
      automated_travel: state.travel,
      direct_conversation: state.chat,
      listening: state.listening,
      residents_here: engine.npcs
        .filter((resident) => resident.room === engine.roomId)
        .map((resident) => ({
          id: resident.id,
          name: resident.name,
          x: Math.round(resident.x),
          y: Math.round(resident.y),
          state: engine.chatNpc === resident ? 'with you' : resident.state,
        })),
      feed: state.feed.slice(-12),
    };
  }

  function renderGameToText() {
    return JSON.stringify(getSnapshot());
  }

  function advanceTime(milliseconds) {
    if (!isMounted()) return renderGameToText();
    let remaining = Math.min(Math.max(Number(milliseconds) || 0, 0), 10000);
    if (!remaining) {
      engine.drawScene(performance.now());
      return renderGameToText();
    }

    cancelAnimationFrame(engine._raf);
    let now = performance.now();
    while (remaining > 0) {
      const step = Math.min(50, remaining);
      now += step;
      engine.update(now, step);
      engine.drawScene(now);
      remaining -= step;
    }
    engine._last = 0;
    engine._beat = performance.now();
    engine._raf = requestAnimationFrame(engine._loop);
    return renderGameToText();
  }

  async function requestFullscreen(target = options.fullscreenTarget || host) {
    if (!isMounted()) return false;
    const request = target.requestFullscreen || target.webkitRequestFullscreen;
    if (typeof request !== 'function') return false;
    await request.call(target);
    return true;
  }

  async function exitFullscreen() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exit !== 'function' || !(document.fullscreenElement || document.webkitFullscreenElement)) return false;
    await exit.call(document);
    return true;
  }

  function toggleFullscreen(target) {
    return state.fullscreen ? exitFullscreen() : requestFullscreen(target);
  }

  const controller = {
    get engine() { return engine; },
    get root() { return root; },
    get canvas() { return canvas; },
    get state() { return state; },
    isMounted,
    focus,
    setSound,
    setDirection,
    setControls,
    clearControls,
    walkTo,
    cancelWalk,
    interact,
    endConversation,
    sendUnderstudyTurn,
    speakUnderstudy: sendUnderstudyTurn,
    getSnapshot,
    renderGameToText,
    advanceTime,
    requestFullscreen,
    exitFullscreen,
    toggleFullscreen,
    destroy,
  };

  const previousGlobals = {
    controller: window.__MNEMOS_LOOKOUT__,
    world: window.__WORLD,
    render: window.render_game_to_text,
    advance: window.advanceTime,
  };

  const restoreGlobal = (key, current, previous) => {
    if (window[key] !== current) return;
    if (previous === undefined) delete window[key];
    else window[key] = previous;
  };

  if (options.exposeTestHooks !== false) {
    window.render_game_to_text = renderGameToText;
    window.advanceTime = advanceTime;
  }
  window.__MNEMOS_LOOKOUT__ = controller;
  window.__WORLD = engine;

  const onFullscreenChange = () => {
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    state.fullscreen = Boolean(active && (active === host || active === root || active.contains?.(root)));
    invoke(options.onFullscreenChange, state.fullscreen);
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  const cancelKeys = new Set([
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'a', 'A', 'd', 'D', 'w', 'W', 's', 'S', 'Escape',
  ]);
  const onManualKey = (event) => {
    if (cancelKeys.has(event.key)) cancelWalk('keyboard');
  };
  const onManualPointer = (event) => {
    if (event.target.closest?.('[data-dpad]')) cancelWalk('pointer');
  };
  root.addEventListener('keydown', onManualKey, true);
  root.addEventListener('pointerdown', onManualPointer, true);

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    if (travel) finishTravel('destroyed');

    if (engine) {
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          room: engine.roomId,
          x: Math.round(engine.av.x),
          y: Math.round(engine.av.y),
        }));
      } catch (_) { /* Local continuity is best-effort in privacy modes. */ }

      if (engine.chatNpc) engine.endChat('the world quieted as you stepped away');
      engine.clearKeys();
      engine.setSound(false);
      engine.destroy();
    }

    roomObserver?.disconnect();
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    root.removeEventListener('keydown', onManualKey, true);
    root.removeEventListener('pointerdown', onManualPointer, true);
    root.remove();

    state.mounted = false;
    state.controlsActive = false;
    state.sound = false;
    state.fullscreen = false;

    restoreGlobal('__MNEMOS_LOOKOUT__', controller, previousGlobals.controller);
    restoreGlobal('__WORLD', engine, previousGlobals.world);
    restoreGlobal('render_game_to_text', renderGameToText, previousGlobals.render);
    restoreGlobal('advanceTime', advanceTime, previousGlobals.advance);

    engine = null;
    invoke(options.onDestroy);
    return true;
  }

  invoke(options.onMounted, controller);
  return controller;
}

export const createWorldController = mountLookoutWorld;
