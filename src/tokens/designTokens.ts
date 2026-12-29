/**
 * Tiny Tags — Standalone Single-Source Design Tokens
 * Zero external dependencies. Covers color, typography, space, size, radius,
 * border/rim/glass, time/motion, and Three.js PBR optics in one typed module.
 *
 * Also emits `:root` CSS custom properties via `toCssVariables()` /
 * `injectDesignTokens()` so no duplicate `tokens.css` or `tokens.json` exists.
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

/* =========================================================================
   1. COLOR — surfaces, overlays, accents & monochrome ink ramp
   ========================================================================= */
export const COLOR = {
  surface: {
    1: '#FFFFFF', // Primary light page surface
    2: '#000000', // Primary dark band / ink fill
    3: '#121315', // Curtain footer / deep chrome
    4: '#E7E7E7', // Muted backdrop / modal scrim
    5: '#FF7944', // Hero 3D accent — matches Three.js ACESFilmic (exposure=1.38) output of #FF4D2E
    6: '#F4F4F4', // Secondary neutral pill/field surface
    7: '#161616', // Dark inset container
    8: '#1E1E1E', // Dark pill / elevated control
    9: '#F5F3EF', // Warm editorial paper accent
    10: 'rgba(255, 255, 255, 0.66)', // Translucent light glass surface
    11: 'rgba(0, 0, 0, 0.58)', // Translucent dark glass surface
    12: 'rgba(255, 255, 255, 0.14)', // Subtle light tint on dark
    13: 'rgba(245, 243, 239, 0.35)' // Subtle warm paper tint
  },
  content: {
    1: '#000000', // Primary ink on light (21:1)
    2: '#3D3D3D', // Secondary ink on light (>= 9.6:1 WCAG AAA / APCA Lc >= 90)
    3: '#FFFFFF', // Primary ink on dark (21:1)
    4: '#D4D4D4', // Secondary ink on dark (>= 11.9:1 on #000000)
    5: '#A3A3A3', // Disabled ink on dark (>= 5.9:1 on #1E1E1E)
    6: 'rgba(255, 255, 255, 0.96)', // Crisp light ink on translucent dark
    7: '#F5F3EF', // Warm light ink
    8: 'rgba(245, 243, 239, 0.62)' // Muted warm ink
  }
} as const;

/* =========================================================================
   2. BORDER, RIM LIGHT & GLASS — borderless chrome + diffused inset rims
   ========================================================================= */
export const BORDER = {
  width: 0,
  outerShadow: 'none',
  hairline: {
    light: 'color-mix(in srgb, var(--content-1) 10%, transparent)', // --surface-14
    dark: 'color-mix(in srgb, var(--content-3) 16%, transparent)' // --surface-15
  },
  glass: {
    soft: 'blur(22px) saturate(190%)', // --surface-16
    strong: 'blur(28px) saturate(180%)' // --surface-17
  },
  rim: {
    soft: 'inset 0 1px 4px rgba(255, 255, 255, 0.34), inset 0 0 6px rgba(255, 255, 255, 0.16)', // --surface-19
    medium: 'inset 0 1px 4px rgba(255, 255, 255, 0.32), inset 0 0 5px rgba(255, 255, 255, 0.15)', // --surface-20
    bright: 'inset 0 1px 4px rgba(255, 255, 255, 0.96), inset 0 0 5px rgba(255, 255, 255, 0.65)' // --surface-21
  }
} as const;

/* =========================================================================
   3. SPACE, SIZE & RADIUS — strict 4px scale
   ========================================================================= */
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

export const SIZE_SCALE = {
  1: 12,
  2: 16,
  3: 20,
  4: 24,
  5: 28,
  6: 32,
  7: 36,
  8: 44,
  9: 48,
  10: 60,
  11: 72,
  12: 148,
  13: 168,
  14: 176,
  15: 196,
  16: 240,
  17: 280,
  18: 320,
  19: 360,
  20: 380,
  21: 540,
  22: 680,
  23: 920,
  24: 1280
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

export const RADIUS = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 28,
  7: 999 // Scoped pill controls only
} as const;

/* =========================================================================
   4. TYPOGRAPHY — 1 font (Inter), strictly 3 roles (D, P, L), zero overrides
   ========================================================================= */
export type TextRole = 'D' | 'P' | 'L';

export const TYPE = {
  fontSans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  stackGap: SPACE[3], // Uniform 12px vertical rhythm between all D, P, L stacks
  roles: {
    D: {
      size: 56,
      weight: 600,
      lineHeight: 0.84,
      letterSpacing: '-0.03em',
      textTransform: 'uppercase',
      textBoxTrim: 'trim-both'
    },
    P: {
      size: 16,
      weight: 400,
      lineHeight: 1.5,
      letterSpacing: '-0.01em',
      maxWidth: '44ch'
    },
    L: {
      size: 14,
      weight: 500,
      lineHeight: 1.3,
      letterSpacing: '0.005em'
    }
  }
} as const;

/* =========================================================================
   5. TIME & MOTION — unified 400ms law
   ========================================================================= */
export type CubicBezierTuple = readonly [number, number, number, number];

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

export const TIME = {
  durationMs: MOTION_DURATION_MS,
  durationS: MOTION_DURATION_S,
  durationCss: `${MOTION_DURATION_MS}ms`,
  instantMs: 0,
  enterEase: MOTION_ENTER_EASE,
  exitEase: MOTION_EXIT_EASE,
  enterEaseCss: `cubic-bezier(${MOTION_ENTER_EASE.join(', ')})`,
  exitEaseCss: `cubic-bezier(${MOTION_EXIT_EASE.join(', ')})`,
  enterTransition: MOTION_ENTER_TRANSITION,
  exitTransition: MOTION_EXIT_TRANSITION,
  instant: MOTION_INSTANT,
  spring: MOTION_SPRING,
  textStagger: MOTION_TEXT_STAGGER,
  textLeadDelay: MOTION_TEXT_LEAD_DELAY,
  textBlockStagger: MOTION_TEXT_BLOCK_STAGGER
} as const;

export function resolveTextRole(className = ''): TextRole {
  const tokens = String(className).split(/\s+/);
  if (tokens.includes('D')) return 'D';
  if (tokens.includes('L')) return 'L';
  return 'P';
}

/* =========================================================================
   6. 3D OPTICS (OpenPBR) — single-context WebGL2 material defaults
   ========================================================================= */
export const PBR = {
  toneMapping: 'ACESFilmicToneMapping',
  exposure: 1.38,
  transmissionResolutionScale: 0.5,
  glass: {
    transmission: 0.94,
    ior: 1.52,
    thickness: 1.35,
    dispersion: 0.44,
    iridescence: 0.36,
    clearcoat: 1.0,
    roughness: 0.035,
    transparent: false
  },
  plastic: {
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  },
  metal: {
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 0.45,
    clearcoatRoughness: 0.08
  }
} as const;

/* =========================================================================
   7. UNIFIED TOKENS & CSS CUSTOM PROPERTY EMITTER (ZERO DUPLICATE FILES)
   ========================================================================= */
export const TOKENS = {
  color: COLOR,
  border: BORDER,
  space: SPACE,
  size: SIZE,
  sizeScale: SIZE_SCALE,
  radius: RADIUS,
  type: TYPE,
  time: TIME,
  pbr: PBR
} as const;

export function toCssVariables(): string {
  const lines: string[] = [':root {'];

  for (const [k, v] of Object.entries(COLOR.surface)) {
    lines.push(`  --surface-${k}: ${v};`);
  }
  lines.push(`  --surface-14: ${BORDER.hairline.light};`);
  lines.push(`  --surface-15: ${BORDER.hairline.dark};`);
  lines.push(`  --surface-16: ${BORDER.glass.soft};`);
  lines.push(`  --surface-17: ${BORDER.glass.strong};`);
  lines.push(`  --surface-19: ${BORDER.rim.soft};`);
  lines.push(`  --surface-20: ${BORDER.rim.medium};`);
  lines.push(`  --surface-21: ${BORDER.rim.bright};`);

  for (const [k, v] of Object.entries(COLOR.content)) {
    lines.push(`  --content-${k}: ${v};`);
  }
  for (const [k, v] of Object.entries(SPACE)) {
    lines.push(`  --space-${k}: ${v}px;`);
  }
  lines.push('  --type-stack-gap: var(--space-3);');

  for (const [k, v] of Object.entries(SIZE_SCALE)) {
    lines.push(`  --size-${k}: ${v}px;`);
  }
  for (const [k, v] of Object.entries(RADIUS)) {
    lines.push(`  --radius-${k}: ${v}px;`);
  }

  lines.push(`  --motion-duration: ${TIME.durationCss};`);
  lines.push(`  --motion-ease-enter: ${TIME.enterEaseCss};`);
  lines.push(`  --motion-ease-exit: ${TIME.exitEaseCss};`);
  lines.push('  --motion-ease: var(--motion-ease-enter);');
  lines.push(`  --font-sans: ${TYPE.fontSans};`);
  lines.push('}');

  return `${lines.join('\n')}\n`;
}

const STYLE_ELEMENT_ID = 'design-tokens';

export function injectDesignTokens(doc: Document | undefined = typeof document !== 'undefined' ? document : undefined): HTMLStyleElement | null {
  if (!doc || !doc.head) return null;
  let styleEl = doc.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  const css = toCssVariables();
  if (!styleEl) {
    styleEl = doc.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    styleEl.textContent = css;
    doc.head.prepend(styleEl);
  } else if (styleEl.textContent !== css) {
    styleEl.textContent = css;
  }
  return styleEl;
}
