# AGENTS.md — Tiny Tags

Cross-agent contract for Codex, OpenCode, Cursor, Windsurf, GitHub Copilot, Gemini CLI, and any coding agent working in `shifatmasud/tiny-tags`.

## Fast Verification Gate (Run Before Every Push)

```bash
npm run check
```

Runs `npm run lint:editorial` (zero-dependency static design-system & motion-token harness) followed by `npm run build` (`vite build`). Target: **0 errors, 0 warnings**.

## Hard Stack Rules

- **Allowed runtime**: `react` (`19.3.1`), `react-dom` (`19.3.1`), `framer-motion` (`15.0.3`), `three` (`0.188.0`), `lenis`.
- **Forbidden**: Tailwind CSS, CSS `@keyframes`, raw Canvas2D (`getContext('2d')` outside `src/components/inkButton.js`), `-webkit-line-clamp` (clips descenders), CSS gradients on monochrome chrome, deprecated `document.execCommand`, bespoke `<button>` elements bypassing `InkButton`.
- **Root wrapper**: Keep `<MotionConfig reducedMotion="user">` around `<App />` in `src/main.jsx`.

## Design System & Motion Law (Zero Bespoke Literals)

- **Monochrome chrome**: `#FFFFFF`, `#F4F4F4`, `#000000`, `#3D3D3D` only. Saturated color lives exclusively inside WebGL2 3D stages.
- **Typography & Spacing**: `Inter` only; 3 roles (`D` display ALL CAPS `0.84` line-height, `P` body `16px / 24px / 400`, `L` label `14px / 500`). Zero trailing periods on headlines. All `D`/`P`/`L` vertical stacks use `--type-stack-gap: var(--space-3)` (`12px`), and all spacing uses `--space-*` tokens (`USE_SPACE_TOKENS`, `TYPE_STACK_GAP_CONSISTENCY`).
- **Unified `400ms` 3-part motion law** (`src/tokens/designTokens.js`, enforced by `USE_MOTION_TOKENS` & `USE_TEXT_STAGGER_TOKENS`):
  - **Enter, Layout Morph Enter, Odometer Roll, Ink Fill** = ease out (`MOTION_ENTER_EASE = [0.22, 1, 0.36, 1]`, `MOTION_ENTER_TRANSITION`).
  - **Leave, Layout Morph Leave, Odometer Exit, Ink Shrink** = ease in (`MOTION_EXIT_EASE = [0.32, 0, 0.67, 0]`, `MOTION_EXIT_TRANSITION`).
  - **Text Reveal Stagger (`MOTION_TEXT_STAGGER`)**: `D` word-by-word (`0.06s`), `P` line-by-line (`0.06s`), `L` line-by-line (`0.04s`); exit mirrors enter identically except ease-in.
  - **Click, Drag, Release** = spring (`MOTION_SPRING`).
  - **Instant / Reduced Motion** = `MOTION_INSTANT` + Framer Motion `useReducedMotion()`.
- **WebGL2 compositor**: `OffscreenCanvas` + `bitmaprenderer` (`transferFromImageBitmap`) in `src/components/ThreeStage.jsx`, `MeshPhysicalMaterial` Glass/Plastic/Metal PBR, `transmissionResolutionScale = 0.5`, `ACESFilmicToneMapping` (`exposure = 1.38`). Heavy catalog WebGL2 compilation waits on `whenIntroDone()` from `src/components/SplitText.jsx`.

## Key Paths

- `src/App.jsx`, `src/main.jsx`, `src/styles.css` — app shell, `<MotionConfig>`, tokenized styles
- `src/tokens/designTokens.js` — single source of truth for `SPACE`, `SIZE`, and `MOTION_*` tokens
- `src/components/` — `InkButton.jsx`, `inkButton.js`, `SplitText.jsx`, `Odometer.jsx`, `SmoothHeight.jsx`, `FilterChips.jsx`, `CurtainFooter.jsx`, `Logo3D.jsx`, `logo3d.js`, `ThreeStage.jsx`, `TagModal.jsx`, `Icons.jsx`
- `src/data/tags.js` — Tiny Tags catalog content
- `skills/minimal-editorial-ui/` — canonical `minimal-editorial-ui` skill (keep 1:1 with `src/`)
- `scripts/audit-screenshots.mjs` & `.github/workflows/screenshot-audit.yml` — Playwright visual audit
