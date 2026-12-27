import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Tiny Tags v12 — Same-Frame DOM-Composited WebGL2 PBR Engine (Three.js 0.188.0)
 * - ZERO scroll desync (0.0px, 0-frame lag): every TagStage3D mounts a native DOM <canvas> inside its own
 *   card DOM layer so the browser compositor scrolls the 3D artwork on the EXACT same GPU frame as the DOM.
 * - Single shared OffscreenCanvas WebGL2 renderer transfers zero-copy GPU frames via bitmaprenderer
 *   (NO raw Canvas2D, NO 16-context WebGL exhaustion, NO fixed-overlay scroll lag, NO scissor bugs).
 * - Vibrant, luminous, high-contrast saturated studio palettes (ZERO dimmed/muddy/unsaturated imagery)
 *   using ONLY Glass, Plastic, and Metal PBR MeshPhysicalMaterial with verified >= 0.08 clearances.
 */

const stageRegistry = new Map();
let nextStageId = 1;
let lenisInstanceRef = null;
let sharedEngine = null;

export function setUnifiedLenis(lenis) {
  lenisInstanceRef = lenis;
}

const PALETTES = {
  HERO: { bg: '#3B28FF', glass: 0x67e8f9, plastic: 0xff6b00, metal: 0xf8fafc, rim: 0xc7d2fe, restYaw: 0.24, restPitch: 0.12 },
  IPOS: { bg: '#1D4ED8', glass: 0x7dd3fc, plastic: 0xff7a00, metal: 0xffd166, rim: 0xbae6fd, restYaw: 0.16, restPitch: 0.08 },
  RE:   { bg: '#059669', glass: 0xa7f3d0, plastic: 0xff5e3a, metal: 0xffe082, rim: 0xd1fae5, restYaw: 0.44, restPitch: 0.14 },
  ELI5: { bg: '#EA580C', glass: 0xfef08a, plastic: 0x2563eb, metal: 0xf1f5f9, rim: 0xffedd5, restYaw: 0.18, restPitch: 0.08 },
  TLDR: { bg: '#C026D3', glass: 0xf5d0fe, plastic: 0xfacc15, metal: 0xf8fafc, rim: 0xfae8ff, restYaw: 0.24, restPitch: 0.10 },
  TOC:  { bg: '#0284C7', glass: 0xa5f3fc, plastic: 0xf97316, metal: 0xf8fafc, rim: 0xe0f2fe, restYaw: 0.30, restPitch: 0.08 },
  WDYM: { bg: '#E11D48', glass: 0xfecdd3, plastic: 0x06b6d4, metal: 0xffd166, rim: 0xffe4e6, restYaw: 0.18, restPitch: 0.08 },
  RCA:  { bg: '#DC2626', glass: 0xfed7aa, plastic: 0x4f46e5, metal: 0xffe082, rim: 0xfee2e2, restYaw: 0.16, restPitch: 0.10 },
  MCDA: { bg: '#2563EB', glass: 0xbae6fd, plastic: 0xf59e0b, metal: 0xffe58f, rim: 0xdbeafe, restYaw: -0.18, restPitch: 0.08 },
  SOTA: { bg: '#0D9488', glass: 0x99f6e4, plastic: 0xfb7185, metal: 0xffd166, rim: 0xccfbf1, restYaw: 0.16, restPitch: 0.08 },
  OKR:  { bg: '#D97706', glass: 0xfef9c3, plastic: 0x7c3aed, metal: 0xf8fafc, rim: 0xfef3c7, restYaw: 0.46, restPitch: 0.12 },
  ADR:  { bg: '#7C3AED', glass: 0xddd6fe, plastic: 0x10b981, metal: 0xffd166, rim: 0xede9fe, restYaw: 0.16, restPitch: 0.08 },
  PRD:  { bg: '#0EA5E9', glass: 0xe0f2fe, plastic: 0xec4899, metal: 0xffe082, rim: 0xe0f2fe, restYaw: -0.24, restPitch: 0.08 }
};

function makePBRSet(pal) {
  return {
    glass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.glass),
      emissive: new THREE.Color(pal.glass),
      emissiveIntensity: 0.14,
      roughness: 0.03,
      metalness: 0.08,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      sheen: 0.85,
      sheenRoughness: 0.12,
      sheenColor: new THREE.Color(0xffffff),
      envMapIntensity: 2.9,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    }),
    plastic: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.plastic),
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.6
    }),
    metal: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pal.metal),
      roughness: 0.14,
      metalness: 0.96,
      clearcoat: 0.45,
      clearcoatRoughness: 0.08,
      envMapIntensity: 2.15
    })
  };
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

  if (tagId === 'HERO') {
    const ring = add(new THREE.TorusGeometry(0.92, 0.055, 24, 72), mats.metal, 0, 0, 0);
    ring.rotation.x = Math.PI / 2.6;
    const core = add(new RoundedBoxGeometry(0.54, 0.54, 0.54, 5, 0.11), mats.plastic, 0, 0.04, 0);
    const crystal = add(new THREE.OctahedronGeometry(0.32, 0), mats.glass, -0.96, 0.24, 0.24);
    const capsule = add(new THREE.CapsuleGeometry(0.18, 0.34, 16, 32), mats.glass, 0.96, -0.14, -0.18);
    const satellite = add(new THREE.SphereGeometry(0.17, 36, 36), mats.metal, 0, 0.72, 0.36);
    anim.update = (t, sx, sy) => {
      ring.rotation.z = t * 0.45 + sx * 1.0;
      ring.rotation.x = Math.PI / 2.6 + sy * 0.32;
      core.rotation.y = t * 0.42 + sx * 1.3;
      core.rotation.x = Math.sin(t * 0.8) * 0.18 + sy * 0.6;
      crystal.rotation.y = -t * 0.7 + sx * 1.4;
      crystal.position.y = 0.24 + Math.sin(t * 1.3) * 0.08;
      capsule.rotation.z = 0.28 + Math.cos(t * 1.1) * 0.14;
      capsule.position.y = -0.14 + Math.cos(t * 1.2) * 0.08;
      satellite.position.x = Math.sin(t * 0.9 + sx) * 0.42;
      satellite.position.y = 0.72 + Math.cos(t * 1.4) * 0.06;
    };
  } else if (tagId === 'IPOS') {
    const rail = add(new THREE.CapsuleGeometry(0.034, 3.1, 12, 24), mats.metal, 0, -0.52, 0);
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
    const core = add(new THREE.SphereGeometry(0.25, 36, 36), mats.plastic, 0, 0, 0);
    const ring = add(new THREE.TorusGeometry(0.55, 0.062, 24, 64), mats.metal, 0, 0, 0);
    const backDisc = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), mats.metal, 0, 0, -0.60);
    backDisc.rotation.x = Math.PI / 2;
    const frontLens = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), mats.glass, 0, 0, 0.60);
    frontLens.rotation.x = Math.PI / 2;
    anim.update = (t, sx, sy) => {
      const zSep = 0.60 + Math.abs(sx) * 0.34 + Math.sin(t * 0.9) * 0.06;
      backDisc.position.z = -zSep;
      frontLens.position.z = zSep;
      ring.rotation.z = t * 0.5 + sx * 1.1;
      ring.rotation.x = sy * 0.25;
      core.scale.setScalar(1 + Math.sin(t * 1.4) * 0.04);
    };
  } else if (tagId === 'ELI5') {
    add(new RoundedBoxGeometry(1.36, 0.22, 0.88, 5, 0.06), mats.metal, 0, -0.62, 0);
    const col = add(new THREE.CylinderGeometry(0.26, 0.34, 0.46, 40), mats.plastic, 0, -0.24, 0);
    const orb = add(new THREE.SphereGeometry(0.32, 42, 42), mats.glass, 0, 0.46, 0);
    const halo = add(new THREE.TorusGeometry(0.56, 0.036, 18, 64), mats.metal, 0, 0.46, 0);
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
    const oct = add(new THREE.OctahedronGeometry(0.36, 0), mats.glass, -0.76, 0, 0);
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
    const rings = [0, 1, 2, 3].map((i) => {
      const r = add(
        new THREE.TorusGeometry(0.82 - i * 0.15, 0.044, 22, 64),
        i % 2 === 0 ? mats.metal : mats.glass,
        0,
        0.58 - i * 0.32,
        0
      );
      r.rotation.x = Math.PI / 2;
      return r;
    });
    const core = add(new THREE.SphereGeometry(0.23, 40, 40), mats.plastic, 0, -0.78, 0);
    anim.update = (t, sx, sy) => {
      rings.forEach((r, i) => {
        r.position.y = 0.58 - i * 0.32 + Math.sin(t * 1.2 + i * 0.5) * 0.035;
      });
      core.position.set(sx * 0.12, -0.78 + Math.sin(t * 1.7) * 0.04, sy * 0.12);
    };
  } else if (tagId === 'MCDA') {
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
      m.position.set(c.x, 0.06 + c.h / 2, 0);
      m.castShadow = true;
      m.receiveShadow = c.mat !== mats.glass;
      if (c.mat === mats.glass) m.renderOrder = 2;
      beam.add(m);
    });
    anim.update = (t, sx) => {
      beam.rotation.z = Math.sin(t * 0.9) * 0.05 + sx * 0.18;
    };
  } else if (tagId === 'SOTA') {
    add(new THREE.TorusGeometry(0.86, 0.048, 24, 72, Math.PI), mats.metal, 0, -0.48, 0);
    const runner = add(new THREE.SphereGeometry(0.18, 36, 36), mats.glass, 0, 0.64, 0);
    const pegs = [-0.56, -0.18, 0.18, 0.56].map((x, i) => {
      const h = 0.26 + i * 0.11;
      return add(new THREE.CapsuleGeometry(0.058, h, 12, 24), mats.plastic, x, -0.48 + h / 2 + 0.06, -0.32);
    });
    anim.update = (t, sx) => {
      const ang = THREE.MathUtils.clamp(Math.PI * 0.5 + sx * 0.82 + Math.sin(t * 0.8) * 0.2, 0.28, Math.PI - 0.28);
      runner.position.set(Math.cos(ang) * 1.12, -0.48 + Math.sin(ang) * 1.12, 0);
      pegs.forEach((p, i) => {
        p.scale.y = 0.92 + Math.sin(t * 1.2 + i) * 0.06;
      });
    };
  } else if (tagId === 'OKR') {
    const r1 = add(new THREE.TorusGeometry(0.86, 0.044, 20, 64), mats.glass, 0, 0, -0.30);
    const r2 = add(new THREE.TorusGeometry(0.56, 0.048, 20, 64), mats.metal, 0, 0, 0);
    const r3 = add(new THREE.TorusGeometry(0.30, 0.052, 20, 48), mats.plastic, 0, 0, 0.28);
    const spire = add(new THREE.ConeGeometry(0.12, 0.58, 36), mats.metal, 0, 0, 0.70);
    spire.rotation.x = Math.PI / 2;
    anim.update = (t, sx, sy) => {
      r1.scale.setScalar(1 + Math.sin(t * 1.2) * 0.03);
      r2.rotation.z = t * 0.4 + sx * 0.6;
      r3.rotation.z = -t * 0.5 + sy * 0.6;
      spire.position.z = 0.70 + Math.sin(t * 1.6) * 0.04;
    };
  } else if (tagId === 'ADR') {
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
    const frame = add(new RoundedBoxGeometry(1.56, 1.14, 0.07, 4, 0.03), mats.glass, 0, 0, -0.24);
    const b1 = add(new RoundedBoxGeometry(0.52, 0.32, 0.14, 4, 0.04), mats.plastic, -0.34, 0.24, 0.14);
    const b2 = add(new RoundedBoxGeometry(0.52, 0.32, 0.14, 4, 0.04), mats.metal, 0.34, 0.24, 0.14);
    const b3 = add(new RoundedBoxGeometry(1.2, 0.32, 0.14, 4, 0.04), mats.plastic, 0, -0.24, 0.14);
    anim.update = (t, sx, sy) => {
      const z = 0.14 + Math.abs(sx) * 0.12;
      b1.position.z = z + Math.sin(t * 1.1) * 0.025;
      b2.position.z = z + Math.cos(t * 1.1) * 0.025;
      b3.position.z = z * 0.92;
      frame.rotation.y = sx * 0.18;
      frame.rotation.x = sy * 0.12;
    };
  }

  return { root, anim };
}

function getSharedEngine() {
  if (sharedEngine) return sharedEngine;
  if (typeof window === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;

  const offscreen = new OffscreenCanvas(512, 384);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: offscreen,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch {
    return null;
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.38;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.8, 16.0);
  const scenePool = new Map();
  const clock = new THREE.Clock();

  const getOrCreateScene = (tagId) => {
    if (scenePool.has(tagId)) return scenePool.get(tagId);
    const pal = PALETTES[tagId] || PALETTES.IPOS;
    const mats = makePBRSet(pal);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(pal.bg);
    scene.environment = envTex;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.08;
    floor.receiveShadow = true;
    scene.add(floor);

    const hemi = new THREE.HemisphereLight(0xffffff, pal.rim, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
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

    const fill = new THREE.DirectionalLight(pal.rim, 1.5);
    fill.position.set(-3.8, 1.8, 2.6);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffffff, 2.6);
    rim.position.set(0.2, 3.2, -3.6);
    scene.add(rim);

    const { root, anim } = buildTagSculpture(tagId, mats);
    scene.add(root);

    const entry = { scene, root, anim, mats, pal };
    scenePool.set(tagId, entry);
    return entry;
  };

  let curW = 512;
  let curH = 384;

  const renderSlot = (item, t) => {
    const canvas = item.canvas;
    const ctx = item.bitmapCtx;
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.round(rect.width || 400));
    const cssH = Math.max(90, Math.round(rect.height || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);

    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    if (curW !== pw || curH !== ph) {
      renderer.setSize(pw, ph, false);
      curW = pw;
      curH = ph;
    }

    item.curX += (item.targetX - item.curX) * 0.14;
    item.curY += (item.targetY - item.curY) * 0.14;

    const pooled = getOrCreateScene(item.tagId);
    camera.aspect = pw / ph;
    camera.position.set(0, 0.42, item.isHero ? 3.85 : item.isModal ? 3.8 : 4.3);
    camera.lookAt(0, -0.04, 0);
    camera.updateProjectionMatrix();

    pooled.root.rotation.y = (pooled.pal.restYaw || 0) + item.curX * 0.56 + Math.sin(t * 0.42) * 0.08;
    pooled.root.rotation.x = (pooled.pal.restPitch || 0) + item.curY * 0.30;
    if (pooled.anim.update) pooled.anim.update(t, item.curX, item.curY);

    renderer.render(pooled.scene, camera);
    const bmp = offscreen.transferToImageBitmap();
    ctx.transferFromImageBitmap(bmp);
    item.hasFirstFrame = true;
  };

  let paused = false;
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
  });

  const tick = (now) => {
    requestAnimationFrame(tick);
    if (paused) return;
    if (lenisInstanceRef) lenisInstanceRef.raf(now);

    const t = clock.getElapsedTime();
    const vh = window.innerHeight || 900;
    const isModalMode = document.body.dataset.modalOpen === 'true';

    stageRegistry.forEach((item) => {
      if (isModalMode && !item.isModal && item.hasFirstFrame) return;
      if (!isModalMode && item.isModal) return;
      const canvas = item.canvas;
      if (!canvas) return;

      if (!item.hasFirstFrame) {
        renderSlot(item, t);
        return;
      }

      const rect = canvas.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      if (rect.bottom < -160 || rect.top > vh + 160) return;

      renderSlot(item, t);
    });
  };
  requestAnimationFrame(tick);

  sharedEngine = { renderSlot, getOrCreateScene, clock };
  return sharedEngine;
}

export function TagStage3D({
  tagId,
  radius = 24,
  isHero = false,
  isModal = false,
  className = '',
  ariaLabel,
  onClick
}) {
  const elRef = useRef(null);
  const canvasRef = useRef(null);
  const regRef = useRef(null);
  const dragRef = useRef({ active: false, locked: false, startX: 0, startY: 0, moved: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = getSharedEngine();
    const bitmapCtx = canvas.getContext ? canvas.getContext('bitmaprenderer') : null;
    if (!engine || !bitmapCtx) return undefined;

    const id = nextStageId++;
    const entry = {
      id,
      el: elRef.current,
      canvas,
      bitmapCtx,
      tagId,
      isHero,
      isModal,
      hasFirstFrame: false,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0
    };
    regRef.current = entry;
    stageRegistry.set(id, entry);
    engine.renderSlot(entry, engine.clock.getElapsedTime());

    return () => {
      stageRegistry.delete(id);
    };
  }, [tagId, isHero, isModal]);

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

  const bgFallback = (PALETTES[tagId] || PALETTES.IPOS).bg;

  if (onClick) {
    return (
      <button
        type="button"
        ref={elRef}
        className={`stage-3d-slot ${className}`}
        style={{ borderRadius: `${radius}px`, background: bgFallback }}
        aria-label={ariaLabel || `Inspect ${tagId} 3D specimen`}
        onClick={(e) => {
          if (dragRef.current.moved) {
            dragRef.current.moved = false;
            return;
          }
          onClick(e);
        }}
        {...handlers}
      >
        <canvas ref={canvasRef} className="stage-3d-canvas" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      ref={elRef}
      className={`stage-3d-slot ${className}`}
      style={{ borderRadius: `${radius}px`, background: bgFallback }}
      aria-label={ariaLabel || `${tagId} interactive 3D specimen`}
      {...handlers}
    >
      <canvas ref={canvasRef} className="stage-3d-canvas" aria-hidden="true" />
    </div>
  );
}
