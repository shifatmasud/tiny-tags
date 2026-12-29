#!/usr/bin/env node
/**
 * Zero-dependency build-time generator for site-URL agent distribution:
 *   1. public/.well-known/agent-skills/*.tar.gz + index.json (Agent Skills Discovery RFC v0.2.0)
 *   2. public/.well-known/skills/<name>/* + index.json (legacy Well-Known v1 manifest for older `npx skills` CLI versions)
 *   3. public/.well-known/mcp/server-card.json (Remote MCP discovery card)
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
function createTar(fileEntries) {
  const chunks = [];
  for (const entry of fileEntries) {
    const srcRel = typeof entry === 'string' ? entry : entry.src;
    const tarName = typeof entry === 'string' ? entry : entry.dest;
    const data = fs.readFileSync(path.join(ROOT, srcRel));
    const header = Buffer.alloc(512, 0);

    let name = tarName;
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

function writeUnpackedSkill(legacySkillsDir, skillName, fileEntries) {
  const destRoot = path.join(legacySkillsDir, skillName);
  const relList = [];
  for (const entry of fileEntries) {
    const srcRel = typeof entry === 'string' ? entry : entry.src;
    const destRel = typeof entry === 'string' ? entry : entry.dest;
    const destAbs = path.join(destRoot, destRel);
    fs.mkdirSync(path.dirname(destAbs), { recursive: true });
    fs.copyFileSync(path.join(ROOT, srcRel), destAbs);
    relList.push(destRel);
  }
  return relList;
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
  const legacySkillsDir = path.join(WELL_KNOWN, 'skills');
  const skillSubDir = path.join(skillsDir, skillName);
  const mcpDir = path.join(WELL_KNOWN, 'mcp');
  fs.mkdirSync(skillSubDir, { recursive: true });
  fs.mkdirSync(legacySkillsDir, { recursive: true });
  fs.mkdirSync(mcpDir, { recursive: true });

  const archiveFilename = `${skillName}.tar.gz`;
  fs.writeFileSync(path.join(skillsDir, archiveFilename), gzBuf);
  fs.writeFileSync(path.join(skillSubDir, 'SKILL.md'), skillMd, 'utf8');
  const mainLegacyFiles = writeUnpackedSkill(legacySkillsDir, skillName, archiveFiles);

  const skillEntries = [
    {
      name: skillName,
      type: 'archive',
      description: meta.description,
      url: `${SITE_ORIGIN}/.well-known/agent-skills/${archiveFilename}`,
      digest
    }
  ];

  const legacyEntries = [
    {
      name: skillName,
      description: meta.description,
      files: mainLegacyFiles
    }
  ];

  // Bundle secondary repo skills (e.g. skills/web-tour-recorder) into both .well-known indexes
  const tourSkillMdPath = path.join(ROOT, 'skills', 'web-tour-recorder', 'SKILL.md');
  if (fs.existsSync(tourSkillMdPath)) {
    const tourMd = fs.readFileSync(tourSkillMdPath, 'utf8');
    const tourMeta = parseSkillFrontmatter(tourMd);
    const tourName = tourMeta.name || 'web-tour-recorder';
    const tourFiles = [
      { src: 'skills/web-tour-recorder/SKILL.md', dest: 'SKILL.md' },
      { src: 'skills/web-tour-recorder/references/STORYBOARD_SPEC.md', dest: 'references/STORYBOARD_SPEC.md' },
      { src: 'skills/web-tour-recorder/assets/storyboard.example.json', dest: 'assets/storyboard.example.json' },
      { src: 'scripts/record-tour.mjs', dest: 'scripts/record-tour.mjs' }
    ].filter((f) => fs.existsSync(path.join(ROOT, f.src)));
    const tourTar = createTar(tourFiles);
    const tourGz = zlib.gzipSync(tourTar, { level: 9, mtime: 0 });
    const tourDigest = 'sha256:' + crypto.createHash('sha256').update(tourGz).digest('hex');
    const tourArchive = `${tourName}.tar.gz`;
    const tourSubDir = path.join(skillsDir, tourName);
    fs.mkdirSync(tourSubDir, { recursive: true });
    fs.writeFileSync(path.join(skillsDir, tourArchive), tourGz);
    fs.writeFileSync(path.join(tourSubDir, 'SKILL.md'), tourMd, 'utf8');
    const tourLegacyFiles = writeUnpackedSkill(legacySkillsDir, tourName, tourFiles);

    skillEntries.push({
      name: tourName,
      type: 'archive',
      description: tourMeta.description,
      url: `${SITE_ORIGIN}/.well-known/agent-skills/${tourArchive}`,
      digest: tourDigest
    });
    legacyEntries.push({
      name: tourName,
      description: tourMeta.description,
      files: tourLegacyFiles
    });
    console.log(
      `build-agent-dist: wrote ${tourFiles.length} files -> ${tourArchive} (${tourGz.length} B, ${tourDigest.slice(0, 19)}...)`
    );
  }

  const indexJson = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: skillEntries
  };
  fs.writeFileSync(path.join(skillsDir, 'index.json'), JSON.stringify(indexJson, null, 2) + '\n', 'utf8');

  const legacyIndexJson = {
    skills: legacyEntries
  };
  fs.writeFileSync(path.join(legacySkillsDir, 'index.json'), JSON.stringify(legacyIndexJson, null, 2) + '\n', 'utf8');

  const serverCard = {
    name: 'tiny-tags-editorial-ui',
    version: pkg.version,
    description:
      'Stateless Remote MCP server for the Tiny Tags minimalist editorial 3D React design system and deterministic web-tour-recorder skill (tokens, primitives, principles, skill packages, repo inspection, and remote editorial linting).',
    endpoint: `${SITE_ORIGIN}/mcp`,
    transport: 'streamable-http',
    protocolVersions: ['2026-07-28', '2025-03-26'],
    authentication: { type: 'none' },
    capabilities: { tools: true, resources: true, prompts: false },
    tools: ['list_primitives', 'get_primitive', 'get_tokens', 'get_principles', 'get_skill', 'get_repo', 'lint_snippet'],
    skillsIndex: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
    legacySkillsIndex: `${SITE_ORIGIN}/.well-known/skills/index.json`,
    llmsTxt: `${SITE_ORIGIN}/llms.txt`
  };
  fs.writeFileSync(path.join(mcpDir, 'server-card.json'), JSON.stringify(serverCard, null, 2) + '\n', 'utf8');

  console.log(
    `build-agent-dist: wrote ${archiveFiles.length} files -> ${archiveFilename} (${gzBuf.length} B, ${digest.slice(0, 19)}...) + legacy /.well-known/skills/`
  );
}

main();
