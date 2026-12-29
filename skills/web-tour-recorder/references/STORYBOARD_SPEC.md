# Storyboard Spec and Encoding Reference

## 1. Storyboard JSON Schema

Pass `--storyboard path/to/storyboard.json` to `scripts/record-tour.mjs`. The file is a JSON object with an optional `cursorStart` (`[xRatio, yRatio]`) and a required `steps` array:

```json
{
  "cursorStart": [0.66, 0.5],
  "steps": [
    { "action": "hold", "ms": 1000 },
    { "action": "move", "x": 0.72, "y": 0.34, "ms": 900 },
    { "action": "scrollTo", "selector": ".filter-track", "topRatio": 0.13, "ms": 2000 },
    { "action": "click", "selector": ".filter-pill:nth-child(2)", "zoom": 1.18, "moveMs": 480, "holdMs": 1000 },
    { "action": "type", "text": "root", "charHoldMs": 160 },
    { "action": "hoverStage", "selector": ".tag-card .stage-3d-slot", "ms": 1100 },
    { "action": "scrollBottom", "extraPx": 120, "ms": 1900, "settleMs": 550 },
    { "action": "checkpoint", "name": "scene_end.jpg" }
  ]
}
```

### Supported Actions

- `hold`: Captures frames for `ms` virtual milliseconds.
- `move`: Moves the cursor along a cubic-eased arc to normalized viewport coordinates (`x`, `y` in `0..1`, or pixel values if `> 1`) over `ms`.
- `click`: Moves to the center of `selector`, emits a virtual-clock click ripple, clicks, holds for `holdMs`, and records a Screen-Studio auto-zoom keyframe (`zoom`, default `1.16`). Supports optional `checkpoint`.
- `type`: Types `text` character-by-character. Uses `charHoldMs` (or 1-frame cadence if omitted) so typing speed stays locked to virtual time.
- `hoverStage`: Sweeps the cursor smoothly across `selector` (`25% -> 78%` width) over `ms` to showcase 3D tilt, specular reflections, or fluid shaders.
- `scrollTo`: Computes the exact pixel delta from `selector` to `window.innerHeight * topRatio` and feeds incremental eased `page.mouse.wheel` impulses so Lenis smooth-scrolls to the target.
- `scroll`: Emits incremental eased `page.mouse.wheel` impulses totaling `deltaY` pixels over `ms` with `settleMs` damping tail.
- `scrollBottom`: Smooth-scrolls to the bottom of `document.documentElement.scrollHeight` plus `extraPx`.
- `checkpoint`: Saves the current frame JPEG into `--checkpoints` for visual QA.

## 2. Social Platform Encoding Presets

| Platform | Aspect | Resolution | Codec / Profile | Target Bitrate / CRF |
| :--- | :--- | :--- | :--- | :--- |
| X (Twitter) | 16:9 | `1920x1080` | H.264 High, level 4.2, `yuv420p`, `+faststart` | `crf 18`, `-maxrate 12M`, GOP `2*fps` |
| LinkedIn | 16:9 | `1920x1080` | H.264 High, level 4.2, `yuv420p`, `+faststart` | `crf 18`, `-maxrate 10M` |
| Reels / Shorts | 9:16 | `1080x1920` | H.264 High, level 4.2, `yuv420p`, `+faststart` | `crf 18`, `-maxrate 12M` |

## 3. Virtual-Clock Architecture

1. Inject `VCLOCK_INIT_SCRIPT` via `page.addInitScript` before page scripts run.
2. Wrap `OffscreenCanvas.prototype.getContext` and `transferToImageBitmap` to call `gl.finish()` before bitmap detachment under SwiftShader.
3. Boot in passthrough mode (`active = false`) so React hydration, fonts, and Three.js shaders initialize normally.
4. Call `window.__vclockEnable()` right before frame 0 to freeze `performance.now()` and `Date.now()` and queue all `requestAnimationFrame` callbacks.
5. For each frame, call `window.__stepFrame(1000 / fps)` to advance virtual time, flush every queued `rAF` callback (`THREE.Clock`, `Lenis.raf`, Framer Motion, `ScreenPaint`), and tick JS-driven click ripples before calling `Page.captureScreenshot`.
