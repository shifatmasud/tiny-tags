import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Ported 1:1 from shifatmasud/cost-of-design odometer reel engine.
 * Each digit is an independent vertical reel of 21 cells:
 *   [0]     = blank (&nbsp;) for leading zeros rolling to blank
 *   [1..10] = 0..9
 *   [11..20]= 0..9
 * Driven by Framer Motion spring(260, 26) — exact feel from cost-of-design.
 */
const CELLS = 21;
const STRIP_DIGITS = [
  '\u00A0',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'
];
import { MOTION_TRANSITION } from '../tokens/designTokens.js';

const REEL_SPRING = MOTION_TRANSITION;

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function posForIndex(k) {
  return `${(-k * 100 / CELLS).toFixed(4)}%`;
}

export function Odometer({
  value,
  minDigits = 1,
  padZero = false,
  className = '',
  animateOnMount = false
}) {
  const prefersReduced = useReducedMotion();
  const safeVal = Math.round(clamp(Number(value) || 0, 0, 999));

  const { text, indices } = useMemo(() => {
    const raw = String(safeVal);
    const len = Math.max(minDigits, raw.length);
    const padded = padZero ? raw.padStart(len, '0') : raw.padStart(len, ' ');
    const ks = [...padded].map((c, i) => {
      if (!padZero && c === ' ' && i < padded.length - 1) return 0;
      return 11 + (Number(c) || 0);
    });
    return {
      text: padZero ? padded : raw,
      indices: ks
    };
  }, [safeVal, minDigits, padZero]);

  return (
    <span className={`odo-wrap${className ? ` ${className}` : ''}`}>
      <span className="sr-only">{text}</span>
      <span className="odo" aria-hidden="true">
        {indices.map((k, idx) => {
          // Key by place value from the right so existing digits keep their reel
          // when crossing 9 -> 10 or 10 -> 9.
          const place = indices.length - 1 - idx;
          const targetY = posForIndex(k);
          const initialY = animateOnMount && !prefersReduced ? posForIndex(0) : false;
          return (
            <span key={place} className="reel">
              <span className="sz">0</span>
              <span className="win">
                <motion.span
                  className="strip"
                  initial={initialY ? { y: initialY } : false}
                  animate={{ y: targetY }}
                  transition={prefersReduced ? { duration: 0 } : REEL_SPRING}
                >
                  {STRIP_DIGITS.map((d, ci) => (
                    <i key={ci}>{d}</i>
                  ))}
                </motion.span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
