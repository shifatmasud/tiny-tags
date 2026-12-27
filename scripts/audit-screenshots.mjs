import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/usr/lib/node_modules/playwright'));
}

const targetUrl = process.env.TARGET_URL || 'http://127.0.0.1:4173';
const commitSha = (process.env.COMMIT_SHA || 'local').slice(0, 12);
const outDir = path.resolve('audit-out');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist'
  ]
});

const consoleErrors = [];
const pageErrors = [];
const captured = [];

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));

await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 45000 });
await page.waitForTimeout(1600);

const saveShot = async (file) => {
  await page.screenshot({ path: path.join(outDir, file) });
  captured.push(file);
};

// 1. Hero
await saveShot('01_hero.png');

// 2. Filter + Catalog top rows
const catalogEl = page.locator('#catalog').first();
if ((await catalogEl.count()) > 0) {
  await catalogEl.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await saveShot('02_catalog_top.png');
}

// 3. Catalog middle & bottom rows (scroll through unified 4x3 grid)
const cards = page.locator('.tag-card');
const cardCount = await cards.count();
if (cardCount >= 6) {
  await cards.nth(4).scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await saveShot('03_catalog_mid.png');
}
if (cardCount >= 10) {
  await cards.nth(9).scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await saveShot('04_catalog_bottom.png');
}

// 4. Tag Bag + Footer
const bagEl = page.locator('#bag, #builder').first();
if ((await bagEl.count()) > 0) {
  await bagEl.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await saveShot('05_bag_footer.png');
}

// 5. Open Tag Inspect Modal
const firstStage = page.locator('.tag-card-stage').first();
if ((await firstStage.count()) > 0) {
  await firstStage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await firstStage.click();
  await page.waitForTimeout(900);
  await saveShot('06_modal_inspect.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

const metrics = await page.evaluate(() => {
  const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  const canvases = Array.from(document.querySelectorAll('canvas'));
  const nonZeroCanvases = canvases.filter((c) => c.width > 0 && c.height > 0).length;
  const pStyles = Array.from(document.querySelectorAll('.t-paragraph')).map((el) => getComputedStyle(el).overflow);
  const clippedParagraphs = pStyles.filter((o) => o === 'hidden').length;
  const maskSlots = Array.from(document.querySelectorAll('.mask-slot')).map((el) => parseFloat(getComputedStyle(el).paddingBottom) || 0);
  const minMaskPadBottom = maskSlots.length ? Math.min(...maskSlots) : 0;
  const hasBrandMark = Boolean(document.querySelector('.wordmark svg'));
  return {
    overflowPx,
    canvasCount: canvases.length,
    nonZeroCanvases,
    clippedParagraphs,
    minMaskPadBottom,
    hasBrandMark
  };
});

// 6. Mobile Hero
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mPage = await mobileCtx.newPage();
await mPage.goto(targetUrl, { waitUntil: 'networkidle', timeout: 45000 });
await mPage.waitForTimeout(1400);
await mPage.screenshot({ path: path.join(outDir, '07_mobile_hero.png') });
captured.push('07_mobile_hero.png');
const mobileOverflowPx = await mPage.evaluate(() =>
  Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
);

await browser.close();

const report = {
  commitSha,
  targetUrl,
  timestamp: new Date().toISOString(),
  captured,
  consoleErrors,
  pageErrors,
  desktop: metrics,
  mobileOverflowPx,
  passed:
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    metrics.overflowPx === 0 &&
    mobileOverflowPx === 0 &&
    metrics.clippedParagraphs === 0 &&
    metrics.nonZeroCanvases >= 12 &&
    captured.length >= 6
};

fs.writeFileSync(path.join(outDir, 'audit_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;
