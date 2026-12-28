import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION,
  MOTION_INSTANT
} from '../tokens/designTokens.js';

/**
 * SmoothHeight — Animates real document-flow height whenever nested content grows or shrinks,
 * so every parent and sibling section above/below glides smoothly with zero jumpcut and zero
 * FLIP-vs-height jitter.
 * - Growing layout morph uses ease-out (MOTION_ENTER_TRANSITION).
 * - Shrinking layout morph uses ease-in (MOTION_EXIT_TRANSITION).
 * - Pass `measureKey` to measure synchronously in useLayoutEffect before paint (no 1-frame snap).
 */
export function SmoothHeight({
  children,
  measureKey,
  className = '',
  innerClassName = '',
  enterTransition = MOTION_ENTER_TRANSITION,
  exitTransition = MOTION_EXIT_TRANSITION,
  onResizeFrame,
  overflow = 'hidden'
}) {
  const innerRef = useRef(null);
  const [height, setHeight] = useState(null);
  const prevHeightRef = useRef(null);
  const hasMeasuredRef = useRef(false);
  const [shrinking, setShrinking] = useState(false);

  const measure = () => {
    const el = innerRef.current;
    if (!el) return;
    const next = Math.ceil(el.getBoundingClientRect().height);
    if (prevHeightRef.current !== null && next !== prevHeightRef.current) {
      setShrinking(next < prevHeightRef.current);
    }
    prevHeightRef.current = next;
    hasMeasuredRef.current = true;
    setHeight((prev) => (prev === next ? prev : next));
  };

  useLayoutEffect(() => {
    measure();
  }, [measureKey]);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeTransition = !hasMeasuredRef.current
    ? MOTION_INSTANT
    : shrinking
      ? exitTransition
      : enterTransition;

  return (
    <motion.div
      className={className}
      style={{ overflow }}
      initial={false}
      animate={height !== null ? { height } : undefined}
      transition={activeTransition}
      onUpdate={onResizeFrame}
      onAnimationComplete={onResizeFrame}
    >
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </motion.div>
  );
}
