# AGENTS.md — minimal-editorial-ui

Cross-agent contract for Codex, OpenCode, Cursor, Windsurf, GitHub Copilot, Gemini CLI, and any coding agent working in this project or skill.

## One-Command Bootstrap (Full Tiny Tags Site)

From the skill root, scaffold the complete, runnable Tiny Tags editorial 3D React site:

```bash
node scripts/scaffold.js <target-dir>
cd <target-dir>
npm install
npm run lint:editorial
npm run dev
```

Options: `--name <pkg-name>`, `--force` (overwrite existing target files), `--no-ci` (skip `.github/workflows/screenshot-audit.yml`).

## Hard Stack Rules

- **Allowed runtime**: `react` (`19.3.1`), `react-dom` (`19.3.1`), `framer-motion` (`15.0.3`), `three` (`0.188.0`), `lenis`.
- **Forbidden**: Tailwind CSS, CSS `@keyframes`, raw Canvas2D (`getContext('2d')` outside `src/components/inkButton.js`), `-webkit-line-clamp` (clips descenders), CSS gradients on monochrome chrome, bespoke `<button>` elements bypassing `InkButton`.
- **Root wrapper**: Keep `<MotionConfig reducedMotion="user">` around `<App />` in `src/main.jsx`.

## Design System Invariants

- **Monochrome chrome**: `#FFFFFF`, `#F4F4F4`, `#000000`, `#3D3D3D` only. Vibrant color lives exclusively inside WebGL2 3D stages.
- **Typography**: `Inter` only; 3 roles (`D` display ALL CAPS with tight line-height, `P` body `16px / 24px / 400` capped at `44ch`, `L` label `14px / 500`). Zero trailing periods on headlines. Keep `text-box-trim: trim-both; text-box-edge: cap alphabetic;` and `.mask-slot` descender padding.
- **Unified tokens & 3-part motion law (zero bespoke literals, linted via `USE_SPACE_TOKENS`, `TYPE_STACK_GAP_CONSISTENCY`, `USE_TEXT_STAGGER_TOKENS`, `USE_MOTION_TOKENS`)**: 4px spacing/size scale + `--type-stack-gap: var(--space-3)` (`12px`) for all `D`/`P`/`L` vertical stacks. Every timed motion uses `400ms` (`MOTION_DURATION_S` / `--motion-duration`): **Enter, Layout Morph Enter & Odometer Roll = ease out** (`MOTION_ENTER_EASE = [0.22, 1, 0.36, 1]`), **Leave, Layout Morph Leave & Odometer Exit = ease in** (`MOTION_EXIT_EASE = [0.32, 0, 0.67, 0]`), **Text Stagger (`MOTION_TEXT_STAGGER`)**: `D` word-by-word (`0.06s`), `P` line-by-line (`0.06s`), `L` line-by-line (`0.04s`) with identical exit except ease-in, **Click, Drag, Release = spring** (`MOTION_SPRING`), **Instant / Reduced Motion = `MOTION_INSTANT`**.
- **WebGL2 compositor**: Use `OffscreenCanvas` + `bitmaprenderer` (`transferFromImageBitmap`) in `src/components/ThreeStage.jsx`, `MeshPhysicalMaterial` Glass/Plastic/Metal PBR, `transmissionResolutionScale = 0.5`, `ACESFilmicToneMapping` (`exposure = 1.38`). Match CSS fallback backgrounds to ACESFilmic-mapped sRGB.
- **Intro gate**: Heavy catalog WebGL2 compilation waits on `whenIntroDone()` from `src/components/SplitText.jsx` and staggers 1 new scene per RAF after the hero.

## Verification Gate (Run Before Finishing)

```bash
node scripts/lint-editorial.js src
npm run build
```

Target: **0 errors, 0 warnings** from `lint-editorial.js` and a clean `vite build`.

## Key Paths

- `src/App.jsx`, `src/main.jsx`, `src/styles.css` — app shell, motion config, styles
- `src/data/tags.js` — Tiny Tags catalog content
- `src/tokens/` — `designTokens.js`, `tokens.css`, `tokens.json`
- `src/components/` — `InkButton.jsx`, `inkButton.js`, `SplitText.jsx`, `TextSwap.jsx`, `Odometer.jsx`, `SmoothHeight.jsx`, `FilterChips.jsx`, `CurtainFooter.jsx`, `Logo3D.jsx`, `logo3d.js`, `ThreeStage.jsx`, `TagModal.jsx`, `Icons.jsx`
- `references/` (in skill) — `architecture.md`, `materials-and-optics.md`, `quality-gates.md`
- `scripts/lint-editorial.js` — zero-dependency static harness gate
