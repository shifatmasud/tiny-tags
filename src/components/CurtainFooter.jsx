import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION,
  MOTION_SPRING
} from '../tokens/designTokens.js';
import { whenIntroDone } from './SplitText.jsx';

const LOGO_PATH_D =
  'M115.66 1.82L166.95 1.82A14 14 0 0 1 176.85 25.72L111.29 91.28A36 36 0 0 1 85.84 101.82L34.55 101.82A14 14 0 0 1 24.65 77.92L90.21 12.36A36 36 0 0 1 115.66 1.82ZM114.16 98.18L165.45 98.18A14 14 0 0 1 175.35 122.08L109.79 187.64A36 36 0 0 1 84.34 198.18L33.05 198.18A14 14 0 0 1 23.15 174.28L88.71 108.72A36 36 0 0 1 114.16 98.18Z';

const MAX_TILT = (18 * Math.PI) / 180;
const SPIN_MS = 1500;
const TURN = Math.PI * 2;
const SCRUB_RAD_PER_PX = (1.5 * Math.PI) / 180;
const SPRING_K = 30;
const SPRING_C = 11;
const PTR_SMOOTH = 0.09;
const HIT_PAD = [40, 29, 10, 29]; // [top, right, bottom, left]

function makeBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t;
  const Y = (t) => ((ay * t + by) * t + cy) * t;
  const dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = dX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (X(t) - x) / d;
    }
    return Y(Math.max(0, Math.min(1, t)));
  };
}

const spinEase = makeBezier(0.65, 0, 0.35, 1);

function falloff(d, h) {
  const a = Math.abs(d);
  return (
    Math.sign(d) *
    (a <= h ? a / h : Math.max(0.45, 1 - 0.55 * Math.min(1, (a - h) / 320)))
  );
}

/**
 * Fixed curtain-reveal dark footer with strictly 0 corner rounding.
 * Wires the exact cost-of-design interactive 3D extruded footer mark:
 * - Hover/pointer tilts toward the cursor with a soft spring (up to 18°).
 * - Sideways drag scrubs Y rotation 1:1 and springs to the nearest flat face on release.
 * - Click/tap plays a smooth 360° Y spin (1500ms), then navigates to the portfolio link.
 */
export function CurtainFooter({
  title = 'Tiny Tags',
  author = 'Shifat Masud',
  href = 'https://shifatmasud-framer.vercel.app/',
  date = 'December 2026'
}) {
  const prefersReduced = useReducedMotion();
  const footerRef = useRef(null);
  const markRef = useRef(null);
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

  // Cost-of-design interactive 3D extruded SVG footer mark
  useEffect(() => {
    const a = markRef.current;
    if (!a || typeof window === 'undefined') return undefined;

    let disposed = false;
    let renderer = null;
    let geometry = null;
    let materials = null;
    let canvas = null;
    let rafId = 0;
    let awake = false;
    let lastNow = 0;
    let dpr = 0;
    let draw = null;
    let io = null;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const L = {
      rx: 0,
      ry: 0,
      vx: 0,
      vy: 0,
      tx: 0,
      ty: 0,
      gx: 0,
      gy: 0,
      base: 0,
      spin: -1,
      t0: 0,
      down: null,
      pid: null,
      drag: false,
      touch: false,
      scrub: false,
      sx: 0,
      sr: 0,
      hist: [],
      vis: true
    };

    const kick = () => {
      if (!draw || disposed) return;
      if (!awake) {
        awake = true;
        lastNow = performance.now();
      }
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const aim = (clientX, clientY) => {
      if (L.spin >= 0 || L.scrub) return;
      const k = reduceQuery.matches ? 0.35 : 1;
      const r = a.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const [pt, pr, pb, pl] = HIT_PAD;
      const dx = clientX - (r.left + r.width / 2);
      const dy = clientY - (r.top + r.height / 2);
      const nx = falloff(dx, r.width / 2 + (dx < 0 ? pl : pr));
      const ny = falloff(dy, r.height / 2 + (dy < 0 ? pt : pb));
      L.gy = nx * MAX_TILT * k;
      L.gx = ny * MAX_TILT * k;
      kick();
    };

    const rest = () => {
      if (L.gx || L.gy) {
        L.gx = 0;
        L.gy = 0;
        kick();
      }
    };

    const endScrub = () => {
      if (!L.scrub) return;
      L.scrub = false;
      const now = performance.now();
      const recent = L.hist.filter((p) => now - p[0] < 90);
      let v = 0;
      if (recent.length > 1) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        if (last[0] - first[0] > 8) {
          v = (last[1] - first[1]) / ((last[0] - first[0]) / 1000);
        }
      }
      if (now - (L.hist.length ? L.hist[L.hist.length - 1][0] : 0) > 80) v = 0;
      L.vy = Math.max(-14, Math.min(14, v));
      L.base = Math.round((L.ry + L.vy * 0.25) / TURN) * TURN;
      L.gy = 0;
      L.ty = 0;
      L.hist = [];
      kick();
    };

    function step(now) {
      const dt = Math.min(1 / 30, Math.max(1 / 240, (now - lastNow) / 1000));
      lastNow = now;
      let moved = false;
      const f = 1 - Math.exp(-dt / PTR_SMOOTH);

      for (const ax of ['x', 'y']) {
        const g = `g${ax}`;
        const t = `t${ax}`;
        if (Math.abs(L[g] - L[t]) > 1e-5) {
          L[t] += (L[g] - L[t]) * f;
          moved = true;
        } else {
          L[t] = L[g];
        }
      }

      for (const ax of ['x', 'y']) {
        if (ax === 'y' && L.scrub) {
          moved = true;
          continue;
        }
        const p = `r${ax}`;
        const v = `v${ax}`;
        const goal = L[`t${ax}`] + (ax === 'y' ? L.base : 0);
        if (Math.abs(goal - L[p]) > 1e-4 || Math.abs(L[v]) > 1e-3) {
          L[v] += (SPRING_K * (goal - L[p]) - SPRING_C * L[v]) * dt;
          L[p] += L[v] * dt;
          moved = true;
        } else if (L[p] !== goal) {
          L[p] = goal;
          L[v] = 0;
          moved = true;
        }
      }

      if (!L.scrub && L.base && L.ry === L.ty + L.base && !L.vy) {
        L.ry -= L.base;
        L.base = 0;
      }

      let shouldNavigate = false;
      if (L.spin >= 0) {
        L.spin = Math.min(1, (now - L.t0) / SPIN_MS);
        moved = true;
        if (L.spin >= 1) {
          L.spin = -1;
          L.rx = 0;
          L.ry = 0;
          L.vx = 0;
          L.vy = 0;
          L.base = 0;
          shouldNavigate = true;
        }
      }

      if (moved && draw) draw();
      if (shouldNavigate) {
        a.dispatchEvent(new CustomEvent('logospun'));
        window.location.assign(a.href || href);
      }
      return moved;
    }

    function tick() {
      rafId = 0;
      if (disposed) return;
      if (step(performance.now())) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        awake = false;
      }
    }

    const onDragStart = (e) => e.preventDefault();
    const onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      L.down = [e.clientX, e.clientY];
      L.drag = false;
      L.pid = e.pointerId;
      if (e.pointerType !== 'mouse') {
        L.touch = true;
        aim(e.clientX, e.clientY);
      }
    };
    const onPointerMove = (e) => {
      if (L.down && e.pointerId === L.pid) {
        const dx = e.clientX - L.down[0];
        const dy = e.clientY - L.down[1];
        if (Math.hypot(dx, dy) > 8) L.drag = true;
        if (
          !L.scrub &&
          draw &&
          !reduceQuery.matches &&
          L.spin < 0 &&
          Math.abs(dx) > 6 &&
          Math.abs(dx) > Math.abs(dy) * 1.2
        ) {
          L.scrub = true;
          L.drag = true;
          L.sx = e.clientX;
          L.sr = L.ry;
          L.gx = 0;
          L.hist = [];
          try {
            a.setPointerCapture(e.pointerId);
          } catch (_) {
            // ignore capture failures
          }
        }
        if (L.scrub) {
          L.ry = L.sr + (e.clientX - L.sx) * SCRUB_RAD_PER_PX;
          L.vy = 0;
          L.hist.push([performance.now(), L.ry]);
          if (L.hist.length > 12) L.hist.shift();
          kick();
          return;
        }
      }
      if (e.pointerType === 'mouse' || L.touch) aim(e.clientX, e.clientY);
    };
    const onPointerUp = (e) => {
      const wasScrub = L.scrub;
      endScrub();
      if (e.pointerType !== 'mouse') {
        L.touch = false;
        if (!wasScrub && L.spin < 0) rest();
      } else if (wasScrub) {
        aim(e.clientX, e.clientY);
      }
      window.setTimeout(() => {
        L.down = null;
      }, 0);
    };
    const onLostCapture = () => endScrub();
    const onPointerCancel = () => {
      endScrub();
      L.touch = false;
      L.down = null;
      rest();
    };
    const onPointerLeave = (e) => {
      if (e.pointerType === 'mouse' && !L.scrub) {
        if (!(e.buttons & 1)) L.down = null;
        rest();
      }
    };
    const onClick = (e) => {
      if (L.drag && e.detail) {
        e.preventDefault();
        L.drag = false;
        return;
      }
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (reduceQuery.matches || !draw) return;
      e.preventDefault();
      if (L.spin >= 0) return;
      L.spin = 0;
      L.t0 = performance.now();
      L.gx = 0;
      L.gy = 0;
      kick();
    };
    const onWindowPointerMove = (e) => {
      if (e.pointerType !== 'mouse' || !L.vis || L.spin >= 0 || L.scrub) return;
      aim(e.clientX, e.clientY);
    };
    const onWindowBlur = () => rest();
    const onPageShow = (e) => {
      if (e.persisted) {
        L.spin = -1;
        L.scrub = false;
        L.rx = 0;
        L.ry = 0;
        L.vx = 0;
        L.vy = 0;
        L.tx = 0;
        L.ty = 0;
        L.gx = 0;
        L.gy = 0;
        L.base = 0;
        if (draw) draw();
      }
    };
    const onResize = () => {
      if (Math.min(window.devicePixelRatio || 1, 2) !== dpr && draw) {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        draw();
      }
    };

    a.addEventListener('dragstart', onDragStart);
    a.addEventListener('pointerdown', onPointerDown, { passive: true });
    a.addEventListener('pointermove', onPointerMove, { passive: true });
    a.addEventListener('pointerup', onPointerUp, { passive: true });
    a.addEventListener('lostpointercapture', onLostCapture, { passive: true });
    a.addEventListener('pointercancel', onPointerCancel, { passive: true });
    a.addEventListener('pointerleave', onPointerLeave, { passive: true });
    a.addEventListener('click', onClick);
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('blur', onWindowBlur, { passive: true });
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('resize', onResize, { passive: true });

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          L.vis = entry.isIntersecting;
          if (!L.vis) rest();
        });
      });
      io.observe(a);
    }

    (async () => {
      try {
        await whenIntroDone();
        if (disposed) return;
        const [THREE, { SVGLoader }] = await Promise.all([
          import('three'),
          import('three/examples/jsm/loaders/SVGLoader.js')
        ]);
        if (disposed) return;

        canvas = document.createElement('canvas');
        canvas.className = 'logo3d';
        canvas.setAttribute('aria-hidden', 'true');

        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          premultipliedAlpha: true,
          powerPreference: 'low-power'
        });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        const cam = new THREE.OrthographicCamera(-102, 102, 102, -102, 1, 1000);
        cam.position.z = 500;
        const scene = new THREE.Scene();
        scene.background = null;

        const svgData = new SVGLoader().parse(
          `<svg xmlns="http://www.w3.org/2000/svg"><path d="${LOGO_PATH_D}"/></svg>`
        );
        const shapes = svgData.paths.flatMap((p) => p.toShapes(true));
        geometry = new THREE.ExtrudeGeometry(shapes, {
          depth: 40,
          bevelEnabled: false,
          curveSegments: 14
        });
        geometry.translate(-100, -100, -20);
        geometry.rotateX(Math.PI);

        const frontCol = new THREE.Color('#f5f3ef');
        const sideCol = frontCol.clone().lerp(new THREE.Color(0x000000), 0.38);
        materials = [
          new THREE.MeshBasicMaterial({ color: frontCol }),
          new THREE.MeshBasicMaterial({ color: sideCol })
        ];
        const mesh = new THREE.Mesh(geometry, materials);
        scene.add(mesh);

        dpr = Math.min(window.devicePixelRatio || 1, 2);
        draw = () => {
          if (!renderer || !canvas) return;
          const w = a.clientWidth || 32;
          const px = Math.max(1, Math.round(w * dpr));
          if (canvas.width !== px || canvas.height !== px) {
            renderer.setSize(px, px, false);
          }
          mesh.rotation.set(
            L.rx,
            L.ry + (L.spin >= 0 ? spinEase(L.spin) * TURN : 0),
            0,
            'YXZ'
          );
          renderer.render(scene, cam);
        };

        draw();
        a.appendChild(canvas);
        a.classList.add('is-3d');

        canvas.addEventListener('webglcontextlost', () => {
          draw = null;
          a.classList.remove('is-3d');
          canvas?.remove();
        });
      } catch (_) {
        // No WebGL: flat SVG remains visible and link works normally
        draw = null;
      }
    })();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      a.removeEventListener('dragstart', onDragStart);
      a.removeEventListener('pointerdown', onPointerDown);
      a.removeEventListener('pointermove', onPointerMove);
      a.removeEventListener('pointerup', onPointerUp);
      a.removeEventListener('lostpointercapture', onLostCapture);
      a.removeEventListener('pointercancel', onPointerCancel);
      a.removeEventListener('pointerleave', onPointerLeave);
      a.removeEventListener('click', onClick);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('resize', onResize);
      a.classList.remove('is-3d');
      canvas?.remove();
      geometry?.dispose();
      materials?.forEach((m) => m.dispose());
      renderer?.dispose();
    };
  }, [href]);

  const ulActive = hovered || focused || tapped;
  const tapTransition = prefersReduced ? { duration: 0 } : MOTION_SPRING;
  const ulTransition = prefersReduced
    ? { duration: 0 }
    : ulActive
      ? MOTION_ENTER_TRANSITION
      : MOTION_EXIT_TRANSITION;

  return (
    <footer ref={footerRef} className="site-footer P">
      <div className="container foot-wrap">
        <a
          ref={markRef}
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
            <path fill="var(--content-7)" d={LOGO_PATH_D} />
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
