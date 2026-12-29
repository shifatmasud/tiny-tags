# Upgrading an Existing Project to Tiny Tags DS

Use this playbook when applying the `minimal-editorial-ui` design system to an existing React + Vite codebase without rewriting business logic.

## 1. Inject Canonical Harness & Primitives
From the `tiny-tags` repo root, run:
```bash
node scripts/scaffold.mjs upgrade <target-dir>
```
This copies (without overwriting your existing `App`, `main`, or `package.json`):
- `src/components/` (reusable primitives: `InkButton`, `SplitText`, `Odometer`, `SmoothHeight`, `FilterChips`, `CurtainFooter`, `ThreeStage`, `Logo3D`, `Icons`)
- `src/tokens/designTokens.ts` (standalone single-source tokens + CSS injector)
- `src/styles/components.css`
- `src/types/primitives.d.ts`
- `scripts/lint-editorial.cjs`
- `docs/DS_PRINCIPLES.md` and `docs/MATERIALS_AND_OPTICS.md`

## 2. Wire Dependencies & Entrypoint
1. Ensure dependencies match the locked stack (`react@^19`, `react-dom@^19`, `framer-motion@^15`, `three@^0.188`, `lenis`).
2. Add the verification script to the target `package.json`:
   ```json
   "lint:editorial": "node scripts/lint-editorial.cjs src",
   "check": "npm run lint:editorial && tsc --noEmit && vite build"
   ```
3. In the target entry file (`src/main.tsx`), import CSS in exact cascade order:
   `injectDesignTokens()` (`src/tokens/designTokens.ts`) → `base.css` → your section CSS → `responsive.css` → `components.css`.
4. Wrap the root app in `<MotionConfig reducedMotion="user">`.

## 3. Run the Mechanical Audit Loop
Run the linter against the target `src/` directory to get an exact, deterministic checklist of violations:
```bash
node <target-dir>/scripts/lint-editorial.cjs <target-dir>/src
```
Resolve findings in this order:
1. **Remove forbidden chrome**: Strip Tailwind classes, CSS `@keyframes`, CSS gradients on monochrome chrome, exterior `box-shadow`, and 1px gray borders.
2. **Tokenize spacing & typography**: Replace raw `px`/`rem` margins, paddings, and gaps with `--space-*` / `--size-*`; map all text to `.D`, `.P`, and `.L` with `gap: var(--type-stack-gap)` on vertical stacks.
3. **Enforce the 400ms motion law**: Replace bespoke `duration`, `ease`, `stiffness`, `damping`, and `cubic-bezier()` literals with `MOTION_ENTER_TRANSITION`, `MOTION_EXIT_TRANSITION`, `MOTION_SPRING`, and `MOTION_TEXT_STAGGER` from `src/tokens/designTokens.ts`.
4. **Swap to canonical primitives**: Read `docs/DS_PRINCIPLES.md` and replace raw `<button>`, tab bars, numeric counters, and dynamic containers with `InkButton`, `FilterChips`, `Odometer`, `SmoothHeight`, and `SplitText`.

## 4. Final Verification
Confirm `npm run check` exits `0` with `0` errors and `0` warnings, then visually verify desktop and mobile layouts.
