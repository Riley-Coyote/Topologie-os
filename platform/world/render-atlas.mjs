import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(here, 'atlas');
const url = process.env.ATLAS_URL || 'http://127.0.0.1:8291/platform/world/atlas.html';
const bundledPlaywright = path.join(
  os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
);
const require = createRequire(import.meta.url);
const execFileAsync = promisify(execFile);

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (_) {
  ({ chromium } = require(bundledPlaywright));
}

await fs.mkdir(outputDir, { recursive: true });

if (process.env.SKIP_ROOM_CAPTURE !== '1') {
  const captureScript = path.join(here, 'capture-room-worlds.mjs');
  try {
    await fs.access(captureScript);
    const { stdout } = await execFileAsync(process.execPath, [captureScript], {
      cwd: path.resolve(here, '../..'),
      env: { ...process.env, TOPOLOGIE_URL: new URL('/', url).href },
      maxBuffer: 10 * 1024 * 1024,
    });
    if (stdout.trim()) console.log(stdout.trim());
  } catch (error) {
    if (error?.code === 'ENOENT') {
      console.warn('Room capture script is not present; rendering the current atlas only.');
    } else {
      throw error;
    }
  }
}

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({
  viewport: { width: 1600, height: 1200 },
  deviceScaleFactor: 1,
  colorScheme: 'dark',
});

const browserErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => browserErrors.push(`page: ${error.message}`));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.documentElement.dataset.ready === 'true', null, { timeout: 30000 });

const atlas = await page.evaluate(() => window.__WORLD_ATLAS__);
if (!atlas || !Array.isArray(atlas.scenes) || atlas.scenes.length === 0) {
  throw new Error('The atlas page did not expose any rendered scenes.');
}

const currentManifest = [];
for (const scene of atlas.scenes) {
  const match = scene.dataUrl.match(/^data:image\/png;base64,(.+)$/);
  if (!match) throw new Error(`Scene ${scene.id} did not produce a PNG data URL.`);
  const target = path.join(outputDir, scene.file);
  await fs.writeFile(target, Buffer.from(match[1], 'base64'));
  const { dataUrl, ...record } = scene;
  currentManifest.push(record);
}

const records = Array.isArray(atlas.records) ? atlas.records : currentManifest;

await fs.writeFile(
  path.join(outputDir, 'manifest.json'),
  `${JSON.stringify({
    generatedAt: atlas.generatedAt,
    fixedTime: atlas.fixedTime,
    counts: atlas.counts || { current: currentManifest.length, total: records.length },
    groups: atlas.groups || [],
    scenes: records,
  }, null, 2)}\n`,
  'utf8',
);

const contactSheet = path.join(outputDir, 'master-world-atlas-contact-sheet.png');

// Chromium becomes unreliable when a single full-page capture grows past its
// maximum backing texture (the complete atlas is intentionally very long).
// Build a compact, lossless overview in-place for the exported contact sheet:
// every plate remains fully visible, while prose and actions stay in the live
// atlas rather than making the bitmap tens of thousands of pixels tall.
await page.evaluate(() => document.documentElement.classList.add('contact-sheet-export'));
await page.addStyleTag({ content: `
  .contact-sheet-export .atlas-shell {
    width: 1600px;
    padding: 44px 40px 64px;
  }
  .contact-sheet-export .atlas-header {
    grid-template-columns: minmax(0, 1fr) 520px;
    gap: 48px;
    padding-bottom: 28px;
  }
  .contact-sheet-export h1 { font-size: 76px; }
  .contact-sheet-export .eyebrow { margin-bottom: 12px; }
  .contact-sheet-export .atlas-intro { font-size: 13px; line-height: 1.5; }
  .contact-sheet-export .atlas-meta { margin-top: 14px; }
  .contact-sheet-export .atlas-nav,
  .contact-sheet-export .atlas-key,
  .contact-sheet-export .scene-caption,
  .contact-sheet-export .atlas-footer { display: none; }
  .contact-sheet-export .atlas-group { padding-top: 50px; }
  .contact-sheet-export .group-heading {
    grid-template-columns: 44px 330px minmax(0, 1fr);
    gap: 16px;
    margin-bottom: 24px;
  }
  .contact-sheet-export .group-heading h2 { font-size: 38px; }
  .contact-sheet-export .group-heading p { font-size: 12px; line-height: 1.45; }
  .contact-sheet-export .scene-list,
  .contact-sheet-export .atlas-group[data-display="plates"] .scene-list,
  .contact-sheet-export .variant-list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 30px 20px;
  }
  .contact-sheet-export .scene-heading,
  .contact-sheet-export .atlas-group[data-display="plates"] .scene-heading {
    display: block;
    margin-bottom: 10px;
  }
  .contact-sheet-export .scene-heading h3 { font-size: 18px; }
  .contact-sheet-export .scene-index { font-size: 7px; }
  .contact-sheet-export .scene-meta,
  .contact-sheet-export .atlas-group[data-display="plates"] .scene-meta {
    justify-content: flex-start;
    gap: 5px 12px;
    margin-top: 7px;
    font-size: 6.5px;
  }
  .contact-sheet-export .scene-canvas-frame {
    height: 250px;
    align-items: center;
  }
  .contact-sheet-export .scene-runtime {
    display: flex;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
  }
  .contact-sheet-export .scene-canvas,
  .contact-sheet-export .scene-image {
    width: auto;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .contact-sheet-export .variant-archive {
    margin-top: 34px;
    padding-top: 18px;
  }
  .contact-sheet-export .variant-heading { margin-bottom: 18px; }
  .contact-sheet-export .variant-heading h3 { font-size: 24px; }
` });

await page.screenshot({
  path: contactSheet,
  fullPage: true,
  animations: 'disabled',
});

await browser.close();

const relevantBrowserErrors = atlas.history?.unavailable
  ? browserErrors.filter((message) => !message.includes('Failed to load resource'))
  : browserErrors;

if (relevantBrowserErrors.length) {
  throw new Error(`Atlas rendered with browser errors:\n${relevantBrowserErrors.join('\n')}`);
}

console.log(`Rendered ${currentManifest.length} current spaces and ${records.length - currentManifest.length} additional full-room planes to ${outputDir}`);
