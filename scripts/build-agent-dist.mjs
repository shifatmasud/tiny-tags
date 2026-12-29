#!/usr/bin/env node
/**
 * Zero-dependency build-time generator for site-URL agent distribution:
 *   1. public/.well-known/agent-skills/minimal-editorial-ui.tar.gz (deterministic ustar + gzip)
 *   2. public/.well-known/agent-skills/minimal-editorial-ui/SKILL.md
 *   3. public/.well-known/agent-skills/index.json (Cloudflare Agent Skills Discovery RFC v0.2.0)
 *   4. public/.well-known/mcp/server-card.json (Remote MCP discovery card)
 *
 * Runs before `vite build` so Vite copies public/.well-known/ into dist/.well-known/
 * without touching dist/assets/index-*.js or dist/assets/index-*.css.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://tiny-tags-shop.vercel.app';
const WELL_KNOWN = path.join(ROOT, 'public', '.well-known');

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function parseSkillFrontmatter(md) {
  const m = /^---\n([\s\S]*?)\n---/.exec(md);
  if (!m) throw new Error('SKILL.md missing YAML frontmatter');
  const out = {};
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    out[k] = v;
  }
  return out;
}

function collectFiles(entries) {
  const list = [];
  for (const rel of entries) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(abs).sort()) {
        if (child.startsWith('.')) continue;
        const childRel = path.posix.join(rel.replace(/\\/g, '/'), child);
        const childAbs = path.join(abs, child);
        if (fs.statSync(childAbs).isFile()) list.push(childRel);
      }
    } else if (stat.isFile()) {
      list.push(rel.replace(/\\/g, '/'));
    }
  }
  return list.sort();
}

/**
 * Minimal deterministic POSIX ustar TAR builder (zero dependencies, mtime=0).
 */
function createTar(filePaths) {
  const chunks = [];
  for (const rel of filePaths) {
    const data = fs.readFileSync(path.join(ROOT, rel));
    const header = Buffer.alloc(512, 0);

    let name = rel;
    let prefix = '';
    if (Buffer.byteLength(name) > 100) {
      const slash = name.lastIndexOf('/');
      prefix = name.slice(0, slash);
      name = name.slice(slash + 1);
    }
    header.write(name, 0, 100, 'utf8');
    header.write('0000644\0', 100, 8, 'ascii'); // mode
    header.write('0000000\0', 108, 8, 'ascii'); // uid
    header.write('0000000\0', 116, 8, 'ascii'); // gid
    header.write(data.length.toString(8).padStart(11, '0') + '\0', 124, 12, 'ascii'); // size
    header.write('00000000000\0', 136, 12, 'ascii'); // deterministic mtime = 0
    header.write('        ', 148, 8, 'ascii'); // checksum placeholder
    header.write('0', 156, 1, 'ascii'); // regular file
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    if (prefix) header.write(prefix, 345, 155, 'utf8');

    let sum = 0;
    for (let i = 0; i < 512; i++) sum += header[i];
    header.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii');

    chunks.push(header, data);
    const pad = (512 - (data.length % 512)) % 512;
    if (pad) chunks.push(Buffer.alloc(pad, 0));
  }
  // Two 512-byte zero blocks terminate a tar archive
  chunks.push(Buffer.alloc(1024, 0));
  return Buffer.concat(chunks);
}

function main() {
  const pkg = JSON.parse(readText('package.json'));
  const skillMd = readText('SKILL.md');
  const meta = parseSkillFrontmatter(skillMd);
  const skillName = meta.name || 'minimal-editorial-ui';

  const archiveFiles = collectFiles([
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
  ]);

  const tarBuf = createTar(archiveFiles);
  const gzBuf = zlib.gzipSync(tarBuf, { level: 9, mtime: 0 });
  const digest = 'sha256:' + crypto.createHash('sha256').update(gzBuf).digest('hex');

  const skillsDir = path.join(WELL_KNOWN, 'agent-skills');
  const skillSubDir = path.join(skillsDir, skillName);
  const mcpDir = path.join(WELL_KNOWN, 'mcp');
  fs.mkdirSync(skillSubDir, { recursive: true });
  fs.mkdirSync(mcpDir, { recursive: true });

  const archiveFilename = `${skillName}.tar.gz`;
  fs.writeFileSync(path.join(skillsDir, archiveFilename), gzBuf);
  fs.writeFileSync(path.join(skillSubDir, 'SKILL.md'), skillMd, 'utf8');

  const indexJson = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: skillName,
        type: 'archive',
        description: meta.description,
        url: `${SITE_ORIGIN}/.well-known/agent-skills/${archiveFilename}`,
        digest
      }
    ]
  };
  fs.writeFileSync(path.join(skillsDir, 'index.json'), JSON.stringify(indexJson, null, 2) + '\n', 'utf8');

  const serverCard = {
    name: 'tiny-tags-editorial-ui',
    version: pkg.version,
    description:
      'Stateless Remote MCP server for the Tiny Tags minimalist editorial 3D React design system (tokens, primitives, principles, skill package, repo inspection, and remote editorial linting).',
    endpoint: `${SITE_ORIGIN}/mcp`,
    transport: 'streamable-http',
    protocolVersions: ['2026-07-28', '2025-03-26'],
    authentication: { type: 'none' },
    capabilities: { tools: true, resources: true, prompts: false },
    tools: ['list_primitives', 'get_primitive', 'get_tokens', 'get_principles', 'get_skill', 'get_repo', 'lint_snippet'],
    skillsIndex: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
    llmsTxt: `${SITE_ORIGIN}/llms.txt`
  };
  fs.writeFileSync(path.join(mcpDir, 'server-card.json'), JSON.stringify(serverCard, null, 2) + '\n', 'utf8');

  console.log(
    `build-agent-dist: wrote ${archiveFiles.length} files -> ${archiveFilename} (${gzBuf.length} B, ${digest.slice(0, 19)}...) + index.json + server-card.json`
  );
}

main();
