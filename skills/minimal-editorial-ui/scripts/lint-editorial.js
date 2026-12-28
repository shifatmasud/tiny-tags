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
    ignoreFile: (f) => /^inkButton\.(js|ts)$/.test(path.basename(f)),
    msg: 'Raw Canvas2D is forbidden (use Three.js WebGL2 + bitmaprenderer)'
  },
  { id: 'NO_LINE_CLAMP_CLIP', test: /-webkit-line-clamp\s*:/, exts: ['.css'], msg: 'Avoid -webkit-line-clamp with text-box-trim (clips descenders)' },
  { id: 'NO_CSS_GRADIENT_CHROME', test: /(linear|radial|conic)-gradient\(/, exts: ['.css'], msg: 'CSS gradients are forbidden on monochrome chrome' },
  { id: 'NO_DEPRECATED_EXEC_COMMAND', test: /document\.execCommand\(/, exts: ['.js', '.jsx', '.ts', '.tsx'], msg: 'Deprecated document.execCommand() is forbidden (use navigator.clipboard)' }
];

// Enforce --space-* / --size-* tokens on CSS layout spacing properties (allows 0, auto, em optical text masks, and env())
const SPACING_PROP_RE = /^\s*(margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|gap|row-gap|column-gap)\s*:\s*([^;]+);/;
const RAW_PX_REM_RE = /(?<![\w-])([1-9]\d*(?:\.\d+)?|0?\.\d+)(px|rem)\b/;

// Enforce tokenized text stagger values (no hardcoded numeric stagger/delay literals in text reveals)
const RAW_TEXT_STAGGER_RE = /\b(stagger\s*=\s*0\.\d+|(delay|exitDelay)=\{\s*(?:[^}]*\+\s*)?0\.\d+\s*\})/;

// Enforce unified D/P/L vertical typography stack gap (--type-stack-gap bound to a --space-* token)
const TYPE_STACK_SELECTORS = new Set([
  '.hero-copy',
  '.tag-card-body',
  '.builder-head',
  '.bag-list-group',
  '.bag-topic-wrap',
  '.modal-card[data-morph=\'card\'] .modal-body',
  '.modal-body',
  '.modal-title-group',
  '.modal-content-group',
  '.modal-template-box',
  '.site-footer .foot-wrap'
]);

const findings = [];
let hasTextBoxTrim = false;
let hasBitmapRenderer = false;
let hasMotionConfig = false;
let hasTypeStackGapToken = false;
let hasTextStaggerTokens = false;

for (const file of files) {
  const ext = path.extname(file);
  const rel = path.relative(process.cwd(), file);
  const content = fs.readFileSync(file, 'utf8');

  if (content.includes('text-box-trim')) hasTextBoxTrim = true;
  if (content.includes('bitmaprenderer')) hasBitmapRenderer = true;
  if (content.includes('MotionConfig')) hasMotionConfig = true;
  if (/--type-stack-gap\s*:\s*var\(--space-\d+\)\s*;/.test(content)) hasTypeStackGapToken = true;
  if (/export\s+const\s+MOTION_TEXT_STAGGER(?:\s*:\s*[^=]+)?\s*=\s*\{[\s\S]*\bD\s*:[\s\S]*\bP\s*:[\s\S]*\bL\s*:/.test(content)) {
    hasTextStaggerTokens = true;
  }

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

  if (ext === '.js' || ext === '.jsx' || ext === '.ts' || ext === '.tsx') {
    if (!/^designTokens\.(js|ts)$/.test(path.basename(file))) {
      const BESPOKE_MOTION_RE = /(?:\bduration\s*:\s*\d|\bstiffness\s*:\s*\d|\bdamping\s*:\s*\d|\bmass\s*:\s*\d|\bease\s*:\s*\[\s*[0-9.]+|cubic-bezier\s*\()/;
      lines.forEach((line, idx) => {
        if (/^\s*\/\//.test(line) || /^\s*\*/.test(line)) return;
        if (RAW_TEXT_STAGGER_RE.test(line)) {
          findings.push({
            severity: 'ERROR',
            id: 'USE_TEXT_STAGGER_TOKENS',
            file: rel,
            line: idx + 1,
            msg: 'Use MOTION_TEXT_STAGGER / MOTION_TEXT_BLOCK_STAGGER tokens instead of raw numeric stagger/delay literals'
          });
        }
        const mm = BESPOKE_MOTION_RE.exec(line);
        if (mm) {
          findings.push({
            severity: 'ERROR',
            id: 'USE_MOTION_TOKENS',
            file: rel,
            line: idx + 1,
            msg: `Bespoke motion literal "${mm[0].trim()}" — reuse MOTION_* tokens from designTokens.js`
          });
        }
      });
    }
  }

  if (ext === '.css') {
    let curSelector = '';
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.includes('{') && !trimmed.startsWith('@') && !trimmed.startsWith('/*')) {
        curSelector = trimmed.split('{')[0].trim();
      } else if (trimmed.includes('}')) {
        curSelector = '';
      }

      if (curSelector !== ':root' && !trimmed.startsWith('/*') && !trimmed.startsWith('*') && /cubic-bezier\s*\(/.test(line)) {
        findings.push({
          severity: 'ERROR',
          id: 'USE_MOTION_TOKENS',
          file: rel,
          line: idx + 1,
          msg: 'Bespoke cubic-bezier() in CSS — use var(--motion-ease-enter) or var(--motion-ease-exit)'
        });
      }

      const m = SPACING_PROP_RE.exec(line);
      if (!m) return;
      const prop = m[1];
      const val = m[2].replace(/env\([^)]*\)/g, '');
      if (RAW_PX_REM_RE.test(val)) {
        findings.push({
          severity: 'ERROR',
          id: 'USE_SPACE_TOKENS',
          file: rel,
          line: idx + 1,
          msg: `Use --space-* tokens instead of raw px/rem in "${prop}: ${m[2].trim()}"`
        });
      }

      if (TYPE_STACK_SELECTORS.has(curSelector)) {
        const expectedProp = curSelector === '.hero-copy' ? 'row-gap' : 'gap';
        if (prop === expectedProp && m[2].trim() !== 'var(--type-stack-gap)') {
          findings.push({
            severity: 'ERROR',
            id: 'TYPE_STACK_GAP_CONSISTENCY',
            file: rel,
            line: idx + 1,
            msg: `D/P/L vertical stack "${curSelector}" must use var(--type-stack-gap), found "${m[2].trim()}"`
          });
        }
      }
    });
  }
}

if (!hasTypeStackGapToken) {
  findings.push({
    severity: 'ERROR',
    id: 'MISSING_TYPE_STACK_GAP',
    file: targetDir,
    line: 0,
    msg: 'Define --type-stack-gap: var(--space-*) in :root so D/P/L vertical spacing is uniform everywhere'
  });
}
if (!hasTextStaggerTokens) {
  findings.push({
    severity: 'ERROR',
    id: 'MISSING_TEXT_STAGGER_TOKENS',
    file: targetDir,
    line: 0,
    msg: 'Define MOTION_TEXT_STAGGER ({ D, P, L }) in designTokens.js so all D, P, and L text reveals share identical tokens'
  });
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
