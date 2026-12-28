# Architecture & Layout Patterns

## 1. Non-Negotiable Stack
- **React 19.x**, **Framer Motion 15.x** (`<MotionConfig reducedMotion="user">`), **Three.js 0.188+**.
- **Forbidden**: Tailwind CSS, CSS `@keyframes`, raw Canvas2D (`getContext('2d')`), vanilla HTML/CSS/JS rewrites, bespoke `<button>` elements bypassing `InkButton`.
- **Unified Token Sync & 3-Part Motion Law**: Every spacing, size, radius, and motion value must import from `tokens/designTokens.js` (JS) and `tokens/tokens.css` (CSS). Always enforce: **Enter & Layout Morph Enter = ease out** (`MOTION_ENTER_EASE = [0.22, 1, 0.36, 1]`, `400ms`), **Leave & Layout Morph Leave = ease in** (`MOTION_EXIT_EASE = [0.32, 0, 0.67, 0]`, `400ms`, matching enter stagger), and **Click, Drag, Release = spring** (`MOTION_SPRING = { type: 'spring', stiffness: 320, damping: 30, mass: 1 }`).

## 2. Page Anatomy & Layout Rules
- **Monochrome Chrome Only**: All UI chrome uses neutral `#FFFFFF` / `#F4F4F4` / `#000000` / `#3D3D3D`. Only 3D imagery stages carry saturated color.
- **Neutral Full-Bleed Hero**: Left column holds pure monochrome typography (`D` ALL CAPS tight line-height `0.84` + `P` compact copy `<= 3` lines, `<= 44ch`) with zero trailing periods on headlines. Right column is a full-bleed `radius={0}` WebGL2 stage.
- **Hero Intro Thread Gate**: Heavy WebGL2 catalog compilation MUST wait on `whenIntroDone()` (from `components/SplitText.jsx`) and stagger 1 new WebGL2 scene compile per RAF so the hero masked text reveal never jump-cuts.
- **Unified Continuous Gallery Grid**: Prefer one continuous 3-column filterable grid (`column-gap: 40px`, `row-gap: 64px` desktop; `32px / 48px` tablet; `48px` mobile) with `FilterChips` + search rather than mid-page chapter headers that fragment focus.
- **Storefront / Bag Mental Model**: When items can be combined or collected, frame selection as a shopping bag (`Bag · N` header pill with `Odometer`, `Add to bag` ↔ `In bag` via `TextSwap`, toast confirmation, and a dark monochrome bottom bag section).
- **Curtain Reveal Footer**: Use `CurtainFooter` (`0px` corner radius, fixed behind main content with `--footer-h` synced via `ResizeObserver`).

## 3. Unified `InkButton` Discipline
- Every clickable button in the app must render via `components/InkButton.jsx` (`sm`, `full`, `icon`, `light`, `secondary`, `ghost`, `compact`, `xs`).
- Never hardcode one-off `<button>` styling or duplicate text glyphs inside ink overlays.

## 4. ACESFilmic Seamless Backdrop Matching
When a CSS container sits flush against a Three.js `ACESFilmicToneMapping` canvas (`exposure = 1.38`), raw hex `#RRGGBB` in CSS will visibly differ from the tone-mapped canvas background. Always compute the ACESFilmic-mapped sRGB output (e.g., `#3B28FF` → `#5B29EE`, `#FF4D2E` → `#FF7944`) and store it in a surface token for the stage fallback.
