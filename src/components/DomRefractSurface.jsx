import React, { useEffect, useRef, useState } from 'react';
import { FLUID_SHADERS, getViewportTrailMetrics } from './fluidTrail.js';

/**
 * Progressive-enhancement HTML-in-Canvas live DOM refraction surface (Chrome 157+ / Edge 157+).
 * - Supported browsers: wraps live HTML in `<canvas content="drawable">` with `<div drawable="">`,
 *   sizes texture backing via `canvas.getElementImageDefaultSize(el)`, uploads via 5-arg
 *   `gl.texElementSubImage2D` inside `onpaint`, syncs hit-testing/a11y via
 *   `canvas.updateElementGeometry`, and runs the shared liquid-glass + whisper-subtle iridescent rim
 *   shader directly over live text, buttons, and inputs—including mobile touch glides.
 * - Unsupported browsers (Safari, Firefox, older Chromium, or `prefers-reduced-motion: reduce`):
 *   renders plain semantic HTML with zero `<canvas>`, zero WebGL context, and zero layout shift.
 */

export function supportsHtmlInCanvas() {
  if (typeof window === 'undefined' || typeof HTMLCanvasElement === 'undefined') return false;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  if (!('content' in HTMLCanvasElement.prototype)) return false;
  if (typeof HTMLCanvasElement.prototype.requestPaint !== 'function') return false;
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  if (typeof WebGL2RenderingContext.prototype.texElementSubImage2D !== 'function') return false;
  return true;
}

const GLSL3_HEADER = '#version 300 es\n';

const RAW_VERT = `${GLSL3_HEADER}
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

/**
 * Display-space DOM liquid-glass refraction with whisper-subtle dual-polarity thin-film rims.
 * Uses viewport-consistent physical pixel lens warp (`uMaxOffset`) so shorter DOM surfaces on
 * mobile still exhibit crisp, legible glass refraction.
 */
const DOM_DISTORT_FRAG = `${GLSL3_HEADER}
precision highp float;
in vec2 vUv;
uniform sampler2D tDiffuse;
uniform sampler2D tTrail;
uniform vec2 uTrailTexel;
uniform vec2 uBead;
uniform float uAspect;
uniform float uBeadRadius;
uniform float uMaxOffset;
uniform float uZoom;
uniform float uTrailAmount;
uniform float uTrailShade;
uniform float uTrailRGBShift;
uniform float uIridescence;
layout(location = 0) out vec4 fragColor;

float bnoise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec4 inputColor = texture(tDiffuse, vUv);
  vec2 bn = vec2(bnoise(gl_FragCoord.xy + 17.0), bnoise(gl_FragCoord.xy + 29.0));

  vec4 data = texture(tTrail, vUv);
  data += (vec4(bn.yx, bn.xy) - 0.5) * (1.0 / 255.0);
  float weight = (data.z + data.w) * 0.5;

  if (weight < 0.0025) {
    fragColor = inputColor;
    return;
  }

  vec2 tx = uTrailTexel * 2.0;
  float wl = texture(tTrail, vUv - vec2(tx.x, 0.0)).z;
  float wr = texture(tTrail, vUv + vec2(tx.x, 0.0)).z;
  float wd = texture(tTrail, vUv - vec2(0.0, tx.y)).z;
  float wu = texture(tTrail, vUv + vec2(0.0, tx.y)).z;
  vec2 slope = vec2(wr - wl, wu - wd);
  float tilt = length(slope);

  vec2 toBead = (vUv - uBead) * vec2(uAspect, 1.0);
  float beadR = length(toBead);
  float bead = weight * smoothstep(uBeadRadius, uBeadRadius * 0.14, beadR);

  vec2 off = -toBead * bead * uZoom - slope * uTrailAmount * weight;
  float ol = length(off);
  if (ol > uMaxOffset) off *= uMaxOffset / ol;
  float edge = smoothstep(0.008, 0.10, tilt);
  float dispersion = uTrailRGBShift * (0.02 + 0.95 * edge);

  vec4 sR = texture(tDiffuse, clamp(vUv + off * (1.0 + dispersion), 0.0, 1.0));
  vec4 sG = texture(tDiffuse, clamp(vUv + off, 0.0, 1.0));
  vec4 sB = texture(tDiffuse, clamp(vUv + off * (1.0 - dispersion), 0.0, 1.0));

  vec3 col = vec3(sR.r, sG.g, sB.b);
  float alpha = max(sG.a, max(sR.a, sB.a));

  float crest = smoothstep(0.016, 0.085, tilt) * weight;
  float gain = 1.0 + (crest * 0.035 + bead * 0.012) * uTrailShade;
  col *= gain;

  // Whisper-subtle dual-polarity thin-film iridescent rim
  float rim = smoothstep(0.024, 0.088, tilt)
            * (1.0 - smoothstep(0.11, 0.22, tilt) * 0.45)
            * smoothstep(0.06, 0.42, weight);
  vec2 rimDir = slope / max(tilt, 1e-4);
  float keyCatch = 0.45 + 0.55 * max(0.0, dot(rimDir, normalize(vec2(0.55, 0.83))));
  float phase = tilt * 12.0 + weight * 2.8 + atan(slope.y, slope.x) * 0.55 + beadR * 3.0;
  vec3 spectrum = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.0944, 4.1888));
  float iridStrength = rim * keyCatch * uIridescence;

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float lightMask = smoothstep(0.55, 0.90, luma);
  vec3 darkGlint = mix(vec3(0.95), spectrum, 0.45) * (1.0 - col * 0.72);
  vec3 lightTint = mix(vec3(1.0), mix(vec3(0.84), spectrum, 0.52), iridStrength * 1.1);

  vec3 darkOut = col + darkGlint * iridStrength * alpha;
  vec3 lightOut = col * lightTint;
  col = mix(darkOut, lightOut, lightMask);

  fragColor = vec4(clamp(col, 0.0, 1.0), alpha);
}
`;

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(gl, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, RAW_VERT);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'position');
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createFbo(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { fbo, tex, width: w, height: h };
}

function disposeFbo(gl, target) {
  if (!target) return;
  if (target.fbo) gl.deleteFramebuffer(target.fbo);
  if (target.tex) gl.deleteTexture(target.tex);
}

function createRawFluidEngine(gl) {
  const paintProg = createProgram(gl, GLSL3_HEADER + FLUID_SHADERS.PAINT_FRAG);
  const fillProg = createProgram(gl, GLSL3_HEADER + FLUID_SHADERS.FILL_FRAG);
  const blurProg = createProgram(gl, GLSL3_HEADER + FLUID_SHADERS.BLUR_FRAG);
  const dispProg = createProgram(gl, GLSL3_HEADER + FLUID_SHADERS.DISP_FRAG);
  const copyProg = createProgram(gl, GLSL3_HEADER + FLUID_SHADERS.PLAIN_FRAG);
  const distortProg = createProgram(gl, DOM_DISTORT_FRAG);
  if (!paintProg || !fillProg || !blurProg || !dispProg || !copyProg || !distortProg) {
    return null;
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const uPaint = {
    prev: gl.getUniformLocation(paintProg, 'u_prevPaintTexture'),
    low: gl.getUniformLocation(paintProg, 'u_lowPaintTexture'),
    texel: gl.getUniformLocation(paintProg, 'u_paintTexelSize'),
    from: gl.getUniformLocation(paintProg, 'u_drawFrom'),
    to: gl.getUniformLocation(paintProg, 'u_drawTo'),
    vel: gl.getUniformLocation(paintProg, 'u_vel'),
    push: gl.getUniformLocation(paintProg, 'u_pushStrength'),
    curlScale: gl.getUniformLocation(paintProg, 'u_curlScale'),
    curlStrength: gl.getUniformLocation(paintProg, 'u_curlStrength'),
    diss: gl.getUniformLocation(paintProg, 'u_dissipations')
  };
  const uBlur = {
    tex: gl.getUniformLocation(blurProg, 'u_texture'),
    delta: gl.getUniformLocation(blurProg, 'u_delta')
  };
  const uDisp = {
    tex: gl.getUniformLocation(dispProg, 'u_tex'),
    tx: gl.getUniformLocation(dispProg, 'u_tx')
  };
  const uCopy = { tex: gl.getUniformLocation(copyProg, 'u_tex') };
  const uDistort = {
    diffuse: gl.getUniformLocation(distortProg, 'tDiffuse'),
    trail: gl.getUniformLocation(distortProg, 'tTrail'),
    texel: gl.getUniformLocation(distortProg, 'uTrailTexel'),
    bead: gl.getUniformLocation(distortProg, 'uBead'),
    aspect: gl.getUniformLocation(distortProg, 'uAspect'),
    beadRadius: gl.getUniformLocation(distortProg, 'uBeadRadius'),
    maxOffset: gl.getUniformLocation(distortProg, 'uMaxOffset'),
    zoom: gl.getUniformLocation(distortProg, 'uZoom'),
    amount: gl.getUniformLocation(distortProg, 'uTrailAmount'),
    shade: gl.getUniformLocation(distortProg, 'uTrailShade'),
    rgbShift: gl.getUniformLocation(distortProg, 'uTrailRGBShift'),
    irid: gl.getUniformLocation(distortProg, 'uIridescence')
  };

  let prev = createFbo(gl, 8, 8);
  let curr = createFbo(gl, 8, 8);
  let low = createFbo(gl, 4, 4);
  let lowBlur = createFbo(gl, 4, 4);
  let disp = createFbo(gl, 16, 16);

  const initMetrics = getViewportTrailMetrics();
  const state = {
    width: 1,
    height: 1,
    maxRadius: initMetrics.brushCssPx,
    radiusDistanceRange: initMetrics.radiusDistanceRange,
    awake: 90,
    live: false,
    from: [0, 0, 0, 1],
    to: [0, 0, 0, 1],
    vel: [0, 0],
    pending: [0, 0],
    prevPx: [-1, -1],
    px: [-1, -1],
    beadU: 0.5,
    beadV: 0.5,
    moved: false,
    started: false,
    hasPointer: false,
    fresh: false
  };

  const drawPass = (prog, target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.width : gl.drawingBufferWidth, target ? target.height : gl.drawingBufferHeight);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const fillTarget = (target) => {
    drawPass(fillProg, target);
  };

  const refine = () => {
    gl.useProgram(dispProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curr.tex);
    gl.uniform1i(uDisp.tex, 0);
    gl.uniform2f(uDisp.tx, 1 / curr.width, 1 / curr.height);
    drawPass(dispProg, disp);
  };

  const resize = (cssW, cssH) => {
    const metrics = getViewportTrailMetrics();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1) || 1;
    const w = Math.max(64, cssW) * dpr;
    const h = Math.max(64, cssH) * dpr;
    const pw = Math.max(8, Math.floor(w) >> 2);
    const ph = Math.max(8, Math.floor(h) >> 2);
    const lw = Math.max(4, Math.floor(w) >> 3);
    const lh = Math.max(4, Math.floor(h) >> 3);
    state.width = Math.max(1, cssW);
    state.height = Math.max(1, cssH);
    state.maxRadius = metrics.brushCssPx;
    state.radiusDistanceRange = metrics.radiusDistanceRange;
    if (pw === curr.width && ph === curr.height) return;

    disposeFbo(gl, prev);
    disposeFbo(gl, curr);
    disposeFbo(gl, low);
    disposeFbo(gl, lowBlur);
    disposeFbo(gl, disp);
    prev = createFbo(gl, pw, ph);
    curr = createFbo(gl, pw, ph);
    low = createFbo(gl, lw, lh);
    lowBlur = createFbo(gl, lw, lh);
    disp = createFbo(gl, pw * 2, ph * 2);
    fillTarget(prev);
    fillTarget(curr);
    fillTarget(low);
    fillTarget(lowBlur);
    refine();
  };

  const pointer = (lx, ly, cssW, cssH) => {
    state.pending[0] = lx;
    state.pending[1] = ly;
    state.beadU = Math.max(0, Math.min(1, lx / Math.max(1, cssW)));
    state.beadV = Math.max(0, Math.min(1, 1 - ly / Math.max(1, cssH)));
    state.moved = true;
    state.live = true;
    if (!state.hasPointer) {
      state.hasPointer = true;
      state.fresh = true;
    }
  };

  const release = () => {
    state.px[0] = -1;
    state.px[1] = -1;
    state.prevPx[0] = -1;
    state.prevPx[1] = -1;
    state.started = false;
    state.hasPointer = false;
    state.fresh = false;
    state.vel[0] = 0;
    state.vel[1] = 0;
  };

  const step = (dt) => {
    const pw = curr.width;
    const ph = curr.height;
    const swap = prev;
    prev = curr;
    curr = swap;

    const wasMoved = state.moved;
    state.moved = false;
    if (wasMoved) {
      state.prevPx[0] = state.px[0];
      state.prevPx[1] = state.px[1];
      state.px[0] = state.pending[0];
      state.px[1] = state.pending[1];
    }
    const snap = wasMoved && state.fresh;
    if (snap) {
      state.fresh = false;
      state.prevPx[0] = state.px[0];
      state.prevPx[1] = state.px[1];
      state.vel[0] = 0;
      state.vel[1] = 0;
    }

    let radius = 0;
    if (state.px[0] >= 0 && state.prevPx[0] >= 0 && !snap) {
      const d = Math.hypot(state.px[0] - state.prevPx[0], state.px[1] - state.prevPx[1]);
      radius = state.maxRadius * Math.min(1, d / state.radiusDistanceRange);
    }
    if (!wasMoved) radius = 0;
    radius = (radius / state.height) * ph;

    state.from = [...state.to];
    const mx = (state.px[0] / state.width) * 2 - 1;
    const my = 1 - (state.px[1] / state.height) * 2;
    state.to = [((mx + 1) * pw) / 2, ((my + 1) * ph) / 2, radius, 1];
    if (!state.started || snap) {
      state.from = [...state.to];
      state.started = true;
    }

    state.vel[0] = state.vel[0] * 0.8 + (state.to[0] - state.from[0]) * dt * 0.8;
    state.vel[1] = state.vel[1] * 0.8 + (state.to[1] - state.from[1]) * dt * 0.8;

    gl.useProgram(paintProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prev.tex);
    gl.uniform1i(uPaint.prev, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, low.tex);
    gl.uniform1i(uPaint.low, 1);
    gl.uniform2f(uPaint.texel, 1 / pw, 1 / ph);
    gl.uniform4f(uPaint.from, state.from[0], state.from[1], state.from[2], state.from[3]);
    gl.uniform4f(uPaint.to, state.to[0], state.to[1], state.to[2], state.to[3]);
    gl.uniform2f(uPaint.vel, state.vel[0], state.vel[1]);
    gl.uniform1f(uPaint.push, 25);
    gl.uniform1f(uPaint.curlScale, 0.02);
    gl.uniform1f(uPaint.curlStrength, 3);
    gl.uniform3f(uPaint.diss, 0.975, 0.95, 0.8);
    drawPass(paintProg, curr);

    gl.useProgram(copyProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curr.tex);
    gl.uniform1i(uCopy.tex, 0);
    drawPass(copyProg, low);

    gl.useProgram(blurProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, low.tex);
    gl.uniform1i(uBlur.tex, 0);
    gl.uniform2f(uBlur.delta, (8 / low.width) * 0.25, 0);
    drawPass(blurProg, lowBlur);

    gl.bindTexture(gl.TEXTURE_2D, lowBlur.tex);
    gl.uniform2f(uBlur.delta, 0, (8 / low.height) * 0.25);
    drawPass(blurProg, low);

    refine();

    state.awake = radius > 0 ? 0 : state.awake + 1;
    state.live = state.awake < 90;
  };

  const composite = (domTex, aspect) => {
    const beadRadiusUV = Math.min(0.45, (state.maxRadius * 2.2) / Math.max(1, state.height));
    const maxOffsetUV = Math.min(0.042, Math.max(0.012, 8.5 / Math.max(1, state.height)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(distortProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, domTex);
    gl.uniform1i(uDistort.diffuse, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, disp.tex);
    gl.uniform1i(uDistort.trail, 1);
    gl.uniform2f(uDistort.texel, 1 / Math.max(1, disp.width), 1 / Math.max(1, disp.height));
    gl.uniform2f(uDistort.bead, state.beadU, state.beadV);
    gl.uniform1f(uDistort.aspect, aspect);
    gl.uniform1f(uDistort.beadRadius, beadRadiusUV);
    gl.uniform1f(uDistort.maxOffset, maxOffsetUV);
    gl.uniform1f(uDistort.zoom, 0.22);
    gl.uniform1f(uDistort.amount, 0.26);
    gl.uniform1f(uDistort.shade, 0.42);
    gl.uniform1f(uDistort.rgbShift, 0.16);
    gl.uniform1f(uDistort.irid, 0.08);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const dispose = () => {
    disposeFbo(gl, prev);
    disposeFbo(gl, curr);
    disposeFbo(gl, low);
    disposeFbo(gl, lowBlur);
    disposeFbo(gl, disp);
    gl.deleteProgram(paintProg);
    gl.deleteProgram(fillProg);
    gl.deleteProgram(blurProg);
    gl.deleteProgram(dispProg);
    gl.deleteProgram(copyProg);
    gl.deleteProgram(distortProg);
    gl.deleteBuffer(vbo);
    gl.deleteVertexArray(vao);
  };

  return { state, resize, pointer, release, step, composite, dispose };
}

export function DomRefractSurface({ className = '', style = undefined, children }) {
  const [hicState, setHicState] = useState(() => (supportsHtmlInCanvas() ? 'active' : 'fallback:unsupported'));
  const enabled = hicState === 'active';
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const drawableRef = useRef(null);
  const engineRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!enabled) return undefined;
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const drawableEl = drawableRef.current;
    if (!host || !canvas || !drawableEl) return undefined;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
    if (!gl || typeof gl.texElementSubImage2D !== 'function') {
      setHicState('fallback:gl');
      return undefined;
    }

    const engine = createRawFluidEngine(gl);
    if (!engine) {
      setHicState('fallback:shader');
      return undefined;
    }
    engineRef.current = engine;

    const domTex = gl.createTexture();
    const texState = { width: 0, height: 0, uploaded: false };
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    let lastTick = performance.now();
    let uploadFailures = 0;
    let disposed = false;

    const measureTargetSize = () => {
      // 1. Official Chrome 157+ WebGL API for natural element texture size in canvas grid pixels
      if (typeof canvas.getElementImageDefaultSize === 'function') {
        try {
          const def = canvas.getElementImageDefaultSize(drawableEl);
          if (def && def.width > 0 && def.height > 0) {
            const naturalW = Math.ceil(def.width);
            const naturalH = Math.ceil(def.height);
            const clamped = naturalW > maxTex || naturalH > maxTex;
            return {
              width: Math.min(maxTex, naturalW),
              height: Math.min(maxTex, naturalH),
              useExplicitSize: clamped
            };
          }
        } catch {
          // Fall through to captureElementImage / canvas backing store
        }
      }
      // 2. Snapshot fallback
      if (typeof canvas.captureElementImage === 'function') {
        try {
          const elementImage = canvas.captureElementImage(drawableEl);
          const naturalW = Math.ceil(elementImage.width);
          const naturalH = Math.ceil(elementImage.height);
          elementImage.close();
          if (naturalW > 0 && naturalH > 0) {
            const clamped = naturalW > maxTex || naturalH > maxTex;
            return {
              width: Math.min(maxTex, naturalW),
              height: Math.min(maxTex, naturalH),
              useExplicitSize: clamped
            };
          }
        } catch {
          return null;
        }
      }
      // 3. Backing store fallback
      const width = Math.min(maxTex, Math.max(0, canvas.width));
      const height = Math.min(maxTex, Math.max(0, canvas.height));
      return width > 0 && height > 0 ? { width, height, useExplicitSize: false } : null;
    };

    const uploadDom = () => {
      const size = measureTargetSize();
      if (!size) return false;
      const { width, height, useExplicitSize } = size;

      gl.bindTexture(gl.TEXTURE_2D, domTex);
      if (texState.width !== width || texState.height !== height) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        texState.width = width;
        texState.height = height;
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try {
        if (useExplicitSize) {
          gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, drawableEl, { width, height });
        } else {
          gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, drawableEl);
        }
      } catch {
        gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, drawableEl, { width, height });
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      texState.uploaded = true;
      uploadFailures = 0;
      return true;
    };

    const scheduleFrame = () => {
      if (disposed || rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        if (!disposed && engine.state.live) {
          canvas.requestPaint();
        }
      });
    };

    const handlePaint = (event) => {
      if (disposed) return;
      const changed = event && Array.isArray(event.changedElements)
        ? event.changedElements.length > 0
        : true;
      if (!texState.uploaded || changed) {
        try {
          if (!uploadDom()) {
            if (uploadFailures < 3) {
              uploadFailures += 1;
              canvas.requestPaint();
            }
            return;
          }
        } catch {
          uploadFailures += 1;
          if (uploadFailures >= 3) {
            setHicState('fallback:upload');
          } else {
            canvas.requestPaint();
          }
          return;
        }
      }

      const now = performance.now();
      const dt = Math.min(1 / 20, Math.max(1 / 120, (now - lastTick) / 1000));
      lastTick = now;

      const cssW = Math.max(1, canvas.clientWidth);
      const cssH = Math.max(1, canvas.clientHeight);
      if (engine.state.live) {
        engine.resize(cssW, cssH);
        engine.step(dt);
      }

      engine.composite(domTex, cssW / cssH);
      if (typeof canvas.updateElementGeometry === 'function') {
        try {
          const ow = Math.max(1, drawableEl.offsetWidth || cssW);
          const oh = Math.max(1, drawableEl.offsetHeight || cssH);
          const m = new DOMMatrix();
          m.a = cssW / ow;
          m.d = cssH / oh;
          canvas.updateElementGeometry(drawableEl, { canvasTransform: m });
        } catch {
          // Ignore transient geometry sync error before first layout
        }
      }

      if (engine.state.live) scheduleFrame();
    };

    canvas.addEventListener('paint', handlePaint);

    // Passive touch listeners so Android Chrome touch glides feed the refraction trail smoothly
    // while `touch-action: pan-y` preserves native vertical scrolling.
    const feedClientPoint = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      engine.pointer(clientX - r.left, clientY - r.top, r.width, r.height);
      if (!rafRef.current) canvas.requestPaint();
    };
    const onTouchStart = (e) => {
      const t = e.touches && e.touches[0];
      if (t) feedClientPoint(t.clientX, t.clientY);
    };
    const onTouchMove = (e) => {
      const t = e.touches && e.touches[0];
      if (t) feedClientPoint(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      engine.release();
    };
    host.addEventListener('touchstart', onTouchStart, { passive: true });
    host.addEventListener('touchmove', onTouchMove, { passive: true });
    host.addEventListener('touchend', onTouchEnd, { passive: true });
    host.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // 1. Keep canvas CSS height synced to its live drawable subtree (prevents 150px canvas collapse)
    const syncHeight = () => {
      const h = Math.ceil(drawableEl.offsetHeight);
      if (h > 0 && canvas.style.height !== `${h}px`) {
        canvas.style.height = `${h}px`;
      }
    };
    syncHeight();
    const innerObserver = new ResizeObserver(syncHeight);
    innerObserver.observe(drawableEl);

    // 2. Keep canvas backing store synced to exact device pixels (Chrome 157 mandatory practice)
    const supportsDpc =
      typeof ResizeObserverEntry !== 'undefined' &&
      'devicePixelContentBoxSize' in ResizeObserverEntry.prototype;
    const canvasObserver = new ResizeObserver(([entry]) => {
      const dpc = entry.devicePixelContentBoxSize;
      const dpr = window.devicePixelRatio || 1;
      const nextW = Math.min(
        maxTex,
        Math.max(1, dpc ? dpc[0].inlineSize : Math.round(entry.contentRect.width * dpr))
      );
      const nextH = Math.min(
        maxTex,
        Math.max(1, dpc ? dpc[0].blockSize : Math.round(entry.contentRect.height * dpr))
      );
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        canvas.requestPaint();
      }
    });
    canvasObserver.observe(canvas, supportsDpc ? { box: 'device-pixel-content-box' } : {});
    canvas.requestPaint();

    return () => {
      disposed = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      canvas.removeEventListener('paint', handlePaint);
      host.removeEventListener('touchstart', onTouchStart);
      host.removeEventListener('touchmove', onTouchMove);
      host.removeEventListener('touchend', onTouchEnd);
      host.removeEventListener('touchcancel', onTouchEnd);
      innerObserver.disconnect();
      canvasObserver.disconnect();
      gl.deleteTexture(domTex);
      engine.dispose();
      engineRef.current = null;
    };
  }, [enabled]);

  if (!enabled) {
    return (
      <div className={className} style={style} data-hic={hicState}>
        {children}
      </div>
    );
  }

  const feedPointer = (e) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    if (e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    engine.pointer(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    if (!rafRef.current) {
      canvas.requestPaint();
    }
  };

  const onPointerLeave = () => {
    const engine = engineRef.current;
    if (engine) engine.release();
  };

  return (
    <div
      ref={hostRef}
      className={`dom-refract-host ${className}`}
      style={style}
      data-hic={hicState}
      onPointerDown={feedPointer}
      onPointerMove={feedPointer}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerLeave}
    >
      <canvas ref={canvasRef} className="dom-refract-canvas" content="drawable">
        <div ref={drawableRef} className="dom-refract-inner" drawable="">
          {children}
        </div>
      </canvas>
    </div>
  );
}
