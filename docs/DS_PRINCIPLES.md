# Tiny Tags — Design System Principles (On-Demand)

Read this file **only** when creating or redesigning UI sections, 3D stages, or visual chrome. Mechanical rules (4px spacing, 400ms motion tokens, no Tailwind/`@keyframes`/gradients/Canvas2D) are enforced by `npm run check`.

## 1. Monochrome Chrome & Surface Discipline
- **Strict palette**: Light surfaces `#FFFFFF` (`--surface-1`), `#F4F4F4` (`--surface-6`), `#E7E7E7` (`--surface-4`); dark surfaces `#000000` (`--surface-2`), `#121315` (`--surface-3`), `#161616` (`--surface-7`), `#1E1E1E` (`--surface-8`).
- **Single color accent**: `--surface-5` (`#FF7944`, calibrated to Three.js ACESFilmic output of `#FF4D2E`) is reserved exclusively for the hero 3D stage. Never put colored fills on buttons, badges, or borders.
- **Rim light, never drop shadows**: Elevated interactive pills and frosted toasts use diffused inset inner-light rims (`--surface-19`, `--surface-20`, `--surface-21`) with `border: 0` and zero exterior `box-shadow`. Ghost buttons disable both border and inset rim.
- **Contrast floor**: Maintain WCAG AAA / APCA `Lc >= 90` on primary text (`--content-1` / `--content-2` on light; `--content-3` / `--content-4` on dark).
- **No native tap flash**: Set `-webkit-tap-highlight-color: transparent` on `html` and `touch-action: manipulation` on `button, a, [role="button"]` in `src/styles/base.css`; rely on monochrome `:focus-visible` outlines and tactile Framer Motion/ink feedback instead of colored browser tap rectangles.

## 2. Typography & Descender-Safe Masking
- **3 styles only, 0 overrides**: `.D` (`56px / 0.84` uppercase, `text-box-trim: trim-both`), `.P` (`16px / 24px`), `.L` (`14px / 500`). Never invent intermediate sizes or weights.
- **Unified vertical stack rhythm**: Every vertical `D`/`P`/`L` stack uses `gap: var(--type-stack-gap)` (`var(--space-3)`).
- **Optical aperture masks**: Because `SplitText` reveals words/lines from `overflow: hidden` masks, preserve the optical `em` padding/negative-margin compensation on `.m` and `.D .m` so descenders (`g`, `p`, `y`) never clip. Never pair `-webkit-line-clamp` with `text-box-trim`.

## 3. Primitive Selection (Reuse, Never Reinvent)

| Need | Use This Primitive | Never Build |
| :--- | :--- | :--- |
| Primary / secondary / ghost / icon action | `InkButton` (`src/components/InkButton.jsx`) | Raw `<button>` with CSS hover fades |
| Filter / segmented tabs | `FilterChips` (`src/components/FilterChips.jsx`) | Single-layer background swaps |
| Animated numbers / counters | `Odometer` (`src/components/Odometer.jsx`) | Static text swaps or CSS transitions |
| Dynamic height container | `SmoothHeight` (`src/components/SmoothHeight.jsx`) | `max-height` hacks or jumpy auto-height |
| Display / scroll / modal text reveal | `HeroSplitSequence`, `ScrollSplitText`, `MotionSplitText` | Opacity-only fades |
| Fixed dark curtain footer | `CurtainFooter` (`src/components/CurtainFooter.jsx`) | Standard flow footer or rounded bottom corners (`border-radius: 0` on `main` & footer) |
| Interactive 3D slot | `TagStage3D` (`src/components/ThreeStage.jsx`) | Standalone `<canvas>` or new `WebGLRenderer` |
| Viewport-space 3D fluid cursor/touch trail | `ScreenPaint` / `ScreenPaintDistort` (`src/components/fluidTrail.js`) | Per-card fluid sims or HTML-in-Canvas DOM refraction |

## 4. 3D WebGL2 & Glass Optics
- **One shared GPU context**: All 13+ 3D slots share a single `OffscreenCanvas` WebGL2 renderer inside `ThreeStage.jsx`, blitted to visible slots via `bitmaprenderer` on the same animation frame as Lenis scroll (`setUnifiedLenis`). Never instantiate a second `THREE.WebGLRenderer` per card or modal.
- **Physical materials**: Use `MeshPhysicalMaterial` + `RoomEnvironment` PMREM + ACESFilmic tone mapping (`exposure = 1.38`). Avoid flat `MeshBasicMaterial` or fake CSS glass approximations for 3D objects.
- **Interaction & budget**: Pause off-screen slots via viewport culling, respect `prefers-reduced-motion`, and keep pointer-drag tilt/spin responsive without blocking vertical page scroll (`touch-action: pan-y`).

## 5. Layout & Motion Craft
- **Unified 400ms feel**: Enter/morph-in uses `MOTION_ENTER_TRANSITION` (`[0.22, 1, 0.36, 1]`), exit/morph-out uses `MOTION_EXIT_TRANSITION` (`[0.32, 0, 0.67, 0]`), tactile physics use `MOTION_SPRING`.
- **Morph, don't teleport**: Modal open/close morphs from the clicked card rect (`TagModal.jsx`), and header transitions between full-bleed hero bar and floating glass pill via Framer Motion `layout` + `variants` (`SiteHeader.tsx`).
- **Verify visually**: After visual/layout changes, run `npm run check` and inspect rendered states (desktop + mobile + modal open) via `scripts/audit-screenshots.mjs`.
