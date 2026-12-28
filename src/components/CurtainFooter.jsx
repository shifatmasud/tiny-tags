import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_ENTER_TRANSITION, MOTION_EXIT_TRANSITION, MOTION_SPRING } from '../tokens/designTokens.js';

/**
 * Fixed curtain-reveal dark footer with strictly 0 corner rounding.
 * All link underline and tap animations run via Framer Motion (400ms unified duration).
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
  const tapTransition = prefersReduced ? { duration: 0 } : MOTION_SPRING;
  const ulTransition = prefersReduced ? { duration: 0 } : (ulActive ? MOTION_ENTER_TRANSITION : MOTION_EXIT_TRANSITION);

  return (
    <footer ref={footerRef} className="site-footer P">
      <div className="container foot-wrap">
        <a
          className="foot-mark"
          href={href}
          aria-label={`${author}, portfolio`}
          draggable="false"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="-2 -2 204 204"
            aria-hidden="true"
          >
            <path
              fill="var(--content-7)"
              d="M115.66 1.82L166.95 1.82A14 14 0 0 1 176.85 25.72L111.29 91.28A36 36 0 0 1 85.84 101.82L34.55 101.82A14 14 0 0 1 24.65 77.92L90.21 12.36A36 36 0 0 1 115.66 1.82ZM114.16 98.18L165.45 98.18A14 14 0 0 1 175.35 122.08L109.79 187.64A36 36 0 0 1 84.34 198.18L33.05 198.18A14 14 0 0 1 23.15 174.28L88.71 108.72A36 36 0 0 1 114.16 98.18Z"
            />
          </svg>
        </a>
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
    </footer>
  );
}
