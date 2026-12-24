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

## Production build of Design A in native Edge (23 and 24 Dec 2026)
The sections above measured the lab. This one measures the application itself: the production build of the branch,
served from WSL with the API of the disposable `aerotrace-p31` stack, in native Edge 159 on the same laptop. ANGLE
reports Intel UHD Graphics 620 on Direct3D 11; the window was 1528 x 732 CSS px at ratio 1.25 and 60 Hz.

**Method.** `bench-native.mjs` (a scratch tool, Node on Windows) starts one Edge window with a new temporary profile
(`--user-data-dir` under `%TEMP%\aerotrace-bench-profile`) and drives it over the DevTools protocol, like a person: real
mouse moves, wheel steps and clicks, no script calls into the page. The page records every frame with
`requestAnimationFrame`, long animation frames with their scripts, and for pointer cases the time from input to the
next frame and the lens's lag behind the pointer. One run is a cold pass (empty profile: no HTTP, shader or GPU cache)
and then warm passes in the same window. At the end the window is closed through the protocol, and only processes
whose command line holds the profile path are stopped. A check afterwards counted none left.

**Cases**, in this order:
1. entrance load;
2. a lens sweep over the entrance and its return to rest;
3. sign-in with the reveal to the Overview;
4. a lens sweep on the Overview;
5. opening the workspace;
6. an orbit drag;
7. the switch to *Drawing*;
8. a lens sweep in *Drawing*;
9. explode and assemble;
10. the switch to dark;
11. back to the Overview;
12. sign-out;
13. opening the walkthrough (`/studio`, from run 8);
14. scrolling the walkthrough with 120 wheel steps.

Cases 1, 3, 5, 7, 10 to 13 are *transitions*: a page or a mode changes, and new work is expected. The rest are *motion*:
nothing new is loaded, so every frame should arrive on time.

### All frames, per run (denominators are frames, all passes together)
| Run, build | Passes | Motion frames | over 33 ms | over 50 ms | over 100 ms | Longest | Transition frames | over 33 ms | over 50 ms | over 100 ms | Longest | Input to frame, worst p95 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| run 2, first production build of the phase | 2 | 2938 | 67 | 29 | 0 | 83.3 ms | 1375 | 54 | 33 | 10 | 899.2 ms | 29.1 ms |
| run 7, after the smoothness work (`73a8cd3`) | 4 | 6233 | 1 | 1 | 0 | 66.5 ms | 3032 | 30 | 13 | 5 | 149.9 ms | 16.2 ms |
| run 8, all screens done (`8138b8a`) | 4 | 8527 | 5 | 2 | 0 | 66.7 ms | 3408 | 26 | 13 | 5 | 333.0 ms | 16.0 ms |
| run 9, build of `7a4bf7e` | 2 | 4275 | 1 | 0 | 0 | 33.4 ms | 1682 | 18 | 10 | 4 | 382.9 ms | 15.7 ms |

Run 9 is the last native run. The two commits after it (`bdb0548`, `ab41a52`) change only where the lens rests and
how long assembling takes; they were not measured natively again. Runs 8 and 9 include the walkthrough cases, which earlier runs lack, so their totals are larger. Raw results:
[measurements/edge-uhd620-production-run2.json](measurements/edge-uhd620-production-run2.json) and the files for runs
7, 8 and 9 beside it.

### Against the acceptance gates of the master prompt (run 9)
| Gate | Result |
|---|---|
| p95 about 20 ms or less | Met in every motion case (16.7 to 16.9 ms) and in every transition but one (16.8 to 17.0 ms). Not met by the cold entrance load: 33.3 ms |
| p99 33.4 ms or less | Met in every motion case (worst 17.0 ms). Not met by five transitions: cold entrance load 216 ms, opening the walkthrough 100 ms (cold and warm), cold sign-in reveal 50 ms, cold workspace 50 ms |
| Near-zero dropped frames | Motion: 1 frame over 33 ms in 4275. Transitions: 18 in 1682, nearly all on the cold pass |
| No repeatable frames over 50 ms | Motion: none. Transitions: opening the walkthrough repeats one frame of 100 ms (see below) |
| No stalls over 100 ms | Motion: none. Transitions: 4 frames, all on the cold pass: three in the entrance load, one when the workspace opens |

### What was fixed on the way, found by these runs
- **Walkthrough scroll, 58 to 75 ms once per pass (run 8):** the line drawing of all eight parts was built in one task
  when the drawing chapter came into view. It is now built one part per idle moment after the first frame
  (`presentation/scene.ts`, `prepareDrawing`). Run 9: longest scroll frame 17.1 ms cold and 17.6 ms warm.
- **Earlier, between runs 2 and 7:** pooled WebGL contexts, programs compiled before the first visible frame, frames of
  GSAP tweens drawn on GSAP's ticker, views made in painted steps, and a lower drawing resolution while the view moves.
  Cold switch to *Drawing* went from p95 116.7 ms to 16.8 ms, cold explode from p95 66.6 ms (12 frames over 50 ms) to
  16.8 ms (none).

### What remains, and why
- **Cold entrance load (first visit with an empty profile):** one frame of 394 to 453 ms (runs 8 and 9) about 100 ms
  after the scene's first frame, with 6 to 10 ms of script and no blocking time: the graphics driver's first-use work
  (ANGLE's Direct3D 11 back end) when the scene is first drawn. The programs are already compiled before that frame
  (`compileAsync` in all three scenes). The entrance's own intro ends by about 900 ms and the frame comes at about
  1035 ms, so no intro animation is cut. It does not recur on warm passes (longest 33.4 ms) and depends on the browser's
  shader cache, so a returning visitor does not see it. Run 7 had 176 ms for the same frame. The difference between
  runs is the driver's, not a change on the entrance.
- **Opening the walkthrough:** one frame of about 100 ms (cold and warm), a single script task of 103 to 107 ms that
  builds the walkthrough's scene when its module loads. It is a page change, the page above is already painted, and
  scrolling starts afterwards. Splitting that build over frames is possible but was not done in this phase.
- **Opening the workspace, cold:** one frame of 166.5 ms in runs 8 and 9 (run 7: 149.9 ms), the first visit's context
  and scene creation. Warm: 33.3 ms.
- **Lens lag:** the lens follows the pointer with a deliberate glide. Median lag behind the pointer 53 to 55 ms (run 2:
  61 to 66 ms). The 90th percentile, about 1 s on the entrance, includes the slow return to rest after the pointer
  leaves, which is designed that way, so it is not a delay.

### Screenshots from these runs
The GPU-rendered application in both tones, taken by the same Edge window during the cold pass of run 9:
[screenshots/production](screenshots/production) (`native-*.webp`), beside the v0.4.0 screens they replace
(`before-v0.4.0-*.webp`, copied from `main`).
