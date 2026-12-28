import React, { useLayoutEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION,
  MOTION_INSTANT
} from '../tokens/designTokens.js';

/**
 * Tokenized zero-jumpcut odometer reel engine:
 * - Each digit is an independent vertical reel of 21 cells:
 *     [0]      = blank (&nbsp;) for leading/entering/exiting digits
 *     [1..10]  = 0..9 (bank 0)
 *     [11..20] = 0..9 (bank 1)
 * - Crossing 9 -> 10 or 10 -> 9 steps 1 cell across banks instead of whipping 9 cells backward,
 *   and newly added / removed place-value reels smoothly expand/collapse width & roll from blank.
 * - Strictly uses design system motion tokens (MOTION_ENTER_TRANSITION / MOTION_EXIT_TRANSITION / MOTION_INSTANT).
 */
const CELLS = 21;
const STRIP_DIGITS = [
  '\u00A0',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'
];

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

  const prevValRef = useRef(safeVal);
  const placeCellRef = useRef(new Map());

  const raw = String(safeVal);
  const len = Math.max(minDigits, raw.length);
  const padded = padZero ? raw.padStart(len, '0') : raw.padStart(len, ' ');
  const delta = safeVal - prevValRef.current;

  const nextCells = new Map();
  const reels = [...padded].map((c, idx) => {
    const place = len - 1 - idx;
    let cell = 0;
    if (!padZero && c === ' ' && idx < len - 1) {
      cell = 0;
    } else {
      const digit = Number(c) || 0;
      const prevCell = placeCellRef.current.get(place);
      if (prevCell === undefined || prevCell === 0) {
        cell = 1 + digit;
      } else {
        const prevBank = prevCell >= 11 ? 11 : 1;
        const prevDigit = prevCell - prevBank;
        if (digit === prevDigit) {
          cell = prevCell;
        } else if (delta > 0 && digit < prevDigit && prevBank === 1) {
          cell = 11 + digit;
        } else if (delta < 0 && digit > prevDigit && prevBank === 11) {
          cell = 1 + digit;
        } else {
          cell = prevBank + digit;
        }
      }
    }
    nextCells.set(place, cell);
    return { place, cell };
  });

  useLayoutEffect(() => {
    prevValRef.current = safeVal;
    placeCellRef.current = nextCells;
  });

  const enterTransition = prefersReduced ? MOTION_INSTANT : MOTION_ENTER_TRANSITION;
  const exitTransition = prefersReduced ? MOTION_INSTANT : MOTION_EXIT_TRANSITION;
  const text = padZero ? padded : raw;

  return (
    <span className={`odo-wrap${className ? ` ${className}` : ''}`}>
      <span className="sr-only">{text}</span>
      <span className="odo" aria-hidden="true">
        <AnimatePresence initial={animateOnMount && !prefersReduced}>
          {reels.map(({ place, cell }) => {
            const targetY = posForIndex(cell);
            return (
              <motion.span
                key={place}
                className="reel"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 'auto', opacity: 1, transition: enterTransition }}
                exit={{ width: 0, opacity: 0, transition: exitTransition }}
              >
                <span className="sz">0</span>
                <span className="win">
                  <motion.span
                    className="strip"
                    initial={{ y: posForIndex(0) }}
                    animate={{ y: targetY, transition: enterTransition }}
                    exit={{ y: posForIndex(0), transition: exitTransition }}
                  >
                    {STRIP_DIGITS.map((d, ci) => (
                      <i key={ci}>{d}</i>
                    ))}
                  </motion.span>
                </span>
              </motion.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}
