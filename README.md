# Tiny Tags

**Small tags. Clearer instructions.**  
A minimalist editorial 3D React + TypeScript storefront and prompt builder for 12 reusable AI instruction tags.

## Stack

- **UI**: React `19.3.1`, TypeScript `5.9` (`strict: true`), Framer Motion `15.0.3`, Vite `6`
- **3D & Scroll**: Three.js `0.188.0` (`OffscreenCanvas` + `bitmaprenderer` WebGL2 compositor), Lenis smooth scroll
- **Design System**: `minimal-editorial-ui` (`skills/minimal-editorial-ui/`) — monochrome chrome, 4px spacing tokens, unified `400ms` 3-part motion law

## Quickstart & Verification

```bash
npm install
npm run dev             # Vite dev server
npm run lint:editorial  # Static design-system & motion-token harness (0 errors, 0 warnings)
npm run typecheck       # Strict TypeScript check (tsc --noEmit)
npm run check           # Full verification gate (lint:editorial + typecheck + vite build)
npm run build           # Production Vite build
```

## Architecture

- `src/App.tsx` — Top-level composition shell wiring features, modal inspector, and hooks
- `src/features/` — Modular feature folders (`header/`, `hero/`, `catalog/`, `bag/`, `toasts/`)
- `src/hooks/` — Isolated hooks (`useLenis.ts`, `useToasts.ts`)
- `src/tokens/designTokens.ts` — Typed single source of truth for `SPACE`, `SIZE`, and `400ms` `MOTION_*` tokens
- `src/styles/` — Cascade-ordered CSS layers (`tokens.css`, `base.css`, `sections.css`, `responsive.css`, `components.css`)
- `src/components/` — Reusable `minimal-editorial-ui` primitives (`InkButton`, `SplitText`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `Logo3D`, `ThreeStage`, `TagModal`, `Icons`)
- `src/data/tags.ts` — Typed 12-tag catalog across 4 groups (`IPOS`, `RE`, `ELI5`, `TL;DR`, `TOC`, `WDYM`, `RCA`, `MCDA`, `SOTA`, `OKR`, `ADR`, `PRD`)
- `AGENTS.md` / `CLAUDE.md` — Cross-agent rules and verification contract
- `skills/minimal-editorial-ui/` — Portable Harness-as-a-Skill design system and scaffolder
