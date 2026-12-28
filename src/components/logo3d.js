// Direct port of the 3D extruded SVG logo engine from shifatmasud/cost-of-design.
// Hover tilts it toward the pointer; press and drag sideways scrubs its turn by hand;
// a click or tap spins it once on Y, slow and soft, then the link opens.
// One tiny shared WebGL renderer drives all mounted logos (header .mark, footer .foot-mark, etc.)
// and blits zero-copy frames via ImageBitmapRenderingContext, only while something moves.
import { whenIntroDone } from './SplitText.jsx';

export const DEFAULT_LOGO_PATH_D =
  'M115.66 1.82L166.95 1.82A14 14 0 0 1 176.85 25.72L111.29 91.28A36 36 0 0 1 85.84 101.82L34.55 101.82A14 14 0 0 1 24.65 77.92L90.21 12.36A36 36 0 0 1 115.66 1.82ZM114.16 98.18L165.45 98.18A14 14 0 0 1 175.35 122.08L109.79 187.64A36 36 0 0 1 84.34 198.18L33.05 198.18A14 14 0 0 1 23.15 174.28L88.71 108.72A36 36 0 0 1 114.16 98.18Z';

const DEFAULT_URL = 'https://shifatmasud-framer.vercel.app/';
const MAX = (18 * Math.PI) / 180;
const SPIN = 1500;
const TURN = Math.PI * 2;
const SCRUB = (1.5 * Math.PI) / 180; // radians of turn per pixel of drag (1:1, no lag)
const K = 30; // soft spring: no overshoot, settles in about 0.7 s
const C = 11;
const SMOOTH = 0.09; // pointer smoothing time (s)
// hit area around each logo box, in px [top, right, bottom, left]; matches ::after areas in CSS
export const LOGO_HIT_PAD = {
  mark: [31, 31, 31, 31],
  'foot-mark': [40, 29, 10, 29]
};

// cubic-bezier(0.65, 0, 0.35, 1): soft start, glides into the end
function bez(x1, y1, x2, y2) {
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

const spinEase = bez(0.65, 0, 0.35, 1);

// tilt maps to the whole hit area: its edges give the full 18 degrees
// past the hit area it keeps leaning toward the pointer, a little less the farther away it is
function fall(d, h) {
  const a = Math.abs(d);
  return (
    Math.sign(d) *
    (a <= h ? a / h : Math.max(0.45, 1 - 0.55 * Math.min(1, (a - h) / 320)))
  );
}

// Shared singleton state across all mounted Logo3D instances on the page
const logos = [];
let reduceMQ = null;
let raf = 0;
let last = 0;
let awake = false;
let dpr = 0;
let bootPromise = null;
let draw = null;
let glCtx = null; // { THREE, SVGLoader, renderer, scene, cam, geoFor, offscreen, useBitmap }
let globalBound = false;

function isReduced() {
  if (!reduceMQ && typeof window !== 'undefined' && window.matchMedia) {
    reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  }
  return !!reduceMQ?.matches;
}

function kick() {
  if (!draw) return;
  if (!awake) {
    awake = true;
    last = performance.now();
  }
  if (!raf) raf = window.requestAnimationFrame(tick);
}

function aim(L, x, y) {
  if (L.spin >= 0 || L.scrub) return;
  const k = isReduced() ? 0.35 : 1;
  const r = L.box.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const [pt, pr, pb, pl] = L.pad;
  const dx = x - (r.left + r.width / 2);
  const dy = y - (r.top + r.height / 2);
  const nx = fall(dx, r.width / 2 + (dx < 0 ? pl : pr));
  const ny = fall(dy, r.height / 2 + (dy < 0 ? pt : pb));
  L.gy = nx * MAX * k;
  L.gx = ny * MAX * k;
  kick();
}

function rest(L) {
  if (L.gx || L.gy) {
    L.gx = 0;
    L.gy = 0;
    kick();
  }
}

function endScrub(L) {
  if (!L.scrub) return;
  L.scrub = false;
  // momentum from the last ~80 ms of the drag
  const now = performance.now();
  const h = L.hist.filter((p) => now - p[0] < 90);
  let v = 0;
  if (h.length > 1) {
    const a = h[0];
    const b = h[h.length - 1];
    if (b[0] - a[0] > 8) v = (b[1] - a[1]) / ((b[0] - a[0]) / 1000);
  }
  if (now - (L.hist.length ? L.hist[L.hist.length - 1][0] : 0) > 80) v = 0;
  L.vy = Math.max(-14, Math.min(14, v));
  // glide back to the nearest flat face (a whole turn), after the small push
  L.base = Math.round((L.ry + L.vy * 0.25) / TURN) * TURN;
  L.gy = 0;
  L.ty = 0;
  L.hist = [];
  kick();
}

function step(now) {
  const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
  last = now;
  let busy = false;

  for (const L of logos) {
    let moved = false;
    // smooth the pointer target, then a soft spring follows it
    const f = 1 - Math.exp(-dt / SMOOTH);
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
        continue; // the drag sets the turn directly
      }
      const p = `r${ax}`;
      const v = `v${ax}`;
      const goal = L[`t${ax}`] + (ax === 'y' ? L.base : 0);
      if (Math.abs(goal - L[p]) > 1e-4 || Math.abs(L[v]) > 1e-3) {
        L[v] += (K * (goal - L[p]) - C * L[v]) * dt;
        L[p] += L[v] * dt;
        moved = true;
      } else if (L[p] !== goal) {
        L[p] = goal;
        L[v] = 0;
        moved = true;
      }
    }
    // settled after a scrub: fold whole turns away so numbers stay small
    if (!L.scrub && L.base && L.ry === L.ty + L.base && !L.vy) {
      L.ry -= L.base;
      L.base = 0;
    }
    let go = false;
    if (L.spin >= 0) {
      L.spin = Math.min(1, (now - L.t0) / SPIN);
      moved = true;
      if (L.spin >= 1) {
        L.spin = -1;
        L.rx = 0;
        L.ry = 0;
        L.vx = 0;
        L.vy = 0;
        L.base = 0;
        go = true;
      }
    }
    if (moved && draw) {
      draw(L);
      busy = true;
    }
    if (go) {
      L.a.dispatchEvent(new CustomEvent('logospun'));
      window.location.assign(L.a.href || DEFAULT_URL);
    }
  }
  return busy;
}

function tick() {
  raf = 0;
  if (step(performance.now())) {
    raf = window.requestAnimationFrame(tick);
  } else {
    awake = false;
  }
}

function resolveSvgFill(pathEl) {
  const attr = pathEl.getAttribute('fill');
  if (attr && !attr.startsWith('var(') && attr !== 'currentColor') return attr;
  const computed = typeof window !== 'undefined' ? window.getComputedStyle(pathEl).fill : '';
  if (computed && computed !== 'none') return computed;
  return '#f5f3ef';
}

function attachMesh(L) {
  if (!glCtx || L.mesh || !L.svg) return;
  const { THREE, SVGLoader, geoFor, useBitmap } = glCtx;
  const path = L.svg.querySelector('path');
  if (!path) return;
  const d = path.getAttribute('d') || DEFAULT_LOGO_PATH_D;
  const fill = resolveSvgFill(path);

  if (!geoFor[d]) {
    const data = new SVGLoader().parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`
    );
    const shapes = data.paths.flatMap((p) => p.toShapes(true));
    const g = new THREE.ExtrudeGeometry(shapes, {
      depth: 40,
      bevelEnabled: false,
      curveSegments: 14
    });
    // SVG y points down: centre on the viewBox and turn it over (flips y and z, keeps faces outward)
    g.translate(-100, -100, -20);
    g.rotateX(Math.PI);
    geoFor[d] = g;
  }

  const col = new THREE.Color(fill);
  const lum = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
  // dark mark: near-black sides, a shade off the front, so it reads as one solid object
  const side =
    lum < 0.5
      ? new THREE.Color('#222326')
      : col.clone().lerp(new THREE.Color(0x000000), 0.38);

  L.materials = [
    new THREE.MeshBasicMaterial({ color: col }),
    new THREE.MeshBasicMaterial({ color: side })
  ];
  L.mesh = new THREE.Mesh(geoFor[d], L.materials);

  L.cv = document.createElement('canvas');
  L.cv.className = 'logo3d';
  L.cv.setAttribute('aria-hidden', 'true');

  if (useBitmap) {
    L.bctx = L.cv.getContext('bitmaprenderer');
  } else {
    // Fallback when OffscreenCanvas / bitmaprenderer is unavailable: dedicated WebGL canvas
    L.renderer = new THREE.WebGLRenderer({
      canvas: L.cv,
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'low-power'
    });
    L.renderer.outputColorSpace = THREE.SRGBColorSpace;
    L.renderer.setClearColor(0x000000, 0);
  }

  L.box.appendChild(L.cv);
  L.a.classList.add('is-3d');
}

function redrawAll() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (draw) logos.forEach(draw);
}

function bindGlobalsOnce() {
  if (globalBound || typeof window === 'undefined') return;
  globalBound = true;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      for (const L of logos) {
        if (!L.vis || L.spin >= 0 || L.scrub) continue;
        aim(L, e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'blur',
    () => {
      for (const L of logos) rest(L);
    },
    { passive: true }
  );

  // coming back with the Back button: start flat and still
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    logos.forEach((L) => {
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
      if (draw) draw(L);
    });
  });

  window.addEventListener(
    'resize',
    () => {
      if (Math.min(window.devicePixelRatio || 1, 2) !== dpr && draw) redrawAll();
    },
    { passive: true }
  );
}

function ensureBoot() {
  if (bootPromise || typeof window === 'undefined') return bootPromise;
  bootPromise = (async () => {
    try {
      // the 3D logo looks the same as the flat SVG at rest, so boot after the hero intro lands
      await whenIntroDone();
      await new Promise((r) => {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(r, { timeout: 2000 });
        } else {
          window.setTimeout(r, 0);
        }
      });

      const [THREE, { SVGLoader }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/SVGLoader.js')
      ]);

      const cam = new THREE.OrthographicCamera(-102, 102, 102, -102, 1, 1000);
      cam.position.z = 500;
      const scene = new THREE.Scene();
      scene.background = null;

      // Prefer one shared OffscreenCanvas WebGL renderer blitted via bitmaprenderer (zero 2D ctx)
      const useBitmap =
        typeof OffscreenCanvas !== 'undefined' &&
        typeof HTMLCanvasElement !== 'undefined' &&
        typeof document.createElement('canvas').getContext === 'function';

      let offscreen = null;
      let renderer = null;
      let canUseBitmap = false;

      if (useBitmap) {
        try {
          offscreen = new OffscreenCanvas(64, 64);
          renderer = new THREE.WebGLRenderer({
            canvas: offscreen,
            antialias: true,
            alpha: true,
            premultipliedAlpha: true,
            powerPreference: 'low-power'
          });
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          renderer.setClearColor(0x000000, 0);
          canUseBitmap = true;
        } catch (_) {
          offscreen = null;
          renderer = null;
          canUseBitmap = false;
        }
      }

      glCtx = {
        THREE,
        SVGLoader,
        renderer,
        scene,
        cam,
        geoFor: {},
        offscreen,
        useBitmap: canUseBitmap
      };

      draw = (L) => {
        if (!L.mesh || !L.cv) return;
        const w = L.box.clientWidth || 30;
        const px = Math.max(1, Math.round(w * (dpr || 1)));
        const m = L.mesh;
        m.rotation.set(L.rx, L.ry + (L.spin >= 0 ? spinEase(L.spin) * TURN : 0), 0, 'YXZ');

        if (canUseBitmap && glCtx.renderer && glCtx.offscreen && L.bctx) {
          if (glCtx.offscreen.width !== px || glCtx.offscreen.height !== px) {
            glCtx.renderer.setSize(px, px, false);
          }
          if (L.cv.width !== px || L.cv.height !== px) {
            L.cv.width = px;
            L.cv.height = px;
          }
          scene.add(m);
          glCtx.renderer.render(scene, cam);
          scene.remove(m);
          const bmp = glCtx.offscreen.transferToImageBitmap();
          L.bctx.transferFromImageBitmap(bmp);
        } else if (L.renderer) {
          if (L.cv.width !== px || L.cv.height !== px) {
            L.renderer.setSize(px, px, false);
          }
          scene.add(m);
          L.renderer.render(scene, cam);
          scene.remove(m);
        }
      };

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      logos.forEach((L) => {
        attachMesh(L);
        draw(L);
      });

      window.__logo3d = {
        logos,
        draw: (i = 0) => draw && logos[i] && draw(logos[i])
      };
    } catch (_) {
      // no WebGL: the flat SVG logos stay, and the links work as plain links
      draw = null;
    }
  })();
  return bootPromise;
}

/**
 * Bind an interactive 3D extruded logo to an anchor element containing an <svg><path .../></svg>.
 * Mirrors shifatmasud/cost-of-design verbatim. Returns a cleanup function for React unmount.
 */
export function bindLogo3D(a, options = {}) {
  if (!a || typeof window === 'undefined') return () => {};
  bindGlobalsOnce();

  const pad =
    options.pad ||
    LOGO_HIT_PAD[a.classList.contains('mark') ? 'mark' : 'foot-mark'];

  const L = {
    a,
    box: a.querySelector('i') || a,
    svg: a.querySelector('svg'),
    pad,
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
    vis: true,
    mesh: null,
    materials: null,
    cv: null,
    bctx: null,
    renderer: null
  };

  logos.push(L);

  const onDragStart = (e) => e.preventDefault();
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    L.down = [e.clientX, e.clientY];
    L.drag = false;
    L.pid = e.pointerId;
    if (e.pointerType !== 'mouse') {
      L.touch = true;
      aim(L, e.clientX, e.clientY);
    }
  };
  const onPointerMove = (e) => {
    if (L.down && e.pointerId === L.pid) {
      const dx = e.clientX - L.down[0];
      const dy = e.clientY - L.down[1];
      if (Math.hypot(dx, dy) > 8) L.drag = true;
      // sideways drag starts a scrub (mostly vertical finger moves are left to page scroll)
      if (
        !L.scrub &&
        draw &&
        !isReduced() &&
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
        L.ry = L.sr + (e.clientX - L.sx) * SCRUB;
        L.vy = 0;
        L.hist.push([performance.now(), L.ry]);
        if (L.hist.length > 12) L.hist.shift();
        kick();
        return;
      }
    }
    if (e.pointerType === 'mouse' || L.touch) aim(L, e.clientX, e.clientY);
  };
  const onPointerUp = (e) => {
    const wasScrub = L.scrub;
    endScrub(L);
    if (e.pointerType !== 'mouse') {
      L.touch = false;
      if (!wasScrub && L.spin < 0) rest(L);
    } else if (wasScrub) {
      aim(L, e.clientX, e.clientY);
    }
    window.setTimeout(() => {
      L.down = null;
    }, 0);
  };
  const onLostCapture = () => endScrub(L);
  const onPointerCancel = () => {
    endScrub(L);
    L.touch = false;
    L.down = null;
    rest(L);
  };
  const onPointerLeave = (e) => {
    if (e.pointerType === 'mouse' && !L.scrub) {
      if (!(e.buttons & 1)) L.down = null;
      rest(L);
    }
  };
  const onClick = (e) => {
    // a drag or a scrub never opens the link
    if (L.drag && e.detail) {
      e.preventDefault();
      L.drag = false;
      return;
    }
    // new tab right away, as the browser does it
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (isReduced() || !draw) return;
    e.preventDefault();
    if (L.spin >= 0) return;
    L.spin = 0;
    L.t0 = performance.now();
    L.gx = 0;
    L.gy = 0;
    kick();
  };

  a.addEventListener('dragstart', onDragStart);
  a.addEventListener('pointerdown', onPointerDown, { passive: true });
  a.addEventListener('pointermove', onPointerMove, { passive: true });
  a.addEventListener('pointerup', onPointerUp, { passive: true });
  a.addEventListener('lostpointercapture', onLostCapture, { passive: true });
  a.addEventListener('pointercancel', onPointerCancel, { passive: true });
  a.addEventListener('pointerleave', onPointerLeave, { passive: true });
  a.addEventListener('click', onClick);

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        L.vis = entry.isIntersecting;
        if (!L.vis) rest(L);
      });
    });
    io.observe(a);
  }

  if (glCtx && draw) {
    attachMesh(L);
    draw(L);
  } else {
    ensureBoot();
  }

  return () => {
    const idx = logos.indexOf(L);
    if (idx !== -1) logos.splice(idx, 1);
    io?.disconnect();
    a.removeEventListener('dragstart', onDragStart);
    a.removeEventListener('pointerdown', onPointerDown);
    a.removeEventListener('pointermove', onPointerMove);
    a.removeEventListener('pointerup', onPointerUp);
    a.removeEventListener('lostpointercapture', onLostCapture);
    a.removeEventListener('pointercancel', onPointerCancel);
    a.removeEventListener('pointerleave', onPointerLeave);
    a.removeEventListener('click', onClick);
    a.classList.remove('is-3d');
    L.cv?.remove();
    L.materials?.forEach((m) => m.dispose());
    L.renderer?.dispose();
  };
}
