import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../tokens/designTokens.js';

/**
 * Dual-layer masked vertical slot roll (Linear / Apple / Framer style).
 * - Enter = ease out, Leave = ease in.
 * - Zero opaque backgroundColor patches (works cleanly during pill color transitions).
 * - initial={false} prevents flash on mount.
 */
export function TextSwap({
  text,
  className = '',
  style,
  align = 'left',
  as = 'span'
}) {
  const Tag = as;
  const justify =
    align === 'center' ? 'center' : align === 'right' ? 'end' : 'start';

  return (
    <Tag
      className={`text-swap ${className}`}
      style={{ justifyItems: justify, ...style }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          className="text-swap-layer"
          style={{ justifySelf: justify, willChange: 'transform' }}
          initial={{ y: '115%' }}
          animate={{ y: '0%', transition: MOTION_ENTER_TRANSITION }}
          exit={{ y: '-115%', transition: MOTION_EXIT_TRANSITION }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
}
