#!/usr/bin/env node
/**
 * Tiny Tags — SOTA Screen-Record Tour Generator (16:9 1080p, X/Twitter Ready)
 *
 * Produces a Screen-Studio-style launch cut with deterministic virtual-clock capture:
 *  - Deterministic virtual clock (performance.now, Date.now, rAF) stepped by exact
 *    1000/fps ms per frame so Three.js, ScreenPaint, Lenis, and Framer Motion run at
 *    exact 1.0x real-time speed with zero SwiftShader speedup or jitter.
 *  - 1920x1080 (16:9), H.264 High Profile (yuv420p, level 4.2, +faststart)
 *  - Real Lenis smooth-wheel scrolling (incremental eased mouse.wheel deltas,
 *    never window.scrollTo, reducedMotion: 'no-preference' so useLenis() runs)
 *  - Spring-smoothed custom cursor + virtual-clock-driven diffused inset click ripples
 *  - Screen Studio-style single-pass Lanczos auto-zoom around click targets
 *  - Supports either live/dev URL (`--url`) OR offline Vite dist (`--dist dist`)
 *
 * Usage:
 *   node scripts/record-tour.mjs --url https://tiny-tags-shop.vercel.app/ --out tiny-tags-tour-x.mp4
 *   node scripts/record-tour.mjs --dist dist --out tiny-tags-tour-x.mp4 --fps 18 --capture-width 1280 --capture-height 720
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
};

function parseArgs(argv) {
  const opts = {
    url: 'https://tiny-tags-shop.vercel.app/',
    dist: null,
    out: path.resolve('tiny-tags-tour-x.mp4'),
    fps: 24,
    width: 1920,
    height: 1080,
    captureWidth: 1920,
    captureHeight: 1080,
    checkpointsDir: null,
    storyboard: null
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--dist' && argv[i + 1]) opts.dist = path.resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) opts.out = path.resolve(argv[++i]);
    else if (a === '--fps' && argv[i + 1]) opts.fps = Math.max(12, Math.min(60, Number(argv[++i]) || 24));
    else if (a === '--capture-width' && argv[i + 1]) opts.captureWidth = Number(argv[++i]) || 1280;
    else if (a === '--capture-height' && argv[i + 1]) opts.captureHeight = Number(argv[++i]) || 720;
    else if (a === '--checkpoints' && argv[i + 1]) opts.checkpointsDir = path.resolve(argv[++i]);
    else if (a === '--storyboard' && argv[i + 1]) opts.storyboard = path.resolve(argv[++i]);
  }
  return opts;
}

function loadPlaywright() {
  for (const mod of ['playwright', 'playwright-core', '/tmp/tour-rec/node_modules/playwright-core']) {
    try {
      return require(mod);
    } catch {
      // try next
    }
  }
  throw new Error('Playwright not found. Install with: npm i -D playwright-core (or playwright).');
}

function findChrome() {
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Deterministic virtual-clock shim injected before page scripts execute.
 * Runs in passthrough mode during boot/shader compile, then freezes wall-clock
 * time when window.__vclockEnable() is called so every captured frame advances
 * THREE.Clock, Lenis.raf, ScreenPaint, and Framer Motion by exact 1000/fps ms.
 */
const VCLOCK_INIT_SCRIPT = () => {
  // Ensure SwiftShader finishes software GL draws before OffscreenCanvas bitmap transfer
  if (typeof OffscreenCanvas !== 'undefined') {
    const origGetCtx = OffscreenCanvas.prototype.getContext;
    const glMap = new WeakMap();
    OffscreenCanvas.prototype.getContext = function (type, opts) {
      const ctx = origGetCtx.call(this, type, opts);
      if (ctx && (type === 'webgl2' || type === 'webgl')) glMap.set(this, ctx);
      return ctx;
    };
    const origTransfer = OffscreenCanvas.prototype.transferToImageBitmap;
    OffscreenCanvas.prototype.transferToImageBitmap = function () {
      const gl = glMap.get(this);
      if (gl) gl.finish();
      return origTransfer.call(this);
    };
  }
  const realPerfNow = performance.now.bind(performance);
  const realDateNow = Date.now.bind(Date);
  const realRAF = window.requestAnimationFrame.bind(window);
  const realCAF = window.cancelAnimationFrame.bind(window);

  let active = false;
  let vPerf = 0;
  let vDate = 0;
  let nextId = 1;
  const queue = new Map();
  const realIdMap = new Map();

  performance.now = () => (active ? vPerf : realPerfNow());
  Date.now = () => (active ? Math.floor(vDate) : realDateNow());

  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    if (active) {
      queue.set(id, cb);
      return id;
    }
    const rid = realRAF((ts) => {
      realIdMap.delete(id);
      if (active) {
        queue.set(id, cb);
        return;
      }
      cb(ts);
    });
    realIdMap.set(id, rid);
    return id;
  };

  window.cancelAnimationFrame = (id) => {
    if (queue.has(id)) {
      queue.delete(id);
      return;
    }
    const rid = realIdMap.get(id);
    if (rid !== undefined) {
      realIdMap.delete(id);
      realCAF(rid);
    }
  };

  window.__vclockEnable = () => {
    if (active) return;
    vPerf = realPerfNow();
    vDate = realDateNow();
    active = true;
  };

  window.__stepFrame = (deltaMs) => {
    if (!active) window.__vclockEnable();
    vPerf += deltaMs;
    vDate += deltaMs;
    const snapshot = Array.from(queue.entries());
    queue.clear();
    for (const [, cb] of snapshot) {
      try {
        cb(vPerf);
      } catch (e) {
        console.error('[vclock rAF error]', e);
      }
    }
    if (typeof window.__tourTickRipples === 'function') {
      window.__tourTickRipples(vPerf);
    }
    return vPerf;
  };
};

const OVERLAY_SCRIPT = () => {
  if (document.getElementById('__tour-overlay')) return;
  const style = document.createElement('style');
  style.textContent = `
    #__tour-cursor {
      position: fixed; left: 0; top: 0; width: 22px; height: 22px;
      pointer-events: none; z-index: 2147483647;
      transform: translate3d(-100px, -100px, 0);
      filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.28));
      will-change: transform;
    }
    .__tour-ripple {
      position: fixed; width: 18px; height: 18px; border-radius: 999px;
      pointer-events: none; z-index: 2147483646;
      border: 2px solid rgba(255, 255, 255, 0.92);
      box-shadow: inset 0 0 6px rgba(255, 255, 255, 0.45), 0 0 12px rgba(0, 0, 0, 0.2);
      transform: translate(-50%, -50%) scale(0.4);
      opacity: 0.95;
    }
  `;
  document.head.appendChild(style);

  const cursor = document.createElement('div');
  cursor.id = '__tour-cursor';
  cursor.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <path d="M5 3L19 12L12.5 13.5L9.5 20L5 3Z" fill="#000000" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
  document.body.appendChild(cursor);

  const marker = document.createElement('div');
  marker.id = '__tour-overlay';
  marker.style.display = 'none';
  document.body.appendChild(marker);

  const activeRipples = [];

  window.__tourSetCursor = (x, y) => {
    cursor.style.transform = `translate3d(${x - 4}px, ${y - 3}px, 0)`;
  };

  window.__tourRipple = (x, y) => {
    const el = document.createElement('div');
    el.className = '__tour-ripple';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    activeRipples.push({ el, start: performance.now(), duration: 400 });
  };

  window.__tourTickRipples = (now) => {
    for (let i = activeRipples.length - 1; i >= 0; i--) {
      const r = activeRipples[i];
      const p = Math.min(1, Math.max(0, (now - r.start) / r.duration));
      const ease = 1 - Math.pow(1 - p, 3);
      const scale = 0.4 + 2.4 * ease;
      const opacity = 0.95 * (1 - ease);
      r.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      r.el.style.opacity = opacity.toFixed(3);
      if (p >= 1) {
        r.el.remove();
        activeRipples.splice(i, 1);
      }
    }
  };
};

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const executablePath = findChrome();

  const outDir = path.dirname(opts.out);
  const workDir = path.join(outDir, '.tour-frames');
  fs.mkdirSync(outDir, { recursive: true });
  fs.rmSync(workDir, { recursive: true, force: true });
  fs.mkdirSync(workDir, { recursive: true });
  if (opts.checkpointsDir) {
    fs.mkdirSync(opts.checkpointsDir, { recursive: true });
  }

  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${opts.captureWidth},${opts.captureHeight}`
    ]
  });

  const context = await browser.newContext({
    viewport: { width: opts.captureWidth, height: opts.captureHeight },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference' // Required so useLenis() activates smoothly
  });
  const page = await context.newPage();
  await page.addInitScript(VCLOCK_INIT_SCRIPT);
  const cdp = await context.newCDPSession(page);

  let targetUrl = opts.url;
  if (opts.dist) {
    const origin = 'https://tiny-tags.local';
    targetUrl = `${origin}/`;
    await page.route('**/*', async (route) => {
      const raw = route.request().url();
      if (!raw.startsWith(`${origin}/`)) return route.abort();
      const u = new URL(raw);
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/' || !path.extname(rel)) rel = '/index.html';
      const full = path.join(opts.dist, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        return route.fulfill({
          status: 200,
          contentType: MIME[ext] || 'application/octet-stream',
          body: fs.readFileSync(full)
        });
      }
      return route.fulfill({ status: 404, body: 'not found' });
    });
  }

  await page.goto(targetUrl, { waitUntil: opts.dist ? 'load' : 'networkidle', timeout: 45000 });
  await page.evaluate(OVERLAY_SCRIPT);
  await page.waitForTimeout(1000);
  // Freeze wall-clock and activate deterministic virtual-clock stepping
  await page.evaluate(() => window.__vclockEnable());

  const frameDeltaMs = 1000 / opts.fps;
  let frameIdx = 0;
  let cursorX = opts.captureWidth * 0.66;
  let cursorY = opts.captureHeight * 0.50;
  const zoomEvents = [];
  const tStart = Date.now();

  async function captureFrame(checkpointName = null) {
    await page.evaluate((dt) => window.__stepFrame(dt), frameDeltaMs);
    const file = path.join(workDir, `f_${String(frameIdx++).padStart(5, '0')}.jpg`);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    const buf = Buffer.from(data, 'base64');
    fs.writeFileSync(file, buf);
    if (checkpointName && opts.checkpointsDir) {
      fs.writeFileSync(path.join(opts.checkpointsDir, checkpointName), buf);
    }
    if (frameIdx % 50 === 0) {
      const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`  captured ${frameIdx} frames (${(frameIdx / opts.fps).toFixed(1)}s video, ${elapsed}s wall)`);
    }
  }

  async function hold(ms) {
    const count = Math.max(1, Math.round((ms / 1000) * opts.fps));
    for (let i = 0; i < count; i++) {
      await captureFrame();
    }
  }

  async function moveTo(tx, ty, durationMs = 420) {
    const sx = cursorX;
    const sy = cursorY;
    const steps = Math.max(4, Math.round((durationMs / 1000) * opts.fps));
    for (let i = 1; i <= steps; i++) {
      const t = easeInOutCubic(i / steps);
      const arc = Math.sin(t * Math.PI) * 14;
      const nx = sx + (tx - sx) * t;
      const ny = sy + (ty - sy) * t - arc;
      await page.mouse.move(nx, ny);
      await page.evaluate(([x, y]) => window.__tourSetCursor?.(x, y), [nx, ny]);
      await captureFrame();
    }
    cursorX = tx;
    cursorY = ty;
  }

  async function clickAt(selector, { zoom = 1.18, moveMs = 360, holdMs = 600, checkpoint = null } = {}) {
    const el = page.locator(selector).first();
    const box = await el.boundingBox().catch(() => null);
    if (!box) {
      console.warn(`  [skip] selector not found: ${selector}`);
      return false;
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await moveTo(cx, cy, moveMs);
    const startFrame = frameIdx;
    await page.evaluate(([x, y]) => window.__tourRipple?.(x, y), [cx, cy]);
    await page.mouse.click(cx, cy);
    await hold(holdMs);
    if (checkpoint) {
      await captureFrame(checkpoint);
    }
    if (zoom > 1.01) {
      zoomEvents.push({ startFrame, endFrame: frameIdx, cx: Math.round(cx), cy: Math.round(cy), zoom });
    }
    return true;
  }

  // Real Lenis smooth-wheel scrolling (incremental eased wheel impulses)
  async function smoothWheelScroll(totalDeltaY, durationMs = 1200, settleMs = 380) {
    if (Math.abs(totalDeltaY) < 4) return;
    const steps = Math.max(10, Math.round((durationMs / 1000) * opts.fps));
    let emitted = 0;
    for (let i = 1; i <= steps; i++) {
      const target = totalDeltaY * easeInOutCubic(i / steps);
      const dy = target - emitted;
      emitted = target;
      await page.mouse.wheel(0, dy);
      await captureFrame();
    }
    await hold(settleMs);
  }

  async function smoothScrollToSelector(selector, topOffsetRatio = 0.14, durationMs = 1250) {
    const delta = await page.evaluate(
      ([sel, ratio]) => {
        const el = document.querySelector(sel);
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        return Math.round(rect.top - window.innerHeight * ratio);
      },
      [selector, topOffsetRatio]
    );
    await smoothWheelScroll(delta, durationMs);
  }

  console.log(
    `Recording tour -> ${targetUrl} (capture ${opts.captureWidth}x${opts.captureHeight} -> out ${opts.width}x${opts.height} @ ${opts.fps}fps, virtual clock ON)`
  );

  async function hoverStage(selector, durationMs = 1100) {
    const el = page.locator(selector).first();
    const box = await el.boundingBox().catch(() => null);
    if (!box) return false;
    const x1 = box.x + box.width * 0.25;
    const x2 = box.x + box.width * 0.78;
    const y1 = box.y + box.height * 0.36;
    const y2 = box.y + box.height * 0.66;
    await moveTo(x1, y1, Math.round(durationMs * 0.42));
    await moveTo(x2, y2, Math.round(durationMs * 0.58));
    return true;
  }

  if (opts.storyboard) {
    const sb = JSON.parse(fs.readFileSync(opts.storyboard, 'utf8'));
    if (Array.isArray(sb.cursorStart) && sb.cursorStart.length === 2) {
      cursorX = sb.cursorStart[0] <= 1 ? opts.captureWidth * sb.cursorStart[0] : sb.cursorStart[0];
      cursorY = sb.cursorStart[1] <= 1 ? opts.captureHeight * sb.cursorStart[1] : sb.cursorStart[1];
    }
    for (const step of sb.steps || []) {
      if (step.action === 'hold') {
        await hold(step.ms || 500);
      } else if (step.action === 'move') {
        const tx = step.x <= 1 ? opts.captureWidth * step.x : step.x;
        const ty = step.y <= 1 ? opts.captureHeight * step.y : step.y;
        await moveTo(tx, ty, step.ms || 500);
      } else if (step.action === 'click') {
        await clickAt(step.selector, {
          zoom: step.zoom ?? 1.16,
          moveMs: step.moveMs ?? 420,
          holdMs: step.holdMs ?? 700,
          checkpoint: step.checkpoint ?? null
        });
      } else if (step.action === 'type') {
        const txt = String(step.text || '');
        for (let i = 0; i < txt.length; i++) {
          await page.keyboard.type(txt[i]);
          if (step.charHoldMs) await hold(step.charHoldMs);
          else {
            await captureFrame();
            if (step.fastCadence && i % 3 === 0) await captureFrame();
          }
        }
      } else if (step.action === 'hoverStage') {
        await hoverStage(step.selector, step.ms || 1000);
      } else if (step.action === 'scrollTo') {
        await smoothScrollToSelector(step.selector, step.topRatio ?? 0.14, step.ms || 1500);
      } else if (step.action === 'scroll') {
        await smoothWheelScroll(step.deltaY || 600, step.ms || 1400, step.settleMs ?? 400);
      } else if (step.action === 'scrollBottom') {
        const toBottom = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight - window.scrollY));
        await smoothWheelScroll(toBottom + (step.extraPx ?? 120), step.ms || 1800, step.settleMs ?? 500);
      } else if (step.action === 'checkpoint' && step.name) {
        await captureFrame(step.name);
      }
    }
  } else {
  // === SCENE 1 (~6.4s): Hero 3D Glass Stage + ScreenPaint Fluid Wake ===
  await hold(1050);
  await moveTo(opts.captureWidth * 0.72, opts.captureHeight * 0.32, 980);
  await moveTo(opts.captureWidth * 0.54, opts.captureHeight * 0.64, 1080);
  await moveTo(opts.captureWidth * 0.78, opts.captureHeight * 0.48, 920);
  await moveTo(opts.captureWidth * 0.64, opts.captureHeight * 0.54, 780);
  await hold(700);

  // === SCENE 2 (~3.3s): Lenis Smooth Scroll -> Sticky Pill Header Morph ===
  await smoothScrollToSelector('.filter-track[role="group"]', 0.13, 2000);
  await hold(650);
  await captureFrame('scene3_cards.jpg');

  // === SCENE 3 (~9.2s): FilterChips + Live Search + Card 3D Hover Tilt ===
  await clickAt('.filter-track[role="group"] .filter-pill:nth-child(2)', { zoom: 1.18, moveMs: 480, holdMs: 1050 });
  await clickAt('.filter-track[role="group"] .filter-pill:nth-child(1)', { zoom: 1.14, moveMs: 440, holdMs: 700 });
  if (await clickAt('input.search-input[type="search"]', { zoom: 1.2, moveMs: 460, holdMs: 360 })) {
    for (const ch of 'root') {
      await page.keyboard.type(ch);
      await hold(160);
    }
    await hold(1050);
    await clickAt('.search-clear-btn', { zoom: 1.12, moveMs: 420, holdMs: 700 });
  }
  await hoverStage('.tag-card:nth-child(2) .stage-3d-slot', 1200);
  await hoverStage('.tag-card:nth-child(1) .stage-3d-slot', 1100);

  // === SCENE 4 (~7.8s): TagCard -> TagModal Morph + 3D Hover + Copy & Add ===
  await smoothScrollToSelector('.tag-card', 0.24, 1050);
  await clickAt('.tag-card', { zoom: 1.12, moveMs: 440, holdMs: 1200, checkpoint: 'scene4_modal.jpg' });
  await hoverStage('.modal-stage .stage-3d-slot', 950);
  await clickAt('.modal-actions button[aria-label^="Copy "]', { zoom: 1.18, moveMs: 420, holdMs: 950 });
  await clickAt('.modal-actions .pill--stable-action', { zoom: 1.12, moveMs: 400, holdMs: 850 });
  await clickAt('button[aria-label="Close inspector"]', { zoom: 1.0, moveMs: 400, holdMs: 650 });

  // === SCENE 5 (~8.4s): Lenis Scroll to PromptBag -> Bundle + Topic + Copy ===
  await smoothScrollToSelector('#bag', 0.12, 2000);
  await clickAt('.preset-row button:nth-child(1)', { zoom: 1.15, moveMs: 480, holdMs: 1050 });
  if (await clickAt('#builder-topic', { zoom: 1.18, moveMs: 420, holdMs: 340 })) {
    const topic = 'Minimalist 3D launch page';
    for (let i = 0; i < topic.length; i++) {
      await page.keyboard.type(topic[i]);
      await captureFrame();
      if (i % 3 === 0) await captureFrame();
    }
    await hold(700);
  }
  await clickAt('.builder-actions .pill--stable-copy', {
    zoom: 1.18,
    moveMs: 440,
    holdMs: 1050,
    checkpoint: 'scene5_bag.jpg'
  });

  // === SCENE 6 (~4.0s): Lenis Scroll -> CurtainFooter Reveal ===
  const toBottom = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight - window.scrollY));
  await smoothWheelScroll(toBottom + 120, 1900, 550);
  await hold(1550);
  await captureFrame('scene6_footer.jpg');
  }

  await browser.close();

  fs.writeFileSync(
    path.join(workDir, 'timeline.json'),
    JSON.stringify(
      {
        fps: opts.fps,
        frames: frameIdx,
        durationS: +(frameIdx / opts.fps).toFixed(2),
        captureWidth: opts.captureWidth,
        captureHeight: opts.captureHeight,
        outWidth: opts.width,
        outHeight: opts.height,
        zoomEvents
      },
      null,
      2
    )
  );
  console.log(`Captured ${frameIdx} frames (${(frameIdx / opts.fps).toFixed(1)}s), ${zoomEvents.length} zoom keyframes.`);

  // Single-pass Pillow auto-zoom + Lanczos upscale to 1920x1080 (zero double-resampling)
  try {
    const pyScript = `
import json, os
from PIL import Image

work = ${JSON.stringify(workDir)}
tl = json.load(open(os.path.join(work, 'timeline.json')))
W, H = tl['captureWidth'], tl['captureHeight']
OW, OH = tl['outWidth'], tl['outHeight']
fps = tl['fps']
n = tl['frames']
events = tl['zoomEvents']
ramp = max(5, int(fps * 0.4))

def ease(t):
    t = max(0.0, min(1.0, t))
    return 4*t*t*t if t < 0.5 else 1 - pow(-2*t + 2, 3)/2

for i in range(n):
    z = 1.0
    cx, cy = W / 2.0, H / 2.0
    for ev in events:
        s, e = ev['startFrame'] - ramp, ev['endFrame'] + ramp
        if s <= i <= e:
            if i < ev['startFrame']:
                w = ease((i - s) / ramp)
            elif i > ev['endFrame']:
                w = ease((e - i) / ramp)
            else:
                w = 1.0
            ez = 1.0 + (ev['zoom'] - 1.0) * w
            if ez > z:
                z = ez
                cx = W / 2.0 + (ev['cx'] - W / 2.0) * w
                cy = H / 2.0 + (ev['cy'] - H / 2.0) * w
    fp = os.path.join(work, f'f_{i:05d}.jpg')
    if z <= 1.002 and W == OW and H == OH:
        continue
    im = Image.open(fp)
    if z > 1.002:
        cw, ch = W / z, H / z
        x0 = max(0.0, min(W - cw, cx - cw / 2.0))
        y0 = max(0.0, min(H - ch, cy - ch / 2.0))
        im = im.crop((int(round(x0)), int(round(y0)), int(round(x0 + cw)), int(round(y0 + ch))))
    im = im.resize((OW, OH), Image.Resampling.LANCZOS)
    im.save(fp, quality=94)
print('ZOOM_UPSCALE_PASS_OK')
`;
    execFileSync('python3', ['-c', pyScript], { stdio: 'inherit' });
  } catch (err) {
    console.warn('Skipping zoom pass (Pillow unavailable):', err.message);
  }

  // Encode X/Twitter-compliant MP4: H.264 High Profile, yuv420p, level 4.2, +faststart
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-framerate', String(opts.fps),
      '-i', path.join(workDir, 'f_%05d.jpg'),
      '-vf', `scale=${opts.width}:${opts.height}:flags=lanczos,format=yuv420p`,
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level', '4.2',
      '-preset', 'medium',
      '-crf', '18',
      '-maxrate', '12M',
      '-bufsize', '24M',
      '-g', String(opts.fps * 2),
      '-movflags', '+faststart',
      '-an',
      opts.out
    ],
    { stdio: 'inherit' }
  );

  // Clean up temporary frames
  fs.rmSync(workDir, { recursive: true, force: true });

  const stat = fs.statSync(opts.out);
  console.log(`Done: ${opts.out} (${(stat.size / 1024 / 1024).toFixed(2)} MB, ${(frameIdx / opts.fps).toFixed(1)}s @ ${opts.fps}fps)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
