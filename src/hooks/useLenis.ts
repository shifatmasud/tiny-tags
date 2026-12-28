import { useCallback, useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import Lenis from 'lenis';
import { MOTION_DURATION_S } from '../tokens/designTokens.js';
import { setUnifiedLenis } from '../components/ThreeStage.jsx';

export function useLenis(modalOpen: boolean) {
  const lenisRef = useRef<Lenis | null>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) return undefined;

    const lenis = new Lenis({
      duration: MOTION_DURATION_S,
      smoothWheel: true,
      touchMultiplier: 1.0
    });
    lenisRef.current = lenis;
    setUnifiedLenis(lenis);

    return () => {
      setUnifiedLenis(null);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [prefersReduced]);

  useEffect(() => {
    document.body.dataset.modalOpen = modalOpen ? 'true' : 'false';
    if (lenisRef.current) {
      if (modalOpen) lenisRef.current.stop();
      else lenisRef.current.start();
    }
  }, [modalOpen]);

  const syncScrollBounds = useCallback(() => {
    lenisRef.current?.resize();
  }, []);

  return { syncScrollBounds };
}
