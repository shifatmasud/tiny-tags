import React, { useEffect, useRef, useState } from 'react';
import {
  SCREEN_PAINT_SHADERS,
  createScreenPaintCursorTracker,
  getViewportRect,
  referenceRenderSize,
  subscribeScreenPaintInput
} from './fluidTrail.js';

/**
 * Progressive-enhancement HTML-in-Canvas live DOM refraction surface (Chrome 157+ / Edge 157+).
 * - Runs the exact viewport-space `ScreenPaint` fluid trail & 9-tap directional smear + subtle
 *   iridescent wake shader ported from `shifatmasud/surface-tension` (`ScreenPaint.ts` + `effects.ts`).
 * - Samples the trail in viewport coordinates (`u_viewportRect`) driven by the shared document-level
 *   touch + mouse stream so strokes glide seamlessly across DOM sections and 3D stages with constant
 *   physical size.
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

function createRawScreenPaintEngine(gl) {
  const paintProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.PAINT_FRAG);
  const fillProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.FILL_FRAG);
  const blurProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.BLUR9_FRAG);
  const dispProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.DISP_FRAG);
  const copyProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.PLAIN_FRAG);
  const distortProg = createProgram(gl, GLSL3_HEADER + SCREEN_PAINT_SHADERS.DISTORT_FRAG);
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
    paint: gl.getUniformLocation(distortProg, 'u_screenPaintTexture'),
    texel: gl.getUniformLocation(distortProg, 'u_screenPaintTexelSize'),
    viewportRect: gl.getUniformLocation(distortProg, 'u_viewportRect'),
    amount: gl.getUniformLocation(distortProg, 'u_amount'),
    rgbShift: gl.getUniformLocation(distortProg, 'u_rgbShift'),
    multiplier: gl.getUniformLocation(distortProg, 'u_multiplier'),
    shade: gl.getUniformLocation(distortProg, 'u_shade'),
    irid: gl.getUniformLocation(distortProg, 'u_iridescence')
  };

  let prev = createFbo(gl, 8, 8);
  let curr = createFbo(gl, 8, 8);
  let low = createFbo(gl, 4, 4);
  let lowBlur = createFbo(gl, 4, 4);
  let disp = createFbo(gl, 16, 16);

  const tracker = createScreenPaintCursorTracker();
  const state = {
    maxRadius: 40,
    radiusDistanceRange: 100,
    awake: 95,
    live: false,
    from: [0, 0, 0, 1],
    to: [0, 0, 0, 1],
    vel: [0, 0],
    started: false
  };

  const drawPass = (prog, target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(
      0,
      0,
      target ? target.width : gl.drawingBufferWidth,
      target ? target.height : gl.drawingBufferHeight
    );
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const refine = () => {
    gl.useProgram(dispProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curr.tex);
    gl.uniform1i(uDisp.tex, 0);
    gl.uniform2f(uDisp.tx, 1 / curr.width, 1 / curr.height);
    drawPass(dispProg, disp);
  };

  const resize = () => {
    const vw = Math.max(1, window.innerWidth || 1024);
    const vh = Math.max(1, window.innerHeight || 768);
    const [rw, rh] = referenceRenderSize(vw, vh);
    const pw = Math.max(8, rw >> 2);
    const ph = Math.max(8, rh >> 2);
    const lw = Math.max(4, rw >> 3);
    const lh = Math.max(4, rh >> 3);
    state.maxRadius = Math.max(40, vw / 20);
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
    drawPass(fillProg, prev);
    drawPass(fillProg, curr);
    drawPass(fillProg, low);
    drawPass(fillProg, lowBlur);
    refine();
  };

  const step = (dt) => {
    resize();
    const vw = Math.max(1, window.innerWidth || 1024);
    const vh = Math.max(1, window.innerHeight || 768);
    const pw = curr.width;
    const ph = curr.height;

    const swap = prev;
    prev = curr;
    curr = swap;

    const { px, prevPx, moved, ever } = tracker.sample();
    const d = moved ? Math.hypot(px[0] - prevPx[0], px[1] - prevPx[1]) : 0;
    let radius = moved ? state.maxRadius * Math.min(1, d / state.radiusDistanceRange) : 0;
    if (!ever) radius = 0;
    radius = (radius / vh) * ph;

    state.from = [...state.to];
    const mx = ever ? (px[0] / vw) * 2 - 1 : 0;
    const my = ever ? 1 - (px[1] / vh) * 2 : 0;
    state.to = [((mx + 1) * pw) / 2, ((my + 1) * ph) / 2, radius, 1];
    if (!state.started) {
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
    state.live = state.awake < 95;
  };

  const composite = (domTex, viewportRect) => {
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
    gl.uniform1i(uDistort.paint, 1);
    gl.uniform2f(uDistort.texel, 1 / Math.max(1, curr.width), 1 / Math.max(1, curr.height));
    gl.uniform4f(uDistort.viewportRect, viewportRect[0], viewportRect[1], viewportRect[2], viewportRect[3]);
    gl.uniform1f(uDistort.amount, 3.0);
    gl.uniform1f(uDistort.rgbShift, 0.45);
    gl.uniform1f(uDistort.multiplier, 5.0);
    gl.uniform1f(uDistort.shade, 0.14);
    gl.uniform1f(uDistort.irid, 0.14);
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

  resize();
  return { state, resize, step, composite, dispose };
}

export function DomRefractSurface({ className = '', style = undefined, children }) {
  const [hicState, setHicState] = useState(() =>
    supportsHtmlInCanvas() ? 'active' : 'fallback:unsupported'
  );
  const enabled = hicState === 'active';
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const drawableRef = useRef(null);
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

    const engine = createRawScreenPaintEngine(gl);
    if (!engine) {
      setHicState('fallback:shader');
      return undefined;
    }

    const domTex = gl.createTexture();
    const texState = { width: 0, height: 0, uploaded: false };
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    let lastTick = performance.now();
    let uploadFailures = 0;
    let isVisible = true;
    let disposed = false;

    const measureTargetSize = () => {
      if (typeof canvas.getElementImageDefaultSize === 'function') {
        try {
          const def = canvas.getElementImageDefaultSize(drawableEl);
          if (def && def.width > 0 && def.height > 0) {
            const naturalW = Math.ceil(def.width);
            const naturalH = Math.ceil(def.height);
            return {
              width: Math.min(maxTex, naturalW),
              height: Math.min(maxTex, naturalH),
              useExplicitSize: naturalW > maxTex || naturalH > maxTex
            };
          }
        } catch {
          // Fall through
        }
      }
      if (typeof canvas.captureElementImage === 'function') {
        try {
          const elementImage = canvas.captureElementImage(drawableEl);
          const naturalW = Math.ceil(elementImage.width);
          const naturalH = Math.ceil(elementImage.height);
          elementImage.close();
          if (naturalW > 0 && naturalH > 0) {
            return {
              width: Math.min(maxTex, naturalW),
              height: Math.min(maxTex, naturalH),
              useExplicitSize: naturalW > maxTex || naturalH > maxTex
            };
          }
        } catch {
          return null;
        }
      }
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
        if (!disposed && isVisible && engine.state.live) {
          canvas.requestPaint();
        }
      });
    };

    const handlePaint = (event) => {
      if (disposed) return;
      const changed =
        event && Array.isArray(event.changedElements)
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

      if (engine.state.live) {
        engine.step(dt);
      }

      const cssW = Math.max(1, canvas.clientWidth);
      const cssH = Math.max(1, canvas.clientHeight);
      engine.composite(domTex, getViewportRect(canvas));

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

      if (isVisible && engine.state.live) scheduleFrame();
    };

    canvas.addEventListener('paint', handlePaint);

    // Wake this visible surface whenever global document touch or mouse moves
    const unsubInput = subscribeScreenPaintInput(() => {
      engine.state.live = true;
      engine.state.awake = 0;
      if (isVisible && !rafRef.current) {
        canvas.requestPaint();
      }
    });

    const visObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isVisible = Boolean(entry && entry.isIntersecting);
              if (isVisible && engine.state.live && !rafRef.current) {
                canvas.requestPaint();
              }
            },
            { rootMargin: '120px 0px' }
          )
        : null;
    if (visObserver) visObserver.observe(host);

    const syncHeight = () => {
      const h = Math.ceil(drawableEl.offsetHeight);
      if (h > 0 && canvas.style.height !== `${h}px`) {
        canvas.style.height = `${h}px`;
      }
    };
    syncHeight();
    const innerObserver = new ResizeObserver(syncHeight);
    innerObserver.observe(drawableEl);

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
      unsubInput();
      if (visObserver) visObserver.disconnect();
      canvas.removeEventListener('paint', handlePaint);
      innerObserver.disconnect();
      canvasObserver.disconnect();
      gl.deleteTexture(domTex);
      engine.dispose();
    };
  }, [enabled]);

  if (!enabled) {
    return (
      <div className={className} style={style} data-hic={hicState}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`dom-refract-host ${className}`}
      style={style}
      data-hic={hicState}
    >
      <canvas ref={canvasRef} className="dom-refract-canvas" content="drawable">
        <div ref={drawableRef} className="dom-refract-inner" drawable="">
          {children}
        </div>
      </canvas>
    </div>
  );
}
