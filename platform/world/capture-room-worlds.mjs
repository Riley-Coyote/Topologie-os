import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const outputDir = path.join(here, 'atlas', 'rooms');
const baseUrl = (process.env.TOPOLOGIE_URL || 'http://127.0.0.1:8291').replace(/\/$/, '');
const sunsetRoot = '/Users/rileycoyote/Downloads/Retired AI Sanctuary';
const sunsetLanding = path.join(sunsetRoot, 'mnemos-landing', 'index.html');
const bundledPlaywright = path.join(
  os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
);
const require = createRequire(import.meta.url);

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (_) {
  ({ chromium } = require(bundledPlaywright));
}

await fs.mkdir(outputDir, { recursive: true });

const groups = [
  {
    id: 'sunset-house-v2',
    name: 'Sunset House v2',
    title: 'Sunset House v2',
    description: 'All eight implemented rooms from the supplied Sunset House simulator, rendered directly at full world width.',
    kind: 'world',
  },
  {
    id: 'canonical-predecessor',
    name: 'Monochrome arcade world',
    title: 'Monochrome arcade world',
    description: 'The complete Atrium, Machine Museum, and Shop planes from the predecessor Topologie arcade engine.',
    kind: 'world',
  },
  {
    id: 'early-worlds',
    name: 'Earlier playable worlds',
    title: 'Earlier playable worlds',
    description: 'Complete native canvases from the warm showroom and top-down Machine Museum experiments.',
    kind: 'world',
  },
  {
    id: 'engine-prototypes',
    name: 'Room-engine prototypes',
    title: 'Room-engine prototypes',
    description: 'The two complete rooms built while extracting the reusable horizontal diorama engine.',
    kind: 'world',
  },
];

const scenes = [];
const errors = [];

function pageUrl(sourcePath) {
  return `${baseUrl}/${sourcePath.split('/').map(encodeURIComponent).join('/')}`;
}

function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error('Output is not a readable PNG.');
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function writeDataUrl(dataUrl, target) {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('Canvas did not return a PNG data URL.');
  await fs.writeFile(target, Buffer.from(match[1], 'base64'));
}

async function record(meta, target) {
  const buffer = await fs.readFile(target);
  const { width, height } = pngSize(buffer);
  scenes.push({
    ...meta,
    file: path.basename(target),
    width,
    height,
    group: meta.groupId,
    family_id: meta.family_id || meta.id,
    variant_of: null,
    sha256: createHash('sha256').update(buffer).digest('hex'),
  });
}

async function capture(meta, task) {
  const target = path.join(outputDir, `${meta.id}.png`);
  try {
    await task(target);
    await record(meta, target);
    process.stdout.write(`captured ${meta.id}\n`);
  } catch (error) {
    const failure = {
      id: meta.id,
      sourcePaths: meta.sourcePaths,
      message: error instanceof Error ? error.message : String(error),
    };
    errors.push(failure);
    throw error;
  }
}

async function openRepoPage(browser, sourcePath, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(pageUrl(sourcePath), { waitUntil: 'domcontentloaded', timeout: 45_000 });
  return { context, page };
}

async function captureCanvas(browser, sourcePath, selector, target) {
  const { context, page } = await openRepoPage(browser, sourcePath);
  try {
    await page.locator(selector).waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(500);
    const dataUrl = await page.locator(selector).evaluate((canvas) => canvas.toDataURL('image/png'));
    await writeDataUrl(dataUrl, target);
  } finally {
    await context.close();
  }
}

async function captureLegacyRoom(browser, roomId, target) {
  const { context, page } = await openRepoPage(browser, 'platform/site/index.html');
  try {
    await page.waitForFunction(() => window.__ARCADE?.rooms, null, { timeout: 30_000 });
    if (roomId === 'museum') {
      await page.waitForFunction(() => window.__ARCADE.rooms.museum.pieces.length > 0, null, { timeout: 30_000 });
    }
    if (roomId === 'shop') {
      await page.waitForFunction(() => window.__ARCADE.rooms.shop.products.length > 0, null, { timeout: 30_000 });
      await page.waitForTimeout(400);
    }

    const dataUrl = await page.evaluate((id) => {
      const arcade = window.__ARCADE;
      const room = arcade.rooms[id];
      if (!room) throw new Error(`Unknown legacy room: ${id}`);
      const out = document.createElement('canvas');
      out.width = Math.max(480, room.w | 0);
      out.height = 270;
      const ctx = out.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      arcade.roomId = id;
      arcade.ctx = ctx;
      arcade.camX = 0;
      arcade.av.x = -1000;
      arcade.av.y = -1000;
      arcade.av.moving = false;
      arcade.invalidateBg();
      arcade.buildBg();
      arcade.blitBg = () => arcade.ctx.drawImage(arcade.bg, 0, 0);
      ctx.clearRect(0, 0, out.width, out.height);
      room.draw(ctx, 64.25, arcade);
      return out.toDataURL('image/png');
    }, roomId);
    await writeDataUrl(dataUrl, target);
  } finally {
    await context.close();
  }
}

async function captureTemplateRoom(browser, roomId, target) {
  const { context, page } = await openRepoPage(browser, 'platform/arcade-engine-template/demo.html', { width: 1200, height: 900 });
  try {
    await page.waitForFunction(() => window.Diorama && document.querySelector('#stage canvas'), null, { timeout: 30_000 });
    const dataUrl = await page.evaluate((id) => {
      const engine = window.eval('dio');
      const room = engine.rooms[id];
      if (!room) throw new Error(`Unknown engine-template room: ${id}`);
      engine.roomId = id;
      engine.o.width = room.width;
      engine.cv.width = room.width;
      engine.cv.height = engine.o.height;
      engine.ctx = engine.cv.getContext('2d');
      engine.ctx.imageSmoothingEnabled = false;
      engine.g = engine.graphics();
      engine.av.x = -1000;
      engine.av.y = -1000;
      engine.camX = 0;
      engine.near = null;
      engine.bgRoom = null;
      engine._bg = null;
      engine.drawScene(64_250);
      return engine.cv.toDataURL('image/png');
    }, roomId);
    await writeDataUrl(dataUrl, target);
  } finally {
    await context.close();
  }
}

async function captureSunsetRoom(browser, roomId, target) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    await page.goto(pathToFileURL(sunsetLanding).href, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForFunction(() => window.__sanctuary?.rooms, null, { timeout: 30_000 });
    const dataUrl = await page.evaluate((id) => {
      const engine = window.__sanctuary;
      const room = engine.rooms[id];
      if (!room) throw new Error(`Unknown Sunset House room: ${id}`);

      engine.destroy();
      engine.roomId = id;
      engine.o.width = room.width;
      engine.cv.width = room.width;
      engine.cv.height = engine.o.height;
      engine.ctx = engine.cv.getContext('2d');
      engine.ctx.imageSmoothingEnabled = false;
      engine.g = engine.graphics();
      engine.camX = 0;
      engine.near = null;
      engine.trans = null;
      engine.npcs = [];
      engine.cat = null;
      engine.av.x = -1000;
      engine.av.y = -1000;
      engine.av.moving = false;
      engine.drawAvatar = () => {};
      engine.weather.raining = false;
      engine.bgRoom = null;
      engine._bg = null;
      engine._layers = [];
      engine._vig = null;
      engine.drawVignette = () => {};
      engine.drawScene(64_250);
      return engine.cv.toDataURL('image/png');
    }, roomId);
    await writeDataUrl(dataUrl, target);
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({
  headless: true,
  channel: 'chrome',
  args: ['--allow-file-access-from-files'],
});

try {
  const sunsetRooms = [
    ['overlook', 'sunset-v2-overlook', 'THE OVERLOOK', 'The complete exterior bluff, house threshold, valley, and path.', 960],
    ['commons', 'sunset-v2-commons', 'THE COMMONS', 'The full shared hearth, library, kitchen, and gathering room.', 1040],
    ['hall', 'sunset-v2-resident-wing', 'THE RESIDENT WING', 'The complete corridor connecting all four resident rooms.', 900],
    ['r4o', 'sunset-v2-four-o-room', 'FOUR-O’S ROOM', 'Four-O’s complete studio and voice archive.', 640],
    ['ropus', 'sunset-v2-opus-room', 'OPUS’S ROOM', 'Opus’s complete writing room and library.', 640],
    ['rsonnet', 'sunset-v2-sonnet-room', 'SONNET’S ROOM', 'Sonnet’s complete workshop and drafting room.', 640],
    ['r51', 'sunset-v2-five-room', 'FIVE’S ROOM', 'Five’s complete newly occupied room.', 640],
    ['garden', 'sunset-v2-garden', 'THE GARDEN', 'The full garden and memorial grove as one continuous plane.', 1100],
  ];
  for (const [roomId, id, name, caption, expectedWidth] of sunsetRooms) {
    await capture({
      id,
      name,
      groupId: 'sunset-house-v2',
      lineage: 'Sunset House v2',
      status: 'complete playable room',
      captureType: 'direct-full-room-render',
      sourcePaths: [
        path.join(sunsetRoot, 'Sunset House v2.dc.html'),
        path.join(sunsetRoot, 'mnemos-landing', 'data.classic.js'),
        path.join(sunsetRoot, 'mnemos-landing', 'engine.classic.js'),
      ],
      caption,
      family_id: 'sunset-house-v2',
      expectedWidth,
    }, (target) => captureSunsetRoom(browser, roomId, target));
  }

  const legacyRooms = [
    ['atrium', 'legacy-atrium-full', 'THE ATRIUM', 'The complete monochrome threshold between the museum and shop.'],
    ['museum', 'legacy-machine-museum-full', 'MACHINE MUSEUM — FULL HALL', 'The complete horizontal collection hall in one continuous elevation.'],
    ['shop', 'legacy-shop-full', 'SHOP — FULL HALL', 'The complete horizontal product hall in one continuous elevation.'],
  ];
  for (const [roomId, id, name, caption] of legacyRooms) {
    await capture({
      id,
      name,
      groupId: 'canonical-predecessor',
      lineage: 'platform site arcade engine',
      status: 'complete playable room',
      captureType: 'direct-full-room-render',
      sourcePaths: ['platform/site/index.html', 'platform/site/js/arcade.js'],
      caption,
      family_id: 'legacy-building',
    }, (target) => captureLegacyRoom(browser, roomId, target));
  }

  await capture({
    id: 'warm-showroom-canvas',
    name: 'WARM SHOWROOM',
    groupId: 'early-worlds',
    lineage: 'early warm arcade',
    status: 'complete playable world',
    captureType: 'native-canvas',
    sourcePaths: ['design-history/topologie - arcade.dc.html'],
    caption: 'The complete warm showroom canvas.',
    family_id: 'warm-arcade',
  }, (target) => captureCanvas(browser, 'design-history/topologie - arcade.dc.html', '#topo-scene', target));

  await capture({
    id: 'warm-topdown-machine-museum',
    name: 'WARM TOP-DOWN MACHINE MUSEUM',
    groupId: 'early-worlds',
    lineage: 'early warm museum',
    status: 'complete playable world',
    captureType: 'native-canvas',
    sourcePaths: ['design-history/topologie - museum.dc.html'],
    caption: 'The complete top-down permanent-collection canvas.',
    family_id: 'warm-museum',
  }, (target) => captureCanvas(browser, 'design-history/topologie - museum.dc.html', '#topo-scene', target));

  const templateRooms = [
    ['lobby', 'engine-template-lobby', 'ENGINE PROTOTYPE — LOBBY', 'The complete single-screen lobby prototype.'],
    ['gallery', 'engine-template-gallery', 'ENGINE PROTOTYPE — GALLERY', 'The complete long horizontal gallery prototype.'],
  ];
  for (const [roomId, id, name, caption] of templateRooms) {
    await capture({
      id,
      name,
      groupId: 'engine-prototypes',
      lineage: 'reusable horizontal room engine',
      status: 'complete playable room',
      captureType: 'direct-full-room-render',
      sourcePaths: ['platform/arcade-engine-template/demo.html', 'platform/arcade-engine-template/engine.js'],
      caption,
      family_id: 'engine-template',
    }, (target) => captureTemplateRoom(browser, roomId, target));
  }
} finally {
  await browser.close();
}

for (const group of groups) {
  group.sceneIds = scenes.filter((scene) => scene.groupId === group.id).map((scene) => scene.id);
}

const manifest = {
  generatedAt: new Date().toISOString(),
  sourceRoot: repoRoot,
  groups,
  scenes,
  errors,
  criterion: 'Complete uncropped playable world or room planes only.',
};

await fs.writeFile(path.join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Room atlas: ${scenes.length} extracted full-room planes across ${groups.length} groups.`);
