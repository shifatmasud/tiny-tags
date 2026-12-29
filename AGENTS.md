# Tiny Tags — Agent Contract

## Verify
```bash
npm run check
```
Runs `lint:editorial` (0 errors/warnings) + `tsc --noEmit` (0 errors) + `vite build`. Every change must pass.

## Non-Linted Trapdoors
- **Locked stack**: React `19.3.1`, TypeScript `5.9` (`strict`), Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis, Vite `6`. Do **not** add Zustand, Tailwind, or new runtime dependencies.
- **Single-source tokens & CSS cascade**: `src/tokens/designTokens.ts` is the sole token file (`injectDesignTokens()` emits `:root` CSS vars); `src/main.tsx` must call `injectDesignTokens()` and import `base.css` → `sections.css` → `responsive.css` → `components.css` in that exact order.
- **400ms motion law**: Import all transitions (`MOTION_ENTER_TRANSITION`, `MOTION_EXIT_TRANSITION`, `MOTION_SPRING`, `MOTION_TEXT_STAGGER`) from `src/tokens/designTokens.ts` (`400ms`, zero bespoke curves/durations).
- **Typography**: Strictly 3 classes — `.D` (`56px / 0.84` uppercase), `.P` (`16px / 24px`), `.L` (`14px / 500`). Zero one-off font overrides.
- **Feature isolation**: Keep `src/App.tsx` thin; put UI state/logic in `src/features/*` and `src/hooks/*`. Reuse shared primitives in `src/components/` rather than reinventing them.
- **No dead code**: Remove unused exports, props, CSS selectors, and deprecated browser fallbacks.
- **Visual/3D changes**: Read `docs/DS_PRINCIPLES.md` only when creating or redesigning UI sections, 3D stages, or visual chrome.
