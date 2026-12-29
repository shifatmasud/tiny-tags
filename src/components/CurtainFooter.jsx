import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION,
  MOTION_SPRING,
  MOTION_INSTANT
} from '../tokens/designTokens.js';
import { Logo3D } from './Logo3D.jsx';
import { DomRefractSurface } from './DomRefractSurface.jsx';

/**
 * Fixed curtain-reveal dark footer with strictly 0 corner rounding.
 * Reuses the ported cost-of-design <Logo3D /> primitive directly.
 */
export function CurtainFooter({
  title = 'Tiny Tags',
  author = 'Shifat Masud',
  href = 'https://shifatmasud-framer.vercel.app/',
  date = 'December 2026'
}) {
  const prefersReduced = useReducedMotion();
  const footerRef = useRef(null);
  const tapTimerRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);

  // Sync --footer-h for curtain reveal margin
  useEffect(() => {
    const el = footerRef.current;
    if (!el) return undefined;
    const sync = () => {
      document.documentElement.style.setProperty('--footer-h', `${el.offsetHeight}px`);
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', sync);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const ulActive = hovered || focused || tapped;
  const tapTransition = prefersReduced ? MOTION_INSTANT : MOTION_SPRING;
  const ulTransition = prefersReduced
    ? MOTION_INSTANT
    : ulActive
      ? MOTION_ENTER_TRANSITION
      : MOTION_EXIT_TRANSITION;

  return (
    <footer ref={footerRef} className="site-footer P">
      <DomRefractSurface className="footer-refract">
      <div className="container foot-wrap">
        <Logo3D
          className="foot-mark"
          href={href}
          ariaLabel={`${author}, portfolio`}
        />
        <span>
          {title}. An idea by{' '}
          <motion.a
            className="foot-name"
            href={href}
            aria-label={`${author}, portfolio`}
            draggable="false"
            whileTap={{ opacity: 0.7 }}
            transition={tapTransition}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse') return;
              if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
              setTapped(true);
              tapTimerRef.current = window.setTimeout(() => setTapped(false), 1000);
            }}
          >
            {author}
            <motion.span
              className="foot-name-ul-active"
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: ulActive ? 1 : 0 }}
              transition={ulTransition}
            />
          </motion.a>
        </span>
        <span className="dim">{date}</span>
      </div>
      </DomRefractSurface>
    </footer>
  );
}
