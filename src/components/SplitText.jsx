import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, motion } from 'framer-motion';
import {
  MOTION_DURATION_S,
  MOTION_ENTER_EASE,
  MOTION_EXIT_EASE,
  MOTION_TEXT_STAGGER,
  MOTION_TEXT_LEAD_DELAY,
  resolveTextRole
} from '../tokens/designTokens.js';

/**
 * 100% Framer Motion masked word/line reveal (zero CSS keyframes, zero raw WAAPI):
 * - Uses Framer Motion's `animate()` on `y` (`transform` only) -> GPU compositor accelerated.
 * - Unified 400ms (`MOTION_DURATION_S`) everywhere.
 * - Strictly 1 canonical stagger token per typography role (`MOTION_TEXT_STAGGER.D / P / L`):
 *   - All D identical (word-by-word)
 *   - All P identical (line-by-line)
 *   - All L identical (line-by-line)
 *   - Exit is the exact mirror of Enter except ease-in (`MOTION_EXIT_EASE`).
 * - Hero intro gate: heavy work (12 catalog WebGL2 scenes) waits for `whenIntroDone()`
 *   so the hero entrance never stutters or jump-cuts.
 * - Real 97% cubic-bezier landing point (`EASE97`) chains subtitle right as the headline settles.
 */

const EASE_TUPLE = MOTION_ENTER_EASE;

function makeBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t;
  const Y = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (X(m) < x) lo = m;
      else hi = m;
    }
    return Y((lo + hi) / 2);
  };
}

function at97(fn) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (fn(m) < 0.97) lo = m;
    else hi = m;
  }
  return hi;
}

const EASE97 = at97(makeBezier(...EASE_TUPLE));

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const activeWordAnims = new WeakMap();

function stopWordAnim(el) {
  const prev = activeWordAnims.get(el);
  if (prev) {
    prev.cancelled = true;
    prev.controls?.stop?.();
    if (prev.timer) window.clearTimeout(prev.timer);
    activeWordAnims.delete(el);
  }
}

function computeWordDelays(words, role, baseDelay = 0) {
  const cfg = MOTION_TEXT_STAGGER[role] || MOTION_TEXT_STAGGER.P;
  if (cfg.mode === 'word') {
    return words.map((_, i) => baseDelay + i * cfg.stagger);
  }
  let line = -1;
  let top = null;
  return words.map((w) => {
    const t = w.parentElement.offsetTop;
    if (top === null || Math.abs(t - top) > 4) {
      line += 1;
      top = t;
    }
    return baseDelay + line * cfg.stagger;
  });
}

// Framer Motion transform slide in (up from bottom), resolving at 97% of real timeline
export function slideWord(el, delaySec, durSec = MOTION_DURATION_S) {
  return new Promise((resolve) => {
    if (!el) return resolve();
    stopWordAnim(el);
    if (prefersReduced()) {
      el.style.transform = 'none';
      return resolve();
    }
    const entry = { cancelled: false, controls: null, timer: null };
    let settled = false;
    const land = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    el.style.transform = 'translateY(125%)';
    const controls = animate(
      el,
      { y: ['125%', '0%'] },
      {
        duration: durSec,
        delay: delaySec,
        ease: EASE_TUPLE
      }
    );
    entry.controls = controls;
    const ms = Math.max(0, (delaySec + durSec * EASE97) * 1000);
    entry.timer = window.setTimeout(land, ms);
    activeWordAnims.set(el, entry);
    controls.then(
      () => {
        if (entry.cancelled) {
          land();
          return;
        }
        el.style.transform = 'none';
        if (activeWordAnims.get(el) === entry) activeWordAnims.delete(el);
        land();
      },
      () => {
        if (!entry.cancelled) {
          el.style.transform = 'none';
          if (activeWordAnims.get(el) === entry) activeWordAnims.delete(el);
        }
        land();
      }
    );
  });
}

// Framer Motion transform slide out (up to top), exact mirror of slideWord except ease-in
export function slideWordOut(el, delaySec, durSec = MOTION_DURATION_S) {
  return new Promise((resolve) => {
    if (!el) return resolve();
    const wasInFlight = activeWordAnims.has(el);
    stopWordAnim(el);
    if (prefersReduced()) {
      el.style.transform = 'translateY(-125%)';
      return resolve();
    }
    const entry = { cancelled: false, controls: null, timer: null };
    let settled = false;
    const land = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const currentTransform = wasInFlight ? window.getComputedStyle(el).transform : 'none';
    const hasMatrix = currentTransform && currentTransform !== 'none';
    const keyframes = wasInFlight && hasMatrix ? { y: '-125%' } : { y: ['0%', '-125%'] };
    const controls = animate(el, keyframes, {
      duration: durSec,
      delay: delaySec,
      ease: MOTION_EXIT_EASE
    });
    entry.controls = controls;
    const ms = Math.max(0, (delaySec + durSec) * 1000 + 40);
    entry.timer = window.setTimeout(land, ms);
    activeWordAnims.set(el, entry);
    controls.then(
      () => {
        if (entry.timer) window.clearTimeout(entry.timer);
        if (entry.cancelled) {
          land();
          return;
        }
        el.style.transform = 'translateY(-125%)';
        if (activeWordAnims.get(el) === entry) activeWordAnims.delete(el);
        land();
      },
      () => {
        if (entry.timer) window.clearTimeout(entry.timer);
        if (!entry.cancelled) {
          el.style.transform = 'translateY(-125%)';
          if (activeWordAnims.get(el) === entry) activeWordAnims.delete(el);
        }
        land();
      }
    );
  });
}

// --- Shared Hero Intro & 3D Gate ---
let hero3dResolved = false;
let resolveHero3d;
const hero3dPromise = new Promise((r) => {
  resolveHero3d = r;
});

let introDoneResolved = false;
let resolveIntroDone;
const introDonePromise = new Promise((r) => {
  resolveIntroDone = r;
});

if (typeof window !== 'undefined') {
  if (prefersReduced()) {
    hero3dResolved = true;
    introDoneResolved = true;
    resolveHero3d();
    resolveIntroDone();
  } else {
    window.setTimeout(() => notifyHero3dReady(), 1200);
    window.setTimeout(() => openIntroGate(), 3600);
  }
}

export function notifyHero3dReady() {
  if (!hero3dResolved) {
    hero3dResolved = true;
    resolveHero3d();
  }
}

export function openIntroGate() {
  if (!introDoneResolved) {
    introDoneResolved = true;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('intro-run');
    }
    resolveIntroDone();
  }
}

export function whenIntroDone() {
  return introDonePromise;
}

export function whenHeroStartReady() {
  const fontsReady =
    typeof document !== 'undefined' && document.fonts
      ? Promise.race([
          document.fonts.ready,
          new Promise((r) => window.setTimeout(r, 1200))
        ])
      : Promise.resolve();
  return Promise.all([fontsReady, hero3dPromise]);
}

function renderWords(text) {
  const tokens = text.split(/(\s+)/);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (/^\s+$/.test(tok)) return tok;
    return (
      <span className="m" key={i}>
        <span className="mi">{tok}</span>
      </span>
    );
  });
}

/**
 * HeroHeadline (D) + HeroSubtitle (P) orchestrator (100% tokenized D/P stagger & 400ms ease-out).
 */
export function HeroSplitSequence({ lines, subtitle }) {
  const titleRef = useRef(null);
  const subRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (typeof document !== 'undefined' && !prefersReduced()) {
      document.documentElement.classList.add('intro-run');
    }

    whenHeroStartReady().then(() => {
      if (cancelled) return;
      const titleWords = titleRef.current
        ? [...titleRef.current.querySelectorAll('.m > .mi')]
        : [];
      const subWords = subRef.current
        ? [...subRef.current.querySelectorAll('.m > .mi')]
        : [];

      if (prefersReduced()) {
        [...titleWords, ...subWords].forEach((w) => {
          w.style.transform = 'none';
        });
        openIntroGate();
        return;
      }

      const titleDelays = computeWordDelays(titleWords, 'D', MOTION_TEXT_LEAD_DELAY);
      const titlePromises = titleWords.map((w, i) =>
        slideWord(w, titleDelays[i], MOTION_DURATION_S)
      );

      Promise.all(titlePromises).then(() => {
        if (cancelled) return;
        const subDelays = computeWordDelays(subWords, 'P', MOTION_TEXT_LEAD_DELAY);
        const subPromises = subWords.map((w, i) =>
          slideWord(w, subDelays[i], MOTION_DURATION_S)
        );
        Promise.all(subPromises).then(() => {
          openIntroGate();
        });
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <h1 id="hero-heading" className="D" ref={titleRef}>
        {lines.map((lineText, idx) => (
          <span className="hero-line" key={idx}>
            {renderWords(lineText)}
          </span>
        ))}
      </h1>
      <p className="P hero-sub" ref={subRef}>
        {renderWords(subtitle)}
      </p>
    </>
  );
}

/**
 * Masked word/line reveal with optional immediate trigger & leave animation.
 * Strictly derives stagger from typography role (D / P / L) via MOTION_TEXT_STAGGER.
 * Exit mirrors Enter identically except ease-in (MOTION_EXIT_EASE).
 */
export function ScrollSplitText({
  as: Tag = 'p',
  text,
  className = '',
  style,
  id,
  delay = 0,
  exitDelay = 0,
  immediate = false,
  leaving = false,
  onLeaveComplete
}) {
  const ref = useRef(null);
  const onLeaveRef = useRef(onLeaveComplete);
  onLeaveRef.current = onLeaveComplete;
  const role = resolveTextRole(className);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const words = [...el.querySelectorAll('.m > .mi')];
    if (!words.length) return undefined;

    if (prefersReduced() || (!immediate && typeof IntersectionObserver === 'undefined')) {
      words.forEach((w) => {
        w.style.transform = 'none';
      });
      return undefined;
    }

    let triggered = false;
    const run = () => {
      if (triggered) return;
      triggered = true;
      const delays = computeWordDelays(words, role, delay);
      words.forEach((w, i) => {
        slideWord(w, delays[i], MOTION_DURATION_S);
      });
    };

    if (immediate) {
      run();
      return () => {
        words.forEach((w) => stopWordAnim(w));
      };
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          run();
        }
      },
      { rootMargin: '0px 0px -6% 0px' }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      words.forEach((w) => stopWordAnim(w));
    };
  }, [text, delay, immediate, role]);

  useEffect(() => {
    if (!leaving) return undefined;
    const el = ref.current;
    if (!el) {
      onLeaveRef.current?.();
      return undefined;
    }
    const words = [...el.querySelectorAll('.m > .mi')];
    if (!words.length) {
      onLeaveRef.current?.();
      return undefined;
    }

    if (prefersReduced()) {
      words.forEach((w) => {
        w.style.transform = 'translateY(-125%)';
      });
      onLeaveRef.current?.();
      return undefined;
    }

    let cancelled = false;
    const delays = computeWordDelays(words, role, exitDelay);
    const promises = words.map((w, i) =>
      slideWordOut(w, delays[i], MOTION_DURATION_S)
    );
    Promise.all(promises).then(() => {
      if (!cancelled) onLeaveRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, [leaving, exitDelay, role]);

  return (
    <Tag id={id} ref={ref} className={className} style={style}>
      {renderWords(text)}
    </Tag>
  );
}

/**
 * Declarative Framer Motion masked word/line reveal (zero WeakMap, zero imperative DOM writes).
 * Strictly derives stagger mode & interval from typography role (D / P / L) via MOTION_TEXT_STAGGER.
 * Inside <AnimatePresence>, enter slides 125% -> 0% (ease-out) and exit mirrors 0% -> -125% (ease-in).
 */
export function MotionSplitText({
  as: Tag = 'p',
  text,
  className = '',
  style,
  id,
  delay = 0,
  exitDelay = 0
}) {
  const ref = useRef(null);
  const role = resolveTextRole(className);
  const { mode, stagger } = MOTION_TEXT_STAGGER[role] || MOTION_TEXT_STAGGER.P;
  const tokens = useMemo(() => String(text ?? '').split(/(\s+)/), [text]);
  const [lineByIndex, setLineByIndex] = useState({});

  useLayoutEffect(() => {
    if (mode === 'word') return;
    const el = ref.current;
    if (!el) return;
    const nodes = [...el.querySelectorAll('.m')];
    if (!nodes.length) return;
    let line = -1;
    let top = null;
    const next = {};
    nodes.forEach((node) => {
      const idx = node.dataset.wordIdx;
      const t = node.offsetTop;
      if (top === null || Math.abs(t - top) > 4) {
        line += 1;
        top = t;
      }
      if (idx !== undefined) next[idx] = line;
    });
    setLineByIndex(next);
  }, [text, mode]);

  let wordSeq = 0;

  return (
    <Tag id={id} ref={ref} className={className} style={style}>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (/^\s+$/.test(tok)) return tok;
        const unitIndex = mode === 'word' ? wordSeq++ : (lineByIndex[i] ?? 0);
        const offset = unitIndex * stagger;
        return (
          <span className="m" data-word-idx={i} key={i}>
            <motion.span
              className="mi"
              initial={{ y: '125%' }}
              animate={{
                y: '0%',
                transition: {
                  duration: MOTION_DURATION_S,
                  delay: delay + offset,
                  ease: MOTION_ENTER_EASE
                }
              }}
              exit={{
                y: '-125%',
                transition: {
                  duration: MOTION_DURATION_S,
                  delay: exitDelay + offset,
                  ease: MOTION_EXIT_EASE
                }
              }}
            >
              {tok}
            </motion.span>
          </span>
        );
      })}
    </Tag>
  );
}
