import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];
const CURTAIN_TRANSITION = {
  duration: 0.34,
  ease: EASE_OUT_EXPO
};

/**
 * Opaque Curtain-Up Reveal Swap (CSS Grid 1/1 stacked, zero edge slivers).
 * - initial={false}: never animates on mount.
 * - New text sits stationary underneath (z-index: 1) on its new bg color.
 * - Old text acts as a solid opaque curtain on top (z-index: 2) carrying its
 *   own bg color, stretched 100% across the grid cell, sliding straight UP
 *   (-115%) to cleanly reveal the new state underneath.
 */
export function TextSwap({
  text,
  bg = 'transparent',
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
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="text-swap-layer"
          style={{
            justifyContent: justify,
            backgroundColor: bg,
            willChange: 'transform'
          }}
          initial={{ y: '0%', zIndex: 1 }}
          animate={{ y: '0%', zIndex: 1 }}
          exit={{ y: '-115%', zIndex: 2 }}
          transition={CURTAIN_TRANSITION}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
}
