#!/usr/bin/env node
/**
 * minimal-editorial-ui — Zero-Dependency Static Harness Gate
 * Usage: node scripts/lint-editorial.js [target-src-dir]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const targetDir = path.resolve(process.argv[2] || 'src');
if (!fs.existsSync(targetDir)) {
  console.error(`[FAIL] Target directory not found: ${targetDir}`);
  process.exit(1);
}

const exts = new Set(['.js', '.jsx', '.ts', '.tsx', '.css', '.html']);
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (exts.has(path.extname(entry.name))) files.push(full);
  }
}
walk(targetDir);

const rules = [
  { id: 'NO_TAILWIND', test: /@tailwind\b|tailwindcss/i, exts: ['.css', '.js', '.jsx', '.ts', '.tsx', '.html'], msg: 'Tailwind CSS is forbidden' },
  { id: 'NO_KEYFRAMES', test: /@keyframes\b/, exts: ['.css'], msg: 'CSS @keyframes is forbidden (use Framer Motion)' },
  {
    id: 'NO_CANVAS_2D',
    test: /getContext\(\s*['"]2d['"]\s*\)/,
    exts: ['.js', '.jsx', '.ts', '.tsx'],
    ignoreFile: (f) => path.basename(f) === 'inkButton.js',
    msg: 'Raw Canvas2D is forbidden (use Three.js WebGL2 + bitmaprenderer)'
  },
  { id: 'NO_LINE_CLAMP_CLIP', test: /-webkit-line-clamp\s*:/, exts: ['.css'], msg: 'Avoid -webkit-line-clamp with text-box-trim (clips descenders)' },
  { id: 'NO_CSS_GRADIENT_CHROME', test: /(linear|radial|conic)-gradient\(/, exts: ['.css'], msg: 'CSS gradients are forbidden on monochrome chrome' }
];

const findings = [];
let hasTextBoxTrim = false;
let hasBitmapRenderer = false;
let hasMotionConfig = false;

for (const file of files) {
  const ext = path.extname(file);
  const rel = path.relative(process.cwd(), file);
  const content = fs.readFileSync(file, 'utf8');

  if (content.includes('text-box-trim')) hasTextBoxTrim = true;
  if (content.includes('bitmaprenderer')) hasBitmapRenderer = true;
  if (content.includes('MotionConfig')) hasMotionConfig = true;

  const lines = content.split('\n');
  for (const rule of rules) {
    if (!rule.exts.includes(ext)) continue;
    if (rule.ignoreFile && rule.ignoreFile(file)) continue;
    lines.forEach((line, idx) => {
      if (rule.test.test(line)) {
        findings.push({ severity: 'ERROR', id: rule.id, file: rel, line: idx + 1, msg: rule.msg });
      }
    });
  }
}

if (!hasTextBoxTrim) findings.push({ severity: 'WARN', id: 'MISSING_TEXT_BOX_TRIM', file: targetDir, line: 0, msg: 'No text-box-trim found in CSS' });
if (!hasBitmapRenderer) findings.push({ severity: 'WARN', id: 'MISSING_BITMAPRENDERER', file: targetDir, line: 0, msg: 'No OffscreenCanvas + bitmaprenderer WebGL2 compositor found' });
if (!hasMotionConfig) findings.push({ severity: 'WARN', id: 'MISSING_MOTION_CONFIG', file: targetDir, line: 0, msg: 'Wrap root app in <MotionConfig reducedMotion="user">' });

const errors = findings.filter((f) => f.severity === 'ERROR');
const warns = findings.filter((f) => f.severity === 'WARN');

console.log(`minimal-editorial-ui lint: scanned ${files.length} files in ${targetDir}`);
for (const f of findings) {
  console.log(`  [${f.severity}] ${f.id} ${f.file}${f.line ? ':' + f.line : ''} — ${f.msg}`);
}
console.log(`Summary: ${errors.length} error(s), ${warns.length} warning(s).`);
process.exit(errors.length > 0 ? 1 : 0);
