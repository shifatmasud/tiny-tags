import { useEffect, useState, type RefObject } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { InkButton } from '../../components/InkButton.jsx';
import { Odometer } from '../../components/Odometer.jsx';
import { IconBag, TinyTagsMark } from '../../components/Icons.jsx';
import {
  SPACE,
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../../tokens/designTokens.js';

const HEADER_VARIANTS = {
  hero: {
    y: 0,
    borderRadius: 0,
    boxShadow:
      'inset 0 1px 4px rgba(255, 255, 255, 0), inset 0 0 6px rgba(255, 255, 255, 0), inset 0 -1px 4px rgba(220, 224, 236, 0)'
  },
  pill: {
    y: SPACE[3],
    borderRadius: 30,
    boxShadow:
      'inset 0 1px 4px rgba(255, 255, 255, 0.92), inset 0 0 6px rgba(255, 255, 255, 0.55), inset 0 -1px 4px rgba(220, 224, 236, 0.34)'
  }
};

const WORDMARK_VARIANTS = {
  hero: { x: -1.5 },
  pill: { x: 0 }
};

export interface SiteHeaderProps {
  heroShowcaseRef: RefObject<HTMLDivElement | null>;
  selectedCount: number;
}

export function SiteHeader({ heroShowcaseRef, selectedCount }: SiteHeaderProps) {
  const [headerPillMode, setHeaderPillMode] = useState(false);
  const { scrollY } = useScroll();

  useEffect(() => {
    const syncHeaderMode = () => {
      const el = heroShowcaseRef.current;
      if (!el) return;
      const next = el.getBoundingClientRect().top <= 72;
      setHeaderPillMode((prev) => (prev === next ? prev : next));
    };
    syncHeaderMode();
    window.addEventListener('resize', syncHeaderMode, { passive: true });
    return () => window.removeEventListener('resize', syncHeaderMode);
  }, [heroShowcaseRef]);

  useMotionValueEvent(scrollY, 'change', () => {
    const el = heroShowcaseRef.current;
    if (!el) return;
    const next = el.getBoundingClientRect().top <= 72;
    setHeaderPillMode((prev) => (prev === next ? prev : next));
  });

  const headerTransition = headerPillMode ? MOTION_ENTER_TRANSITION : MOTION_EXIT_TRANSITION;

  return (
    <header className="site-header">
      <motion.div
        layout
        variants={HEADER_VARIANTS}
        initial={false}
        animate={headerPillMode ? 'pill' : 'hero'}
        transition={headerTransition}
        data-variant={headerPillMode ? 'pill' : 'hero'}
        className="header-pill"
      >
        <motion.a
          layout="position"
          variants={WORDMARK_VARIANTS}
          transition={headerTransition}
          href="#top"
          className="wordmark L"
        >
          <TinyTagsMark size={18} />
          <span>Tiny Tags</span>
        </motion.a>
        <motion.nav
          layout="position"
          transition={headerTransition}
          className="header-nav"
          aria-label="Primary"
        >
          <InkButton
            as="a"
            href="#bag"
            sm
            aria-label={`Shopping bag, ${selectedCount} tags selected`}
          >
            <IconBag size={15} />
            <Odometer value={selectedCount} />
          </InkButton>
        </motion.nav>
      </motion.div>
    </header>
  );
}
