/**
 * Tiny Tags — Unified 4px Space/Size Scale & Motion Law Tokens
 * Mirrors CSS custom properties in src/styles/tokens.css (:root).
 *
 * Motion Law:
 * - Enter & Layout Morph Enter = ease out (MOTION_ENTER_EASE / MOTION_ENTER_TRANSITION)
 * - Leave & Layout Morph Leave = ease in  (MOTION_EXIT_EASE / MOTION_EXIT_TRANSITION)
 * - Click, Drag, Release = spring (MOTION_SPRING)
 * - Typography Reveal (D, P, L):
 *   - All D same: word-by-word stagger (MOTION_TEXT_STAGGER.D)
 *   - All P same: line-by-line stagger (MOTION_TEXT_STAGGER.P)
 *   - All L same: line-by-line stagger (MOTION_TEXT_STAGGER.L)
 *   - Exit is identical to Enter except ease-in (MOTION_EXIT_EASE)
 */

export const SPACE = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
  24: 96,
  32: 128
} as const;

export const SIZE = {
  iconXs: 12,
  iconSm: 16,
  iconMd: 20,
  controlXs: 24,
  controlSm: 28,
  controlMd: 32,
  controlCompact: 36,
  controlLg: 44,
  controlXl: 48,
  toastStep: 56,
  headerH: 60
} as const;

export type CubicBezierTuple = readonly [number, number, number, number];
export type TextRole = 'D' | 'P' | 'L';

export const MOTION_DURATION_MS = 400;
export const MOTION_DURATION_S = MOTION_DURATION_MS / 1000;

export const MOTION_ENTER_EASE: CubicBezierTuple = [0.22, 1, 0.36, 1];
export const MOTION_EXIT_EASE: CubicBezierTuple = [0.32, 0, 0.67, 0];

export const MOTION_ENTER_TRANSITION = {
  duration: MOTION_DURATION_S,
  ease: MOTION_ENTER_EASE
} as const;

export const MOTION_EXIT_TRANSITION = {
  duration: MOTION_DURATION_S,
  ease: MOTION_EXIT_EASE
} as const;

export const MOTION_INSTANT = { duration: 0 } as const;

export const MOTION_SPRING = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 1
} as const;

export interface TextStaggerConfig {
  readonly mode: 'word' | 'line';
  readonly stagger: number;
}

export const MOTION_TEXT_STAGGER: Record<TextRole, TextStaggerConfig> = {
  D: { mode: 'word', stagger: 0.06 },
  P: { mode: 'line', stagger: 0.06 },
  L: { mode: 'line', stagger: 0.04 }
};

export const MOTION_TEXT_LEAD_DELAY = 0.04;
export const MOTION_TEXT_BLOCK_STAGGER = 0.04;

export function resolveTextRole(className = ''): TextRole {
  const tokens = String(className).split(/\s+/);
  if (tokens.includes('D')) return 'D';
  if (tokens.includes('L')) return 'L';
  return 'P';
}
