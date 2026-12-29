#!/usr/bin/env node
/**
 * minimal-editorial-ui — Zero-Duplication Project Scaffolder & Upgrader
 * Reads directly from canonical src/, docs/, and scripts/ in this repo.
 *
 * Usage:
 *   node scripts/scaffold.mjs new <target-dir> [--name "My App"]
 *   node scripts/scaffold.mjs upgrade <target-dir>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const [, , mode, rawTarget, ...rest] = process.argv;

if (!mode || !rawTarget || !['new', 'upgrade'].includes(mode)) {
  console.error('Usage:');
  console.error('  node scripts/scaffold.mjs new <target-dir> [--name "My App"]');
  console.error('  node scripts/scaffold.mjs upgrade <target-dir>');
  process.exit(1);
}

const targetDir = path.resolve(rawTarget);
const dryRun = rest.includes('--dry-run');
const nameIdx = rest.indexOf('--name');
const appName = nameIdx !== -1 && rest[nameIdx + 1] ? rest[nameIdx + 1] : path.basename(targetDir);
const pkgSlug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'editorial-app';

function copyFile(srcRel, dstRel = srcRel) {
  const src = path.join(repoRoot, srcRel);
  const dst = path.join(targetDir, dstRel);
  if (!fs.existsSync(src)) return;
  if (dryRun) { console.log(`[dry-run] copy ${srcRel} -> ${dstRel}`); return; }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDir(srcRel, dstRel = srcRel) {
  const src = path.join(repoRoot, srcRel);
  const dst = path.join(targetDir, dstRel);
  if (!fs.existsSync(src)) return;
  if (!dryRun) fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const s = path.join(srcRel, entry.name);
    const d = path.join(dstRel, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

function writeFile(dstRel, content) {
  if (dryRun) { console.log(`[dry-run] write ${dstRel}`); return; }
  const dst = path.join(targetDir, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, content, 'utf8');
}

// Shared canonical DS payload (used by both `new` and `upgrade`)
const SHARED_DIRS = ['src/components', 'src/tokens'];
const SHARED_FILES = [
  'src/styles/components.css',
  'src/types/primitives.d.ts',
  'scripts/lint-editorial.cjs',
  'docs/DS_PRINCIPLES.md',
  'docs/MATERIALS_AND_OPTICS.md',
  'docs/UPGRADE_GUIDE.md'
];

if (mode === 'upgrade') {
  if (!fs.existsSync(targetDir)) {
    console.error(`[FAIL] Target directory does not exist: ${targetDir}`);
    process.exit(1);
  }
  for (const dir of SHARED_DIRS) copyDir(dir);
  for (const file of SHARED_FILES) copyFile(file);
  console.log(`Upgraded ${targetDir} with canonical minimal-editorial-ui primitives, tokens, styles, docs, and linter.`);
  console.log(`Next: node ${path.join(targetDir, 'scripts/lint-editorial.cjs')} ${path.join(targetDir, 'src')}`);
  process.exit(0);
}

// Mode: `new`
if (!dryRun) fs.mkdirSync(targetDir, { recursive: true });
for (const dir of [...SHARED_DIRS, 'src/sound', 'src/hooks']) copyDir(dir);
for (const file of [
  ...SHARED_FILES,
  'src/styles/base.css',
  'src/styles/sections.css',
  'src/styles/responsive.css',
  'src/vite-env.d.ts',
  'AGENTS.md',
  'CLAUDE.md',
  '.claudeignore',
  '.cursorignore',
  'tsconfig.json',
  'vite.config.js',
  'scripts/audit-screenshots.mjs'
]) {
  copyFile(file);
}

const sourcePkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
const targetPkg = {
  name: pkgSlug,
  private: true,
  version: '0.1.0',
  type: 'module',
  scripts: {
    dev: 'vite',
    build: 'vite build',
    preview: 'vite preview',
    typecheck: 'tsc --noEmit',
    'lint:editorial': 'node scripts/lint-editorial.cjs src',
    check: 'npm run lint:editorial && npm run typecheck && npm run build'
  },
  dependencies: sourcePkg.dependencies,
  devDependencies: sourcePkg.devDependencies
};
writeFile('package.json', JSON.stringify(targetPkg, null, 2) + '\n');

const indexHtml = fs
  .readFileSync(path.join(repoRoot, 'index.html'), 'utf8')
  .replace(/<title>[^<]*<\/title>/, `<title>${appName}</title>`);
writeFile('index.html', indexHtml);

writeFile(
  'src/main.tsx',
  `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { injectDesignTokens } from './tokens/designTokens.js';
import './styles/base.css';
import './styles/sections.css';
import './styles/responsive.css';
import './styles/components.css';
import App from './App.js';

injectDesignTokens();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`
);

writeFile(
  'src/App.tsx',
  `import { MotionConfig } from 'framer-motion';
import { HeroSplitSequence } from './components/SplitText.jsx';
import { TagStage3D } from './components/ThreeStage.jsx';
import { InkButton } from './components/InkButton.jsx';
import { CurtainFooter } from './components/CurtainFooter.jsx';
import { useLenis } from './hooks/useLenis.js';

export default function App() {
  useLenis(false);

  return (
    <MotionConfig reducedMotion="user">
      <main>
        <section className="hero" id="top" aria-labelledby="hero-heading">
          <div className="hero-fullbleed-grid">
            <div className="hero-copy">
              <HeroSplitSequence
                lines={['${appName.toUpperCase()}', 'BUILT WITH DISCIPLINE']}
                subtitle="Minimalist editorial 3D starter enforcing the 400ms motion law, 4px token scale, and single-context WebGL2."
              />
            </div>
            <div className="hero-showcase">
              <TagStage3D
                tagId="HERO"
                radius={0}
                isHero
                className="hero-stage"
                ariaLabel="${appName} 3D stage"
              />
            </div>
          </div>
        </section>

        <section className="toolbar-section">
          <div className="container">
            <InkButton as="a" href="#top">
              <span>Explore primitives</span>
            </InkButton>
          </div>
        </section>
      </main>
      <CurtainFooter title="${appName}" />
    </MotionConfig>
  );
}
`
);

console.log(`Scaffolded "${appName}" in ${targetDir}`);
console.log('Next: cd into the directory and run `npm install && npm run check`.');
