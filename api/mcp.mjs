/**
 * Tiny Tags — Stateless Remote MCP Server (Streamable HTTP, JSON-RPC 2.0)
 * Protocol versions: 2026-07-28, 2025-03-26
 * Zero external runtime dependencies — reads canonical files directly from repo root
 * (packaged into the Vercel Function via vercel.json `includeFiles`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { lintSource } = require('../scripts/lint-editorial.cjs');

const ROOT = process.cwd();
const SUPPORTED_PROTOCOLS = new Set(['2026-07-28', '2025-03-26']);
const DEFAULT_PROTOCOL = '2026-07-28';
const SERVER_INFO = { name: 'tiny-tags-editorial-ui', version: '10.0.0' };
const SERVER_INSTRUCTIONS =
  'Query list_primitives first, then fetch only the exact primitive or token file you need. Validate any generated React/CSS snippet with lint_snippet before finalizing.';

const PRIMITIVES = [
  {
    name: 'InkButton',
    files: ['src/components/InkButton.jsx', 'src/components/InkButton.d.ts', 'src/components/inkButton.js'],
    useFor: 'Primary, secondary, ghost, and icon actions (replaces raw <button> hover fades).'
  },
  {
    name: 'FilterChips',
    files: ['src/components/FilterChips.jsx'],
    useFor: 'Segmented filter tabs with dual-layer sliding highlight.'
  },
  {
    name: 'Odometer',
    files: ['src/components/Odometer.jsx'],
    useFor: 'Animated numeric counters and tabular price/count transitions.'
  },
  {
    name: 'SmoothHeight',
    files: ['src/components/SmoothHeight.jsx'],
    useFor: 'Spring-animated dynamic height containers (replaces max-height hacks).'
  },
  {
    name: 'SplitText',
    files: ['src/components/SplitText.jsx'],
    useFor: 'Descender-safe masked text reveals (HeroSplitSequence, ScrollSplitText, MotionSplitText).'
  },
  {
    name: 'CurtainFooter',
    files: ['src/components/CurtainFooter.jsx'],
    useFor: 'Fixed dark curtain footer with zero bottom border-radius reveal.'
  },
  {
    name: 'TagStage3D',
    files: ['src/components/ThreeStage.jsx'],
    useFor: 'Single shared OffscreenCanvas WebGL2 + bitmaprenderer 3D stage (never create a second WebGLRenderer).'
  },
  {
    name: 'TagModal',
    files: ['src/components/TagModal.jsx'],
    useFor: 'Card-rect morphing modal with unified 400ms enter/exit motion.'
  },
  {
    name: 'Logo3D',
    files: ['src/components/Logo3D.jsx', 'src/components/logo3d.js'],
    useFor: '3D brand mark renderer.'
  },
  {
    name: 'Icons',
    files: ['src/components/Icons.jsx'],
    useFor: 'Minimal stroke icon set aligned to the monochrome palette.'
  }
];

const DOC_TOPICS = {
  principles: 'docs/DS_PRINCIPLES.md',
  materials: 'docs/MATERIALS_AND_OPTICS.md',
  upgrade: 'docs/UPGRADE_GUIDE.md',
  skill: 'SKILL.md'
};

const RESOURCES = [
  { uri: 'editorial://skill', name: 'SKILL.md', mimeType: 'text/markdown', file: 'SKILL.md' },
  { uri: 'editorial://principles', name: 'DS_PRINCIPLES.md', mimeType: 'text/markdown', file: 'docs/DS_PRINCIPLES.md' },
  { uri: 'editorial://materials', name: 'MATERIALS_AND_OPTICS.md', mimeType: 'text/markdown', file: 'docs/MATERIALS_AND_OPTICS.md' },
  { uri: 'editorial://upgrade', name: 'UPGRADE_GUIDE.md', mimeType: 'text/markdown', file: 'docs/UPGRADE_GUIDE.md' },
  { uri: 'editorial://tokens/dtcg', name: 'tokens.json (W3C DTCG)', mimeType: 'application/json', file: 'src/tokens/tokens.json' },
  { uri: 'editorial://tokens/ts', name: 'designTokens.ts', mimeType: 'text/typescript', file: 'src/tokens/designTokens.ts' },
  { uri: 'editorial://tokens/css', name: 'tokens.css', mimeType: 'text/css', file: 'src/styles/tokens.css' }
];

const TOOLS = [
  {
    name: 'list_primitives',
    description: 'List all canonical Tiny Tags UI & 3D primitives with 1-line selection guidance and source paths.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_primitive',
    description: 'Fetch the exact canonical source code (and .d.ts types if present) for one named primitive.',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Primitive name from list_primitives (e.g., InkButton, SplitText, TagStage3D, FilterChips).'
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
    description: 'Fetch on-demand design principles, WebGL2 glass optics guide, existing-repo upgrade playbook, or SKILL.md.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: ['principles', 'materials', 'upgrade', 'skill'],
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

function readCanonical(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function textResult(text, isError = false) {
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) };
}

function callTool(name, args = {}) {
  switch (name) {
    case 'list_primitives': {
      return textResult(
        JSON.stringify(
          {
            primitives: PRIMITIVES.map(({ name: n, files, useFor }) => ({ name: n, files, useFor })),
            cssCascadeOrder: [
              'src/styles/tokens.css',
              'src/styles/base.css',
              'src/styles/sections.css',
              'src/styles/responsive.css',
              'src/styles/components.css'
            ]
          },
          null,
          2
        )
      );
    }

    case 'get_primitive': {
      const q = String(args.name || '').trim().toLowerCase();
      const match = PRIMITIVES.find((p) => p.name.toLowerCase() === q);
      if (!match) {
        return textResult(
          `Unknown primitive "${args.name}". Available: ${PRIMITIVES.map((p) => p.name).join(', ')}.`,
          true
        );
      }
      const blocks = match.files.map((f) => `// === ${f} ===\n${readCanonical(f)}`);
      return textResult(blocks.join('\n\n'));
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
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri: res.uri, mimeType: res.mimeType, text: readCanonical(res.file) }]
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
