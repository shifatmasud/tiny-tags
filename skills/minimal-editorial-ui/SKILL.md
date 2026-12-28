---
name: minimal-editorial-ui
description: Modular Harness-as-a-Skill design system for building minimalist editorial 3D React sites in the exact same stack and process (React 19.x, Framer Motion 15.x, Three.js 0.188+ only). Includes separated W3C DTCG tokens, CSS custom properties, drop-in React/Framer/Three.js primitives (InkButton, SplitText, TextSwap, Odometer, SmoothHeight, FilterChips, CurtainFooter, ThreeStage), SOTA references (WCAG 2.2 AAA/APCA, descender-safe text-box-trim, Khronos glTF 2.0 / OpenPBR real glass optics, same-frame OffscreenCanvas bitmaprenderer scroll + window-portal parallax), and a zero-dependency static lint harness.
---
# Minimal Editorial UI — Harness-as-a-Skill (v2.0)

Build minimalist editorial 3D web experiences using the **exact same tokens, primitives, stack, and verification loop** across any repo or agent.

## Bundled Files (Load Before Building)
- **Tokens**: `tokens/tokens.json` (W3C DTCG source of truth), `tokens/designTokens.js` (4px scale + 400ms motion), `tokens/tokens.css` (`:root` vars + `D`/`P`/`L` 3-style optical scale + descender-safe `.mask-slot`).
- **Drop-In Components** (`components/`):
  - `InkButton.jsx` + `inkButton.js` — unified ink-flood button (0 bespoke buttons).
  - `SplitText.jsx` — Framer Motion masked reveal + `whenIntroDone()` hero thread gate.
  - `TextSwap.jsx` — dual-layer masked vertical slot roll (`popLayout`, `initial={false}`).
  - `Odometer.jsx` — 21-cell independent digit reel.
  - `SmoothHeight.jsx` — `ResizeObserver` real document-flow height glide.
  - `FilterChips.jsx` — shared-layout monochrome filter bar.
  - `CurtainFooter.jsx` — fixed curtain-reveal dark footer (`0px` radius).
  - `ThreeStage.jsx` — shared `OffscreenCanvas` + `bitmaprenderer` WebGL2 engine (0-frame scroll lag, window-portal parallax, real glass optics, 1-scene/frame deferred boot).
- **References** (`references/`): `architecture.md`, `materials-and-optics.md`, `quality-gates.md`.
- **Harness Gate**: `scripts/lint-editorial.js` (run `node scripts/lint-editorial.js src`).

## 5-Phase Execution Harness
1. **Bootstrap Tokens & Stack**: Install ONLY `react@latest`, `react-dom@latest`, `framer-motion@latest`, `three@latest` (+ `lenis` for smooth scroll). Wrap root in `<MotionConfig reducedMotion="user">`. Copy `tokens/designTokens.js` and `tokens/tokens.css` verbatim; forbid Tailwind, `@keyframes`, and Canvas2D.
2. **Import Core Primitives**: Copy needed primitives from `components/`. Use `InkButton` for every button, `SplitText` for masked hero reveals, `TextSwap` for state label flips, `Odometer` for live counts, and `ThreeStage` for all 3D imagery.
3. **Compose Editorial Sections** (see `references/architecture.md`):
   - Neutral monochrome chrome (`#FFFFFF` / `#F4F4F4` / `#000000` / `#3D3D3D`); color lives **only** inside 3D stages.
   - Strictly 3 typography roles (`D` ALL CAPS `0.84` line-height, `P` `16px/24px` `max-width: 44ch`, `L` `14px/500`), zero trailing periods on headlines, descender-safe `text-box-trim`.
   - Unified continuous 3-column filterable grid (`40px` col / `64px` row gap) and storefront/bag selection mental model when collecting items.
4. **Author Collision-Free 3D Imagery** (see `references/materials-and-optics.md`):
   - Glass, Plastic, and Metal `MeshPhysicalMaterial` only, vibrant saturated studio palettes, real glass `transmission`/`ior`/`dispersion`/`iridescence` with `transmissionResolutionScale = 0.5`.
   - Verify mathematical clearances across full pointer/touch scrub (`sx, sy ∈ [-1, 1]`) and match CSS fallback backgrounds to ACESFilmic-mapped RGB (`exposure = 1.38`).
5. **Run Deterministic Gates & Visual Audit** (see `references/quality-gates.md`):
   - Run `node scripts/lint-editorial.js src` and fix all errors.
   - Build (`npm run build`) and capture live Chromium WebGL2 screenshots of **every section** (Hero, Grid, Interactive Band, Footer, Open Modal). Iterate until every gate passes with 0 visual defects.
