/**
 * Tiny Tags — Stateless Remote MCP Server (Streamable HTTP, JSON-RPC 2.0)
 * Protocol versions: 2026-07-28, 2025-03-26
 * Zero external runtime dependencies — auto-discovers primitives, docs, tokens,
 * styles, skill metadata, and the full runnable repo tree directly from the
 * filesystem (packaged into the Vercel Function via vercel.json `includeFiles`),
 * so `/mcp` alone is enough for any agent to inspect, install, or reconstruct
 * the project without manual list maintenance.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { lintSource } = require('../scripts/lint-editorial.cjs');

const ROOT = process.cwd();
const SITE_ORIGIN = 'https://tiny-tags-shop.vercel.app';
const REPO_URL = 'https://github.com/shifatmasud/tiny-tags';
const SUPPORTED_PROTOCOLS = new Set(['2026-07-28', '2025-03-26']);
const DEFAULT_PROTOCOL = '2026-07-28';
const MAX_BATCH_FILES = 25;

function readPackageMeta() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    if (pkg && typeof pkg === 'object') return pkg;
  } catch {
    // Fallback when package.json is not bundled
  }
  return { version: '10.0.0' };
}

const PKG = readPackageMeta();
const SERVER_INFO = {
  name: 'tiny-tags-editorial-ui',
  version: typeof PKG.version === 'string' ? PKG.version : '10.0.0'
};
const SERVER_INSTRUCTIONS =
  'Query list_primitives first, then fetch only the exact primitive or token file you need. Use get_skill for the installable skill package and get_repo (tree, single path, batch paths, or directory prefix) to inspect or reconstruct the full runnable repo. Validate generated React/CSS snippets with lint_snippet before finalizing.';

/**
 * Optional curated metadata overrides for discovered src/components/* primitives.
 * Any new component/module added to src/components/ is auto-discovered even without an entry here.
 */
const PRIMITIVE_META = {
  inkbutton: {
    name: 'InkButton',
    useFor: 'Primary, secondary, ghost, and icon actions (replaces raw <button> hover fades).'
  },
  filterchips: {
    name: 'FilterChips',
    useFor: 'Segmented filter tabs with dual-layer sliding highlight.'
  },
  odometer: {
    name: 'Odometer',
    useFor: 'Animated numeric counters and tabular price/count transitions.'
  },
  smoothheight: {
    name: 'SmoothHeight',
    useFor: 'Spring-animated dynamic height containers (replaces max-height hacks).'
  },
  splittext: {
    name: 'SplitText',
    useFor: 'Descender-safe masked text reveals (HeroSplitSequence, ScrollSplitText, MotionSplitText).'
  },
  curtainfooter: {
    name: 'CurtainFooter',
    useFor: 'Fixed dark curtain footer with zero bottom border-radius reveal.'
  },
  threestage: {
    name: 'TagStage3D',
    aliases: ['ThreeStage'],
    useFor: 'Single shared OffscreenCanvas WebGL2 + bitmaprenderer 3D stage with viewport-space ScreenPaint fluid distortion.'
  },
  fluidtrail: {
    name: 'ScreenPaint',
    aliases: ['FluidTrail'],
    useFor: 'Standalone portable viewport-space fluid cursor/touch trail simulation + 9-tap directional smear & RGB wake fringe (Three.js only).'
  },
  tagmodal: {
    name: 'TagModal',
    useFor: 'Card-rect morphing modal with unified 400ms enter/exit motion.'
  },
  logo3d: {
    name: 'Logo3D',
    useFor: '3D brand mark renderer.'
  },
  icons: {
    name: 'Icons',
    useFor: 'Minimal stroke icon set aligned to the monochrome palette.'
  }
};

const DOC_SLUG_OVERRIDES = {
  'DS_PRINCIPLES.md': 'principles',
  'MATERIALS_AND_OPTICS.md': 'materials',
  'UPGRADE_GUIDE.md': 'upgrade'
};

const CSS_PRIORITY = [
  'base.css',
  'sections.css',
  'responsive.css',
  'components.css'
];

const REPO_SCAN_ROOTS = [
  'SKILL.md',
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'LICENSE',
  '.gitignore',
  'index.html',
  'package.json',
  'tsconfig.json',
  'vite.config.js',
  'vercel.json',
  'api',
  'docs',
  'public/llms.txt',
  'public/robots.txt',
  'public/sitemap.xml',
  'scripts',
  'skills',
  'src'
];

function readCanonical(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function stripExt(filename) {
  return filename.replace(/(\.d\.ts|\.(tsx|jsx|ts|js))$/i, '');
}

function fileSortRank(rel) {
  if (/\.tsx$/i.test(rel)) return 0;
  if (/\.jsx$/i.test(rel)) return 1;
  if (/\.d\.ts$/i.test(rel)) return 2;
  if (/\.ts$/i.test(rel)) return 3;
  return 4;
}

function extractLeadingJsDocSummary(rel) {
  try {
    const src = readCanonical(rel);
    const m = /\/\*\*([\s\S]*?)\*\//.exec(src);
    if (!m) return null;
    const lines = m[1]
      .split('\n')
      .map((l) => l.replace(/^\s*\*?\s?/, '').trim())
      .filter((l) => l && !l.startsWith('@') && !l.startsWith('-'));
    if (!lines.length) return null;
    const summary = lines.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
    return summary.length > 180 ? `${summary.slice(0, 177)}...` : summary;
  } catch {
    return null;
  }
}

function findLocalHelperImports(rel, existingFilesSet) {
  const found = [];
  try {
    const src = readCanonical(rel);
    const re = /from\s+['"](\.\/[^'"]+\.(?:js|ts))['"]/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const target = path.posix.join(path.posix.dirname(rel), m[1]);
      if (existingFilesSet.has(target) && target !== rel && !found.includes(target)) {
        found.push(target);
      }
    }
  } catch {
    // Ignore read errors
  }
  return found;
}

function walkCanonicalFiles(entries) {
  const out = [];
  const seen = new Set();
  const visit = (rel) => {
    const clean = rel.replace(/\\/g, '/');
    const abs = path.join(ROOT, clean);
    if (!fs.existsSync(abs)) return;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(abs).sort()) {
        if (child.startsWith('.') || child === 'node_modules' || child === 'dist') continue;
        visit(path.posix.join(clean, child));
      }
    } else if (stat.isFile() && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  for (const entry of entries) visit(entry);
  return out.sort();
}

function discoverPrimitives() {
  const compDir = path.join(ROOT, 'src', 'components');
  if (!fs.existsSync(compDir)) return [];

  const allFiles = fs
    .readdirSync(compDir)
    .filter((f) => !f.startsWith('.') && /\.(tsx|jsx|ts|js)$/i.test(f))
    .sort()
    .map((f) => `src/components/${f}`);

  const fileSet = new Set(allFiles);
  const groups = new Map();

  for (const rel of allFiles) {
    const base = path.posix.basename(rel);
    const stem = stripExt(base);
    const key = stem.toLowerCase();
    if (!groups.has(key)) groups.set(key, { key, stem, files: [] });
    groups.get(key).files.push(rel);
  }

  const list = [];
  for (const { key, stem, files } of groups.values()) {
    files.sort((a, b) => fileSortRank(a) - fileSortRank(b) || a.localeCompare(b));

    // Auto-attach local helper .js/.ts imports (e.g. ThreeStage.jsx -> fluidTrail.js)
    const expanded = [...files];
    for (const f of files) {
      for (const dep of findLocalHelperImports(f, fileSet)) {
        if (!expanded.includes(dep)) expanded.push(dep);
      }
    }

    const meta = PRIMITIVE_META[key];
    const primary = expanded[0];
    const defaultName = stem.charAt(0).toUpperCase() + stem.slice(1);
    const name = meta?.name || defaultName;
    const aliases = meta?.aliases || (name.toLowerCase() !== key ? [defaultName] : []);
    const useFor =
      meta?.useFor ||
      extractLeadingJsDocSummary(primary) ||
      `Canonical component module (${primary}).`;

    list.push({ name, aliases, files: expanded, useFor });
  }

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

function discoverDocTopics() {
  const topics = {};
  const docsDir = path.join(ROOT, 'docs');
  if (fs.existsSync(docsDir)) {
    for (const f of fs.readdirSync(docsDir).sort()) {
      if (!f.endsWith('.md') || f.startsWith('.')) continue;
      const slug =
        DOC_SLUG_OVERRIDES[f] ||
        f
          .replace(/\.md$/i, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      topics[slug] = `docs/${f}`;
    }
  }
  if (fs.existsSync(path.join(ROOT, 'SKILL.md'))) topics.skill = 'SKILL.md';
  if (fs.existsSync(path.join(ROOT, 'AGENTS.md'))) topics.agents = 'AGENTS.md';
  return topics;
}

function discoverCssCascadeOrder() {
  const stylesDir = path.join(ROOT, 'src', 'styles');
  if (!fs.existsSync(stylesDir)) return [];
  const files = fs
    .readdirSync(stylesDir)
    .filter((f) => f.endsWith('.css') && !f.startsWith('.'));
  files.sort((a, b) => {
    const ia = CSS_PRIORITY.indexOf(a);
    const ib = CSS_PRIORITY.indexOf(b);
    if (ia !== -1 || ib !== -1) {
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    }
    return a.localeCompare(b);
  });
  return files.map((f) => `src/styles/${f}`);
}

function parseFrontmatter(md) {
  const out = {};
  const m = /^---\n([\s\S]*?)\n---/.exec(md);
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

function discoverSkills() {
  let indexSkills = [];
  try {
    const idx = JSON.parse(readCanonical('public/.well-known/agent-skills/index.json'));
    if (Array.isArray(idx?.skills)) indexSkills = idx.skills;
  } catch {
    // Fallback when index.json is not bundled
  }

  const makeEntry = (skillMdPath, defaultName, scanRoots) => {
    let name = defaultName;
    let description = '';
    try {
      const meta = parseFrontmatter(readCanonical(skillMdPath));
      if (meta.name) name = meta.name;
      if (meta.description) description = meta.description;
    } catch {
      // Ignore missing SKILL.md
    }
    const idxEntry = indexSkills.find((s) => s?.name === name) || null;
    const archiveUrl = idxEntry?.url || `${SITE_ORIGIN}/.well-known/agent-skills/${name}.tar.gz`;
    const digest = idxEntry?.digest || null;
    const bundledFiles = walkCanonicalFiles(scanRoots);

    return {
      name,
      version: SERVER_INFO.version,
      description,
      skillMdPath,
      skillUrl: `${SITE_ORIGIN}/.well-known/agent-skills/${name}/SKILL.md`,
      archiveUrl,
      indexUrl: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
      installCommand: `npx skills@latest add ${SITE_ORIGIN} --skill ${name}`,
      curlCommand: `curl -sSL ${archiveUrl} | tar -xz`,
      ...(digest ? { digest } : {}),
      bundledFiles
    };
  };

  const skills = [
    makeEntry('SKILL.md', 'minimal-editorial-ui', [
      'SKILL.md',
      'AGENTS.md',
      'docs',
      'scripts/scaffold.mjs',
      'scripts/lint-editorial.cjs',
      'src/tokens',
      'src/styles',
      'src/components',
      'src/hooks',
      'src/types'
    ])
  ];

  const skillsRoot = path.join(ROOT, 'skills');
  if (fs.existsSync(skillsRoot) && fs.statSync(skillsRoot).isDirectory()) {
    for (const dir of fs.readdirSync(skillsRoot).sort()) {
      const mdRel = `skills/${dir}/SKILL.md`;
      if (!fs.existsSync(path.join(ROOT, mdRel))) continue;
      const scanRoots = [`skills/${dir}`];
      if (dir === 'web-tour-recorder' && fs.existsSync(path.join(ROOT, 'scripts/record-tour.mjs'))) {
        scanRoots.push('scripts/record-tour.mjs');
      }
      skills.push(makeEntry(mdRel, dir, scanRoots));
    }
  }
  return skills;
}

function buildRepoManifest(repoFiles) {
  return {
    name: PKG.name || 'tiny-tags',
    version: SERVER_INFO.version,
    repoUrl: REPO_URL,
    cloneUrl: `${REPO_URL}.git`,
    zipUrl: `${REPO_URL}/archive/refs/heads/main.zip`,
    tarballUrl: 'https://api.github.com/repos/shifatmasud/tiny-tags/tarball/main',
    branch: 'main',
    liveUrl: SITE_ORIGIN,
    mcpEndpoint: `${SITE_ORIGIN}/mcp`,
    skillsIndex: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
    runnableViaMcpOnly: true,
    fileCount: repoFiles.length,
    files: repoFiles
  };
}

function discoverResources(docTopics, primitives) {
  const resources = [];
  for (const [slug, file] of Object.entries(docTopics)) {
    resources.push({
      uri: `editorial://${slug}`,
      name: path.posix.basename(file),
      mimeType: 'text/markdown',
      file
    });
  }
  if (fs.existsSync(path.join(ROOT, 'src/tokens/designTokens.ts'))) {
    resources.push({
      uri: 'editorial://tokens/ts',
      name: 'designTokens.ts (Single-Source Tokens)',
      mimeType: 'text/typescript',
      file: 'src/tokens/designTokens.ts'
    });
  }
  resources.push({
    uri: 'editorial://skill/manifest',
    name: 'minimal-editorial-ui skill manifest',
    mimeType: 'application/json',
    kind: 'skill-manifest',
    skillName: SKILLS[0].name
  });
  for (const sk of SKILLS.slice(1)) {
    resources.push({
      uri: `editorial://skill/${sk.name}`,
      name: `${sk.name} SKILL.md`,
      mimeType: 'text/markdown',
      file: sk.skillMdPath
    });
    resources.push({
      uri: `editorial://skill/${sk.name}/manifest`,
      name: `${sk.name} skill manifest`,
      mimeType: 'application/json',
      kind: 'skill-manifest',
      skillName: sk.name
    });
  }
  resources.push({
    uri: 'editorial://repo',
    name: 'tiny-tags repository manifest & file tree',
    mimeType: 'application/json',
    kind: 'repo-manifest'
  });
  for (const prim of primitives) {
    resources.push({
      uri: `editorial://primitives/${prim.name}`,
      name: `${prim.name} (${prim.files.map((f) => path.posix.basename(f)).join(', ')})`,
      mimeType: 'text/javascript',
      files: prim.files
    });
  }
  return resources;
}

const PRIMITIVES = discoverPrimitives();
const DOC_TOPICS = discoverDocTopics();
const CSS_CASCADE_ORDER = discoverCssCascadeOrder();
const REPO_FILES = walkCanonicalFiles(REPO_SCAN_ROOTS);
const REPO_FILE_SET = new Set(REPO_FILES);
const SKILLS = discoverSkills();
const SKILL_META = SKILLS[0];
const REPO_MANIFEST = buildRepoManifest(REPO_FILES);
const RESOURCES = discoverResources(DOC_TOPICS, PRIMITIVES);

const TOOLS = [
  {
    name: 'list_primitives',
    description: 'List all canonical Tiny Tags UI & 3D primitives (auto-discovered from src/components/) with 1-line selection guidance and source paths.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_primitive',
    description: 'Fetch the exact canonical source code (and .d.ts types / local helper modules if present) for one named primitive.',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: `Primitive name from list_primitives (e.g., ${PRIMITIVES.slice(0, 5).map((p) => p.name).join(', ')}).`
        }
      },
      required: ['name'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_tokens',
    description: 'Fetch the standalone single-source Tiny Tags design token module (src/tokens/designTokens.ts — color, border/rim/glass, space, size, radius, typography, 400ms motion law, PBR optics, and CSS variable injector).',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['all', 'ts'],
          description: 'Optional format selector (always returns src/tokens/designTokens.ts; defaults to "ts").'
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_principles',
    description: 'Fetch on-demand design principles, WebGL2 glass optics guide, existing-repo upgrade playbook, SKILL.md, or any doc in docs/.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: Object.keys(DOC_TOPICS),
          description: 'Document to read (defaults to "principles").'
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_skill',
    description: `Fetch installable Agent Skill metadata, tarball URL, SHA-256 digest, install commands, bundled file manifest, and full SKILL.md instructions (optionally inline-bundling all skill files for MCP-only agents). Available skills: ${SKILLS.map((s) => s.name).join(', ')}.`,
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          enum: SKILLS.map((s) => s.name),
          description: `Skill name to fetch (defaults to "${SKILLS[0].name}").`
        },
        includeBody: {
          type: 'boolean',
          description: 'Include the full SKILL.md markdown body (defaults to true).'
        },
        includeFiles: {
          type: 'boolean',
          description: 'Inline-include all bundled skill file contents as a { path: content } map for MCP-only agents without shell/curl (defaults to false).'
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_repo',
    description: 'Inspect or reconstruct the full runnable tiny-tags repository over MCP: omit args for repo URLs + full file tree, pass `path` for one file, `paths` (up to 25) for a batch read, or `prefix` (with optional `includeContent: true`) to filter/read a directory.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Single relative repo file path to read (e.g., "package.json", "index.html", "src/App.tsx").'
        },
        paths: {
          type: 'array',
          items: { type: 'string' },
          maxItems: MAX_BATCH_FILES,
          description: `Batch read up to ${MAX_BATCH_FILES} relative repo file paths in one call.`
        },
        prefix: {
          type: 'string',
          description: 'Filter repo files by directory/path prefix (e.g., "src/components/", "src/features/").'
        },
        includeContent: {
          type: 'boolean',
          description: `When used with prefix, inline file contents (up to ${MAX_BATCH_FILES} matching files; defaults to false).`
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'lint_snippet',
    description: 'Run the canonical minimal-editorial-ui static linter on a code or CSS snippet and return structured fix-oriented violations.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Source code or CSS content to validate.' },
        filename: {
          type: 'string',
          description: 'Filename with extension so the right rule set runs (e.g., "Card.tsx" or "card.css").'
        }
      },
      required: ['code', 'filename'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  }
];

function textResult(text, isError = false) {
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) };
}

function findPrimitive(query) {
  const q = String(query || '').trim().toLowerCase();
  return PRIMITIVES.find(
    (p) => p.name.toLowerCase() === q || p.aliases.some((a) => a.toLowerCase() === q)
  );
}

function formatFileBundle(files) {
  return files.map((f) => `// === ${f} ===\n${readCanonical(f)}`).join('\n\n');
}

function normalizeRepoPath(raw) {
  const trimmed = String(raw || '').trim().replace(/^\/+/, '');
  if (!trimmed) return '';
  return path.posix.normalize(trimmed);
}

function callTool(name, rawArgs) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  switch (name) {
    case 'list_primitives': {
      return textResult(
        JSON.stringify(
          {
            primitives: PRIMITIVES.map(({ name: n, aliases, files, useFor }) => ({
              name: n,
              ...(aliases.length ? { aliases } : {}),
              files,
              useFor
            })),
            cssCascadeOrder: CSS_CASCADE_ORDER
          },
          null,
          2
        )
      );
    }

    case 'get_primitive': {
      const match = findPrimitive(args.name);
      if (!match) {
        return textResult(
          `Unknown primitive "${args.name}". Available: ${PRIMITIVES.map((p) => p.name).join(', ')}.`,
          true
        );
      }
      return textResult(formatFileBundle(match.files));
    }

    case 'get_tokens': {
      const fmt = args.format || 'ts';
      if (fmt !== 'ts' && fmt !== 'all') {
        return textResult(`Invalid format "${fmt}". Use "ts" or "all" (src/tokens/designTokens.ts is the sole canonical token file).`, true);
      }
      return textResult(`// === src/tokens/designTokens.ts ===\n${readCanonical('src/tokens/designTokens.ts')}`);
    }

    case 'get_principles': {
      const topic = args.topic || 'principles';
      const file = DOC_TOPICS[topic];
      if (!file) return textResult(`Unknown topic "${topic}". Use: ${Object.keys(DOC_TOPICS).join(', ')}.`, true);
      return textResult(readCanonical(file));
    }

    case 'get_skill': {
      const requested = String(args.name || SKILLS[0].name).trim().toLowerCase();
      const target = SKILLS.find((s) => s.name.toLowerCase() === requested);
      if (!target) {
        return textResult(
          `Unknown skill "${args.name}". Available: ${SKILLS.map((s) => s.name).join(', ')}.`,
          true
        );
      }
      const includeFiles = args.includeFiles === true;
      const includeBody = !includeFiles && args.includeBody !== false;
      const { skillMdPath, ...publicMeta } = target;
      const payload = {
        ...publicMeta,
        availableSkills: SKILLS.map((s) => s.name),
        ...(includeBody && fs.existsSync(path.join(ROOT, skillMdPath))
          ? { skillMd: readCanonical(skillMdPath) }
          : {}),
        ...(includeFiles
          ? {
              files: Object.fromEntries(
                target.bundledFiles.map((f) => [f, readCanonical(f)])
              )
            }
          : {})
      };
      return textResult(includeFiles ? JSON.stringify(payload) : JSON.stringify(payload, null, 2));
    }

    case 'get_repo': {
      // Mode 1: Batch read via `paths`
      if (Array.isArray(args.paths) && args.paths.length > 0) {
        if (args.paths.length > MAX_BATCH_FILES) {
          return textResult(
            `Batch limit exceeded: requested ${args.paths.length} paths (max ${MAX_BATCH_FILES} per call).`,
            true
          );
        }
        const resolved = [];
        const invalid = [];
        const seen = new Set();
        for (const raw of args.paths) {
          const norm = normalizeRepoPath(raw);
          if (REPO_FILE_SET.has(norm)) {
            if (!seen.has(norm)) {
              seen.add(norm);
              resolved.push(norm);
            }
          } else {
            invalid.push(String(raw));
          }
        }
        if (invalid.length) {
          return textResult(
            `Unknown or disallowed repo path(s): ${invalid.join(', ')}. Call get_repo with no args to list all ${REPO_FILES.length} canonical files.`,
            true
          );
        }
        return textResult(formatFileBundle(resolved));
      }

      // Mode 2: Single file read via `path`
      if (typeof args.path === 'string' && args.path.trim()) {
        const normalized = normalizeRepoPath(args.path);
        if (!REPO_FILE_SET.has(normalized)) {
          return textResult(
            `File "${args.path}" is not in the canonical repository tree. Call get_repo with no args to list all ${REPO_FILES.length} available files.`,
            true
          );
        }
        return textResult(`// === ${normalized} ===\n${readCanonical(normalized)}`);
      }

      // Mode 3: Prefix filter (with optional inline content)
      if (typeof args.prefix === 'string' && args.prefix.trim()) {
        const pref = normalizeRepoPath(args.prefix);
        const dirPref = pref.endsWith('/') ? pref : `${pref}/`;
        const matches = REPO_FILES.filter((f) => f === pref || f.startsWith(dirPref));
        if (args.includeContent === true) {
          if (matches.length > MAX_BATCH_FILES) {
            return textResult(
              `Prefix "${pref}" matched ${matches.length} files (max ${MAX_BATCH_FILES} when includeContent=true). Narrow the prefix or use paths[].`,
              true
            );
          }
          if (!matches.length) {
            return textResult(`No canonical repo files match prefix "${pref}".`, true);
          }
          return textResult(formatFileBundle(matches));
        }
        return textResult(
          JSON.stringify(
            {
              prefix: pref,
              fileCount: matches.length,
              files: matches
            },
            null,
            2
          )
        );
      }

      // Mode 4: Full repo manifest + auto-discovered file tree
      return textResult(JSON.stringify(REPO_MANIFEST, null, 2));
    }

    case 'lint_snippet': {
      if (typeof args.code !== 'string' || typeof args.filename !== 'string') {
        return textResult('Both "code" (string) and "filename" (string) are required.', true);
      }
      const findings = lintSource(args.code, args.filename);
      return textResult(
        JSON.stringify(
          {
            filename: args.filename,
            ok: findings.length === 0,
            errors: findings.filter((f) => f.severity === 'ERROR').length,
            findings
          },
          null,
          2
        )
      );
    }

    default:
      return textResult(`Unknown tool "${name}".`, true);
  }
}

function handleRpc(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } };
  }

  const { id, method, params = {} } = msg;

  // Notifications omit id (id === undefined) and expect no JSON-RPC response body
  if (id === undefined) {
    return null;
  }

  try {
    switch (method) {
      case 'initialize': {
        const requested = params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOLS.has(requested) ? requested : DEFAULT_PROTOCOL;
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false },
              resources: { listChanged: false }
            },
            serverInfo: SERVER_INFO,
            instructions: SERVER_INSTRUCTIONS
          }
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      case 'tools/call':
        return { jsonrpc: '2.0', id, result: callTool(params?.name, params?.arguments) };
      case 'resources/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: RESOURCES.map(({ uri, name, mimeType }) => ({ uri, name, mimeType }))
          }
        };
      case 'resources/read': {
        const res = RESOURCES.find((r) => r.uri === params?.uri);
        if (!res) {
          return { jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${params?.uri}` } };
        }
        let text;
        if (res.kind === 'skill-manifest') {
          const sk = SKILLS.find((s) => s.name === res.skillName) || SKILL_META;
          const { skillMdPath: _ignored, ...publicSk } = sk;
          text = JSON.stringify({ ...publicSk, availableSkills: SKILLS.map((s) => s.name) }, null, 2);
        }
        else if (res.kind === 'repo-manifest') text = JSON.stringify(REPO_MANIFEST, null, 2);
        else if (res.files) text = formatFileBundle(res.files);
        else text = readCanonical(res.file);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri: res.uri, mimeType: res.mimeType, text }]
          }
        };
      }
      default:
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err instanceof Error ? err.message : 'Internal error' }
    };
  }
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id');
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method === 'GET') {
    const accept = String(req.headers?.accept || '');
    if (accept.includes('text/event-stream')) {
      res.status(405).json({ error: 'Stateless Streamable HTTP MCP server: use POST for JSON-RPC requests.' });
      return;
    }
    res.status(200).json({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      transport: 'streamable-http',
      protocolVersions: [...SUPPORTED_PROTOCOLS],
      tools: TOOLS.map((t) => t.name),
      primitives: PRIMITIVES.map((p) => p.name),
      repoUrl: REPO_URL,
      repoFileCount: REPO_FILES.length,
      serverCard: `${SITE_ORIGIN}/.well-known/mcp/server-card.json`,
      skillsIndex: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
  }

  if (Array.isArray(body)) {
    if (body.length === 0) {
      res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: empty batch' } });
      return;
    }
    const responses = body.map(handleRpc).filter(Boolean);
    if (!responses.length) {
      res.status(202).end();
      return;
    }
    res.status(200).json(responses);
    return;
  }

  const response = handleRpc(body);
  if (!response) {
    res.status(202).end();
    return;
  }
  res.status(200).json(response);
}
