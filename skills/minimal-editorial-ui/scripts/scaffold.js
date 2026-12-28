#!/usr/bin/env node
/**
 * minimal-editorial-ui — Zero-Dependency Full Tiny Tags Site Scaffolder
 *
 * Scaffolds the complete, runnable Tiny Tags editorial 3D React site
 * (React 19.3.1, Framer Motion 15.0.3, Three.js 0.188.0, Lenis, Vite 6)
 * ready to run, edit, build, and lint out of the box.
 *
 * Usage:
 *   node scripts/scaffold.js [target-dir] [--name <pkg-name>] [--force] [--no-ci]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
let targetArg = null;
let pkgName = null;
let force = false;
let includeCi = true;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--force' || a === '-f') {
    force = true;
  } else if (a === '--no-ci') {
    includeCi = false;
  } else if (a === '--name' && i + 1 < args.length) {
    pkgName = args[++i];
  } else if (a === '--help' || a === '-h') {
    console.log(
      'Usage: node scripts/scaffold.js [target-dir] [--name <pkg-name>] [--force] [--no-ci]\n\n' +
      'Scaffolds the full runnable Tiny Tags site (React 19 + Framer Motion 15 + Three.js 0.188+).\n' +
      'Default target-dir: ./tiny-tags-app'
    );
    process.exit(0);
  } else if (!a.startsWith('-') && targetArg === null) {
    targetArg = a;
  } else {
    console.error(`[FAIL] Unknown argument: ${a}`);
    process.exit(1);
  }
}

const skillRoot = path.resolve(__dirname, '..');
const templateDir = path.join(skillRoot, 'template');
const targetDir = path.resolve(targetArg || 'tiny-tags-app');

if (!fs.existsSync(templateDir)) {
  console.error(`[FAIL] Template directory missing: ${templateDir}`);
  process.exit(1);
}

if (fs.existsSync(targetDir)) {
  const existing = fs.readdirSync(targetDir);
  if (existing.length > 0 && !force) {
    console.error(
      `[FAIL] Target directory is not empty: ${targetDir}\n` +
      'Pass --force to overwrite existing files.'
    );
    process.exit(1);
  }
}

let copiedCount = 0;

function copyFileSafe(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  copiedCount++;
}

function copyTree(srcDir, destDir, skipFn) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const outName = (entry.name === "audit-screenshots.js" && path.basename(srcDir) === "scripts") ? "audit-screenshots.mjs" : entry.name;
    const destPath = path.join(destDir, outName);
    if (skipFn && skipFn(srcPath, entry)) continue;
    if (entry.isDirectory()) {
      copyTree(srcPath, destPath, skipFn);
    } else if (entry.isFile()) {
      copyFileSafe(srcPath, destPath);
    }
  }
}

// 1. Copy full Tiny Tags site template
copyTree(templateDir, targetDir, (srcPath, entry) => {
  if (entry.name === 'node_modules' || entry.name === 'dist') return true;
  if (!includeCi && entry.name === '.github') return true;
  return false;
});

// 2. Overlay latest skill W3C DTCG tokens (tokens.css, tokens.json, designTokens.js)
const skillTokensDir = path.join(skillRoot, 'tokens');
if (fs.existsSync(skillTokensDir)) {
  copyTree(skillTokensDir, path.join(targetDir, 'src', 'tokens'));
}

// 3. Copy zero-dependency lint harness + CommonJS package.json marker for ESM Vite apps
const lintSrc = path.join(skillRoot, 'scripts', 'lint-editorial.js');
if (fs.existsSync(lintSrc)) {
  copyFileSafe(lintSrc, path.join(targetDir, 'scripts', 'lint-editorial.js'));
}
const scriptsPkgSrc = path.join(skillRoot, 'scripts', 'package.json');
if (fs.existsSync(scriptsPkgSrc)) {
  copyFileSafe(scriptsPkgSrc, path.join(targetDir, 'scripts', 'package.json'));
}

// 4. Copy cross-agent bridge files
for (const bridge of ['AGENTS.md', 'CLAUDE.md']) {
  const bridgeSrc = path.join(skillRoot, bridge);
  if (fs.existsSync(bridgeSrc)) {
    copyFileSafe(bridgeSrc, path.join(targetDir, bridge));
  }
}

// 5. Ensure package.json includes lint:editorial script and optional custom name
const pkgPath = path.join(targetDir, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (pkgName) {
    pkg.name = pkgName;
  }
  pkg.scripts = pkg.scripts || {};
  pkg.scripts['lint:editorial'] = 'node scripts/lint-editorial.js src';
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
}

console.log(`minimal-editorial-ui: scaffolded full Tiny Tags site (${copiedCount} files) into ${targetDir}`);
console.log('\nNext steps:');
console.log(`  cd ${path.relative(process.cwd(), targetDir) || '.'}`);
console.log('  npm install');
console.log('  npm run lint:editorial');
console.log('  npm run dev');
