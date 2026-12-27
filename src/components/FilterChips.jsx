import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * FilterChips v27:
 * - Only the "from" chip and "to" chip ever show the black active pill.
 * - Zero sweeping clip-path or sliding layoutId crossing intermediate chips.
 * - Gentle, calm, smooth ease [0.22, 1, 0.36, 1] (0.38s) for both fill and text color.
 */

const ACTIVE_EASE = [0.22, 1, 0.36, 1];
const HOVER_SPRING = { type: 'spring', stiffness: 420, damping: 36, mass: 0.7 };
const TAP_SPRING = { type: 'spring', stiffness: 500, damping: 34 };

export function FilterChips({ groups, activeGroup, onSelect }) {
  const [hoveredId, setHoveredId] = useState(null);

  return (
    <div
      className="filter-track-wrap"
      onMouseLeave={() => setHoveredId(null)}
    >
      <div className="filter-track" role="group" aria-label="Tag groups">
        {groups.map((g) => {
          const active = activeGroup === g.id;
          const isHovered = hoveredId === g.id && !active;
          return (
            <motion.button
              key={g.id}
              type="button"
              className={`filter-pill L${active ? ' is-active' : ''}`}
              aria-pressed={active}
              whileTap={{ scale: 0.97 }}
              transition={TAP_SPRING}
              onMouseEnter={() => setHoveredId(g.id)}
              onFocus={() => setHoveredId(g.id)}
              onBlur={() => setHoveredId(null)}
              onClick={() => onSelect(g.id)}
            >
              {isHovered && (
                <motion.span
                  layoutId="filterHoverBg"
                  className="filter-pill-hover"
                  transition={HOVER_SPRING}
                />
              )}
              <AnimatePresence initial={false}>
                {active && (
                  <motion.span
                    key="active-bg"
                    className="filter-pill-active-bg"
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.38, ease: ACTIVE_EASE }}
                  />
                )}
              </AnimatePresence>
              <span className="filter-pill-label">
                {g.label} · {g.count}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
