/**
 * Tiny Tags — Stateless Remote MCP Server (Streamable HTTP, JSON-RPC 2.0)
 * Protocol versions: 2026-07-28, 2025-03-26
 * Zero external runtime dependencies — auto-discovers primitives, docs, tokens,
 * and styles directly from the repo filesystem (packaged into the Vercel Function
 * via vercel.json `includeFiles`), so MCP lists never drift out of sync.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { lintSource } = require('../scripts/lint-editorial.cjs');

const ROOT = process.cwd();
const SUPPORTED_PROTOCOLS = new Set(['2026-07-28', '2025-03-26']);
const DEFAULT_PROTOCOL = '2026-07-28';

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    if (pkg && typeof pkg.version === 'string') return pkg.version;
  } catch {
    // Fallback when package.json is not bundled
  }
  return '10.0.0';
}

const SERVER_INFO = { name: 'tiny-tags-editorial-ui', version: readPackageVersion() };
const SERVER_INSTRUCTIONS =
  'Query list_primitives first, then fetch only the exact primitive or token file you need. Validate any generated React/CSS snippet with lint_snippet before finalizing.';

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
  'tokens.css',
  'base.css',
  'sections.css',
  'responsive.css',
  'components.css'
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
  if (fs.existsSync(path.join(ROOT, 'src/tokens/tokens.json'))) {
    resources.push({
      uri: 'editorial://tokens/dtcg',
      name: 'tokens.json (W3C DTCG)',
      mimeType: 'application/json',
      file: 'src/tokens/tokens.json'
    });
  }
  if (fs.existsSync(path.join(ROOT, 'src/tokens/designTokens.ts'))) {
    resources.push({
      uri: 'editorial://tokens/ts',
      name: 'designTokens.ts',
      mimeType: 'text/typescript',
      file: 'src/tokens/designTokens.ts'
    });
  }
  if (fs.existsSync(path.join(ROOT, 'src/styles/tokens.css'))) {
    resources.push({
      uri: 'editorial://tokens/css',
      name: 'tokens.css',
      mimeType: 'text/css',
      file: 'src/styles/tokens.css'
    });
  }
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
    description: 'Fetch canonical Tiny Tags design tokens (W3C DTCG JSON, TypeScript motion/spacing tokens, and/or CSS custom properties).',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['all', 'dtcg', 'ts', 'css'],
          description: 'Which token representation to return (defaults to "all").'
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

function formatPrimitiveBundle(files) {
  return files.map((f) => `// === ${f} ===\n${readCanonical(f)}`).join('\n\n');
}

function callTool(name, args = {}) {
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
      return textResult(formatPrimitiveBundle(match.files));
    }

    case 'get_tokens': {
      const fmt = args.format || 'all';
      const parts = [];
      if (fmt === 'all' || fmt === 'dtcg') parts.push(`// === src/tokens/tokens.json ===\n${readCanonical('src/tokens/tokens.json')}`);
      if (fmt === 'all' || fmt === 'ts') parts.push(`// === src/tokens/designTokens.ts ===\n${readCanonical('src/tokens/designTokens.ts')}`);
      if (fmt === 'all' || fmt === 'css') parts.push(`/* === src/styles/tokens.css === */\n${readCanonical('src/styles/tokens.css')}`);
      if (!parts.length) return textResult(`Invalid format "${fmt}". Use "all", "dtcg", "ts", or "css".`, true);
      return textResult(parts.join('\n\n'));
    }

    case 'get_principles': {
      const topic = args.topic || 'principles';
      const file = DOC_TOPICS[topic];
      if (!file) return textResult(`Unknown topic "${topic}". Use: ${Object.keys(DOC_TOPICS).join(', ')}.`, true);
      return textResult(readCanonical(file));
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

  // Notifications have no id and expect no JSON-RPC response body
  if (id === undefined || id === null) {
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
        const text = res.files ? formatPrimitiveBundle(res.files) : readCanonical(res.file);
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
      serverCard: 'https://tiny-tags-shop.vercel.app/.well-known/mcp/server-card.json',
      skillsIndex: 'https://tiny-tags-shop.vercel.app/.well-known/agent-skills/index.json'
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
