import * as THREE from 'three';

/**
 * Viewport-space ScreenPaint fluid cursor/touch trail + 9-tap directional smear & thin-film wake
 * distortion, ported directly from `shifatmasud/surface-tension`:
 * - `src/gl/systems/ScreenPaint.ts` (4 RGBA8 targets + 2x HalfFloat cubic B-spline display field,
 *   document-level passive touch + mouse tracking, viewport-pinned trail that never slides on scroll)
 * - `src/gl/post/effects.ts` (`ScreenPaintDistortionEffect`: 9-tap blue-noise jittered smear +
 *   whisper-subtle iridescent wake edge, operating in display space with zero background whitewash)
 *
 * Every 3D stage (`ThreeStage.jsx`) and HTML-in-Canvas DOM surface (`DomRefractSurface.jsx`) samples
 * the same viewport-space field via `u_viewportRect`, so trail size, velocity, and continuity are
 * 100% constant across the entire site.
 */

export function referenceRenderSize(vw, vh) {
  const isMobile = Math.min(vw, vh) < 768;
  const dpr = Math.min(isMobile ? 1 : 1.5, window.devicePixelRatio || 1) || 1;
  let w = Math.max(1, vw) * dpr;
  let h = Math.max(1, vh) * dpr;
  const MAX = 2560 * 1440;
  if (w * h > MAX) {
    const a = w / h;
    h = Math.sqrt(MAX / a);
    w = Math.ceil(h * a);
    h = Math.ceil(h);
  }
  return [Math.ceil(w), Math.ceil(h)];
}

export function getViewportRect(el) {
  const vw = Math.max(1, window.innerWidth || 1);
  const vh = Math.max(1, window.innerHeight || 1);
  if (!el) return [0, 0, 1, 1];
  const r = el.getBoundingClientRect();
  return [
    r.left / vw,
    1 - r.bottom / vh,
    Math.max(1e-4, r.width / vw),
    Math.max(1e-4, r.height / vh)
  ];
}

// Shared document-level pointer & touch input (exact ScreenPaint.ts listenTouch + desktop pointer)
const inputListeners = new Set();
const globalInput = {
  installed: false,
  touchMode: false,
  touchDown: false,
  touchMoved: false,
  touchX: -1,
  touchY: -1,
  mouseMoved: false,
  everMoved: false,
  mouseX: -1,
  mouseY: -1,
  seq: 0
};

function notifyInput() {
  globalInput.seq += 1;
  for (const fn of inputListeners) {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  }
}

export function ensureScreenPaintInput() {
  if (globalInput.installed || typeof document === 'undefined') return globalInput;
  globalInput.installed = true;

  const opts = { passive: true };
  const getTouch = (e) => (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);

  document.addEventListener(
    'touchstart',
    (e) => {
      const t = getTouch(e);
      if (!t) return;
      globalInput.touchMode = true;
      globalInput.touchDown = true;
      globalInput.touchX = t.clientX;
      globalInput.touchY = t.clientY;
      globalInput.touchMoved = true;
      globalInput.everMoved = true;
      notifyInput();
    },
    opts
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      const t = getTouch(e);
      if (!t) return;
      globalInput.touchMode = true;
      globalInput.touchDown = true;
      globalInput.touchX = t.clientX;
      globalInput.touchY = t.clientY;
      globalInput.touchMoved = true;
      globalInput.everMoved = true;
      notifyInput();
    },
    opts
  );

  const onTouchEnd = () => {
    globalInput.touchDown = false;
  };
  document.addEventListener('touchend', onTouchEnd, opts);
  document.addEventListener('touchcancel', onTouchEnd, opts);

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      globalInput.touchMode = false;
      globalInput.mouseX = e.clientX;
      globalInput.mouseY = e.clientY;
      globalInput.mouseMoved = true;
      globalInput.everMoved = true;
      notifyInput();
    },
    opts
  );

  return globalInput;
}

export function subscribeScreenPaintInput(fn) {
  ensureScreenPaintInput();
  inputListeners.add(fn);
  return () => {
    inputListeners.delete(fn);
  };
}

export function createScreenPaintCursorTracker() {
  ensureScreenPaintInput();
  return {
    lastSeq: -1,
    px: [-1, -1],
    prevPx: [-1, -1],
    wasTouchDown: false,
    started: false,
    sample() {
      const changed = this.lastSeq !== globalInput.seq;
      this.lastSeq = globalInput.seq;
      const isTouch = globalInput.touchMode;
      const nx = isTouch ? globalInput.touchX : globalInput.mouseX;
      const ny = isTouch ? globalInput.touchY : globalInput.mouseY;
      const moved = changed && nx >= 0 && ny >= 0;

      if (moved) {
        const freshTouch = isTouch && !this.wasTouchDown;
        if (this.px[0] < 0 || freshTouch) {
          this.prevPx[0] = nx;
          this.prevPx[1] = ny;
        } else {
          this.prevPx[0] = this.px[0];
          this.prevPx[1] = this.px[1];
        }
        this.px[0] = nx;
        this.px[1] = ny;
      }
      this.wasTouchDown = isTouch ? globalInput.touchDown : false;
      return {
        px: this.px,
        prevPx: this.prevPx,
        moved,
        ever: globalInput.everMoved && this.px[0] >= 0
      };
    }
  };
}

const FS_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const PLAIN_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D u_tex;
layout(location = 0) out vec4 fragColor;
void main() { fragColor = texture(u_tex, vUv); }
`;

const PAINT_NOISE = /* glsl */ `
vec2 pn_hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}
vec3 noised(in vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u  = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = pn_hash(i), gb = pn_hash(i + vec2(1.0, 0.0)), gc = pn_hash(i + vec2(0.0, 1.0)), gd = pn_hash(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd);
  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
         + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va);
  return vec3(v, d);
}
`;

const PAINT_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D u_prevPaintTexture;
uniform sampler2D u_lowPaintTexture;
uniform vec2 u_paintTexelSize;
uniform vec4 u_drawFrom;
uniform vec4 u_drawTo;
uniform vec2 u_vel;
uniform float u_pushStrength;
uniform float u_curlScale;
uniform float u_curlStrength;
uniform vec3 u_dissipations;
layout(location = 0) out vec4 fragColor;

${PAINT_NOISE}

vec2 capsule(vec2 p, vec2 a, vec2 b) {
  vec2 ap = p - a, ab = b - a;
  float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  return vec2(length(ap - ab * t), t);
}

void main() {
  vec2 seg = capsule(gl_FragCoord.xy, u_drawFrom.xy, u_drawTo.xy);
  vec2 rw = mix(u_drawFrom.zw, u_drawTo.zw, seg.y);
  float brush = 1.0 - smoothstep(-0.01, rw.x, seg.x);

  vec4 low = texture(u_lowPaintTexture, vUv);
  vec2 upstream = (0.5 - low.xy) * u_pushStrength;

  vec3 n0 = noised(gl_FragCoord.xy * u_curlScale * (1.0 - low.xy));
  vec2 n1 = noised(gl_FragCoord.xy * u_curlScale * (2.0 - low.xy * (0.5 + n0.x) + n0.yz * 0.1)).yz;
  upstream += n1 * (low.z + low.w) * u_curlStrength;

  vec4 data = texture(u_prevPaintTexture, vUv + upstream * u_paintTexelSize);
  data.xy -= 0.5;

  vec4 change = (u_dissipations.xxyz - 1.0) * data;
  change += vec4(u_vel * brush, rw.yy * brush);
  change.zw = sign(change.zw) * max(vec2(0.004), abs(change.zw));
  data += change;
  data.xy += 0.5;
  fragColor = clamp(data, 0.0, 1.0);
}
`;

const FILL_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 fragColor;
void main() { fragColor = vec4(0.5, 0.5, 0.0, 0.0); }
`;

const BLUR9_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D u_texture;
uniform vec2 u_delta;
layout(location = 0) out vec4 fragColor;
void main() {
  vec4 c = texture(u_texture, vUv) * 0.1633;
  vec2 d = u_delta;
  c += (texture(u_texture, vUv - d) + texture(u_texture, vUv + d)) * 0.1531;  d += u_delta;
  c += (texture(u_texture, vUv - d) + texture(u_texture, vUv + d)) * 0.12245; d += u_delta;
  c += (texture(u_texture, vUv - d) + texture(u_texture, vUv + d)) * 0.0918;  d += u_delta;
  c += (texture(u_texture, vUv - d) + texture(u_texture, vUv + d)) * 0.051;
  fragColor = c;
}
`;

const DISP_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D u_tex;
uniform vec2 u_tx;
layout(location = 0) out vec4 fragColor;
void main() {
  vec2 p = vUv / u_tx - 0.5, f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0, w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (w1 / g0 - 0.5 + p) * u_tx, h1 = (w3 / g1 + 1.5 + p) * u_tx;
  fragColor = g0.y * (g0.x * texture(u_tex, h0) + g1.x * texture(u_tex, vec2(h1.x, h0.y)))
            + g1.y * (g0.x * texture(u_tex, vec2(h0.x, h1.y)) + g1.x * texture(u_tex, h1));
}
`;

/**
 * Shared GLSL3 distortion fragment body (exact ScreenPaintDistortionEffect from surface-tension
 * operating in display space with zero background whitewash and subtle dual-polarity iridescent wake).
 */
const SCREEN_PAINT_DISTORT_GLSL3 = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D tDiffuse;
uniform sampler2D u_screenPaintTexture;
uniform vec2 u_screenPaintTexelSize;
uniform vec4 u_viewportRect;
uniform float u_amount;
uniform float u_rgbShift;
uniform float u_multiplier;
uniform float u_shade;
uniform float u_iridescence;
layout(location = 0) out vec4 fragColor;

float bnoise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec4 inputColor = texture(tDiffuse, vUv);
  vec2 screenUv = u_viewportRect.xy + vUv * u_viewportRect.zw;
  if (screenUv.x < 0.0 || screenUv.x > 1.0 || screenUv.y < 0.0 || screenUv.y > 1.0) {
    fragColor = inputColor;
    return;
  }

  vec4 data = texture(u_screenPaintTexture, screenUv);
  if (data.z + data.w < 0.002) {
    fragColor = inputColor;
    return;
  }

  vec2 bn = vec2(bnoise(gl_FragCoord.xy + 17.0), bnoise(gl_FragCoord.xy + 29.0));
  data += (vec4(bn.yx, bn.xy) - 0.5) * (1.0 / 255.0);

  float weight = (data.z + data.w) * 0.5;
  vec2 vel = (0.5 - data.xy - 0.001) * 2.0 * weight;

  // Viewport-space smear step converted cleanly into local surface UV
  vec2 stepScreen = vel * (u_amount / 4.0) * u_screenPaintTexelSize * u_multiplier;
  vec2 stepLocal = stepScreen / max(u_viewportRect.zw, vec2(0.05));
  float stepLen = length(stepLocal);
  if (stepLen > 0.0065) stepLocal *= 0.0065 / stepLen;

  vec2 p = vUv + bn * stepLocal;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 9; i++) {
    acc += texture(tDiffuse, clamp(p, 0.0, 1.0));
    p += stepLocal;
  }
  acc /= 9.0;

  // Subtle thin-film iridescent rim along the wake edges (from surface-tension effects.ts)
  if (u_iridescence > 0.0) {
    vec2 tx = u_screenPaintTexelSize * 2.0;
    float bx = texture(u_screenPaintTexture, screenUv + vec2(tx.x, 0.0)).z
             - texture(u_screenPaintTexture, screenUv - vec2(tx.x, 0.0)).z;
    float by = texture(u_screenPaintTexture, screenUv + vec2(0.0, tx.y)).z
             - texture(u_screenPaintTexture, screenUv - vec2(0.0, tx.y)).z;
    float edge = smoothstep(0.025, 0.19, length(vec2(bx, by))) * smoothstep(0.02, 0.14, data.z);
    float film = data.z * 2.4 + (data.x - data.y) * 1.5 + bn.x * 0.08;
    vec3 thin = 0.5 + 0.5 * cos(6.28318 * (film + vec3(0.0, 0.33, 0.67)));
    vec3 pearl = mix(vec3(0.94), thin, 0.48);

    float luma = dot(acc.rgb, vec3(0.2126, 0.7152, 0.0722));
    float lightMask = smoothstep(0.55, 0.90, luma);
    vec3 darkOut = acc.rgb + pearl * (1.0 - acc.rgb * 0.65) * edge * u_iridescence * acc.a;
    vec3 lightOut = mix(acc.rgb, acc.rgb * mix(vec3(0.84), pearl, 0.65), edge * u_iridescence * 1.15);
    acc.rgb = mix(darkOut, lightOut, lightMask);
  }

  // Whisper-subtle wake sheen on trailing dispersion
  float vMag = max(abs(vel.x), abs(vel.y));
  vec3 fringe = sin(vec3(vel.x + vel.y) * 28.0 + vec3(0.0, 2.0, 4.0) * u_rgbShift)
              * smoothstep(0.42, -0.6, weight) * u_shade * vMag * acc.a;
  acc.rgb = clamp(acc.rgb + fringe, 0.0, 1.0);

  fragColor = vec4(acc.rgb, acc.a);
}
`;

export const SCREEN_PAINT_SHADERS = {
  PLAIN_FRAG,
  PAINT_FRAG,
  FILL_FRAG,
  BLUR9_FRAG,
  DISP_FRAG,
  DISTORT_FRAG: SCREEN_PAINT_DISTORT_GLSL3
};

export function supportsHalfFloatRenderTarget(renderer) {
  try {
    const gl = renderer.getContext();
    return Boolean(gl && gl.getExtension('EXT_color_buffer_float'));
  } catch {
    return false;
  }
}

function makeTarget(w, h, type = THREE.UnsignedByteType) {
  return new THREE.WebGLRenderTarget(w, h, {
    type,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false
  });
}

function makePass(fragmentShader, uniforms = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FS_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false
  });
}

/**
 * Single viewport-space ScreenPaint simulation for ThreeStage.jsx.
 * Ported directly from `shifatmasud/surface-tension/src/gl/systems/ScreenPaint.ts`.
 */
export class ScreenPaint {
  constructor(renderer, halfFloat) {
    this.renderer = renderer;
    this.halfFloat = halfFloat;
    this.awake = 95;
    this.live = false;
    this.tracker = createScreenPaintCursorTracker();

    // ScreenPaint.ts tuning constants
    this.pushStrength = 25;
    this.velocityDissipation = 0.975;
    this.weight1Dissipation = 0.95;
    this.weight2Dissipation = 0.8;
    this.curlScale = 0.02;
    this.curlStrength = 3;
    this.accelerationDissipation = 0.8;
    this.minRadius = 0;
    this.maxRadius = 40;
    this.radiusDistanceRange = 100;

    this.from = new THREE.Vector4();
    this.to = new THREE.Vector4();
    this.vel = new THREE.Vector2();
    this.started = false;

    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.geo = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.Mesh(this.geo);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);

    this.fillMat = makePass(FILL_FRAG);
    this.copyMat = makePass(PLAIN_FRAG, { u_tex: { value: null } });
    this.blurMat = makePass(BLUR9_FRAG, {
      u_texture: { value: null },
      u_delta: { value: new THREE.Vector2() }
    });
    this.dispMat = makePass(DISP_FRAG, {
      u_tex: { value: null },
      u_tx: { value: new THREE.Vector2(1, 1) }
    });
    this.paintMat = makePass(PAINT_FRAG, {
      u_prevPaintTexture: { value: null },
      u_lowPaintTexture: { value: null },
      u_paintTexelSize: { value: new THREE.Vector2(1, 1) },
      u_drawFrom: { value: this.from },
      u_drawTo: { value: this.to },
      u_vel: { value: this.vel },
      u_pushStrength: { value: this.pushStrength },
      u_curlScale: { value: this.curlScale },
      u_curlStrength: { value: this.curlStrength },
      u_dissipations: { value: new THREE.Vector3(0.975, 0.95, 0.8) }
    });

    this.prev = makeTarget(8, 8);
    this.curr = makeTarget(8, 8);
    this.low = makeTarget(4, 4);
    this.lowBlur = makeTarget(4, 4);
    this.disp = makeTarget(16, 16, halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType);
    this.unsub = subscribeScreenPaintInput(() => {
      this.live = true;
      this.awake = 0;
    });
    this.resize();
  }

  get texture() {
    return this.disp.texture;
  }

  get simWidth() {
    return this.curr.width;
  }

  get simHeight() {
    return this.curr.height;
  }

  blit(mat, target) {
    this.mesh.material = mat;
    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
    this.renderer.setRenderTarget(prevTarget);
    this.renderer.autoClear = prevAutoClear;
  }

  refine() {
    this.dispMat.uniforms.u_tex.value = this.curr.texture;
    this.dispMat.uniforms.u_tx.value.set(1 / this.curr.width, 1 / this.curr.height);
    this.blit(this.dispMat, this.disp);
  }

  resize() {
    const vw = Math.max(1, window.innerWidth || 1024);
    const vh = Math.max(1, window.innerHeight || 768);
    const [rw, rh] = referenceRenderSize(vw, vh);
    const pw = Math.max(8, rw >> 2);
    const ph = Math.max(8, rh >> 2);
    const lw = Math.max(4, rw >> 3);
    const lh = Math.max(4, rh >> 3);
    this.maxRadius = Math.max(40, vw / 20);
    if (pw === this.curr.width && ph === this.curr.height) return;

    const had = this.curr.width > 8;
    const prev = makeTarget(pw, ph);
    const curr = makeTarget(pw, ph);
    const low = makeTarget(lw, lh);
    const lowBlur = makeTarget(lw, lh);
    for (const t of [prev, curr, low, lowBlur]) this.blit(this.fillMat, t);
    if (had) {
      const sx = pw / this.curr.width;
      const sy = ph / this.curr.height;
      this.to.x *= sx;
      this.to.y *= sy;
      this.from.x *= sx;
      this.from.y *= sy;
      this.to.z *= sy;
      this.from.z *= sy;
      this.copyMat.uniforms.u_tex.value = this.curr.texture;
      this.blit(this.copyMat, curr);
      this.blit(this.copyMat, prev);
      this.blit(this.copyMat, low);
    }
    this.prev.dispose();
    this.curr.dispose();
    this.low.dispose();
    this.lowBlur.dispose();
    this.prev = prev;
    this.curr = curr;
    this.low = low;
    this.lowBlur = lowBlur;
    this.paintMat.uniforms.u_paintTexelSize.value.set(1 / pw, 1 / ph);
    if (!had) this.vel.set(0, 0);
    this.disp.setSize(pw * 2, ph * 2);
    this.refine();
  }

  update(dt) {
    this.resize();
    const vw = Math.max(1, window.innerWidth || 1024);
    const vh = Math.max(1, window.innerHeight || 768);
    const pw = this.curr.width;
    const ph = this.curr.height;

    const swap = this.prev;
    this.prev = this.curr;
    this.curr = swap;

    const { px, prevPx, moved, ever } = this.tracker.sample();
    const d = moved ? Math.hypot(px[0] - prevPx[0], px[1] - prevPx[1]) : 0;
    let radius = moved
      ? this.minRadius + Math.min(1, d / this.radiusDistanceRange) * (this.maxRadius - this.minRadius)
      : 0;
    if (!ever) radius = 0;
    radius = (radius / vh) * ph;

    this.from.copy(this.to);
    const mx = ever ? (px[0] / vw) * 2 - 1 : 0;
    const my = ever ? 1 - (px[1] / vh) * 2 : 0;
    this.to.set(((mx + 1) * pw) / 2, ((my + 1) * ph) / 2, radius, 1);
    if (!this.started) {
      this.from.copy(this.to);
      this.started = true;
    }

    this.vel.x = this.vel.x * this.accelerationDissipation + (this.to.x - this.from.x) * dt * 0.8;
    this.vel.y = this.vel.y * this.accelerationDissipation + (this.to.y - this.from.y) * dt * 0.8;

    const u = this.paintMat.uniforms;
    u.u_prevPaintTexture.value = this.prev.texture;
    u.u_lowPaintTexture.value = this.low.texture;
    u.u_dissipations.value.set(
      this.velocityDissipation,
      this.weight1Dissipation,
      this.weight2Dissipation
    );
    this.blit(this.paintMat, this.curr);

    this.copyMat.uniforms.u_tex.value = this.curr.texture;
    this.blit(this.copyMat, this.low);

    this.blurMat.uniforms.u_texture.value = this.low.texture;
    this.blurMat.uniforms.u_delta.value.set((8 / this.low.width) * 0.25, 0);
    this.blit(this.blurMat, this.lowBlur);

    this.blurMat.uniforms.u_texture.value = this.lowBlur.texture;
    this.blurMat.uniforms.u_delta.value.set(0, (8 / this.low.height) * 0.25);
    this.blit(this.blurMat, this.low);

    this.refine();

    this.awake = radius > 0 ? 0 : this.awake + 1;
    this.live = this.awake < 95;
  }

  dispose() {
    if (this.unsub) this.unsub();
    this.prev.dispose();
    this.curr.dispose();
    this.low.dispose();
    this.lowBlur.dispose();
    this.disp.dispose();
    this.fillMat.dispose();
    this.copyMat.dispose();
    this.blurMat.dispose();
    this.dispMat.dispose();
    this.paintMat.dispose();
    this.geo.dispose();
  }
}

export class ScreenPaintDistort {
  constructor() {
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.geo = new THREE.PlaneGeometry(2, 2);
    this.mat = makePass(SCREEN_PAINT_DISTORT_GLSL3, {
      tDiffuse: { value: null },
      u_screenPaintTexture: { value: null },
      u_screenPaintTexelSize: { value: new THREE.Vector2(1, 1) },
      u_viewportRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      u_amount: { value: 3.0 },
      u_rgbShift: { value: 0.45 },
      u_multiplier: { value: 5.0 },
      u_shade: { value: 0.14 },
      u_iridescence: { value: 0.14 }
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
  }

  render(renderer, sceneTex, paint, viewportRect) {
    const u = this.mat.uniforms;
    u.tDiffuse.value = sceneTex;
    u.u_screenPaintTexture.value = paint.texture;
    u.u_screenPaintTexelSize.value.set(1 / Math.max(1, paint.simWidth), 1 / Math.max(1, paint.simHeight));
    u.u_viewportRect.value.set(viewportRect[0], viewportRect[1], viewportRect[2], viewportRect[3]);
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    renderer.autoClear = prevAutoClear;
  }

  dispose() {
    this.mat.dispose();
    this.geo.dispose();
  }
}
