# Tiny Tags

**Small tags. Clearer instructions.**  
A minimalist editorial 3D React + TypeScript storefront, prompt builder, and zero-duplication OSS **Harness-as-a-Skill** (`minimal-editorial-ui`).

## Stack

- **UI**: React `19.3.1`, TypeScript `5.9` (`strict: true`), Framer Motion `15.0.3`, Vite `6`
- **3D & Scroll**: Three.js `0.188.0` (`OffscreenCanvas` + `bitmaprenderer` WebGL2 compositor), Lenis smooth scroll
- **Design System**: `minimal-editorial-ui` — monochrome + diffused rim-light chrome, 4px spacing tokens, unified `400ms` motion law, 3-style descender-safe typography

## Quickstart & Verification

```bash
npm install
npm run dev             # Vite dev server
npm run lint:editorial  # Static design-system & motion-token harness (0 errors, 0 warnings)
npm run typecheck       # Strict TypeScript check (tsc --noEmit)
npm run check           # Full verification gate (lint:editorial + typecheck + vite build)
npm run build           # Production Vite build
```

## Use as an OSS Harness-as-a-Skill

`src/` is the single canonical source of truth — both for the live app and for scaffolding or upgrading other projects.

```bash
# Spin up a new project from canonical src/
node scripts/scaffold.mjs new ../my-app --name "My App"

# Upgrade an existing React + Vite project without overwriting App/main
node scripts/scaffold.mjs upgrade ../existing-app
node ../existing-app/scripts/lint-editorial.cjs ../existing-app/src
```

## Key Paths

- `SKILL.md` — Universal Agent Skill entrypoint (Claude Code, Codex, Cursor, Gemini CLI, `npx skills add`)
- `AGENTS.md` / `CLAUDE.md` — Always-loaded repo contract (`@AGENTS.md` shim)
- `docs/DS_PRINCIPLES.md` — On-demand visual chrome, typography, and primitive-selection rules
- `docs/MATERIALS_AND_OPTICS.md` — Single-context WebGL2 compositor and OpenPBR glass optics
- `docs/UPGRADE_GUIDE.md` — Playbook for upgrading an existing codebase
- `src/tokens/` — Typed `designTokens.ts` + W3C DTCG `tokens.json`
- `src/styles/` — Cascade-ordered CSS layers (`tokens.css` → `base.css` → `sections.css` → `responsive.css` → `components.css`)
- `src/components/` — Reusable primitives (`InkButton`, `SplitText`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `Logo3D`, `ThreeStage`, `TagModal`, `Icons`)
- `src/features/` — Modular feature folders (`header/`, `hero/`, `catalog/`, `bag/`, `toasts/`)
- `public/llms.txt` — Web-agent discovery index
