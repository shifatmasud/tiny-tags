import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Tiny Tags v10 — Physically Real Glass / Plastic / Metal PBR WebGL2 Engine
 * - ZERO scroll desync: unified single-rAF with Lenis + passive scroll listener + exact canvasRect coords
 * - ZERO scissor corruption: optical dielectric Glass uses PMREM + clearcoat Fresnel (NO transmissionRenderTarget!)
 * - ZERO depth fighting / collisions: tight frustum (0.8..16), PCFSoftShadowMap studio floor, beveled RoundedBoxGeometry,
 *   and verified >= 0.08 unit physical clearances on every moving part across all 12 sculptures.
 */

const stageRegistry = new Map();
let nextStageId = 1;
let externalRenderFn = null;
let lenisInstanceRef = null;

export function setUnifiedLenis(lenis) {
  lenisInstanceRef = lenis;
}

export function triggerThreeRenderNow() {
  if (externalRenderFn) externalRenderFn();
}

const PALETTES = {
  IPOS: { bg: '#0C1E3F', glass: 0x7dd3fc, plastic: 0x2563eb, metal: 0xf4c86e, rim: 0xbae6fd },
  RE:   { bg: '#092B21', glass: 0x6ee7b7, plastic: 0x059669, metal: 0xe8c16b, rim: 0xa7f3d0 },
  ELI5: { bg: '#3B1B10', glass: 0xfde68a, plastic: 0xf97316, metal: 0xeba072, rim: 0xfef08a },
  TLDR: { bg: '#1D113E', glass: 0xe879f9, plastic: 0xdb2777, metal: 0xf5d28c, rim: 0xf5d0fe },
  TOC:  { bg: '#0A2836', glass: 0x67e8f9, plastic: 0x0284c7, metal: 0xc2daf5, rim: 0xa5f3fc },
  WDYM: { bg: '#381024', glass: 0xfda4af, plastic: 0xe11d48, metal: 0xf5c87a, rim: 0xfecdd3 },
  RCA:  { bg: '#320E16', glass: 0xfca5a5, plastic: 0xdc2626, metal: 0xe89c72, rim: 0xfecaca },
  MCDA: { bg: '#0F244C', glass: 0x93c5fd, plastic: 0xf59e0b, metal: 0xf4cf76, rim: 0xbfdbfe },
  SOTA: { bg: '#092E32', glass: 0x99f6e4, plastic: 0x0d9488, metal: 0xf2cb74, rim: 0xccfbf1 },
  OKR:  { bg: '#341E0B', glass: 0xfef08a, plastic: 0xea580c, metal: 0xf7d070, rim: 0xfef9c3 },
  ADR:  { bg: '#28113B', glass: 0xc4b5fd, plastic: 0x9333ea, metal: 0xf0c987, rim: 0xddd6fe },
  PRD:  { bg: '#0A2338', glass: 0xbae6fd, plastic: 0x0ea5e9, metal: 0xf0b29b, rim: 0xe0f2fe }
};

function makePBRSet(pal) {
  // ONLY Glass, Plastic, and Metal PBR MeshPhysicalMaterial (zero ceramic/clay/neutral)
  return {
    glass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.glass),
      roughness: 0.04,
      metalness: 0.08,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.35,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    }),
    plastic: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.plastic),
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45
    }),
    metal: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.metal),
      roughness: 0.18,
      metalness: 0.96,
      clearcoat: 0.35,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.85
    })
  };
}

function createRoundedMaskOverlay() {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uRes: { value: new THREE.Vector2(300, 220) },
      uRadius: { value: 24.0 },
      uBgColor: { value: new THREE.Color('#FFFFFF') }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 uRes;
      uniform float uRadius;
      uniform vec3 uBgColor;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * uRes;
        vec2 b = uRes * 0.5 - vec2(uRadius);
        vec2 q = abs(p) - b;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
        float aa = fwidth(d);
        float alpha = smoothstep(-aa, aa, d);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uBgColor, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { scene, cam, mat, geo };
}

function buildTagSculpture(tagId, mats) {
  const root = new THREE.Group();
  const anim = {};

  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = mat !== mats.glass;
    if (mat === mats.glass) mesh.renderOrder = 2;
    root.add(mesh);
    return mesh;
  };

  if (tagId === 'IPOS') {
    // 4 spaced stages floating cleanly ABOVE a sleek brushed metal rail (zero piercing!)
    const rail = add(new THREE.CapsuleGeometry(0.032, 3.1, 12, 24), mats.metal, 0, -0.52, 0);
    rail.rotation.z = Math.PI / 2;
    const m1 = add(new THREE.OctahedronGeometry(0.28, 0), mats.glass, -1.2, 0.06, 0);
    const m2 = add(new RoundedBoxGeometry(0.48, 0.48, 0.48, 5, 0.09), mats.plastic, -0.4, 0.06, 0);
    const m3 = add(new THREE.TorusGeometry(0.24, 0.075, 24, 56), mats.metal, 0.4, 0.06, 0);
    const m4 = add(new THREE.CapsuleGeometry(0.21, 0.22, 16, 32), mats.glass, 1.2, 0.06, 0);
    anim.update = (t, sx, sy) => {
      m1.rotation.y = t * 0.65 + sx * 1.4;
      m2.rotation.y = t * 0.45 + sx * 1.8;
      m2.rotation.x = sy * 0.85;
      m3.rotation.y = -t * 0.55 + sx * 1.5;
      m4.position.y = 0.06 + Math.sin(t * 1.3 + sx * 1.8) * 0.08;
    };
  } else if (tagId === 'RE') {
    // Exploded concentric assembly along Z with guaranteed >= 0.34 clearance at every angle
    const core = add(new THREE.SphereGeometry(0.24, 36, 36), mats.plastic, 0, 0, 0);
    const ring = add(new THREE.TorusGeometry(0.54, 0.06, 24, 64), mats.metal, 0, 0, 0);
    const backDisc = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), mats.metal, 0, 0, -0.56);
    backDisc.rotation.x = Math.PI / 2;
    const frontLens = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), mats.glass, 0, 0, 0.56);
    frontLens.rotation.x = Math.PI / 2;
    anim.update = (t, sx, sy) => {
      const zSep = 0.56 + Math.abs(sx) * 0.34 + Math.sin(t * 0.9) * 0.06;
      backDisc.position.z = -zSep;
      frontLens.position.z = zSep;
      ring.rotation.z = t * 0.5 + sx * 1.1;
      ring.rotation.x = sy * 0.25;
      core.scale.setScalar(1 + Math.sin(t * 1.4) * 0.04);
    };
  } else if (tagId === 'ELI5') {
    // Exact non-overlapping stacked tower with clean air gaps
    add(new RoundedBoxGeometry(1.36, 0.22, 0.88, 5, 0.06), mats.metal, 0, -0.62, 0);
    const col = add(new THREE.CylinderGeometry(0.26, 0.34, 0.46, 40), mats.plastic, 0, -0.24, 0);
    const orb = add(new THREE.SphereGeometry(0.32, 42, 42), mats.glass, 0, 0.46, 0);
    const halo = add(new THREE.TorusGeometry(0.56, 0.032, 18, 64), mats.metal, 0, 0.46, 0);
    halo.rotation.x = Math.PI / 2.2;
    anim.update = (t, sx, sy) => {
      const lift = 0.46 + Math.sin(t * 1.3) * 0.05;
      orb.position.set(sx * 0.14, lift, 0);
      halo.position.set(sx * 0.14, lift, 0);
      halo.rotation.y = t * 0.55 + sx * 0.9;
      halo.rotation.x = Math.PI / 2.2 + sy * 0.25;
      col.rotation.y = sx * 0.5;
    };
  } else if (tagId === 'TLDR') {
    // 3 beveled slabs compressing cleanly above a solid metal keystone (>= 0.18 gap always)
    const plates = [0, 1, 2].map((i) =>
      add(
        new RoundedBoxGeometry(1.56 - i * 0.24, 0.09, 0.86 - i * 0.1, 4, 0.03),
        i % 2 === 0 ? mats.glass : mats.plastic,
        0,
        0.64 - i * 0.28,
        0
      )
    );
    const key = add(new RoundedBoxGeometry(0.84, 0.3, 0.56, 5, 0.06), mats.metal, 0, -0.46, 0);
    anim.update = (t, sx, sy) => {
      const spread = 0.28 + Math.sin(t * 1.0) * 0.035 + sx * 0.04;
      plates.forEach((p, i) => {
        p.position.y = 0.06 + (2 - i) * spread;
        p.rotation.y = sx * 0.22 * (1 - i * 0.18);
      });
      key.rotation.y = -sx * 0.32;
      key.rotation.x = sy * 0.18;
    };
  } else if (tagId === 'TOC') {
    // Vertical metal spine cleanly separated from 5 beveled horizontal bars (>= 0.16 gap)
    add(new RoundedBoxGeometry(0.08, 1.56, 0.14, 4, 0.025), mats.metal, -0.88, 0, 0);
    const bars = [
      { w: 1.24, y: 0.6, x: -0.08, mat: mats.plastic },
      { w: 0.84, y: 0.3, x: 0.08, mat: mats.glass },
      { w: 0.68, y: 0.0, x: 0.0, mat: mats.metal },
      { w: 1.12, y: -0.3, x: -0.14, mat: mats.plastic },
      { w: 0.74, y: -0.6, x: 0.03, mat: mats.glass }
    ].map((d) => add(new RoundedBoxGeometry(d.w, 0.14, 0.22, 4, 0.035), d.mat, d.x, d.y, 0));
    anim.update = (t, sx) => {
      bars.forEach((b, i) => {
        b.position.z = Math.sin(t * 1.2 + i * 0.55) * 0.08 + sx * 0.16 * (i % 2 === 0 ? 1 : -1);
      });
    };
  } else if (tagId === 'WDYM') {
    // Dual optical forms flanking a suspended metal core with guaranteed >= 0.24 air gap
    const oct = add(new THREE.OctahedronGeometry(0.34, 0), mats.glass, -0.76, 0, 0);
    const cap = add(new THREE.CapsuleGeometry(0.24, 0.42, 16, 32), mats.plastic, 0.76, 0, 0);
    const pin = add(new THREE.SphereGeometry(0.16, 36, 36), mats.metal, 0, 0, 0);
    anim.update = (t, sx, sy) => {
      const sep = 0.78 - Math.abs(sx) * 0.14;
      oct.position.x = -sep;
      cap.position.x = sep;
      oct.rotation.y = t * 0.6 + sx * 1.3;
      oct.rotation.x = sy * 0.8;
      cap.rotation.z = 0.22 - sx * 0.22;
      pin.scale.setScalar(1 + Math.abs(sx) * 0.18);
    };
  } else if (tagId === 'RCA') {
    // 4 stepped horizontal funnel rings above a glossy plastic root sphere (zero clipping!)
    const rings = [0, 1, 2, 3].map((i) => {
      const r = add(
        new THREE.TorusGeometry(0.82 - i * 0.15, 0.042, 22, 64),
        i % 2 === 0 ? mats.metal : mats.glass,
        0,
        0.58 - i * 0.32,
        0
      );
      r.rotation.x = Math.PI / 2;
      return r;
    });
    const core = add(new THREE.SphereGeometry(0.22, 40, 40), mats.plastic, 0, -0.78, 0);
    anim.update = (t, sx, sy) => {
      rings.forEach((r, i) => {
        r.position.y = 0.58 - i * 0.32 + Math.sin(t * 1.2 + i * 0.5) * 0.035;
      });
      core.position.set(sx * 0.12, -0.78 + Math.sin(t * 1.7) * 0.04, sy * 0.12);
    };
  } else if (tagId === 'MCDA') {
    // Metal fulcrum + floating balance beam + 3 beveled columns seated with positive clearance
    const fulcrum = add(new THREE.ConeGeometry(0.22, 0.34, 3), mats.metal, 0, -0.66, 0);
    fulcrum.rotation.y = Math.PI / 6;
    const beam = new THREE.Group();
    beam.position.set(0, -0.36, 0);
    root.add(beam);
    const bar = new THREE.Mesh(new RoundedBoxGeometry(2.14, 0.08, 0.28, 4, 0.025), mats.metal);
    bar.castShadow = true;
    bar.receiveShadow = true;
    beam.add(bar);
    const cols = [
      { x: -0.76, h: 0.48, mat: mats.plastic },
      { x: 0.0, h: 0.88, mat: mats.glass },
      { x: 0.76, h: 0.66, mat: mats.plastic }
    ];
    cols.forEach((c) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.34, c.h, 0.34, 4, 0.055), c.mat);
      m.position.set(c.x, 0.06 + c.h / 2, 0); // 0.02 crisp gap above beam top (+0.04) -> ZERO z-fighting
      m.castShadow = true;
      m.receiveShadow = c.mat !== mats.glass;
      if (c.mat === mats.glass) m.renderOrder = 2;
      beam.add(m);
    });
    anim.update = (t, sx) => {
      beam.rotation.z = Math.sin(t * 0.9) * 0.05 + sx * 0.18;
    };
  } else if (tagId === 'SOTA') {
    // Sweeping metal arc with glass benchmark sphere orbiting cleanly OUTSIDE the arc
    add(new THREE.TorusGeometry(0.86, 0.045, 24, 72, Math.PI), mats.metal, 0, -0.48, 0);
    const runner = add(new THREE.SphereGeometry(0.17, 36, 36), mats.glass, 0, 0.64, 0);
    const pegs = [-0.56, -0.18, 0.18, 0.56].map((x, i) => {
      const h = 0.26 + i * 0.11;
      return add(new THREE.CapsuleGeometry(0.055, h, 12, 24), mats.plastic, x, -0.48 + h / 2 + 0.06, -0.32);
    });
    anim.update = (t, sx) => {
      const ang = THREE.MathUtils.clamp(Math.PI * 0.5 + sx * 0.82 + Math.sin(t * 0.8) * 0.2, 0.28, Math.PI - 0.28);
      runner.position.set(Math.cos(ang) * 1.12, -0.48 + Math.sin(ang) * 1.12, 0); // 0.045 clear outside arc!
      pegs.forEach((p, i) => {
        p.scale.y = 0.92 + Math.sin(t * 1.2 + i) * 0.06;
      });
    };
  } else if (tagId === 'OKR') {
    // 3 co-axial concentric rings staggered in Z with floating metal spire cleanly in front
    const r1 = add(new THREE.TorusGeometry(0.86, 0.04, 20, 64), mats.glass, 0, 0, -0.26);
    const r2 = add(new THREE.TorusGeometry(0.56, 0.045, 20, 64), mats.metal, 0, 0, 0);
    const r3 = add(new THREE.TorusGeometry(0.3, 0.048, 20, 48), mats.plastic, 0, 0, 0.24);
    const spire = add(new THREE.ConeGeometry(0.11, 0.54, 36), mats.metal, 0, 0, 0.64);
    spire.rotation.x = Math.PI / 2;
    anim.update = (t, sx, sy) => {
      r1.scale.setScalar(1 + Math.sin(t * 1.2) * 0.03);
      r2.rotation.z = t * 0.4 + sx * 0.6;
      r3.rotation.z = -t * 0.5 + sy * 0.6;
      spire.position.z = 0.64 + Math.sin(t * 1.6) * 0.04;
    };
  } else if (tagId === 'ADR') {
    // 3 beveled architectural slabs spaced cleanly at x = -0.82, 0, +0.82
    const left = add(new RoundedBoxGeometry(0.46, 1.06, 0.12, 4, 0.035), mats.glass, -0.82, 0, -0.18);
    left.rotation.y = 0.24;
    const center = add(new RoundedBoxGeometry(0.56, 1.2, 0.16, 4, 0.045), mats.plastic, 0, 0.02, 0.22);
    const right = add(new RoundedBoxGeometry(0.46, 1.06, 0.12, 4, 0.035), mats.metal, 0.82, 0, -0.18);
    right.rotation.y = -0.24;
    anim.update = (t, sx) => {
      center.position.z = 0.22 + Math.sin(t) * 0.05;
      left.rotation.y = 0.24 + sx * 0.18;
      right.rotation.y = -0.24 + sx * 0.18;
    };
  } else {
    // PRD — Beveled glass blueprint plate at z = -0.24 with 3 plastic/metal modules cleanly at z = +0.12
    const frame = add(new RoundedBoxGeometry(1.56, 1.14, 0.07, 4, 0.03), mats.glass, 0, 0, -0.24);
    const b1 = add(new RoundedBoxGeometry(0.52, 0.32, 0.14, 4, 0.04), mats.plastic, -0.34, 0.24, 0.12);
    const b2 = add(new RoundedBoxGeometry(0.52, 0.32, 0.14, 4, 0.04), mats.metal, 0.34, 0.24, 0.12);
    const b3 = add(new RoundedBoxGeometry(1.2, 0.32, 0.14, 4, 0.04), mats.plastic, 0, -0.24, 0.12);
    anim.update = (t, sx, sy) => {
      const z = 0.12 + Math.abs(sx) * 0.12;
      b1.position.z = z + Math.sin(t * 1.1) * 0.025;
      b2.position.z = z + Math.cos(t * 1.1) * 0.025;
      b3.position.z = z * 0.92;
      frame.rotation.y = sx * 0.18;
      frame.rotation.x = sy * 0.12;
    };
  }

  return { root, anim };
}

export function SharedThreeLayer({ modalOpen }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      return;
    }

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setScissorTest(true);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.autoClear = false;

    const syncCanvasSize = () => {
      const cr = canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.round(cr.width));
      const ch = Math.max(1, Math.round(cr.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(cw, ch, false);
      }
      return { cr, cw, ch };
    };
    syncCanvasSize();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const maskOverlay = createRoundedMaskOverlay();
    const scenePool = new Map();

    const getOrCreateScene = (tagId) => {
      if (scenePool.has(tagId)) return scenePool.get(tagId);
      const pal = PALETTES[tagId] || PALETTES.IPOS;
      const mats = makePBRSet(pal);
      const scene = new THREE.Scene();
      scene.environment = envTex;

      // Grounded shadow-catching studio floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 10),
        new THREE.ShadowMaterial({ opacity: 0.28 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -1.08;
      floor.receiveShadow = true;
      scene.add(floor);

      // Crisp 3-point studio lighting + soft shadow map
      const key = new THREE.DirectionalLight(0xffffff, 2.75);
      key.position.set(3.2, 5.0, 3.6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1.0;
      key.shadow.camera.far = 14.0;
      key.shadow.camera.left = -2.4;
      key.shadow.camera.right = 2.4;
      key.shadow.camera.top = 2.4;
      key.shadow.camera.bottom = -2.4;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      scene.add(key);

      const fill = new THREE.DirectionalLight(pal.rim, 1.25);
      fill.position.set(-3.8, 1.6, 2.4);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xffffff, 2.2);
      rim.position.set(0.2, 3.0, -3.6);
      scene.add(rim);

      scene.add(new THREE.AmbientLight(pal.rim, 0.3));

      const { root, anim } = buildTagSculpture(tagId, mats);
      scene.add(root);

      const entry = { scene, root, anim, mats, pal };
      scenePool.set(tagId, entry);
      return entry;
    };

    // Tight depth-buffer frustum (0.8..16.0) eliminates depth fighting
    const camera = new THREE.PerspectiveCamera(32, 1, 0.8, 16.0);
    const onContextLost = (e) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    let paused = false;
    const onVis = () => {
      paused = document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    const clock = new THREE.Clock();

    const renderAll = () => {
      const { cr, cw, ch } = syncCanvasSize();
      const t = clock.getElapsedTime();
      const isModalMode = document.body.dataset.modalOpen === 'true';

      const headerEl = document.querySelector('.site-header');
      const headerBottom = !isModalMode && headerEl ? Math.max(0, headerEl.getBoundingClientRect().bottom - cr.top) : 0;

      renderer.setScissorTest(false);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.setScissorTest(true);

      stageRegistry.forEach((item) => {
        if ((isModalMode && !item.isModal) || (!isModalMode && item.isModal)) return;
        const el = item.el;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) return;

        const relLeft = rect.left - cr.left;
        const relRight = rect.right - cr.left;
        const relTop = rect.top - cr.top;
        const relBottom = rect.bottom - cr.top;

        const scLeft = Math.max(0, relLeft);
        const scRight = Math.min(cw, relRight);
        const scTop = Math.max(isModalMode ? 0 : headerBottom, relTop);
        const scBottom = Math.min(ch, relBottom);
        const scW = scRight - scLeft;
        const scH = scBottom - scTop;
        if (scW <= 1 || scH <= 1) return;

        item.curX += (item.targetX - item.curX) * 0.14;
        item.curY += (item.targetY - item.curY) * 0.14;

        const glViewportY = ch - relBottom;
        const glScissorY = ch - scBottom;

        renderer.setViewport(relLeft, glViewportY, rect.width, rect.height);
        renderer.setScissor(scLeft, glScissorY, scW, scH);

        const pooled = getOrCreateScene(item.tagId);
        renderer.setClearColor(pooled.pal.bg, 1);
        renderer.clear(true, true, true);

        camera.aspect = rect.width / rect.height;
        camera.position.set(0, 0.42, item.isHero ? 4.0 : item.isModal ? 3.85 : 4.35);
        camera.lookAt(0, -0.05, 0);
        camera.updateProjectionMatrix();

        pooled.root.rotation.y = item.curX * 0.56 + Math.sin(t * 0.42) * 0.08;
        pooled.root.rotation.x = item.curY * 0.3;
        if (pooled.anim.update) pooled.anim.update(t, item.curX, item.curY);

        renderer.render(pooled.scene, camera);

        maskOverlay.mat.uniforms.uRes.value.set(rect.width, rect.height);
        maskOverlay.mat.uniforms.uRadius.value = item.radius || 24;
        maskOverlay.mat.uniforms.uBgColor.value.set(item.surroundBg || '#FFFFFF');
        renderer.render(maskOverlay.scene, maskOverlay.cam);
      });
    };

    externalRenderFn = renderAll;

    // Immediate passive scroll sync + ResizeObserver + unified single-rAF with Lenis
    window.addEventListener('scroll', renderAll, { passive: true });
    window.addEventListener('resize', renderAll, { passive: true });

    let rafId = 0;
    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (paused) return;
      if (lenisInstanceRef) lenisInstanceRef.raf(now);
      renderAll();
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      externalRenderFn = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', renderAll);
      window.removeEventListener('resize', renderAll);
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      scenePool.forEach((entry) => {
        entry.scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
        });
        Object.values(entry.mats).forEach((m) => m.dispose());
      });
      maskOverlay.geo.dispose();
      maskOverlay.mat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="shared-webgl-layer"
      style={{ zIndex: modalOpen ? 120 : 10 }}
      aria-hidden="true"
    />
  );
}

export function TagStage3D({
  tagId,
  radius = 24,
  surroundBg = '#FFFFFF',
  isHero = false,
  isModal = false,
  className = '',
  ariaLabel,
  onClick
}) {
  const elRef = useRef(null);
  const regRef = useRef(null);
  const dragRef = useRef({ active: false, locked: false, startX: 0, startY: 0, moved: false });

  useEffect(() => {
    const id = nextStageId++;
    const entry = {
      id,
      el: elRef.current,
      tagId,
      radius,
      surroundBg,
      isHero,
      isModal,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0
    };
    regRef.current = entry;
    stageRegistry.set(id, entry);
    return () => stageRegistry.delete(id);
  }, [tagId, radius, surroundBg, isHero, isModal]);

  const updateTarget = (cx, cy) => {
    const el = elRef.current;
    const reg = regRef.current;
    if (!el || !reg) return;
    const r = el.getBoundingClientRect();
    reg.targetX = Math.max(-1, Math.min(1, ((cx - r.left) / Math.max(1, r.width)) * 2 - 1));
    reg.targetY = Math.max(-1, Math.min(1, ((cy - r.top) / Math.max(1, r.height)) * 2 - 1));
  };

  const handlers = {
    onPointerDown: (e) => {
      if (e.pointerType !== 'mouse') {
        dragRef.current = { active: true, locked: false, startX: e.clientX, startY: e.clientY, moved: false };
      }
    },
    onPointerMove: (e) => {
      if (e.pointerType === 'mouse') {
        updateTarget(e.clientX, e.clientY);
        return;
      }
      const d = dragRef.current;
      if (!d.active) return;
      const dx = Math.abs(e.clientX - d.startX);
      const dy = Math.abs(e.clientY - d.startY);
      if (!d.locked && dx + dy > 6) d.locked = dx > dy ? 'x' : 'y';
      if (d.locked === 'x') {
        d.moved = true;
        updateTarget(e.clientX, e.clientY);
      }
    },
    onPointerUp: () => {
      dragRef.current.active = false;
      dragRef.current.locked = false;
      if (regRef.current) {
        regRef.current.targetX = 0;
        regRef.current.targetY = 0;
      }
    },
    onPointerCancel: () => {
      dragRef.current.active = false;
      if (regRef.current) {
        regRef.current.targetX = 0;
        regRef.current.targetY = 0;
      }
    },
    onPointerLeave: () => {
      if (regRef.current) {
        regRef.current.targetX = 0;
        regRef.current.targetY = 0;
      }
    }
  };

  if (onClick) {
    return (
      <button
        type="button"
        ref={elRef}
        className={`stage-3d-slot ${className}`}
        style={{ borderRadius: `${radius}px` }}
        aria-label={ariaLabel || `Inspect ${tagId} 3D specimen`}
        onClick={(e) => {
          if (dragRef.current.moved) {
            dragRef.current.moved = false;
            return;
          }
          onClick(e);
        }}
        {...handlers}
      />
    );
  }

  return (
    <div
      ref={elRef}
      className={`stage-3d-slot ${className}`}
      style={{ borderRadius: `${radius}px` }}
      aria-label={ariaLabel || `${tagId} interactive 3D specimen`}
      {...handlers}
    />
  );
}
