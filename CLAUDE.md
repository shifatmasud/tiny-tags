# CLAUDE.md — Tiny Tags

Read `AGENTS.md` first for the full architecture, token, and motion contract.

## Commands
- `npm run dev` — Start Vite dev server
- `npm run lint:editorial` — Static design-system & motion-token harness (must pass with `0` errors, `0` warnings)
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run check` — Required verification gate (`lint:editorial` + `typecheck` + `vite build`)

## Key Guardrails
1. **No bespoke motion or spacing literals**: Always import `SPACE`, `SIZE`, and `MOTION_*` (`400ms` law) from `src/tokens/designTokens.ts` and `--space-*` / `--size-*` from `src/styles/tokens.css`.
2. **Preserve CSS cascade order**: `src/main.tsx` imports `tokens.css` → `base.css` → `sections.css` → `responsive.css` → `components.css`.
3. **Keep features isolated**: Edit inside `src/features/*` or `src/hooks/*` rather than bloating `src/App.tsx`.
4. **Keep `minimal-editorial-ui` in sync**: Changes to shared primitives or `lint-editorial.js` must stay 1:1 with `skills/minimal-editorial-ui/`.
5. **No dead code**: Remove unused exports, props, CSS selectors, and deprecated browser fallbacks.
