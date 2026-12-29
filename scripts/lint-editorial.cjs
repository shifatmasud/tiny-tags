#!/usr/bin/env node
/**
 * minimal-editorial-ui — Zero-Dependency Static Harness Gate
 * Usage: node scripts/lint-editorial.cjs [target-src-dir] [--json]
 * Also exports { lintSource } for reuse by the Remote MCP endpoint (api/mcp.mjs).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const exts = new Set(['.js', '.jsx', '.ts', '.tsx', '.css', '.html']);

const rules = [
  {
    id: 'NO_TAILWIND',
    test: /@tailwind\b|tailwindcss/i,
    exts: ['.css', '.js', '.jsx', '.ts', '.tsx', '.html'],
    msg: 'Tailwind CSS is forbidden. Replace utility classes with semantic classes + --space-*/--surface-* tokens in src/styles/.'
  },
  {
    id: 'NO_KEYFRAMES',
    test: /@keyframes\b/,
    exts: ['.css'],
    msg: 'CSS @keyframes is forbidden. Animate via Framer Motion using MOTION_ENTER_TRANSITION / MOTION_EXIT_TRANSITION from src/tokens/designTokens.ts.'
  },
  {
    id: 'NO_CANVAS_2D',
    test: /getContext\(\s*['"]2d['"]\s*\)/,
    exts: ['.js', '.jsx', '.ts', '.tsx'],
    ignoreFile: (f) => /^inkButton\.(js|ts)$/.test(path.basename(f)),
    msg: 'Raw Canvas2D is forbidden. Render 3D scenes via TagStage3D (src/components/ThreeStage.jsx) using shared WebGL2 + bitmaprenderer.'
  },
  {
    id: 'NO_SECOND_WEBGL_RENDERER',
    test: /\bnew\s+(?:THREE\.)?WebGLRenderer\s*\(/,
    exts: ['.js', '.jsx', '.ts', '.tsx'],
    ignoreFile: (f) => /^(ThreeStage\.jsx|logo3d\.js)$/.test(path.basename(f)),
    msg: 'Do not instantiate a separate WebGLRenderer. Reuse the single shared OffscreenCanvas compositor in src/components/ThreeStage.jsx.'
  },
  {
    id: 'NO_LINE_CLAMP_CLIP',
    test: /-webkit-line-clamp\s*:/,
    exts: ['.css'],
    msg: 'Avoid -webkit-line-clamp with text-box-trim (clips descenders). Use single-line text-overflow: ellipsis or concise copy.'
  },
  {
    id: 'NO_CSS_GRADIENT_CHROME',
    test: /(linear|radial|conic)-gradient\(/,
    exts: ['.css'],
    msg: 'CSS gradients are forbidden on monochrome chrome. Use flat --surface-* tokens and diffused inset rim lights (--surface-19..21).'
  },
  {
    id: 'NO_DEPRECATED_EXEC_COMMAND',
    test: /document\.execCommand\(/,
    exts: ['.js', '.jsx', '.ts', '.tsx'],
    msg: 'Deprecated document.execCommand() is forbidden. Use navigator.clipboard.writeText().'
  }
];

const SPACING_PROP_RE = /(?:^|[{;])\s*(margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|gap|row-gap|column-gap)\s*:\s*([^;}]+)/g;
const RAW_PX_REM_RE = /(?<![\w-])([1-9]\d*(?:\.\d+)?|0?\.\d+)(px|rem)\b/;
const RAW_TEXT_STAGGER_RE = /\b(stagger\s*=\s*0\.\d+|(delay|exitDelay)=\{\s*(?:[^}]*\+\s*)?0\.\d+\s*\})/;
const BOX_SHADOW_PROP_RE = /(?:^|[{;])\s*box-shadow\s*:\s*([^;}]+)/;

const TYPE_STACK_SELECTORS = new Set([
  '.hero-copy',
  '.tag-card-body',
  '.builder-head',
  '.bag-list-group',
  '.bag-topic-wrap',
  ".modal-card[data-morph='card'] .modal-body",
  '.modal-body',
  '.modal-title-group',
  '.modal-content-group',
  '.modal-template-box',
  '.site-footer .foot-wrap'
]);

function lintSource(content, filename = 'snippet.tsx') {
  const ext = path.extname(filename).toLowerCase() || '.tsx';
  const findings = [];
  const lines = String(content).split('\n');

  for (const rule of rules) {
    if (!rule.exts.includes(ext)) continue;
    if (rule.ignoreFile && rule.ignoreFile(filename)) continue;
    lines.forEach((line, idx) => {
      if (rule.test.test(line)) {
        findings.push({ severity: 'ERROR', id: rule.id, file: filename, line: idx + 1, msg: rule.msg });
      }
    });
  }

  if (ext === '.js' || ext === '.jsx' || ext === '.ts' || ext === '.tsx') {
    if (!/^designTokens\.(js|ts)$/.test(path.basename(filename))) {
      const BESPOKE_MOTION_RE = /(?:\bduration\s*:\s*\d|\bstiffness\s*:\s*\d|\bdamping\s*:\s*\d|\bmass\s*:\s*\d|\bease\s*:\s*\[\s*[0-9.]+|cubic-bezier\s*\()/;
      lines.forEach((line, idx) => {
        if (/^\s*\/\//.test(line) || /^\s*\*/.test(line)) return;
        if (RAW_TEXT_STAGGER_RE.test(line)) {
          findings.push({
            severity: 'ERROR',
            id: 'USE_TEXT_STAGGER_TOKENS',
            file: filename,
            line: idx + 1,
            msg: 'Replace raw stagger/delay literal with MOTION_TEXT_STAGGER or MOTION_TEXT_BLOCK_STAGGER from src/tokens/designTokens.ts.'
          });
        }
        const mm = BESPOKE_MOTION_RE.exec(line);
        if (mm) {
          findings.push({
            severity: 'ERROR',
            id: 'USE_MOTION_TOKENS',
            file: filename,
            line: idx + 1,
            msg: `Bespoke motion literal "${mm[0].trim()}". Import MOTION_ENTER_TRANSITION, MOTION_EXIT_TRANSITION, or MOTION_SPRING from src/tokens/designTokens.ts.`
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
          file: filename,
          line: idx + 1,
          msg: 'Bespoke cubic-bezier() in CSS. Replace with var(--motion-ease-enter) or var(--motion-ease-exit).'
        });
      }

      const bs = BOX_SHADOW_PROP_RE.exec(line);
      if (bs) {
        const val = bs[1].trim();
        if (val !== 'none' && !val.startsWith('var(--surface-') && !val.startsWith('inset')) {
          findings.push({
            severity: 'ERROR',
            id: 'NO_EXTERIOR_BOX_SHADOW',
            file: filename,
            line: idx + 1,
            msg: `Exterior box-shadow "${val}" violates rim-light chrome. Use none or diffused inset rim tokens (var(--surface-19..21)).`
          });
        }
      }

      SPACING_PROP_RE.lastIndex = 0;
      for (const m of line.matchAll(SPACING_PROP_RE)) {
        const prop = m[1];
        const rawVal = m[2].trim();
        const val = rawVal.replace(/env\([^)]*\)/g, '');
        if (RAW_PX_REM_RE.test(val)) {
          findings.push({
            severity: 'ERROR',
            id: 'USE_SPACE_TOKENS',
            file: filename,
            line: idx + 1,
            msg: `Replace raw px/rem in "${prop}: ${rawVal}" with var(--space-*) or var(--size-*) from src/tokens/designTokens.ts.`
          });
        }

        if (TYPE_STACK_SELECTORS.has(curSelector)) {
          const expectedProp = curSelector === '.hero-copy' ? 'row-gap' : 'gap';
          if (prop === expectedProp && rawVal !== 'var(--type-stack-gap)') {
            findings.push({
              severity: 'ERROR',
              id: 'TYPE_STACK_GAP_CONSISTENCY',
              file: filename,
              line: idx + 1,
              msg: `D/P/L vertical stack "${curSelector}" must use var(--type-stack-gap), found "${rawVal}".`
            });
          }
        }
      }
    });
  }

  return findings;
}

module.exports = { lintSource };

if (require.main === module) {
  const args = process.argv.slice(2);
  const jsonMode = args.includes('--json');
  const dirArg = args.find((a) => !a.startsWith('--')) || 'src';
  const targetDir = path.resolve(dirArg);

  if (!fs.existsSync(targetDir)) {
    console.error(`[FAIL] Target directory not found: ${targetDir}`);
    process.exit(1);
  }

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

  const findings = [];
  let hasTextBoxTrim = false;
  let hasBitmapRenderer = false;
  let hasMotionConfig = false;
  let hasTypeStackGapToken = false;
  let hasTextStaggerTokens = false;
  let hasTapHighlightReset = false;

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    const content = fs.readFileSync(file, 'utf8');

    if (content.includes('text-box-trim')) hasTextBoxTrim = true;
    if (content.includes('bitmaprenderer')) hasBitmapRenderer = true;
    if (content.includes('MotionConfig')) hasMotionConfig = true;
    if (/-webkit-tap-highlight-color\s*:\s*transparent/.test(content)) hasTapHighlightReset = true;
    if (/--type-stack-gap\s*:\s*var\(--space-\d+\)\s*;/.test(content)) hasTypeStackGapToken = true;
    if (/export\s+const\s+MOTION_TEXT_STAGGER(?:\s*:\s*[^=]+)?\s*=\s*\{[\s\S]*\bD\s*:[\s\S]*\bP\s*:[\s\S]*\bL\s*:/.test(content)) {
      hasTextStaggerTokens = true;
    }

    findings.push(...lintSource(content, rel));
  }

  if (!hasTypeStackGapToken) {
    findings.push({
      severity: 'ERROR',
      id: 'MISSING_TYPE_STACK_GAP',
      file: targetDir,
      line: 0,
      msg: 'Define --type-stack-gap: var(--space-3) in src/tokens/designTokens.ts (toCssVariables).'
    });
  }
  if (!hasTextStaggerTokens) {
    findings.push({
      severity: 'ERROR',
      id: 'MISSING_TEXT_STAGGER_TOKENS',
      file: targetDir,
      line: 0,
      msg: 'Define MOTION_TEXT_STAGGER ({ D, P, L }) in src/tokens/designTokens.ts.'
    });
  }
  if (!hasTextBoxTrim) findings.push({ severity: 'WARN', id: 'MISSING_TEXT_BOX_TRIM', file: targetDir, line: 0, msg: 'Add text-box-trim: trim-both to .D display typography.' });
  if (!hasBitmapRenderer) findings.push({ severity: 'WARN', id: 'MISSING_BITMAPRENDERER', file: targetDir, line: 0, msg: 'No OffscreenCanvas + bitmaprenderer WebGL2 compositor found.' });
  if (!hasMotionConfig) findings.push({ severity: 'WARN', id: 'MISSING_MOTION_CONFIG', file: targetDir, line: 0, msg: 'Wrap root app in <MotionConfig reducedMotion="user">.' });
  if (!hasTapHighlightReset) findings.push({ severity: 'WARN', id: 'MISSING_TAP_HIGHLIGHT_RESET', file: targetDir, line: 0, msg: 'Set -webkit-tap-highlight-color: transparent on html in src/styles/base.css to disable colored mobile tap flashes.' });

  const errors = findings.filter((f) => f.severity === 'ERROR');
  const warns = findings.filter((f) => f.severity === 'WARN');

  if (jsonMode) {
    console.log(JSON.stringify({ scanned: files.length, targetDir, errors: errors.length, warnings: warns.length, findings }, null, 2));
  } else {
    console.log(`minimal-editorial-ui lint: scanned ${files.length} files in ${targetDir}`);
    for (const f of findings) {
      console.log(`  [${f.severity}] ${f.id} ${f.file}${f.line ? ':' + f.line : ''} — ${f.msg}`);
    }
    console.log(`Summary: ${errors.length} error(s), ${warns.length} warning(s).`);
  }
  process.exit(errors.length > 0 ? 1 : 0);
}
