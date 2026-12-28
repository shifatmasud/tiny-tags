/**
 * Tiny Tags — Unified 4px Space/Size Scale & 400ms Motion Tokens
 * Mirrors CSS custom properties in src/styles.css (:root).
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
export const MOTION_EASE = [0.22, 1, 0.36, 1];

export const MOTION_TRANSITION = {
  duration: MOTION_DURATION_S,
  ease: MOTION_EASE
};
