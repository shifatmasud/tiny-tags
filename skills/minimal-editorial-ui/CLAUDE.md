# CLAUDE.md — minimal-editorial-ui

Claude Code guide for the `minimal-editorial-ui` design system and its scaffolded full Tiny Tags React 19 + Framer Motion 15 + Three.js 0.188+ site. See `AGENTS.md` for the full cross-agent contract.

## Commands

```bash
# Scaffold the full runnable Tiny Tags site (from skill directory)
node scripts/scaffold.js <target-dir> [--name <pkg>] [--force] [--no-ci]

# Inside the scaffolded project
npm install
npm run dev              # Vite dev server
npm run lint:editorial   # Zero-dependency editorial harness gate (must be 0 errors, 0 warnings)
npm run build            # Production Vite build
```

## Non-Negotiable Constraints

1. **Stack lock**: React `19.3.1`, Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis. No Tailwind, no `@keyframes`, no raw Canvas2D (`getContext('2d')` only in `src/components/inkButton.js`), no CSS gradients on monochrome chrome, no `-webkit-line-clamp`.
2. **Buttons & 3-part motion law**: Use `InkButton` for interactive buttons, `TextSwap` for label swaps, `Odometer` for counters, `SmoothHeight` for animated height changes, and `<MotionConfig reducedMotion="user">` at root. Enforce **Enter & Layout Morph Enter = ease out** (`[0.22, 1, 0.36, 1]`, `400ms`), **Leave & Layout Morph Leave = ease in** (`[0.32, 0, 0.67, 0]`, `400ms`), and **Click, Drag, Release = spring** (`MOTION_SPRING`).
3. **Typography & chrome**: Neutral monochrome chrome (`#FFFFFF`, `#F4F4F4`, `#000000`, `#3D3D3D`); color only inside WebGL2 scenes. `Inter` only, ALL CAPS display headlines with no trailing periods, `text-box-trim: trim-both; text-box-edge: cap alphabetic;`.
4. **3D optics & performance**: `OffscreenCanvas` + `bitmaprenderer`, `MeshPhysicalMaterial` (Glass/Plastic/Metal), `ACESFilmicToneMapping` (`exposure = 1.38`), `transmissionResolutionScale = 0.5`. Defer non-hero WebGL2 compilation via `whenIntroDone()`.
5. **Before completing any edit**: Run `npm run lint:editorial` and `npm run build` and verify 0 errors.

## Architecture Map

- `src/tokens/` — `designTokens.js` (4px scale + 400ms motion), `tokens.css`, `tokens.json` (W3C DTCG)
- `src/components/ThreeStage.jsx` — WebGL2 offscreen compositor & window-portal scroll parallax
- `src/components/SplitText.jsx` — hero/scroll masked text reveals & `whenIntroDone()` gate
- `src/components/InkButton.jsx` + `inkButton.js` — ink-fill button primitive
- `src/components/` — `TextSwap`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `Icons`
- `src/data/tags.js` — Tiny Tags catalog items & metadata
- `src/App.jsx` — full interactive editorial storefront, filter chips, inspect modal, prompt builder bag
- `scripts/lint-editorial.js` — static constraint checker (`scripts/package.json` keeps it CommonJS inside ESM projects)
