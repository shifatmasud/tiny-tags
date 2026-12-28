---
name: minimal-editorial-ui
description: Modular Harness-as-a-Skill design system for building minimalist editorial 3D React sites in the exact same stack and process (React 19.x, Framer Motion 15.x, Three.js 0.188+ only). Includes separated W3C DTCG tokens, CSS custom properties, drop-in React/Framer/Three.js primitives (InkButton, SplitText, TextSwap, Odometer, SmoothHeight, FilterChips, CurtainFooter, Logo3D, ThreeStage), full runnable Tiny Tags starter template, zero-dependency scripts/scaffold.js project generator, cross-agent bridge files (AGENTS.md, CLAUDE.md), SOTA references (WCAG 2.2 AAA/APCA, descender-safe text-box-trim, Khronos glTF 2.0 / OpenPBR real glass optics, same-frame OffscreenCanvas bitmaprenderer scroll + window-portal parallax), and a zero-dependency static lint harness.
---

# minimal-editorial-ui (v2.3 — Harness-as-a-Skill)

Modular design system and **one-command full Tiny Tags site scaffolder** for minimalist editorial 3D React sites.

## One-Command Project Scaffolder (Full Tiny Tags Site)

```bash
node scripts/scaffold.js <target-dir> [--name <pkg-name>] [--force] [--no-ci]
cd <target-dir>
npm install
npm run lint:editorial
npm run dev
```

Copies the complete, runnable Tiny Tags site (`template/`: React `19.3.1`, Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis, Vite `6`, `src/App.jsx`, `src/data/tags.js`, `src/components/*`, `src/styles.css`, `scripts/audit-screenshots.mjs`, `.github/workflows/screenshot-audit.yml`), overlays W3C DTCG tokens (`tokens/`), adds `scripts/lint-editorial.js` (with `scripts/package.json` CommonJS marker for ESM Vite compatibility), and includes cross-agent bridge files (`AGENTS.md`, `CLAUDE.md`).

## Bundled Structure

- `AGENTS.md` — Universal cross-agent contract (Codex, OpenCode, Cursor, Windsurf, Copilot, Gemini CLI)
- `CLAUDE.md` — Claude Code bridge file
- `scripts/scaffold.js` — Zero-dependency CommonJS generator for the full Tiny Tags site
- `scripts/lint-editorial.js` — Zero-dependency static harness gate (`0 errors, 0 warnings`)
- `scripts/package.json` — `{ "type": "commonjs" }` marker
- `tokens/` — `designTokens.js`, `tokens.css`, `tokens.json` (W3C DTCG 4px scale, `--type-stack-gap`, 400ms motion & text stagger tokens)
- `components/` — `InkButton.jsx`, `inkButton.js`, `SplitText.jsx`, `TextSwap.jsx`, `Odometer.jsx`, `SmoothHeight.jsx`, `FilterChips.jsx`, `CurtainFooter.jsx`, `Logo3D.jsx`, `logo3d.js`, `ThreeStage.jsx`, `TagModal.jsx`, `Icons.jsx`
- `references/` — `architecture.md`, `materials-and-optics.md`, `quality-gates.md`
- `template/` — Full runnable Tiny Tags React/Vite/Three.js source project (1:1 parity with `components/` and `tokens/designTokens.js`)

## Core Constraints

1. **Stack**: `react` (`19.3.1`), `react-dom` (`19.3.1`), `framer-motion` (`15.0.3`), `three` (`0.188.0`), `lenis` only. No Tailwind, no CSS `@keyframes`, no raw Canvas2D (`getContext('2d')` only inside `inkButton.js`), no CSS gradients on monochrome chrome, no `-webkit-line-clamp`.
2. **Root wrapper**: Wrap app in `<MotionConfig reducedMotion="user">`.
3. **Chrome**: Neutral monochrome (`#FFFFFF`, `#F4F4F4`, `#000000`, `#3D3D3D`); saturated color lives only inside WebGL2 3D stages.
4. **Typography & Spacing**: `Inter` only, 3 roles (`D` display ALL CAPS tight line-height, `P` 16px/24px/400 `max-width: 44ch`, `L` 14px/500), zero trailing periods on headlines, descender-safe `text-box-trim: trim-both; text-box-edge: cap alphabetic;` + `.mask-slot`. Every `D`/`P`/`L` vertical stack must use `--type-stack-gap: var(--space-3)` (`12px`), and all spacing must use `--space-*` tokens (`USE_SPACE_TOKENS`, `TYPE_STACK_GAP_CONSISTENCY`).
5. **Motion Law (Non-Negotiable, Linted via `USE_MOTION_TOKENS` & `USE_TEXT_STAGGER_TOKENS`)**:
   - **Zero bespoke motion literals** outside `designTokens.js` and CSS `:root` (no raw `duration`, `stiffness`, `damping`, `mass`, `ease: [...]`, or `cubic-bezier(...)`). Always reuse `MOTION_ENTER_TRANSITION`, `MOTION_EXIT_TRANSITION`, `MOTION_SPRING`, `MOTION_INSTANT`, `MOTION_TEXT_STAGGER`, `MOTION_TEXT_LEAD_DELAY`, and `MOTION_TEXT_BLOCK_STAGGER`.
   - **Enter, Layout Morph Enter & Odometer Roll = ease out**: `MOTION_ENTER_EASE = [0.22, 1, 0.36, 1]`, `400ms` (`MOTION_ENTER_TRANSITION`, `--motion-ease-enter`).
   - **Leave, Layout Morph Leave & Odometer Exit = ease in**: `MOTION_EXIT_EASE = [0.32, 0, 0.67, 0]`, `400ms` (`MOTION_EXIT_TRANSITION`, `--motion-ease-exit`).
   - **Text Reveal Stagger by Role (`MOTION_TEXT_STAGGER`)**: All `D` word-by-word (`0.06s`), all `P` line-by-line (`0.06s`), all `L` line-by-line (`0.04s`). Exit mirrors Enter identically except ease-in (`MOTION_EXIT_EASE`).
   - **Click, Drag, Release = spring**: `MOTION_SPRING = { type: 'spring', stiffness: 320, damping: 30, mass: 1 }` (direct physical pointer interactions only).
6. **WebGL2 & Optics**: `OffscreenCanvas` + `bitmaprenderer`, `MeshPhysicalMaterial` Glass/Plastic/Metal PBR, `transmissionResolutionScale = 0.5`, `ACESFilmicToneMapping` (`exposure = 1.38`), `whenIntroDone()` deferred catalog WebGL2 compilation, and standalone reusable `Logo3D` in `CurtainFooter`.

## Quality Gate

Always run before finishing changes:

```bash
node scripts/lint-editorial.js src
npm run build
```

Read `references/architecture.md`, `references/materials-and-optics.md`, and `references/quality-gates.md` for deeper guidance.
