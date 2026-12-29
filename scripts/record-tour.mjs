#!/usr/bin/env node
/**
 * Tiny Tags — SOTA Screen-Record Tour Generator (16:9 1080p, X/Twitter Ready)
 *
 * Produces a ~38s Screen-Studio-style launch cut:
 *  - 1920x1080 (16:9), H.264 High Profile (yuv420p, level 4.2, +faststart)
 *  - Real Lenis smooth-wheel scrolling (incremental eased mouse.wheel deltas,
 *    never window.scrollTo, reducedMotion: 'no-preference' so useLenis() runs)
 *  - Spring-smoothed custom cursor + diffused inset click ripples
 *  - Screen Studio-style zoom timeline (timeline.json) around click targets
 *  - Supports either live/dev URL (`--url`) OR offline Vite dist (`--dist dist`)
 *
 * Usage:
 *   node scripts/record-tour.mjs --url https://tiny-tags-shop.vercel.app/ --out tiny-tags-tour-x.mp4
 *   node scripts/record-tour.mjs --dist dist --out tiny-tags-tour-x.mp4 --fps 24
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
    height: 1080
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--dist' && argv[i + 1]) opts.dist = path.resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) opts.out = path.resolve(argv[++i]);
    else if (a === '--fps' && argv[i + 1]) opts.fps = Math.max(15, Math.min(60, Number(argv[++i]) || 24));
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
      transition: transform 400ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms cubic-bezier(0.22, 1, 0.36, 1);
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

  window.__tourSetCursor = (x, y) => {
    cursor.style.transform = `translate3d(${x - 4}px, ${y - 3}px, 0)`;
  };
  window.__tourRipple = (x, y) => {
    const r = document.createElement('div');
    r.className = '__tour-ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    document.body.appendChild(r);
    requestAnimationFrame(() => {
      r.style.transform = 'translate(-50%, -50%) scale(2.8)';
      r.style.opacity = '0';
    });
    setTimeout(() => r.remove(), 460);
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

  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${opts.width},${opts.height}`
    ]
  });

  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference' // Required so useLenis() activates smoothly
  });
  const page = await context.newPage();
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
  await page.waitForTimeout(1600);

  let frameIdx = 0;
  let cursorX = opts.width * 0.66;
  let cursorY = opts.height * 0.50;
  const zoomEvents = [];

  async function captureFrame() {
    const file = path.join(workDir, `f_${String(frameIdx++).padStart(5, '0')}.jpg`);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }

  async function hold(ms) {
    const count = Math.max(1, Math.round((ms / 1000) * opts.fps));
    for (let i = 0; i < count; i++) {
      await captureFrame();
    }
  }

  async function moveTo(tx, ty, durationMs = 520) {
    const sx = cursorX;
    const sy = cursorY;
    const steps = Math.max(4, Math.round((durationMs / 1000) * opts.fps));
    for (let i = 1; i <= steps; i++) {
      const t = easeInOutCubic(i / steps);
      const arc = Math.sin(t * Math.PI) * 18;
      const nx = sx + (tx - sx) * t;
      const ny = sy + (ty - sy) * t - arc;
      await page.mouse.move(nx, ny);
      await page.evaluate(([x, y]) => window.__tourSetCursor?.(x, y), [nx, ny]);
      await captureFrame();
    }
    cursorX = tx;
    cursorY = ty;
  }

  async function clickAt(selector, { zoom = 1.18, holdMs = 700 } = {}) {
    const el = page.locator(selector).first();
    const box = await el.boundingBox().catch(() => null);
    if (!box) return false;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await moveTo(cx, cy, 480);
    const startFrame = frameIdx;
    await page.evaluate(([x, y]) => window.__tourRipple?.(x, y), [cx, cy]);
    await page.mouse.click(cx, cy);
    await hold(holdMs);
    if (zoom > 1.01) {
      zoomEvents.push({ startFrame, endFrame: frameIdx, cx: Math.round(cx), cy: Math.round(cy), zoom });
    }
    return true;
  }

  // Real Lenis smooth-wheel scrolling (incremental eased wheel impulses)
  async function smoothWheelScroll(totalDeltaY, durationMs = 1500) {
    const steps = Math.max(12, Math.round((durationMs / 1000) * opts.fps));
    let emitted = 0;
    for (let i = 1; i <= steps; i++) {
      const target = totalDeltaY * easeInOutCubic(i / steps);
      const dy = target - emitted;
      emitted = target;
      await page.mouse.wheel(0, dy);
      await captureFrame();
    }
    await hold(450);
  }

  console.log(`Recording tour -> ${targetUrl} (${opts.width}x${opts.height} @ ${opts.fps}fps)`);

  // === SCENE 1: Hero 3D Glass Stage + ScreenPaint Fluid Wake ===
  await hold(750);
  await moveTo(opts.width * 0.72, opts.height * 0.34, 800);
  await moveTo(opts.width * 0.56, opts.height * 0.62, 900);
  await moveTo(opts.width * 0.78, opts.height * 0.50, 750);
  await hold(450);

  // === SCENE 2: Lenis Smooth Scroll -> Sticky Pill Header Morph ===
  await smoothWheelScroll(780, 1400);
  await hold(450);

  // === SCENE 3: FilterChips (dual-layer mask) + Live Search ===
  await clickAt('.filter-track[role="group"] .filter-pill:nth-child(2)', { zoom: 1.18, holdMs: 800 });
  await clickAt('.filter-track[role="group"] .filter-pill:nth-child(1)', { zoom: 1.14, holdMs: 450 });
  if (await clickAt('input.search-input[type="search"]', { zoom: 1.2, holdMs: 250 })) {
    for (const ch of 'glass') {
      await page.keyboard.type(ch);
      await hold(100);
    }
    await hold(650);
    await clickAt('.search-clear-btn', { zoom: 1.12, holdMs: 450 });
  }

  // === SCENE 4: TagCard Hover -> TagModal Morph -> Copy & Add ===
  await smoothWheelScroll(320, 900);
  await clickAt('.tag-card', { zoom: 1.12, holdMs: 950 });
  await clickAt('.modal-actions button[aria-label^="Copy "]', { zoom: 1.18, holdMs: 800 });
  await clickAt('.modal-actions .pill--stable-action', { zoom: 1.12, holdMs: 650 });
  await clickAt('button[aria-label="Close inspector"]', { zoom: 1.0, holdMs: 450 });

  // === SCENE 5: Lenis Scroll to PromptBag -> Bundle + Topic + Copy ===
  await smoothWheelScroll(1050, 1600);
  await clickAt('.preset-row button:nth-child(1)', { zoom: 1.15, holdMs: 800 });
  if (await clickAt('#builder-topic', { zoom: 1.18, holdMs: 250 })) {
    for (const ch of 'Minimalist 3D launch page') {
      await page.keyboard.type(ch);
      await hold(50);
    }
    await hold(450);
  }
  await clickAt('.builder-actions .pill--stable-copy', { zoom: 1.18, holdMs: 750 });

  // === SCENE 6: Lenis Scroll -> CurtainFooter Reveal ===
  await smoothWheelScroll(850, 1500);
  await hold(1100);

  await browser.close();

  fs.writeFileSync(
    path.join(workDir, 'timeline.json'),
    JSON.stringify({ fps: opts.fps, frames: frameIdx, durationS: +(frameIdx / opts.fps).toFixed(2), zoomEvents }, null, 2)
  );
  console.log(`Captured ${frameIdx} frames (${(frameIdx / opts.fps).toFixed(1)}s), ${zoomEvents.length} zoom keyframes.`);

  // Apply Screen-Studio smooth auto-zoom post-pass via Python/Pillow if available
  try {
    const pyScript = `
import json, math, os
from PIL import Image

work = ${JSON.stringify(workDir)}
tl = json.load(open(os.path.join(work, 'timeline.json')))
W, H = ${opts.width}, ${opts.height}
fps = tl['fps']
n = tl['frames']
events = tl['zoomEvents']
ramp = max(6, int(fps * 0.4))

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
    if z <= 1.002:
        continue
    cw, ch = W / z, H / z
    x0 = max(0.0, min(W - cw, cx - cw / 2.0))
    y0 = max(0.0, min(H - ch, cy - ch / 2.0))
    fp = os.path.join(work, f'f_{i:05d}.jpg')
    im = Image.open(fp)
    crop = im.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((W, H), Image.Resampling.LANCZOS)
    crop.save(fp, quality=92)
print('ZOOM_PASS_OK')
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
      '-vf', 'scale=1920:1080:flags=lanczos,format=yuv420p',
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
