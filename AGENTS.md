# Tiny Tags — Agent Rules & Architecture Contract

Cross-agent rules for all contributors and AI coding agents working in `shifatmasud/tiny-tags`.

## 1. Locked Stack & Non-Negotiables
- **Framework & Versions**: React `19.3.1`, TypeScript `5.9` (`strict: true`), Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis, Vite `6`.
- **No Tailwind / No CSS `@keyframes` / No raw Canvas2D**: Use tokenized CSS layers (`src/styles/*.css`), Framer Motion, and Three.js WebGL2 (`OffscreenCanvas` + `bitmaprenderer`).
- **No deprecated APIs**: Never use `document.execCommand()` (use `navigator.clipboard.writeText()`).
- **Port it. Reuse it. Never reinvent.** Reuse existing modules in `src/components/` and `src/tokens/designTokens.ts`.

## 2. Unified 400ms Motion Law
Every UI transition must import from `src/tokens/designTokens.ts` — zero bespoke durations, easing arrays, or spring constants:
- `MOTION_DURATION_MS = 400` (`MOTION_DURATION_S = 0.4`)
- **Enter & Layout Morph Enter**: `MOTION_ENTER_TRANSITION` (`400ms`, `[0.22, 1, 0.36, 1]`)
- **Leave & Layout Morph Leave**: `MOTION_EXIT_TRANSITION` (`400ms`, `[0.32, 0, 0.67, 0]`)
- **Click, Drag, Release**: `MOTION_SPRING` (`stiffness: 320, damping: 30, mass: 1`)
- **Reduced Motion**: `useReducedMotion()` + `MOTION_INSTANT` (`{ duration: 0 }`)
- **Typography Reveal (`D`, `P`, `L`)**: `MOTION_TEXT_STAGGER` (`D` word `0.06s`, `P` line `0.06s`, `L` line `0.04s`)

## 3. Typography & Visual Chrome
- **Strictly 3 styles**: `.D` (`56px / 0.84` uppercase, `text-box-trim: trim-both`), `.P` (`16px / 24px`), `.L` (`14px / 500`).
- **Unified vertical stack gap**: All `D`/`P`/`L` stacks must use `var(--type-stack-gap)` (`var(--space-3)`).
- **Strict 4px spacing scale**: Use `--space-*` / `--size-*` in `src/styles/` and `SPACE` / `SIZE` in JS/TS.
- **Monochrome chrome**: Zero CSS gradients on UI chrome; subtle diffused inner-light rims only.

## 4. Modular File Map
- `src/main.tsx` — Entry point importing `src/styles/{tokens,base,sections,responsive,components}.css` in exact cascade order
- `src/App.tsx` — Thin top-level composition shell
- `src/features/header/SiteHeader.tsx` — Isolated scroll-morphing header pill
- `src/features/hero/HeroSection.tsx` — Hero copy + 3D prism stage
- `src/features/catalog/` — `CatalogToolbar.tsx`, `CatalogGrid.tsx`, `TagCard.tsx` (`React.memo`), `filterTags.ts`
- `src/features/bag/PromptBag.tsx` — Selected tag sequence, topic input, presets, combined prompt output
- `src/features/toasts/ToastStack.tsx` — Frosted card-stack toasts
- `src/hooks/` — `useLenis.ts`, `useToasts.ts`
- `src/tokens/designTokens.ts` — Typed single source of truth for space, size, and motion tokens
- `src/data/tags.ts` — Typed 12-tag catalog & `buildCombinedPrompt`
- `src/components/` — Reusable `minimal-editorial-ui` primitives (keep 1:1 with `skills/minimal-editorial-ui/components/`)

## 5. Mandatory Verification Gate
Before finishing any change, run:
```bash
npm run check
```
This runs `npm run lint:editorial` (`0` errors, `0` warnings), `npm run typecheck` (`tsc --noEmit`, `0` errors), and `npm run build` (clean production Vite bundle).
