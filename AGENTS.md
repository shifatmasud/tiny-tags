# AGENTS.md — Tiny Tags

Cross-agent contract for Codex, OpenCode, Cursor, Windsurf, GitHub Copilot, Gemini CLI, and any coding agent working in `shifatmasud/tiny-tags`.

## Hard Stack Rules

- **Allowed runtime**: `react` (`19.3.1`), `react-dom` (`19.3.1`), `framer-motion` (`15.0.3`), `three` (`0.188.0`), `lenis`.
- **Forbidden**: Tailwind CSS, CSS `@keyframes`, raw Canvas2D (`getContext('2d')` outside `src/components/inkButton.js`), `-webkit-line-clamp` (clips descenders), CSS gradients on monochrome chrome, bespoke `<button>` elements bypassing `InkButton`.
- **Root wrapper**: Keep `<MotionConfig reducedMotion="user">` around `<App />` in `src/main.jsx`.

## Design System Invariants

- **Monochrome chrome**: `#FFFFFF`, `#F4F4F4`, `#000000`, `#3D3D3D` only. Vibrant color lives exclusively inside WebGL2 3D stages.
- **Typography**: `Inter` only; 3 roles (`D` display ALL CAPS with tight line-height `0.84`, `P` body `16px / 24px / 400`, `L` label `14px / 500`). Zero trailing periods on headlines. Keep `text-box-trim: trim-both; text-box-edge: cap alphabetic;` and descender-safe mask padding.
- **Unified tokens & motion**: 4px spacing/size scale (`src/tokens/designTokens.js` + CSS variables in `src/styles.css`), unified `400ms` duration with `[0.22, 1, 0.36, 1]` easing.
- **WebGL2 compositor**: Use `OffscreenCanvas` + `bitmaprenderer` (`transferFromImageBitmap`) in `src/components/ThreeStage.jsx`, `MeshPhysicalMaterial` Glass/Plastic/Metal PBR, `transmissionResolutionScale = 0.5`, `ACESFilmicToneMapping` (`exposure = 1.38`). Match CSS fallback backgrounds to ACESFilmic-mapped sRGB.
- **Intro gate**: Heavy catalog WebGL2 compilation waits on `whenIntroDone()` from `src/components/SplitText.jsx` and staggers 1 new scene per RAF after the hero.

## Verification

```bash
npm run build
```

Target: clean `vite build` with zero errors.

## Key Paths

- `src/App.jsx`, `src/main.jsx`, `src/styles.css` — app shell, motion config, styles
- `src/data/tags.js` — Tiny Tags catalog content
- `src/tokens/designTokens.js` — unified 4px space/size scale and 400ms motion tokens
- `src/components/` — `InkButton.jsx`, `inkButton.js`, `SplitText.jsx`, `TextSwap.jsx`, `Odometer.jsx`, `SmoothHeight.jsx`, `FilterChips.jsx`, `CurtainFooter.jsx`, `ThreeStage.jsx`, `Icons.jsx`
- `scripts/audit-screenshots.mjs` — Playwright screenshot audit script
- `.github/workflows/screenshot-audit.yml` — GitHub Actions visual audit workflow
