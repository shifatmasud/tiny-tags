# Tiny Tags

**Small tags. Clearer instructions.**  
A minimalist editorial 3D React storefront and prompt builder for 12 reusable AI instruction tags.

## Stack

- **UI**: React `19.3.1`, Framer Motion `15.0.3`, Vite `6`
- **3D & Scroll**: Three.js `0.188.0` (`OffscreenCanvas` + `bitmaprenderer` WebGL2 compositor), Lenis smooth scroll
- **Design System**: `minimal-editorial-ui` (`skills/minimal-editorial-ui/`) — monochrome chrome, 4px spacing tokens, unified `400ms` 3-part motion law

## Quickstart & Verification

```bash
npm install
npm run dev             # Vite dev server
npm run lint:editorial  # Static design-system & motion-token harness (0 errors, 0 warnings)
npm run check           # Full verification gate (lint:editorial + production vite build)
npm run build           # Production Vite build
```

## Architecture

- `src/App.jsx` — Storefront shell, filter/search toolbar, continuous 3-column grid, prompt bag builder, stacked toasts
- `src/tokens/designTokens.js` — Single source of truth for `SPACE`, `SIZE`, and `400ms` `MOTION_*` tokens
- `src/styles.css` — Tokenized monochrome chrome, optical typography (`D`, `P`, `L`), descender-safe masks
- `src/components/` — `InkButton`, `SplitText`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `Logo3D`, `ThreeStage`, `TagModal`, `Icons`
- `src/data/tags.js` — 12 tags across 4 groups (`IPOS`, `RE`, `ELI5`, `TL;DR`, `TOC`, `WDYM`, `RCA`, `MCDA`, `SOTA`, `OKR`, `ADR`, `PRD`)
- `AGENTS.md` / `CLAUDE.md` — Cross-agent rules and verification contract
- `skills/minimal-editorial-ui/` — Portable Harness-as-a-Skill design system and scaffolder
