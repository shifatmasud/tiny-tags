import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];
const SWAP_TRANSITION = {
  duration: 0.26,
  ease: EASE_OUT_EXPO
};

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
          style={{ justifySelf: justify, willChange: 'transform, opacity' }}
          initial={{ y: '105%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-105%', opacity: 0 }}
          transition={SWAP_TRANSITION}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
}
