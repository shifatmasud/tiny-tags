import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

/**
 * SOTA OSS Filter Chips (Emil Kowalski clip-path segmented pill + Linear/Motion hover glide):
 * 1. Dual-layer `clip-path: inset(Tpx Rpx Bpx Lpx round 999px)` active overlay:
 *    as the black pill sweeps across chips, underlying text inverts pixel-by-pixel from
 *    dark ink to pure white with zero contrast flash or z-index seam.
 * 2. Shared-layout hover ghost pill (`layoutId="filterHoverBg"`) glides smoothly under
 *    inactive chips on pointer hover.
 * 3. Asymmetric tactile press scale (`whileTap={{ scale: 0.96 }}`).
 * 4. Multi-row safe: measures all 4 insets + updates via ResizeObserver.
 */

const HOVER_SPRING = { type: 'spring', stiffness: 480, damping: 36, mass: 0.7 };
const TAP_SPRING = { type: 'spring', stiffness: 540, damping: 30 };

export function FilterChips({ groups, activeGroup, onSelect }) {
  const wrapRef = useRef(null);
  const btnRefs = useRef(new Map());
  const [hoveredId, setHoveredId] = useState(null);
  const [clipPath, setClipPath] = useState('inset(0px 100% 0px 0px round 999px)');
  const [ready, setReady] = useState(false);

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    const activeBtn = btnRefs.current.get(activeGroup);
    if (!wrap || !activeBtn) return;

    const wW = wrap.offsetWidth;
    const wH = wrap.offsetHeight;
    if (!wW || !wH) return;

    const left = activeBtn.offsetLeft;
    const top = activeBtn.offsetTop;
    const right = Math.max(0, wW - (left + activeBtn.offsetWidth));
    const bottom = Math.max(0, wH - (top + activeBtn.offsetHeight));

    setClipPath(`inset(${top}px ${right}px ${bottom}px ${left}px round 999px)`);
    setReady(true);
  }, [activeGroup]);

  useLayoutEffect(() => {
    measure();
  }, [measure, groups]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => measure());
    }
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div
      ref={wrapRef}
      className="filter-track-wrap"
      onMouseLeave={() => setHoveredId(null)}
    >
      {/* Interactive base layer (neutral surface chips + gliding hover pill) */}
      <div className="filter-track" role="group" aria-label="Tag groups">
        {groups.map((g) => {
          const active = activeGroup === g.id;
          const isHovered = hoveredId === g.id && !active;
          return (
            <motion.button
              key={g.id}
              ref={(node) => {
                if (node) btnRefs.current.set(g.id, node);
                else btnRefs.current.delete(g.id);
              }}
              type="button"
              className="filter-pill t-label"
              aria-pressed={active}
              whileTap={{ scale: 0.96 }}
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
              <span className="filter-pill-label">
                {g.label} · {g.count}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Emil Kowalski clip-path active layer: black pill + pure white ink, pixel-aligned */}
      <div
        className={`filter-track filter-track-overlay${ready ? ' is-ready' : ''}`}
        aria-hidden="true"
        style={{ clipPath }}
      >
        {groups.map((g) => (
          <span key={g.id} className="filter-pill filter-pill-active-clone t-label">
            <span className="filter-pill-label">
              {g.label} · {g.count}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
