# Motion performance on the owner's laptop

All figures below were measured on one laptop: Intel i7-8565U, Intel UHD 620 driving a 1920x1080 display at 60 Hz,
Windows scaling 125 % (device pixel ratio 1.25). They are lab measurements on this machine, not field data.

## How it was measured
- **`/lab/bench`** (new) runs each case in a same-origin frame, with the browser's own frame clock and no automation
  tool. It records:
  - every frame interval;
  - GPU time per frame from `EXT_disjoint_timer_query_webgl2` (new engine only);
  - CPU time inside the draw call.

  It posts the result as JSON to a local receiver.
- **Cases:** the v0.4.0 Studio (`/studio`) in three interactions (scroll reveal, pointer lean, scroll explode) and the
  five lab experiments. Each case runs three times.
- **Native Edge 159 on Windows** with a throwaway profile (`--user-data-dir` in the temp folder, `--app`, maximised). It
  used the production build served from WSL. The result is
  [measurements/edge-uhd620-2026-12-22-a.json](measurements/edge-uhd620-2026-12-22-a.json).
- **Why not the WSL browser:** a headed Chromium in WSLg reaches the real GPU only through Mesa's D3D12 translation.
  - The WSLg window path caps a full-size window at about 40 frames per second, even when the page draws nothing.
  - Headless always falls back to software rendering.

  So the WSLg figures ([measurements/wslg-*.json](measurements/)) show relative costs only. Its frame rates are not
  evidence of what the owner sees.

## Result in native Edge (frames at 1536x794 CSS px, ratio 1.25)
| Case | Mean fps | p95 frame | p99 frame | Longest frame | Frames over 25 ms | GPU median (p95) | CPU median |
|---|---|---|---|---|---|---|---|
| v0.4.0 Studio, scroll reveal | 54.5 | 17.0 ms | 66.7 ms | 233.1 ms | 1.5 % | not measurable | not measurable |
| v0.4.0 Studio, pointer lean | 59.3 | 16.9 ms | 33.0 ms | 46.6 ms | 1.1 % | not measurable | not measurable |
| v0.4.0 Studio, scroll explode | 59.8 | 16.8 ms | 18.2 ms | 33.4 ms | 0.4 % | not measurable | not measurable |
| Lab, measuring lens | 60.1 | 17.3 ms | 17.7 ms | 21.6 ms | 0 % | 7.4 ms (7.4) | 0.2 ms |
| Lab, scan plane | 60.1 | 17.4 ms | 18.9 ms | 21.7 ms | 0 % | 7.1 ms (7.1) | 0.2 ms |
| Lab, pre-rendered layers (CSS only) | 59.9 | 17.4 ms | 18.6 ms | 50.0 ms | 0.1 % | none | none |
| Lab, exploded assembly | 59.9 | 17.8 ms | 19.8 ms | 51.2 ms | 0.3 % | 12.5 ms (15.1) | 5.0 ms |
| Lab, point cloud | 60.1 | 17.7 ms | 19.6 ms | 21.8 ms | 0 % | 10.8 ms (11.1) | 0.3 ms |

What this shows:
- On the owner's GPU, the v0.4.0 Studio already reaches close to 60 fps on average. What a viewer feels as stutter is
  the long frames: up to 233 ms during the scroll reveal, and 1 in 100 frames over 66 ms.
- The new engine has no frame over 22 ms in the lens, scan and point-cloud cases.
- The exploded view is the heaviest case: 12.5 ms median GPU and 15.1 ms at p95, inside the 16.7 ms budget but with
  little room. Its longest frame was 51 ms, once.
- This run was made before two later engine changes: the revolve formation of the point cloud, and the removal of the
  off-model scan line. Both change only shader arithmetic; a fresh run is still needed to confirm them.
- A second Edge run stopped after one case, most likely because its window was covered while the laptop was in use, so
  the browser paused drawing. It is not used.

## Causes of the v0.4.0 stutter (from the code and the WSLg profiles)
1. **Long first-use frames.**
   - The drawing-line geometry (`EdgesGeometry` into `LineSegments2`) is built lazily on the first frame that needs it.
   - The WSLg profile showed a 105 ms callback on the Studio and a 750 ms callback in the Explorer.
   - These are the long frames above.
2. **Every frame draws the scene twice.** The Studio renders the whole model twice with scissors: once lit and once for
   the lines. The line pass still runs the full PBR fragment work with colour writes off.
3. **Shadow map.** A PCF soft shadow map of 2048 px is set to update whenever the spread changes, so it re-renders
   during the explode.
4. **Scroll mapping without smoothing.** Scroll position goes straight into signals, and `getBoundingClientRect` runs in
   the scroll handler. Uneven wheel steps become uneven motion even at 60 fps.

## What the new engine does instead (`frontend/src/app/lab/engine`)
- **Render on demand.**
  - The model is drawn into layers only when the camera or a part moves: metal into a multisampled half-float target,
    normals with depth, and screen-space drawing lines from depth and normal edges.
  - The lens, scan, palette and point cloud change only one composite pass. Nothing renders while nothing changes.
- **One loop.** GSAP timelines are advanced by the stage's own frame loop, not by a second `requestAnimationFrame`.
- **Warm-up.** Shaders are compiled with `compileAsync` before the first frame, including the point-cloud shader. No
  geometry is built lazily.
- **Contact shadow** after the three.js `webgl_shadow_contact` example, in place of a shadow map. It is drawn only when
  the parts move.
- **Smoothed inputs.** The pointer lens uses a critically damped spring, the scan uses exponential smoothing, and
  scrubbing the explode smooths at 9/s.
- **Quality tiers** (`stage.ts`): high, balanced and low. They set the pixel ratio range and the multisampling
  (4, 2, 0). The tier is chosen from the renderer name, with adaptive resolution after 12 slow frames.
- **Pausing.** The engine stops when the canvas is off screen or the tab is hidden.

## Relative pass costs (WSLg, D3D12 translation, inflated; ratio 1.25, MSAA 2)
- composite: 7.1 to 8.6 ms;
- metal layer: 13.9 ms;
- normals: 14.5 ms;
- lines: 3.4 ms;
- contact shadow update: 15.9 ms.

The native Edge totals are much lower (see above). The order still says where to save next. Not done yet:
- a baked matcap material for the balanced and low tiers;
- a smaller contact shadow during motion;
- skipping the normals pass in metal-only views;
- lower resolution while moving, refined when still.

## Repeat the measurement (owner)
1. `cd frontend && npx ng build`, then serve `dist/aerotrace-web/browser` with the SPA fallback and `/api` proxied. The
   helper used here, `serve-dist.mjs`, also receives the report. It is a scratch tool and can be added to `scripts/`
   on request.
2. In Windows, close other heavy windows and keep the benchmark window in front, uncovered, until it says done.
3. Run `msedge.exe --user-data-dir=%TEMP%\aerotrace-bench-profile --no-first-run --start-maximized
   --app="http://localhost:4310/lab/bench?runs=3&report=http://localhost:4310/report"`.
4. The figures stay on screen at the end and are also posted to the receiver.
