---
name: minimal-editorial-ui
description: Enforces the Tiny Tags minimalist editorial 3D React design system (React 19, TypeScript, Framer Motion 15, Three.js 0.188+, Lenis, Vite 6) with 400ms unified motion law, monochrome + diffused rim-light chrome, 3-style descender-safe typography, single-context WebGL2 glass optics + ScreenPaint fluid distortion, Remote MCP distribution, and deterministic linting. Use when scaffolding a new minimalist editorial 3D web app, upgrading an existing React/Vite app to this design system, or auditing UI/motion/token compliance. Do NOT use for Tailwind apps, backend APIs, mobile native apps, or static HTML/PDF reports.
---

# minimal-editorial-ui (Harness-as-a-Skill)

`shifatmasud/tiny-tags` is a zero-duplication OSS Harness-as-a-Skill. **`src/` is the single canonical source of truth** for all tokens, primitives, and styles — both for the live showcase, `scripts/scaffold.mjs`, and the auto-discovering Remote MCP endpoint (`https://tiny-tags-shop.vercel.app/mcp`).

## 1. Workflows

### Mode A — Spin Up a New Project
Preview or execute the zero-dependency scaffolder (copies directly from canonical `src/`):
```bash
node scripts/scaffold.mjs new <target-dir> --name "My App" --dry-run
node scripts/scaffold.mjs new <target-dir> --name "My App"
cd <target-dir> && npm install && npm run check
```
Build new features under `src/features/*` using the primitives in `src/components/`, single-source tokens in `src/tokens/designTokens.ts`, and 4-layer CSS in `src/styles/`.

### Mode B — Upgrade an Existing Project
Read `docs/UPGRADE_GUIDE.md`, then run the **validate → fix → repeat** loop:
```bash
node scripts/scaffold.mjs upgrade <target-dir> --dry-run
node scripts/scaffold.mjs upgrade <target-dir>
node <target-dir>/scripts/lint-editorial.cjs <target-dir>/src
```
Fix every reported error (each message names the exact replacement token or primitive), replace raw UI chrome with `src/components/` primitives, and repeat until `npm run check` exits `0` with `0` errors and `0` warnings.

### Mode C — Remote MCP (Zero-Clone Consumption)
Connect any MCP client to `https://tiny-tags-shop.vercel.app/mcp` (Stateless Streamable HTTP, no auth):
- `list_primitives` / `get_primitive` (auto-discovers `src/components/*` + local helpers, including `TagStage3D` and standalone `ScreenPaint` / `fluidTrail.js`)
- `get_tokens`, `get_principles`, `get_skill` (metadata + tarball + optional inline files), `get_repo` (full runnable repo tree + single/batch/prefix reads), `lint_snippet`

### Mode D — Edit This Repo
Follow `AGENTS.md` (16 lines) and run `npm run check` after every change.

## 2. Progressive Disclosure References (One Level Deep, Read On-Demand)
- **Visual taste, monochrome/rim chrome, typography, primitive table**: `docs/DS_PRINCIPLES.md`
- **Single-context WebGL2, OpenPBR glass optics, ScreenPaint fluid trail**: `docs/MATERIALS_AND_OPTICS.md`
- **Existing-project migration checklist**: `docs/UPGRADE_GUIDE.md`
- **Standalone single-source tokens (color, type, space, size, radius, border/rim/glass, time, PBR + CSS injector)**: `src/tokens/designTokens.ts`

## 3. Gotchas (Observed Failure Modes)
- **ESM `"type": "module"`**: Keep the linter as `.cjs` (`scripts/lint-editorial.cjs`), not `.js`, or Node throws `ReferenceError: require is not defined`.
- **Exact CSS cascade order**: `src/main.tsx` must call `injectDesignTokens()` (from `src/tokens/designTokens.ts`) and import `base.css` → `sections.css` → `responsive.css` → `components.css`; reordering breaks button/rim overrides.
- **No exterior `box-shadow` or Tailwind**: Elevated surfaces use diffused `inset` rim tokens (`--surface-19..21`) with `border: 0`.
- **Single WebGL2 context**: Never mount `new THREE.WebGLRenderer()` inside cards or modals; always render through `TagStage3D` (`src/components/ThreeStage.jsx`), which shares one viewport-space `ScreenPaint` (`src/components/fluidTrail.js`).
- **Descender safety**: Keep `.m` optical `em` padding/negative margins intact and never combine `-webkit-line-clamp` with `text-box-trim`.
- **Typed JS primitives**: Keep `src/components/InkButton.d.ts` and `src/types/primitives.d.ts` in sync when changing primitive props so `tsc --noEmit` stays at `0` errors.

## 4. Verification Gate
Never self-grade by reading code alone. Run:
1. `npm run check` (`lint:editorial` `0` errors/warnings + `tsc --noEmit` `0` errors + `build-agent-dist` + `vite build`).
2. `node scripts/audit-screenshots.mjs` for visual WebGL2 & layout verification after visual changes.
