import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

import { MOTION_ENTER_TRANSITION } from '../tokens/designTokens.js';

const DEFAULT_TRANSITION = MOTION_ENTER_TRANSITION;

/**
 * SmoothHeight — Animates real document-flow height whenever nested content grows or shrinks,
 * so every top-level section below glides smoothly with zero jump-cut and zero CSS scaleY distortion.
 * Layout morph defaults to ease-out (MOTION_ENTER_TRANSITION).
 */
export function SmoothHeight({
  children,
  className = '',
  innerClassName = '',
  transition = DEFAULT_TRANSITION,
  onResizeFrame,
  overflow = 'hidden'
}) {
  const innerRef = useRef(null);
  const [height, setHeight] = useState(null);
  const hasMeasuredRef = useRef(false);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;

    const measure = () => {
      const next = Math.ceil(el.getBoundingClientRect().height);
      setHeight((prev) => (prev === next ? prev : next));
      hasMeasuredRef.current = true;
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      className={className}
      style={{ overflow }}
      initial={false}
      animate={height !== null ? { height } : undefined}
      transition={hasMeasuredRef.current ? transition : { duration: 0 }}
      onUpdate={onResizeFrame}
      onAnimationComplete={onResizeFrame}
    >
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </motion.div>
  );
}
