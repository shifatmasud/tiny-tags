import React, { useEffect, useRef } from 'react';

/**
 * Ported from shifatmasud/cost-of-design:
 * - Native Web Animations API (el.animate) on `transform` only -> runs on GPU compositor,
 *   completely immune to main-thread JS work.
 * - Hero intro gate: heavy work (12 catalog WebGL2 scenes) waits for `whenIntroDone()`
 *   so the hero entrance never stutters or jump-cuts.
 * - Real 97% cubic-bezier landing point (`EASE97`) chains subtitle right as the headline settles.
 * - Headings animate word-by-word; paragraphs animate line-by-line (grouped by offsetTop).
 */

const EASE_TUPLE = [0.22, 1, 0.36, 1];
const EASE_CSS = `cubic-bezier(${EASE_TUPLE.join(',')})`;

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

// Compositor-only WAAPI transform slide, resolving at 97% of real timeline
export function slideWord(el, delaySec, durSec) {
  return new Promise((resolve) => {
    if (!el) return resolve();
    if (prefersReduced()) {
      el.style.transform = 'none';
      return resolve();
    }
    let settled = false;
    const land = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    let anim;
    try {
      anim = el.animate(
        [{ transform: 'translateY(125%)' }, { transform: 'translateY(0%)' }],
        {
          duration: durSec * 1000,
          delay: delaySec * 1000,
          easing: EASE_CSS,
          fill: 'backwards'
        }
      );
    } catch {
      el.style.transform = 'none';
      return land();
    }
    anim.ready.then(
      () => {
        const ms = Math.max(
          0,
          (delaySec + durSec * EASE97) * 1000 - (anim.currentTime || 0)
        );
        window.setTimeout(land, ms);
      },
      land
    );
    anim.finished.then(
      () => {
        el.style.transform = 'none';
        try {
          anim.cancel();
        } catch {
          // ignore
        }
        land();
      },
      () => {
        el.style.transform = 'none';
        land();
      }
    );
  });
}

// --- Shared Hero Intro & 3D Gate (exact cost-of-design pattern) ---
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
    // Safety fallbacks so nothing can ever stall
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
 * HeroHeadline + HeroSubtitle orchestrator:
 * Waits for fonts + Hero 3D first frame, slides headline words up (1.1s, 0.11s gap),
 * chains subtitle line-by-line at 97% landing point, then opens `introGate` for catalog 3D.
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

      // Step 1: Word-by-word masked slide-up on hero display headline
      const HERO_START = 0.04;
      const HERO_GAP = 0.11;
      const HERO_DUR = 1.1;
      const titlePromises = titleWords.map((w, i) =>
        slideWord(w, HERO_START + i * HERO_GAP, HERO_DUR)
      );

      // Step 2: Chain subtitle line-by-line right as the last headline word lands (97%)
      Promise.all(titlePromises).then(() => {
        if (cancelled) return;
        let line = -1;
        let top = null;
        const subPromises = subWords.map((w) => {
          const t = w.parentElement.offsetTop;
          if (top === null || Math.abs(t - top) > 4) {
            line++;
            top = t;
          }
          return slideWord(w, 0.04 + line * 0.08, 0.85);
        });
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
      <h1 id="hero-heading" className="t-headline-hero" ref={titleRef}>
        {lines.map((lineText, idx) => (
          <span className="hero-line" key={idx}>
            {renderWords(lineText)}
          </span>
        ))}
      </h1>
      <p className="t-paragraph hero-sub" ref={subRef}>
        {renderWords(subtitle)}
      </p>
    </>
  );
}

/**
 * Scroll-triggered masked word/line reveal (cost-of-design inView port).
 * Headings animate word-by-word; paragraphs animate line-by-line by offsetTop.
 */
export function ScrollSplitText({
  as: Tag = 'p',
  text,
  className = '',
  id,
  delay = 0
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const words = [...el.querySelectorAll('.m > .mi')];
    if (!words.length) return undefined;

    if (prefersReduced() || typeof IntersectionObserver === 'undefined') {
      words.forEach((w) => {
        w.style.transform = 'none';
      });
      return undefined;
    }

    const isHeading = /^H[1-6]$/.test(el.tagName);
    let triggered = false;
    const run = () => {
      if (triggered) return;
      triggered = true;
      let line = -1;
      let top = null;
      let wi = 0;
      words.forEach((w) => {
        const t = w.parentElement.offsetTop;
        if (top === null || Math.abs(t - top) > 4) {
          line++;
          top = t;
        }
        const d = delay + line * 0.08 + (isHeading ? wi++ * 0.045 : 0);
        slideWord(w, d, 0.85);
      });
    };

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
    return () => obs.disconnect();
  }, [text, delay]);

  return (
    <Tag id={id} ref={ref} className={className}>
      {renderWords(text)}
    </Tag>
  );
}
