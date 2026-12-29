import * as THREE from 'three';

/**
 * Screen-paint cursor trail shader + liquid-glass refraction composite with whisper-subtle iridescent rims.
 * Ported directly from `shifatmasud/starfall` (`src/gl/fluidTrail.ts` + `DistortShader` in `src/gl/PostFX.tsx`),
 * adapted to run standalone on Three.js 0.188+ in display space (post-tone-map FramebufferTexture) so idle
 * and active frames have 0% background whitewash, 0% exposure shift, and 100% native MSAA glass optics.
 *
 * Trail radius and lens bead are anchored to full viewport dimensions (`getViewportTrailMetrics`) so the
 * physical trail size is identical across Hero, Catalog cards, Modal, and HTML-in-Canvas DOM surfaces.
 */

export function getViewportTrailMetrics() {
  const vw = typeof window !== 'undefined' ? window.innerWidth || 1024 : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight || 768 : 768;
  const vpMin = Math.min(vw, vh);
  const brushCssPx = Math.max(28, Math.min(44, vpMin * 0.055));
  return {
    vpMin,
    brushCssPx,
    radiusDistanceRange: brushCssPx * 2.4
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

const BLUR_FRAG = /* glsl */ `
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
 * Display-space liquid-glass refraction composite with whisper-subtle thin-film iridescent rims.
 * Operates directly on the finished sRGB FramebufferTexture (`toneMapped: false`, no ACES re-run)
 * so untouched pixels pass through bit-for-bit identically with zero background whitewash.
 */
const DISTORT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const DISTORT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform sampler2D tTrail;
uniform vec2 uTrailTexel;
uniform vec2 uBead;
uniform float uAspect;
uniform float uBeadRadius;
uniform float uZoom;
uniform float uTrailAmount;
uniform float uTrailShade;
uniform float uTrailRGBShift;
uniform float uIridescence;

float bnoise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec4 inputColor = texture2D(tDiffuse, vUv);
  vec2 bn = vec2(bnoise(gl_FragCoord.xy + 17.0), bnoise(gl_FragCoord.xy + 29.0));

  vec4 data = texture2D(tTrail, vUv);
  data += (vec4(bn.yx, bn.xy) - 0.5) * (1.0 / 255.0);
  float weight = (data.z + data.w) * 0.5;

  if (weight < 0.0025) {
    gl_FragColor = vec4(inputColor.rgb, 1.0);
    return;
  }

  vec2 tx = uTrailTexel * 2.0;
  float wl = texture2D(tTrail, vUv - vec2(tx.x, 0.0)).z;
  float wr = texture2D(tTrail, vUv + vec2(tx.x, 0.0)).z;
  float wd = texture2D(tTrail, vUv - vec2(0.0, tx.y)).z;
  float wu = texture2D(tTrail, vUv + vec2(0.0, tx.y)).z;
  vec2 slope = vec2(wr - wl, wu - wd);
  float tilt = length(slope);

  vec2 toBead = (vUv - uBead) * vec2(uAspect, 1.0);
  float beadR = length(toBead);
  float bead = weight * smoothstep(uBeadRadius, uBeadRadius * 0.14, beadR);

  vec2 off = -toBead * bead * uZoom - slope * uTrailAmount * weight;
  float ol = length(off);
  if (ol > 0.012) off *= 0.012 / ol;
  float edge = smoothstep(0.008, 0.10, tilt);
  float dispersion = uTrailRGBShift * (0.02 + 0.95 * edge);

  vec3 col;
  col.r = texture2D(tDiffuse, clamp(vUv + off * (1.0 + dispersion), 0.0, 1.0)).r;
  col.g = texture2D(tDiffuse, clamp(vUv + off, 0.0, 1.0)).g;
  col.b = texture2D(tDiffuse, clamp(vUv + off * (1.0 - dispersion), 0.0, 1.0)).b;

  // Delicate meniscus highlight strictly on the steepest liquid crest
  float crest = smoothstep(0.016, 0.085, tilt) * weight;
  float gain = 1.0 + (crest * 0.045 + bead * 0.015) * uTrailShade;
  col *= gain;

  // Whisper-subtle thin-film iridescence kissing only the sharpest beveled rim edge
  float rim = smoothstep(0.024, 0.088, tilt)
            * (1.0 - smoothstep(0.11, 0.22, tilt) * 0.45)
            * smoothstep(0.06, 0.42, weight);
  vec2 rimDir = slope / max(tilt, 1e-4);
  float keyCatch = 0.45 + 0.55 * max(0.0, dot(rimDir, normalize(vec2(0.55, 0.83))));
  float phase = tilt * 12.0 + weight * 2.8 + atan(slope.y, slope.x) * 0.55 + beadR * 3.0;
  vec3 spectrum = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.0944, 4.1888));
  vec3 iridTint = mix(vec3(0.95), spectrum, 0.45);
  float iridStrength = rim * keyCatch * uIridescence;
  col += iridTint * (1.0 - col * 0.72) * iridStrength;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

/** Shared GLSL3 screen-paint fluid simulation shaders reused by both ThreeStage and HTML-in-Canvas DomRefractSurface. */
export const FLUID_SHADERS = {
  FS_VERT,
  PLAIN_FRAG,
  PAINT_FRAG,
  FILL_FRAG,
  BLUR_FRAG,
  DISP_FRAG
};

function makeTarget(w, h, halfFloat = false) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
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

/** Probe real RGBA16F render-target completeness (ported from starfall/src/gl/capabilities.ts). */
export function supportsHalfFloatRenderTarget(renderer) {
  try {
    const gl = renderer.getContext();
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return false;
    const tex = gl.createTexture();
    const fb = gl.createFramebuffer();
    if (!tex || !fb) return false;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 2, 2, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    return ok;
  } catch {
    return false;
  }
}

export class FluidTrail {
  constructor(renderer, halfFloat = false, cssWidth = 400, cssHeight = 300) {
    const metrics = getViewportTrailMetrics();
    this.pushStrength = 25;
    this.velocityDissipation = 0.975;
    this.weight1Dissipation = 0.95;
    this.weight2Dissipation = 0.8;
    this.curlScale = 0.02;
    this.curlStrength = 3;
    this.accelerationDissipation = 0.8;
    this.radiusDistanceRange = metrics.radiusDistanceRange;
    this.maxRadius = metrics.brushCssPx;

    this.awake = 90;
    this.live = false;

    this.renderer = renderer;
    this.prev = makeTarget(1, 1);
    this.curr = makeTarget(1, 1);
    this.low = makeTarget(1, 1);
    this.lowBlur = makeTarget(1, 1);
    this.disp = makeTarget(2, 2, halfFloat);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.from = new THREE.Vector4();
    this.to = new THREE.Vector4();
    this.vel = new THREE.Vector2();
    this.pending = new THREE.Vector2();
    this.prevPx = new THREE.Vector2(-1, -1);
    this.px = new THREE.Vector2(-1, -1);
    this._texelSize = new THREE.Vector2(1, 1);
    this.moved = false;
    this.started = false;
    this.hasPointer = false;
    this.fresh = false;
    this.width = 1;
    this.height = 1;

    this.paintMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: PAINT_FRAG,
      uniforms: {
        u_prevPaintTexture: { value: null },
        u_lowPaintTexture: { value: null },
        u_paintTexelSize: { value: new THREE.Vector2() },
        u_drawFrom: { value: this.from },
        u_drawTo: { value: this.to },
        u_vel: { value: this.vel },
        u_pushStrength: { value: 25 },
        u_curlScale: { value: 0.02 },
        u_curlStrength: { value: 3 },
        u_dissipations: { value: new THREE.Vector3() }
      },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    });
    this.fillMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: FILL_FRAG,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    });
    this.blurMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: { u_texture: { value: null }, u_delta: { value: new THREE.Vector2() } },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    });
    this.dispMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: DISP_FRAG,
      uniforms: { u_tex: { value: null }, u_tx: { value: new THREE.Vector2(1, 1) } },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    });
    this.copyMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: PLAIN_FRAG,
      uniforms: { u_tex: { value: null } },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fillMat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.resize(cssWidth, cssHeight);
  }

  get texture() {
    return this.disp.texture;
  }

  get texelSize() {
    return this._texelSize.set(1 / Math.max(1, this.disp.width), 1 / Math.max(1, this.disp.height));
  }

  get beadRadiusUV() {
    return Math.min(0.45, (this.maxRadius * 2.2) / Math.max(1, this.height));
  }

  draw(material, to) {
    const gl = this.renderer;
    const previous = gl.getRenderTarget();
    this.quad.material = material;
    gl.setRenderTarget(to);
    gl.render(this.scene, this.camera);
    gl.setRenderTarget(previous);
  }

  resize(cssWidth, cssHeight) {
    const metrics = getViewportTrailMetrics();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1) || 1;
    let w = Math.max(64, cssWidth) * dpr;
    let h = Math.max(64, cssHeight) * dpr;
    const MAX = 2560 * 1440;
    if (w * h > MAX) {
      const a = w / h;
      h = Math.sqrt(MAX / a);
      w = Math.ceil(h * a);
      h = Math.ceil(h);
    }
    const pw = Math.max(8, Math.floor(w) >> 2);
    const ph = Math.max(8, Math.floor(h) >> 2);
    const lw = Math.max(4, Math.floor(w) >> 3);
    const lh = Math.max(4, Math.floor(h) >> 3);
    this.width = Math.max(1, cssWidth);
    this.height = Math.max(1, cssHeight);
    this.maxRadius = metrics.brushCssPx;
    this.radiusDistanceRange = metrics.radiusDistanceRange;
    if (pw === this.curr.width && ph === this.curr.height) return;

    const old = this.curr;
    const had = old.width > 1;
    this.prev.dispose();
    this.low.dispose();
    this.lowBlur.dispose();
    this.prev = makeTarget(pw, ph);
    this.curr = makeTarget(pw, ph);
    this.low = makeTarget(lw, lh);
    this.lowBlur = makeTarget(lw, lh);
    this.disp.setSize(pw * 2, ph * 2);
    for (const t of [this.prev, this.curr, this.low, this.lowBlur]) this.draw(this.fillMat, t);
    this.paintMat.uniforms.u_paintTexelSize.value.set(1 / pw, 1 / ph);
    if (had) {
      this.copyMat.uniforms.u_tex.value = old.texture;
      this.draw(this.copyMat, this.curr);
      this.draw(this.copyMat, this.prev);
      this.draw(this.copyMat, this.low);
    }
    old.dispose();
    this.refine();
  }

  blurInPlace(radius) {
    const u = this.blurMat.uniforms;
    const k = 0.25;
    u.u_texture.value = this.low.texture;
    u.u_delta.value.set((radius / this.low.width) * k, 0);
    this.draw(this.blurMat, this.lowBlur);
    u.u_texture.value = this.lowBlur.texture;
    u.u_delta.value.set(0, (radius / this.low.height) * k);
    this.draw(this.blurMat, this.low);
  }

  refine() {
    this.dispMat.uniforms.u_tex.value = this.curr.texture;
    this.dispMat.uniforms.u_tx.value.set(1 / this.curr.width, 1 / this.curr.height);
    this.draw(this.dispMat, this.disp);
  }

  pointer(x, y) {
    this.pending.set(x, y);
    this.moved = true;
    this.live = true;
    if (!this.hasPointer) {
      this.hasPointer = true;
      this.fresh = true;
    }
  }

  release() {
    this.px.set(-1, -1);
    this.prevPx.set(-1, -1);
    this.started = false;
    this.hasPointer = false;
    this.fresh = false;
    this.vel.set(0, 0);
  }

  update(dt) {
    const u = this.paintMat.uniforms;
    const pw = this.curr.width;
    const ph = this.curr.height;

    const swap = this.prev;
    this.prev = this.curr;
    this.curr = swap;
    u.u_prevPaintTexture.value = this.prev.texture;

    const wasMoved = this.moved;
    this.moved = false;
    if (wasMoved) {
      this.prevPx.copy(this.px);
      this.px.copy(this.pending);
    }
    const snap = wasMoved && this.fresh;
    if (snap) {
      this.fresh = false;
      this.prevPx.copy(this.px);
      this.vel.set(0, 0);
    }

    let radius = 0;
    if (this.px.x >= 0 && this.prevPx.x >= 0 && !snap) {
      const d = Math.hypot(this.px.x - this.prevPx.x, this.px.y - this.prevPx.y);
      radius = this.maxRadius * Math.min(1, d / this.radiusDistanceRange);
    }
    if (!wasMoved) radius = 0;
    radius = (radius / this.height) * ph;

    this.from.copy(this.to);
    const mx = (this.px.x / this.width) * 2 - 1;
    const my = 1 - (this.px.y / this.height) * 2;
    this.to.set(((mx + 1) * pw) / 2, ((my + 1) * ph) / 2, radius, 1);
    if (!this.started || snap) {
      this.from.copy(this.to);
      this.started = true;
    }

    const step = new THREE.Vector2(this.to.x - this.from.x, this.to.y - this.from.y).multiplyScalar(dt * 0.8);
    this.vel.multiplyScalar(this.accelerationDissipation).add(step);

    u.u_pushStrength.value = this.pushStrength;
    u.u_curlScale.value = this.curlScale;
    u.u_curlStrength.value = this.curlStrength;
    u.u_dissipations.value.set(
      this.velocityDissipation,
      this.weight1Dissipation,
      this.weight2Dissipation
    );

    u.u_lowPaintTexture.value = this.low.texture;
    this.draw(this.paintMat, this.curr);
    this.copyMat.uniforms.u_tex.value = this.curr.texture;
    this.draw(this.copyMat, this.low);
    this.blurInPlace(8);
    this.refine();

    this.awake = radius > 0 ? 0 : this.awake + 1;
    this.live = this.awake < 90;
  }

  dispose() {
    for (const t of [this.prev, this.curr, this.low, this.lowBlur, this.disp]) t.dispose();
    this.quad.geometry.dispose();
    this.paintMat.dispose();
    this.fillMat.dispose();
    this.blurMat.dispose();
    this.dispMat.dispose();
    this.copyMat.dispose();
  }
}

export class ScreenPaintDistort {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: DISTORT_VERT,
      fragmentShader: DISTORT_FRAG,
      uniforms: {
        tDiffuse: { value: null },
        tTrail: { value: null },
        uTrailTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
        uBead: { value: new THREE.Vector2(0.5, 0.5) },
        uAspect: { value: 1.333 },
        uBeadRadius: { value: 0.16 },
        uZoom: { value: 0.18 },
        uTrailAmount: { value: 0.20 },
        uTrailShade: { value: 0.42 },
        uTrailRGBShift: { value: 0.16 },
        uIridescence: { value: 0.075 }
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  render(renderer, sceneTexture, trail, beadU, beadV, aspect) {
    const u = this.mat.uniforms;
    u.tDiffuse.value = sceneTexture;
    u.tTrail.value = trail.texture;
    u.uTrailTexel.value.copy(trail.texelSize);
    u.uBead.value.set(beadU, beadV);
    u.uAspect.value = aspect;
    u.uBeadRadius.value = trail.beadRadiusUV;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.quad.geometry.dispose();
    this.mat.dispose();
  }
}
