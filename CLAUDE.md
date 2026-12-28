# CLAUDE.md — Tiny Tags

Claude Code guide for `shifatmasud/tiny-tags`. See `AGENTS.md` for the full cross-agent contract.

## Commands

```bash
npm run dev             # Vite dev server
npm run lint:editorial  # Zero-dependency design-system & motion-token harness
npm run check           # Full verification gate (lint:editorial + vite build)
npm run build           # Production build
```

## Non-Negotiable Rules

1. **Zero bespoke motion or spacing literals**: Reuse `MOTION_ENTER_TRANSITION`, `MOTION_EXIT_TRANSITION`, `MOTION_SPRING`, `MOTION_INSTANT`, `MOTION_TEXT_STAGGER`, `SPACE`, `SIZE` from `src/tokens/designTokens.js` and `--space-*` / `--type-stack-gap` in `src/styles.css`.
2. **Stack lock**: React `19.3.1`, Framer Motion `15.0.3`, Three.js `0.188.0`, Lenis only. No Tailwind, no `@keyframes`, no raw Canvas2D outside `inkButton.js`, no `-webkit-line-clamp`, no `document.execCommand`.
3. **1:1 Skill Parity**: Any design-system, component, or token change in `src/` must stay synced with `skills/minimal-editorial-ui/`.
4. **Always run `npm run check`** before finishing.
