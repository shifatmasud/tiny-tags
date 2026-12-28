import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { notifyHero3dReady, whenIntroDone } from './SplitText.jsx';
import { FluidTrail, ScreenPaintDistort, supportsHalfFloatRenderTarget } from './fluidTrail.js';

/**
 * Tiny Tags v26 — SOTA Real Glass Optics + Same-Frame DOM-Composited WebGL2 Engine (Three.js 0.188.0)
 * - ZERO scroll desync (0.0px, 0-frame lag): native DOM <canvas> inside every TagStage3D slot
 *   fed zero-copy by one shared OffscreenCanvas WebGL2 renderer via bitmaprenderer.
 * - Real architectural window parallax: camera shifts vertically with viewport scroll position.
 * - Hero-first intro gate (cost-of-design pattern): Hero renders frame 1 immediately and signals
 *   `notifyHero3dReady()`; the 12 catalog stages wait for `whenIntroDone()` before registering
 *   and compiling 1-per-frame so hero text animations never stutter or jump-cut.
 */

const stageRegistry = new Map();
let nextStageId = 1;
let lenisInstanceRef = null;
let sharedEngine = null;

export function setUnifiedLenis(lenis) {
  lenisInstanceRef = lenis;
}

const PALETTES = {
  HERO: { bg: '#FF4D2E', glass: 0xa5f3fc, plastic: 0x18181b, metal: 0xf8fafc, rim: 0xffedd5, restYaw: 0.24, restPitch: 0.12 },
  IPOS: { bg: '#1D4ED8', glass: 0x7dd3fc, plastic: 0xff7a00, metal: 0xffd166, rim: 0xbae6fd, restYaw: 0.14, restPitch: 0.12 },
  RE:   { bg: '#059669', glass: 0xa7f3d0, plastic: 0xff5e3a, metal: 0xffe082, rim: 0xd1fae5, restYaw: 0.44, restPitch: 0.14 },
  ELI5: { bg: '#EA580C', glass: 0xfef08a, plastic: 0x2563eb, metal: 0xf1f5f9, rim: 0xffedd5, restYaw: 0.18, restPitch: 0.08 },
  TLDR: { bg: '#B81FA8', glass: 0xf5d0fe, plastic: 0xfacc15, metal: 0xf8fafc, rim: 0xfae8ff, restYaw: 0.24, restPitch: 0.10 },
  TOC:  { bg: '#0F766E', glass: 0x99f6e4, plastic: 0xfb923c, metal: 0xf8fafc, rim: 0xccfbf1, restYaw: 0.30, restPitch: 0.08 },
  WDYM: { bg: '#E11D48', glass: 0xfecdd3, plastic: 0x06b6d4, metal: 0xffd166, rim: 0xffe4e6, restYaw: 0.18, restPitch: 0.08 },
  RCA:  { bg: '#B91C1C', glass: 0xfed7aa, plastic: 0x4f46e5, metal: 0xffe082, rim: 0xfee2e2, restYaw: 0.16, restPitch: 0.10 },
  MCDA: { bg: '#4338CA', glass: 0xc7d2fe, plastic: 0xf59e0b, metal: 0xffe58f, rim: 0xe0e7ff, restYaw: -0.18, restPitch: 0.08 },
  SOTA: { bg: '#0E7490', glass: 0xa5f3fc, plastic: 0xfb7185, metal: 0xffd166, rim: 0xcffafe, restYaw: 0.16, restPitch: 0.08 },
  OKR:  { bg: '#C26B00', glass: 0xfef9c3, plastic: 0x7c3aed, metal: 0xf8fafc, rim: 0xfef3c7, restYaw: 0.46, restPitch: 0.12 },
  ADR:  { bg: '#6D28D9', glass: 0xddd6fe, plastic: 0x10b981, metal: 0xffd166, rim: 0xede9fe, restYaw: 0.16, restPitch: 0.08 },
  PRD:  { bg: '#0284C7', glass: 0xe0f2fe, plastic: 0xec4899, metal: 0xffe082, rim: 0xe0f2fe, restYaw: -0.32, restPitch: 0.10 }
};

function makePBRSet(pal) {
  return {
    glass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff),
      transmission: 0.94,
      ior: 1.52,
      thickness: 1.35,
      attenuationColor: new THREE.Color(pal.glass),
      attenuationDistance: 1.55,
      dispersion: 0.44,
      iridescence: 0.36,
      iridescenceIOR: 1.34,
      iridescenceThicknessRange: [140, 380],
      roughness: 0.035,
      metalness: 0.0,
      specularIntensity: 1.0,
      specularColor: new THREE.Color(0xffffff),
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      envMapIntensity: 2.65,
      transparent: false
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
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    if (mat === mats.glass) mesh.renderOrder = 2;
    root.add(mesh);
    return mesh;
  };

  if (tagId === 'HERO') {
    const core = add(new RoundedBoxGeometry(0.56, 0.56, 0.56, 6, 0.12), mats.plastic, 0, 0, 0);
    const ring = add(new THREE.TorusGeometry(0.92, 0.085, 32, 96), mats.glass, 0, 0, 0);
    ring.rotation.set(Math.PI / 2.6, 0.18, 0);
    const satellite = add(new THREE.SphereGeometry(0.13, 36, 36), mats.metal, 1.30, 0, 0);
    anim.update = (t, sx, sy) => {
      core.rotation.y = t * 0.42 + sx * 1.15;
      core.rotation.x = Math.sin(t * 0.6) * 0.24 + sy * 0.55;
      ring.rotation.z = t * 0.28 + sx * 0.65;
      ring.rotation.x = Math.PI / 2.6 + Math.sin(t * 0.45) * 0.14 + sy * 0.28;
      const orbitA = t * 0.55 + sx * 0.9;
      satellite.position.set(
        Math.cos(orbitA) * 1.30,
        Math.sin(orbitA) * 0.52,
        Math.sin(orbitA) * 1.19
      );
    };
  } else if (tagId === 'IPOS') {
    const pI = new THREE.Vector3(-1.14, 0.26, 0.16);
    const pP = new THREE.Vector3(-0.34, -0.22, -0.06);
    const pO = new THREE.Vector3(0.46, 0.28, 0.14);
    const pS = new THREE.Vector3(1.18, -0.24, -0.08);
    const nInput = add(new THREE.OctahedronGeometry(0.24, 0), mats.glass, pI.x, pI.y, pI.z);
    const nProcess = add(new RoundedBoxGeometry(0.42, 0.42, 0.42, 5, 0.09), mats.plastic, pP.x, pP.y, pP.z);
    const pCollar = add(new THREE.TorusGeometry(0.32, 0.028, 16, 48), mats.metal, pP.x, pP.y, pP.z);
    pCollar.rotation.x = Math.PI / 2.2;
    const nOutput = add(new THREE.SphereGeometry(0.22, 36, 36), mats.glass, pO.x, pO.y, pO.z);
    const sGroup = new THREE.Group();
    sGroup.position.copy(pS);
    [-0.14, 0, 0.14].forEach((dy) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 36), mats.metal);
      disc.position.y = dy;
      disc.castShadow = false;
      disc.receiveShadow = false;
      sGroup.add(disc);
    });
    root.add(sGroup);
    const makeEdge = (from, to, midLift) => {
      const dir = new THREE.Vector3().subVectors(to, from).normalize();
      const start = from.clone().addScaledVector(dir, 0.30);
      const end = to.clone().addScaledVector(dir, -0.34);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += midLift;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      add(new THREE.TubeGeometry(curve, 24, 0.024, 12, false), mats.metal);
      const tangent = curve.getTangent(0.98).normalize();
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.14, 20), mats.metal);
      arrow.position.copy(end);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      arrow.castShadow = false;
      root.add(arrow);
      return curve;
    };
    const e1 = makeEdge(pI, pP, 0.16);
    const e2 = makeEdge(pP, pO, 0.18);
    const e3 = makeEdge(pO, pS, 0.16);
    const pkt1 = add(new THREE.SphereGeometry(0.068, 24, 24), mats.plastic, 0, 0, 0);
    const pkt2 = add(new THREE.SphereGeometry(0.068, 24, 24), mats.glass, 0, 0, 0);
    const pkt3 = add(new THREE.SphereGeometry(0.068, 24, 24), mats.plastic, 0, 0, 0);
    anim.update = (t, sx, sy) => {
      nInput.rotation.y = t * 0.7 + sx * 1.4;
      nProcess.rotation.y = t * 0.45 + sx * 1.6;
      nProcess.rotation.x = sy * 0.7;
      pCollar.rotation.z = -t * 0.8 + sx;
      nOutput.scale.setScalar(1 + Math.sin(t * 1.8) * 0.05);
      sGroup.rotation.y = t * 0.35 + sx * 0.8;
      pkt1.position.copy(e1.getPoint((t * 0.45) % 1));
      pkt2.position.copy(e2.getPoint((t * 0.45 + 0.33) % 1));
      pkt3.position.copy(e3.getPoint((t * 0.45 + 0.66) % 1));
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
    const col = add(new THREE.CylinderGeometry(0.26, 0.34, 0.46, 40), mats.plastic, 0, -0.28, 0);
    const orb = add(new THREE.SphereGeometry(0.32, 42, 42), mats.glass, 0, 0.46, 0);
    const haloGeo = new THREE.TorusGeometry(0.56, 0.036, 18, 64);
    haloGeo.rotateX(Math.PI / 2);
    const halo = add(haloGeo, mats.metal, 0, 0.46, 0);
    halo.rotation.order = 'YXZ';
    halo.rotation.x = 0.24;
    anim.update = (t, sx, sy) => {
      const lift = 0.46 + Math.sin(t * 1.3) * 0.05;
      orb.position.set(sx * 0.14, lift, 0);
      halo.position.set(sx * 0.14, lift, 0);
      halo.rotation.y = t * 0.55 + sx * 0.9;
      halo.rotation.x = 0.24 + THREE.MathUtils.clamp(sy, -1, 1) * 0.14;
      halo.rotation.z = Math.sin(t * 0.7) * 0.14;
      col.rotation.y = sx * 0.5;
    };
  } else if (tagId === 'TLDR') {
    const plates = [0, 1, 2].map((i) =>
      add(new RoundedBoxGeometry(1.56 - i * 0.24, 0.09, 0.86 - i * 0.1, 4, 0.03), i % 2 === 0 ? mats.glass : mats.plastic, 0, 0.64 - i * 0.28, 0)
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
      const r = add(new THREE.TorusGeometry(0.82 - i * 0.15, 0.044, 22, 64), i % 2 === 0 ? mats.metal : mats.glass, 0, 0.58 - i * 0.32, 0);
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
    bar.castShadow = false;
    bar.receiveShadow = false;
    beam.add(bar);
    [{ x: -0.76, h: 0.48, mat: mats.plastic }, { x: 0.0, h: 0.88, mat: mats.glass }, { x: 0.76, h: 0.66, mat: mats.plastic }].forEach((c) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.34, c.h, 0.34, 4, 0.055), c.mat);
      m.position.set(c.x, 0.06 + c.h / 2, 0);
      m.castShadow = false;
      m.receiveShadow = false;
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
    const whitePlastic = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xf8fafc),
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.45
    });
    const sheet = add(new RoundedBoxGeometry(1.18, 1.52, 0.09, 5, 0.035), whitePlastic, 0, 0, -0.06);
    const headerBar = add(new RoundedBoxGeometry(0.86, 0.14, 0.075, 4, 0.03), mats.metal, 0, 0.46, 0.02);
    const flowMain = add(new RoundedBoxGeometry(0.52, 0.36, 0.085, 4, 0.038), mats.plastic, -0.17, 0.06, 0.03);
    const flowSide = add(new RoundedBoxGeometry(0.26, 0.36, 0.085, 4, 0.038), mats.glass, 0.29, 0.06, 0.03);
    const criteria = [0, 1, 2].map((i) => {
      const y = -0.28 - i * 0.18;
      const dot = add(new THREE.SphereGeometry(0.048, 24, 24), mats.metal, -0.35, y, 0.025);
      const barW = 0.64 - i * 0.10;
      const bar = add(new RoundedBoxGeometry(barW, 0.07, 0.065, 4, 0.022), mats.plastic, -0.23 + barW / 2, y, 0.025);
      return { dot, bar };
    });
    anim.update = (t, sx) => {
      const lift = Math.abs(sx) * 0.06;
      headerBar.position.z = 0.02 + lift * 0.8 + Math.sin(t * 1.1) * 0.008;
      flowMain.position.z = 0.03 + lift * 1.2 + Math.cos(t * 1.1) * 0.010;
      flowSide.position.z = 0.03 + lift * 1.0 + Math.sin(t * 1.1 + 1.0) * 0.010;
      criteria.forEach((c, i) => {
        const z = 0.025 + lift * (0.7 + i * 0.12) + Math.sin(t * 1.2 + i * 0.6) * 0.006;
        c.dot.position.z = z;
        c.bar.position.z = z;
      });
      sheet.position.z = -0.06 - lift * 0.2;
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

  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.38;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.transmissionResolutionScale = 0.5;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.8, 16.0);
  const scenePool = new Map();
  const clock = new THREE.Clock();
  const halfFloat = supportsHalfFloatRenderTarget(renderer);
  const distortPass = new ScreenPaintDistort();
  let sceneTarget = null;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ensureSceneTarget = (w, h) => {
    if (!sceneTarget) {
      sceneTarget = new THREE.WebGLRenderTarget(w, h, {
        type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
        samples: 4
      });
    } else if (sceneTarget.width !== w || sceneTarget.height !== h) {
      sceneTarget.setSize(w, h);
    }
    return sceneTarget;
  };

  const feedTrail = (item, lx, ly, cssW, cssH) => {
    if (!item || prefersReducedMotion()) return;
    if (!item.trail) {
      item.trail = new FluidTrail(renderer, halfFloat, cssW, cssH);
    }
    item.trail.pointer(lx, ly);
  };

  const getOrCreateScene = (tagId) => {
    if (scenePool.has(tagId)) return scenePool.get(tagId);
    const pal = PALETTES[tagId] || PALETTES.IPOS;
    const mats = makePBRSet(pal);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(pal.bg);
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0xffffff, pal.rim, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(3.2, 5.0, 3.6);
    key.castShadow = false;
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

    const entry = { scene, root, anim, mats, pal, key };
    scenePool.set(tagId, entry);
    return entry;
  };

  let curW = 512;
  let curH = 384;

  const renderSlot = (item, t, dt = 1 / 60) => {
    const canvas = item.canvas;
    const ctx = item.bitmapCtx;
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.round(rect.width || 400));
    const cssH = Math.max(90, Math.round(rect.height || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    // Real architectural window parallax: camera shifts vertically with viewport scroll position
    const vh = Math.max(1, window.innerHeight || 900);
    const centerY = rect.top + rect.height * 0.5;
    const parallaxY = item.isModal
      ? 0
      : Math.max(-1.2, Math.min(1.2, (centerY / vh - 0.5) * 2.0));

    const pooled = getOrCreateScene(item.tagId);
    camera.aspect = pw / ph;
    const camY = 0.42 + parallaxY * (item.isHero ? 0.55 : 0.72);
    const camZ = item.isHero ? 3.85 : item.isModal ? 3.8 : 4.3;
    camera.position.set(item.curX * 0.16, camY, camZ);
    camera.lookAt(0, -0.04 + parallaxY * 0.08, 0);
    camera.updateProjectionMatrix();

    pooled.root.rotation.y = (pooled.pal.restYaw || 0) + item.curX * 0.56 + Math.sin(t * 0.42) * 0.08;
    pooled.root.rotation.x = (pooled.pal.restPitch || 0) + item.curY * 0.28 + parallaxY * 0.10;
    if (pooled.key) {
      pooled.key.position.set(3.2 + item.curX * 1.4, 5.0 - item.curY * 0.8, 3.6);
    }
    if (pooled.anim.update) pooled.anim.update(t, item.curX, item.curY);

    if (item.trail && item.trail.live) {
      item.trail.resize(cssW, cssH);
      item.trail.update(dt);
      const rt = ensureSceneTarget(pw, ph);
      renderer.setRenderTarget(rt);
      renderer.render(pooled.scene, camera);
      distortPass.render(renderer, rt.texture, item.trail, item.beadU, item.beadV, pw / Math.max(1, ph));
    } else {
      renderer.setRenderTarget(null);
      renderer.render(pooled.scene, camera);
    }
    const bmp = offscreen.transferToImageBitmap();
    ctx.transferFromImageBitmap(bmp);
    item.hasFirstFrame = true;
    if (item.isHero) notifyHero3dReady();
  };

  let paused = false;
  let lastScrollY = window.scrollY || 0;
  let lastTick = performance.now();
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
  });

  const observer = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          const sid = Number(e.target.dataset.stageId);
          const item = stageRegistry.get(sid);
          if (item) item.isVisible = e.isIntersecting;
        });
      }, { rootMargin: '160px 0px' })
    : null;

  const tick = (now) => {
    requestAnimationFrame(tick);
    if (paused) return;
    if (lenisInstanceRef) lenisInstanceRef.raf(now);

    const t = clock.getElapsedTime();
    const dt = Math.min(1 / 20, Math.max(1 / 120, (now - lastTick) / 1000));
    lastTick = now;
    const curScrollY = window.scrollY || 0;
    const isScrolling = Math.abs(curScrollY - lastScrollY) > 0.2;
    lastScrollY = curScrollY;
    const isModalMode = document.body.dataset.modalOpen === 'true';

    let compiledThisFrame = false;
    const items = Array.from(stageRegistry.values()).sort((a, b) => {
      const pa = a.isHero ? 0 : a.isModal ? 1 : a.isVisible ? 2 : 3;
      const pb = b.isHero ? 0 : b.isModal ? 1 : b.isVisible ? 2 : 3;
      return pa - pb;
    });

    for (const item of items) {
      if (isModalMode && !item.isModal && item.hasFirstFrame) continue;
      if (!isModalMode && item.isModal) continue;
      if (!item.canvas) continue;

      if (!item.hasFirstFrame) {
        if (compiledThisFrame) continue;
        renderSlot(item, t);
        item.lastRender = now;
        compiledThisFrame = true;
        continue;
      }

      if (observer && !item.isVisible && !item.isModal) continue;

      const trailLive = Boolean(item.trail && item.trail.live);
      const isActive = item.isInteracting ||
        trailLive ||
        Math.abs(item.targetX - item.curX) > 0.004 ||
        Math.abs(item.targetY - item.curY) > 0.004;
      const minInterval = isScrolling || isActive || item.isHero || item.isModal ? 0 : 33;
      if (now - (item.lastRender || 0) < minInterval) continue;

      renderSlot(item, t, dt);
      item.lastRender = now;
    }
  };
  requestAnimationFrame(tick);

  sharedEngine = { renderSlot, getOrCreateScene, clock, observer, feedTrail };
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
    if (!canvas) {
      if (isHero) notifyHero3dReady();
      return undefined;
    }

    const bitmapCtx = canvas.getContext ? canvas.getContext('bitmaprenderer') : null;
    if (!bitmapCtx) {
      if (isHero) notifyHero3dReady();
      return undefined;
    }

    const id = nextStageId++;
    const entry = {
      id,
      el: elRef.current,
      canvas,
      bitmapCtx,
      tagId,
      isHero,
      isModal,
      isVisible: true,
      isInteracting: false,
      lastRender: 0,
      hasFirstFrame: false,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
      trail: null,
      beadU: 0.5,
      beadV: 0.5
    };
    canvas.dataset.stageId = String(id);
    regRef.current = entry;

    let disposed = false;
    let rafId = 0;
    let attachedObserver = null;

    const mountStage = () => {
      if (disposed) return;
      stageRegistry.set(id, entry);
      const engine = getSharedEngine();
      if (!engine) {
        if (isHero) notifyHero3dReady();
        return;
      }
      attachedObserver = engine.observer;
      if (attachedObserver && canvas) attachedObserver.observe(canvas);
      if (isModal) engine.renderSlot(entry, engine.clock.getElapsedTime());
    };

    if (isHero || isModal) {
      rafId = requestAnimationFrame(mountStage);
    } else {
      whenIntroDone().then(() => {
        if (!disposed) rafId = requestAnimationFrame(mountStage);
      });
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (attachedObserver && canvas) attachedObserver.unobserve(canvas);
      if (entry.trail) {
        entry.trail.dispose();
        entry.trail = null;
      }
      stageRegistry.delete(id);
    };
  }, [tagId, isHero, isModal]);

  const updateTarget = (cx, cy) => {
    const el = elRef.current;
    const reg = regRef.current;
    if (!el || !reg) return;
    const r = el.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    const lx = cx - r.left;
    const ly = cy - r.top;
    reg.isInteracting = true;
    reg.targetX = Math.max(-1, Math.min(1, (lx / w) * 2 - 1));
    reg.targetY = Math.max(-1, Math.min(1, (ly / h) * 2 - 1));
    reg.beadU = Math.max(0, Math.min(1, lx / w));
    reg.beadV = Math.max(0, Math.min(1, 1 - ly / h));
    if (sharedEngine) sharedEngine.feedTrail(reg, lx, ly, w, h);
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
        if (regRef.current.trail) regRef.current.trail.release();
      }
    },
    onPointerCancel: () => {
      dragRef.current.active = false;
      if (regRef.current) {
        regRef.current.targetX = 0;
        regRef.current.targetY = 0;
        regRef.current.isInteracting = false;
        if (regRef.current.trail) regRef.current.trail.release();
      }
    },
    onPointerLeave: () => {
      if (regRef.current) {
        regRef.current.targetX = 0;
        regRef.current.targetY = 0;
        regRef.current.isInteracting = false;
        if (regRef.current.trail) regRef.current.trail.release();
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
        style={{ ...(radius != null ? { borderRadius: `${radius}px` } : {}), background: bgFallback }}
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
      style={{ ...(radius != null ? { borderRadius: `${radius}px` } : {}), background: bgFallback }}
      aria-label={ariaLabel || `${tagId} interactive 3D specimen`}
      {...handlers}
    >
      <canvas ref={canvasRef} className="stage-3d-canvas" aria-hidden="true" />
    </div>
  );
}
