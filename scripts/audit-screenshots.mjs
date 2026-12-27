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

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));

await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 45000 });
await page.waitForTimeout(1400);

await page.screenshot({ path: path.join(outDir, '01_hero.png') });

const snapSection = async (selector, file) => {
  const el = page.locator(selector).first();
  if ((await el.count()) > 0) {
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(outDir, file) });
    return true;
  }
  return false;
};

await snapSection('#chapter-understand', '02_understand_ipos.png');
await snapSection('#chapter-diagnose', '03_diagnose_decide.png');
await snapSection('#chapter-specify', '04_specify_prd.png');
await snapSection('#builder', '05_builder_footer.png');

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

const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mPage = await mobileCtx.newPage();
await mPage.goto(targetUrl, { waitUntil: 'networkidle', timeout: 45000 });
await mPage.waitForTimeout(1200);
await mPage.screenshot({ path: path.join(outDir, '06_mobile_hero.png') });
const mobileOverflowPx = await mPage.evaluate(() =>
  Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
);

await browser.close();

const report = {
  commitSha,
  targetUrl,
  timestamp: new Date().toISOString(),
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
    metrics.nonZeroCanvases >= 12
};

fs.writeFileSync(path.join(outDir, 'audit_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;
