# 3D Materials, Real Glass Optics & Scroll-Composited WebGL2

## 1. Zero-Lag DOM-Composited WebGL2 Engine (`components/ThreeStage.jsx`)
- **0.0px, 0-Frame Scroll Lag**: Never mount a `position: fixed` full-screen WebGL canvas chasing `getBoundingClientRect()`. Mount a native DOM `<canvas>` inside every `.stage-3d-slot` fed zero-copy by **one shared `OffscreenCanvas`** Three.js WebGL2 renderer via `canvas.getContext('bitmaprenderer')` (`transferFromImageBitmap`).
- **Window-Portal Scroll Parallax**: Compute each visible slot's normalized vertical viewport offset (`parallaxY ∈ [-1.2, 1.2]`) and shift the real Three.js camera `Y` + subtle `lookAt`/`pitch` in the same `requestAnimationFrame` tick (`minInterval = 0` while scrolling).
- **Performance Budget**:
  - `renderer.transmissionResolutionScale = 0.5` (4× fragment savings, full-res Fresnel rims).
  - Share 1 `PMREMGenerator` HDR `RoomEnvironment` across all scenes.
  - Cap `dpr <= 1.5`, pause off-screen slots via `IntersectionObserver`, pause completely on `document.hidden`, throttle idle visible cards to ~30fps (`33ms`), boost active/scrolling/hero/modal slots to 60fps.
  - Stagger first-frame scene compilation to **1 scene per RAF** after `whenIntroDone()`.

## 2. Physical Materials (Glass, Plastic, Metal ONLY)
Zero dimmed, muddy, unsaturated, ceramic, or neutral scenes. Every sculpture uses high-contrast saturated studio palettes with `MeshPhysicalMaterial`:
- **Real Glass**: `color: 0xffffff`, `transmission: 0.94`, `ior: 1.52`, `thickness: 1.35`, Beer-Lambert `attenuationColor` + `attenuationDistance: 1.55`, `dispersion: 0.44`, `iridescence: 0.36` (`iridescenceIOR: 1.34`, `iridescenceThicknessRange: [140, 380]`), `roughness: 0.035`, `clearcoat: 1.0`, `clearcoatRoughness: 0.015`, `envMapIntensity: 2.65`, `transparent: false` (avoids `depthWrite` sorting bugs).
- **Glossy Plastic**: `roughness: 0.14`, `metalness: 0.0`, `clearcoat: 1.0`, `clearcoatRoughness: 0.04`, `envMapIntensity: 1.6`.
- **Machined Metal**: `roughness: 0.14`, `metalness: 0.96`, `clearcoat: 0.45`, `clearcoatRoughness: 0.08`, `envMapIntensity: 2.15`.

## 3. Collision-Free Geometry & Conceptual Fidelity
- Every 3D sculpture must symbolize its concept literally with manifold beveled primitives (`RoundedBoxGeometry`, `TorusGeometry`, `TubeGeometry`, `SphereGeometry`, `CapsuleGeometry`).
- Enforce explicit mathematical clearances between moving parts across all pointer-scrub angles `(sx, sy ∈ [-1, 1])` so meshes never clip, interpenetrate, or z-fight (e.g., Hero concentric triad: core max radius `0.397` < glass torus inner radius `0.835` < torus outer `1.005` < metal satellite inner orbit `1.17`).
- Couple `(sx, sy)` to both sculpture orientation and subtle key-light sweep (`key.position.x = 3.2 + sx * 1.4`) for live Fresnel/dispersion highlights, with 1:1 hover:touch-scrub parity (`touch-action: pan-y`).

## 4. Viewport-Space ScreenPaint Fluid Trail (`components/fluidTrail.js`)
- **Single Shared Simulation**: One `ScreenPaint` instance (`prev`/`curr` at 1/4 render size, `low`/`lowBlur` at 1/8, 2× HalfFloat cubic B-spline `disp` field) runs in viewport space with passive document-level touch + mouse tracking and automatic sleep after 95 idle frames.
- **Exact Display-Space Distortion (`ScreenPaintDistort`)**: Samples each 3D slot's finished sRGB `FramebufferTexture` via `u_viewportRect` with clean passthrough (`data.z + data.w < 0.002` → zero whitewash), 9-tap blue-noise jittered directional smear (`u_amount = 3`, `u_multiplier = 5`), and phase-shifted RGB sine wake fringe (`u_rgbShift = 0.5`, `u_shade = 1.25`, `u_colorMultiplier = 10`). Disabled automatically under `prefers-reduced-motion: reduce`.
