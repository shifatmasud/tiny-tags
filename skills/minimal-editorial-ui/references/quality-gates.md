# Binary Quality Gates (Ship-or-Fix Rubric)

Every build must pass both the static harness (`node scripts/lint-editorial.js <src_dir>`) and live every-section screenshot inspection before shipping.

| Gate | Standard / Dataset | Pass Criteria |
|---|---|---|
| **Stack Lock** | Harness Law | React 19.x + Framer Motion 15.x + Three.js 0.188+ ONLY. Zero Tailwind, zero `@keyframes`, zero `getContext('2d')`. |
| **Button Discipline** | Design System | Zero bespoke `<button>` elements outside `InkButton` / `FilterChips` / modal close icon. |
| **Contrast** | WCAG 2.2 AAA + APCA | Body ink `>= 7:1` (`Lc >= 90` light / `>= 11.9:1` dark); UI controls `>= 4.5:1`. |
| **Typography & Trim** | CSS Inline Layout 3 | Strictly 3 roles (`D`, `P`, `L`), `Inter` only, `text-box-trim: trim-both; text-box-edge: cap alphabetic;`, zero descender clipping on `g/j/p/q/y` (`padding-bottom: 0.22em; margin-bottom: -0.22em` on masks), zero trailing periods on titles. |
| **Chrome & Flatness** | Rico / Enrico / DesignBench | Monochrome chrome only; max 1 visible surface plane per logical group; zero UI duplicates; every piece earns its place. |
| **Breathing Room** | Gestalt Proximity | Desktop grid `40px` col / `64px` row gap; card `24px` stage-to-body, `16px` body rhythm, `>= 28px` pre-action separation; copy `<= 3` lines, `<= 50` chars/line. |
| **Motion & Intro** | Core Web Vitals (`INP <= 200ms`) | Zero bespoke motion literals (`USE_MOTION_TOKENS`, `USE_TEXT_STAGGER_TOKENS`). Unified `400ms` (`MOTION_DURATION_S`): **Enter, Layout Morph Enter & Odometer Roll = ease out** (`[0.22, 1, 0.36, 1]`), **Leave, Layout Morph Leave & Odometer Exit = ease in** (`[0.32, 0, 0.67, 0]`), **Text Stagger**: `D` wbyw `0.06s`, `P` lbyl `0.06s`, `L` lbyl `0.04s` (identical exit except ease-in), **Click/Drag/Release = spring** (`MOTION_SPRING`), **Instant = `MOTION_INSTANT`**. Uniform `--type-stack-gap` (`12px`) on all `D`/`P`/`L` stacks (`TYPE_STACK_GAP_CONSISTENCY`). |
| **WebGL2 & Optics** | Khronos glTF 2.0 / OpenPBR | Zero scroll lag (`OffscreenCanvas` + `bitmaprenderer`), real glass transmission + dispersion + iridescence, zero 3D mesh collisions, `transmissionResolutionScale = 0.5`. |
| **Visual Proof** | FLIP / Live Audit | Capture every section (Hero, Toolbar + Grid rows, Bag/Builder band, Curtain Footer, Open Modal) in Chromium WebGL2 (GitHub Actions Playwright preferred when configured) and verify 0 defects. |
