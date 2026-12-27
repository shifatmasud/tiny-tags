import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];
const SWAP_TRANSITION = {
  duration: 0.28,
  ease: EASE_OUT_EXPO
};

/**
 * Dual-layer masked vertical slot swap (Linear / Apple / Framer style).
 * - initial={false}: never animates on mount.
 * - Old text slides cleanly UP (-130%) and fades out.
 * - New text slides cleanly UP (+130% -> 0%) into the exact same grid cell.
 * - Zero opaque backgroundColor patches, zero unequal-width edge bleed.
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
          style={{ justifySelf: justify, willChange: 'transform, opacity' }}
          initial={{ y: '130%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-130%', opacity: 0 }}
          transition={SWAP_TRANSITION}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
}
