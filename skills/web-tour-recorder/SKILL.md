---
name: web-tour-recorder
description: Deterministic Screen-Studio-style website and 3D WebGL2 tour recorder that produces jitter-free 1080p H.264 MP4 launch videos with real Lenis smooth scrolling, spring-smoothed cursor arcs, virtual-clock click ripples, and single-pass Lanczos auto-zoom. Use when the user asks to screen record a website, capture a product tour or launch demo video for X/Twitter, LinkedIn, or Reels, fix SwiftShader WebGL jitter/speedup during headless recording, or build a reproducible Playwright + ffmpeg recording harness. Do NOT use for static screenshots, AI video generation, or editing existing camera footage.
---

# web-tour-recorder

Deterministic headless screen-recording harness for modern interactive and 3D WebGL2 websites. Uses a virtual-clock shim (`performance.now`, `Date.now`, `requestAnimationFrame`, `cancelAnimationFrame`) plus software-GL `gl.finish()` synchronization so Three.js, shaders, Framer Motion, and Lenis smooth scrolling render at exact 1.0x real-time speed with zero SwiftShader speedup, jitter, or blank-card flicker.

## When to Use

- Recording a full-site interactive product tour or launch demo MP4 for X/Twitter, LinkedIn, or vertical Reels.
- Capturing Three.js / WebGL2 / shader-heavy sites in headless Chrome (SwiftShader) without wall-clock speedup or blank `OffscreenCanvas` frames.
- Recording real Lenis smooth-wheel scrolling instead of choppy `window.scrollTo` jumps.
- Creating a repeatable, CI-ready storyboard recording workflow for any live URL or local Vite `dist/` build.

## Workflow

### 1. Choose Input Source and Output Spec

- Use `--dist dist` when running in network-restricted sandboxes or CI (intercepts `https://tiny-tags.local/` via `page.route` and serves local build assets offline).
- Use `--url <https://...>` when recording a live deployment or local dev server with unrestricted network access.
- Default export targets X/Twitter 16:9 1080p (`1920x1080`, H.264 High Profile, `level 4.2`, `yuv420p`, `+faststart`, `crf 18`, `-maxrate 12M`).
- Under CPU SwiftShader, capture at `--capture-width 1280 --capture-height 720 --fps 18` (~5x faster than native 1080p) and let the single-pass Pillow Lanczos auto-zoom step crop and upscale directly to `1920x1080` without double-resampling.

### 2. Author or Select a Storyboard

- Run with the built-in default storyboard for `tiny-tags`, or pass `--storyboard <path.json>` for any other site.
- Read `references/STORYBOARD_SPEC.md` and start from `assets/storyboard.example.json` when creating a custom storyboard.
- Always verify every DOM selector against the live or built app before running a full capture.
- For live search demos, type a query that keeps matching results on screen instead of emptying the grid.

### 3. Run the Deterministic Capture Harness

```bash
# Offline local production build (recommended for sandboxes and CI)
node scripts/record-tour.mjs \
  --dist dist \
  --fps 18 \
  --capture-width 1280 \
  --capture-height 720 \
  --checkpoints .tour-checkpoints \
  --out tiny-tags-tour-x.mp4

# Custom site with JSON storyboard
node scripts/record-tour.mjs \
  --url https://example.com/ \
  --storyboard path/to/storyboard.json \
  --fps 24 \
  --out demo-tour-x.mp4
```

### 4. Verify Before Delivery

- Visually inspect at least 3 checkpoint JPEGs from `--checkpoints` (early grid, modal/interaction state, and final footer state) to confirm zero blank canvases, clipped labels, or missed selectors.
- Verify the final MP4 with `ffprobe` (resolution, codec `h264` High, pixel format `yuv420p`, duration, and file size).

## Gotchas

- **SwiftShader wall-clock speedup**: Never rely on real wall-clock `performance.now()` during headless screenshot capture. When `Page.captureScreenshot` takes 0.5-3.8s per frame under SwiftShader, `THREE.Clock.getElapsedTime()` advances by real wall time and plays back 10x-76x too fast. Always step time via `window.__stepFrame(1000 / fps)`.
- **SwiftShader `OffscreenCanvas` blank-card flicker**: When multiple 3D stages share one `OffscreenCanvas` via `transferToImageBitmap()`, call `gl.finish()` before `transferToImageBitmap()` on software GL renderers (`/swiftshader|llvmpipe|software/i`) so draws complete before the buffer detaches.
- **Framer Motion `scale` canvas wipes**: Size 3D canvases from `canvas.clientWidth` and `canvas.clientHeight` rather than `getBoundingClientRect()`. Scaled bounding boxes change every frame during enter/exit animations, resetting `canvas.width` and wiping frames to background color.
- **Lenis smooth scroll activation**: Launch Playwright with `reducedMotion: 'no-preference'` and scroll via incremental eased `page.mouse.wheel(0, dy)` steps (never `window.scrollTo`).
- **Node 18 compatibility**: If running on Node 18, pin `playwright-core@1.49.1`; newer Playwright releases require Node 20+.
- **Virtual-clock boot phase**: Keep the virtual clock in passthrough mode during `page.goto` and shader compilation, then call `window.__vclockEnable()` right before frame 0 so React hydration and WebGL2 init never stall.
