import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import { MOTION_TRANSITION } from '../tokens/designTokens.js';

const SWAP_TRANSITION = MOTION_TRANSITION;

/**
 * Dual-layer masked vertical slot roll (Linear / Apple / Framer style).
 * - Zero opaque backgroundColor patches (works cleanly during pill color transitions).
 * - Outgoing text rolls UP (-105%) and fades out while incoming text rolls UP (+105% -> 0%).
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
          animate={{ y: '0%' }}
          exit={{ y: '-115%' }}
          transition={SWAP_TRANSITION}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
}
