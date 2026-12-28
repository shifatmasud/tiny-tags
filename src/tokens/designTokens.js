/**
 * Tiny Tags — Unified 4px Space/Size Scale & Motion Law Tokens
 * Mirrors CSS custom properties in src/styles.css (:root).
 *
 * Motion Law:
 * - Enter & Layout Morph Enter = ease out (MOTION_ENTER_EASE / MOTION_ENTER_TRANSITION)
 * - Leave & Layout Morph Leave = ease in  (MOTION_EXIT_EASE / MOTION_EXIT_TRANSITION)
 * - Click, Drag, Release = spring (MOTION_SPRING)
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
};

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
};

export const MOTION_DURATION_MS = 400;
export const MOTION_DURATION_S = MOTION_DURATION_MS / 1000;

export const MOTION_ENTER_EASE = [0.22, 1, 0.36, 1];
export const MOTION_EXIT_EASE = [0.32, 0, 0.67, 0];
export const MOTION_EASE = MOTION_ENTER_EASE;

export const MOTION_ENTER_TRANSITION = {
  duration: MOTION_DURATION_S,
  ease: MOTION_ENTER_EASE
};

export const MOTION_EXIT_TRANSITION = {
  duration: MOTION_DURATION_S,
  ease: MOTION_EXIT_EASE
};

export const MOTION_TRANSITION = MOTION_ENTER_TRANSITION;

export const MOTION_SPRING = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 1
};
