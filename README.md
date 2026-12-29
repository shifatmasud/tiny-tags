# Tiny Tags (`minimal-editorial-ui` + `web-tour-recorder`)

[![Live Demo](https://img.shields.io/badge/Live_Demo-tiny--tags--shop.vercel.app-000000?style=flat-square)](https://tiny-tags-shop.vercel.app/)
[![CI Check](https://github.com/shifatmasud/tiny-tags/actions/workflows/check.yml/badge.svg)](https://github.com/shifatmasud/tiny-tags/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-000000?style=flat-square)](./LICENSE)
[![MCP 2026-07-28](https://img.shields.io/badge/Remote_MCP-2026--07--28-000000?style=flat-square)](https://tiny-tags-shop.vercel.app/.well-known/mcp/server-card.json)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-strict-000000?style=flat-square)](./tsconfig.json)

**Small tags. Clearer instructions.**  
Tiny Tags is a minimalist editorial 3D React + Three.js prompt-tag storefront and a **zero-duplication open-source Harness-as-a-Skill** (`minimal-editorial-ui` + `web-tour-recorder`). It pairs physical WebGL2 glass optics and a unified `400ms` motion law with deterministic AI-agent guardrails and a reproducible 1080p tour recorder — distributed directly from its live URL via a **stateless Remote MCP server (`/mcp`)** and **`.well-known/agent-skills`** + **`.well-known/skills`** discovery indexes, with zero extra runtime dependencies.

[Live Showcase](https://tiny-tags-shop.vercel.app/) · [Remote MCP Card](https://tiny-tags-shop.vercel.app/.well-known/mcp/server-card.json) · [Agent Skills Index](https://tiny-tags-shop.vercel.app/.well-known/agent-skills/index.json) · [llms.txt](https://tiny-tags-shop.vercel.app/llms.txt) · [Design Principles](./docs/DS_PRINCIPLES.md)

## Connect Any AI Agent via Site URL (No GitHub Repo Needed)

```bash
# 1. Connect the stateless Remote MCP server (tokens, primitives, principles, skills, remote linter)
npx add-mcp https://tiny-tags-shop.vercel.app/mcp

# 2. Install the editorial 3D design system skill + zero-dep scaffolder from the live site
npx skills@latest add https://tiny-tags-shop.vercel.app --skill minimal-editorial-ui

# 3. Or install the deterministic 1080p WebGL2/Lenis tour recorder skill
npx skills@latest add https://tiny-tags-shop.vercel.app --skill web-tour-recorder
```

| Endpoint on `tiny-tags-shop.vercel.app` | Protocol / Spec | Purpose |
| :--- | :--- | :--- |
| `POST /mcp` | Streamable HTTP MCP (`2026-07-28`, `2025-03-26`) | Zero-install `list_primitives`, `get_primitive`, `get_tokens`, `get_principles`, `get_skill`, `get_repo`, `lint_snippet` |
| `/.well-known/mcp/server-card.json` | MCP Server Card | Machine-readable MCP discovery metadata |
| `/.well-known/agent-skills/index.json` | Agent Skills Discovery RFC `v0.2.0` | SHA-256 verified `.tar.gz` skill archives for `npx skills@latest add` |
| `/.well-known/skills/index.json` | Well-Known Skills `v1` (Legacy Fallback) | Unpacked file manifest for older `npx skills` CLI versions (`<=1.5.1`) |
| `/llms.txt` | `llms.txt` | Concise map for web-browsing agents and answer engines |

## Engineering Highlights (By the Numbers)

| Metric | Implementation | Why It Matters |
| :--- | :--- | :--- |
| **1 WebGL2 context** for **13+ 3D slots** | Single `OffscreenCanvas` compositor in `ThreeStage.jsx` blitted via `bitmaprenderer` | Eliminates browser WebGL context-limit crashes and keeps 3D synced on the exact same frame as Lenis scroll |
| **0 extra runtime dependencies** | Remote MCP server (`api/mcp.mjs`), `.well-known` builder, scaffolder, and linter are pure Node/ESM | Zero dependency bloat, zero bundle regression (`dist/assets/*` hashes stay byte-for-byte identical) |
| **58% smaller agent context footprint** | Eliminated vendored skill copies (`96` → `49` files, `27` → `0` duplicate component filenames) | Prevents agent hallucination and context rot; `src/` is the single canonical source of truth |
| **0 errors / 0 warnings** CI gate | `npm run check` (`lint:editorial` + `tsc --noEmit` + `build`) in GitHub Actions | Enforces monochrome rim-light chrome, 4px spacing tokens, and the unified `400ms` motion law mechanically |

## Architecture: Single Source of Truth

```mermaid
flowchart LR
  SRC["Canonical src/ + docs/ + SKILL.md + skills/"] --> APP["Vite 6 Production App (React 19 + Three.js WebGL2)"]
  SRC --> MCP["Vercel Serverless Remote MCP (/mcp)"]
  SRC --> WK["Build-Time .well-known/agent-skills + .well-known/skills"]
  SRC --> CLI["Zero-Dep Scaffolder (scripts/scaffold.mjs new | upgrade)"]
  LINT["Shared Linter (scripts/lint-editorial.cjs)"] --> CI["GitHub Actions CI (npm run check)"]
  LINT --> MCP
```

## Stack & Design System Laws

- **Core Stack**: React `19.3.1`, TypeScript `5.9` (`strict: true`), Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis smooth scroll, Vite `6`
- **Motion Law**: Unified `400ms` feel (`MOTION_ENTER_TRANSITION`, `MOTION_EXIT_TRANSITION`, `MOTION_SPRING` in `src/tokens/designTokens.ts`); zero CSS `@keyframes`
- **Chrome & Type**: Monochrome palette + diffused inset rim lights (`--surface-19..21`, zero exterior `box-shadow`), 3 descender-safe typography styles (`.D`, `.P`, `.L` with `text-box-trim: trim-both`), single ACESFilmic-calibrated accent (`#FF7944`) reserved exclusively for the hero 3D stage
- **Single-Source Tokens + Cascade-Ordered CSS**: `src/tokens/designTokens.ts` (`injectDesignTokens()`) → `base.css` → `sections.css` → `responsive.css` → `components.css`

## Quickstart & Local CLI

```bash
# Run locally & verify
npm install
npm run dev             # Vite dev server
npm run check           # lint:editorial + tsc --noEmit + .well-known dist + vite build
npm run record:tour     # Deterministic 1080p launch tour MP4 (Playwright + ffmpeg)

# Spin up a brand-new project from canonical src/
node scripts/scaffold.mjs new ../my-app --name "My App"

# Upgrade an existing React + Vite repo without overwriting App/main
node scripts/scaffold.mjs upgrade ../existing-app
node ../existing-app/scripts/lint-editorial.cjs ../existing-app/src
```

## Repository Map

- `SKILL.md` — Universal Agent Skill entrypoint for `minimal-editorial-ui` (`agentskills.io` spec)
- `skills/web-tour-recorder/` — Reusable Screen-Studio-style 1080p WebGL2/Lenis tour recorder skill (`SKILL.md`, `STORYBOARD_SPEC.md`, `storyboard.example.json`)
- `AGENTS.md` / `CLAUDE.md` — 16-line repo contract (`@AGENTS.md` shim)
- `api/mcp.mjs` — Zero-dependency stateless Streamable HTTP Remote MCP endpoint (`/mcp`)
- `scripts/build-agent-dist.mjs` — Deterministic POSIX ustar `.tar.gz` + `/.well-known/*` generator (RFC v0.2.0 + legacy v1)
- `scripts/record-tour.mjs` — Deterministic virtual-clock 1080p tour recorder with Lenis scroll & Lanczos auto-zoom
- `scripts/lint-editorial.cjs` — Shared static design-system linter (CLI `--json` + imported by `/mcp`)
- `scripts/scaffold.mjs` — Zero-dependency `new` / `upgrade` project scaffolder
- `docs/DS_PRINCIPLES.md` — Monochrome chrome, typography, and primitive-selection rules
- `docs/MATERIALS_AND_OPTICS.md` — Single-context WebGL2 compositor and OpenPBR glass optics
- `docs/UPGRADE_GUIDE.md` — Existing-codebase migration playbook
- `src/tokens/designTokens.ts` — Standalone single-source tokens (color, type, space, size, radius, border/rim/glass, 400ms motion, PBR + `:root` CSS injector)
- `src/components/` — Reusable primitives (`InkButton`, `SplitText`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `Logo3D`, `ThreeStage`, `TagModal`, `Icons`)
- `src/features/` — Modular feature slices (`header/`, `hero/`, `catalog/`, `bag/`, `toasts/`)

## FAQ

**How do AI agents use Tiny Tags without cloning GitHub?**  
Connect any MCP client to `https://tiny-tags-shop.vercel.app/mcp` to query tokens, fetch individual primitives, read design principles, inspect skills, and validate snippets via `lint_snippet`. For local scaffolding, whole-repo linting, or deterministic 1080p tour recording, run `npx skills@latest add https://tiny-tags-shop.vercel.app --skill minimal-editorial-ui` or `--skill web-tour-recorder`.

**Why a single `OffscreenCanvas` WebGL2 compositor instead of one `<Canvas>` per card?**  
Browsers cap active WebGL contexts (typically 8–16 per page). Rendering all 13+ interactive 3D slots through one shared WebGL2 context and blitting to visible slots via `bitmaprenderer` keeps GPU memory bounded, prevents context loss, and locks 3D camera motion to Lenis smooth scroll on the exact same frame.

**How does the harness prevent agents from drifting into generic UI?**  
`scripts/lint-editorial.cjs` runs both locally (`npm run check`), in GitHub Actions CI, and remotely via MCP (`lint_snippet`). It fails builds with fix-oriented messages whenever an agent introduces Tailwind, CSS `@keyframes`, exterior `box-shadow`, raw `px`/`rem` spacing, bespoke animation timings, or a second `WebGLRenderer`.

## License

MIT © 2026 [Shifat Masud](https://github.com/shifatmasud). See [LICENSE](./LICENSE).
