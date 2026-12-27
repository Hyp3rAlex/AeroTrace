# Knowledge transfer: reusable frontend, 3D, motion, testing and deployment techniques

Written on 24 Dec 2026 at the close of Phase 3.1 (`main` at `a77bbc4`). It collects what was built and learned here
that applies to other web projects, with the source to read and the traps that cost the most time. Paths are
relative to the repository root; `app/` means `frontend/src/app/`. Measured numbers come from a laptop with integrated
graphics (Intel UHD 620, 1920 x 1080 at 125 % scaling), the low end that a public site must still serve smoothly.

## 1. Rules that held across the whole project
- **Measure on the weakest realistic hardware, in the native browser.** Headless Chromium uses SwiftShader, and
  a Linux desktop running inside Windows (WSLg) adds its own compositor. Both changed the results enough to mislead. Only native Edge on the integrated GPU
  gave numbers worth acting on (section 6).
- **Separate the first visit from later ones.** Most long frames were first-use costs: a new WebGL context, shader
  linking, buffer allocation, code download. Each needs its own fix. Steady motion was rarely the problem.
- **Render on demand.** A 3D view that draws only when something changed costs nothing at rest, and it leaves the
  frame budget to whatever does move.
- **Generate rather than license.** The model, the light, the environment and the drawing are produced in code
  (`app/explorer/turbofan-model.ts`, `app/engine/look.ts`). No 3D asset, HDRI or texture had to be licensed or
  hosted, and nothing can be mistaken for a real product.
- **State the limits next to the numbers.** Every measurement in `docs/phase3_1/MOTION_PERFORMANCE.md` gives its
  method and denominators, and the known stalls are written down rather than averaged away.

## 2. Application frame (Angular 22)
| Technique | Where | Notes |
|---|---|---|
| Standalone components, signals, no zone.js | `app/app.config.ts`, every component | The per-frame 3D code runs outside Angular and touches no signal or template, so change detection never runs per frame |
| Idle preloading of the likely next pages | `app/core/idle-preload.ts` (`IdlePreload`, routes with `data: { preload: true }`) | Fetches the code of the next pages once the main thread is idle, so a page change does not wait for download and parse. Rarely used pages stay lazy |
| Component input binding from the router | `app/app.config.ts` (`withComponentInputBinding`) | Route parameters arrive as inputs, so no ActivatedRoute plumbing |
| Style budgets kept, not raised | `frontend/angular.json` (4 kB warning, 8 kB error per component) | Shrink with shared rules and custom properties bound per element (`[style.--pin]` in `app/explorer/asset-viewer.html`) rather than a class per variant |
| Status never as colour alone | `app/ui/status.ts`, `app/ui/severity.ts` | Icon plus text for every state, which the axe scans also check |
| Reduced motion as a first-class path | `app/shell/sign-in.ts`, `app/engine/lens.ts`, `app/presentation/studio-page.ts` | With `prefers-reduced-motion`, nothing moves by itself and every change is immediate. It is not merely a slower version |

## 3. WebGL with Three.js
| Technique | Where | What it solves |
|---|---|---|
| **Pooled WebGL context per view kind** | `app/engine/renderer-pool.ts` (`lendRenderer`) | A new context took about 0.2 s on the UHD 620, and every program and environment map was then set up again during the page transition. One pooled canvas per kind is moved into the page and back out. A lost context is not lent again |
| **Keep the drawing buffer size** | same file | Changing canvas width or height reallocates the buffer (76 ms measured). The pooled canvas keeps its size between views |
| **No shader log readback in production** | `app/engine/renderer-pool.ts` (`createRenderer`) | Reading shader logs is a synchronous round trip to the GPU process: 0.1 to 0.4 s at a page's first draw. It stays on in development only |
| **Compile before the first visible frame** | `renderer.compileAsync` in `app/engine/stage.ts`, `app/engine/scene.ts`, `app/explorer/asset-viewer.ts`; `whenLinked` in `renderer-pool.ts` | Programs link in parallel (KHR_parallel_shader_compile) while the page shows its static layout. The first animated frame then never waits for a link |
| **Warm the shadow-depth programs** | `app/engine/passes.ts` (`warmShadowDepth`) | Three.js links the shadow-map depth program lazily on the first shadow frame (45 to 95 ms). Compile equal materials early and keep them alive until the view is disposed, because the last user of a program deletes it |
| **Render-on-demand loop with quality tiers** | `app/engine/stage.ts` (`Stage`, `TIERS`, `guessTier`) | Draws only when a ticker moves, on a resize or after `invalidate()`. It pauses off screen (IntersectionObserver) and in hidden tabs. Tiers set the pixel ratio range and multisampling; adaptive resolution moves within the range from measured frame times |
| **Lower resolution while moving** | `app/explorer/asset-viewer.ts` (the "moving ratio") | During an orbit or explode the layers are drawn at a lower ratio from the first frame, then at full resolution once at rest. Motion stays smooth on weak GPUs and the still image stays sharp |
| **Bake once, composite per frame** | `app/engine/passes.ts` (`DrawingPasses`) | The rendering, the normal-and-depth image and the line drawing are drawn only when the camera or the parts change, then baked into two pictures. Moving the lens or scan only re-runs one composite shader, never the model |
| **Selection without recompiling** | `app/explorer/selection.ts` (`addRim`, `setRim`) | The highlight is a Fresnel rim added to the standard material. All parts share one program and the strength is a uniform, so selecting a part never compiles anything |
| **2D overlay registered to the 3D camera** | `app/engine/overlay.ts` | Centre line, stations and dimensions are projected from the same camera into a 2D canvas, redrawn only when the camera changes. Its red channel marks clearance around text, so labels never sit on an edge |
| **Procedural model with stable part keys** | `app/explorer/turbofan-model.ts` | Every part is a named group whose name equals the database's `mesh_key`, so data and geometry join without a lookup table |

## 4. The lens reveal (the signature effect)
- **Files:** `app/engine/lens.ts` (position, spring, bezel, wake), `app/engine/passes.ts` (composite and trail), `app/engine/ledger.ts` (palettes per tone), `app/shell/sign-in.ts` and `app/overview/overview.ts` (use).
- **Idea:** draw the same mesh from the same camera twice, once as a construction drawing and once as rendered metal. A circular mask shows the metal under the pointer. Because both layers are in registration, the reveal reads as "seeing inside", not as two pictures swapped.
- **Wake:** a decaying trail, rendered as a ping-pong render target with a fade time constant of 0.26 s. It costs one small pass per frame.
- **Reusable for:** product pages (x-ray, before and after, material against wireframe), architecture (plan against render), any "explain the object" hero.
- **Pitfall:** the lens must stay clear of the page's own text. `restLens()` in `app/explorer/asset-viewer.ts` clamps its resting place between the title and the tool bar.

## 5. Animation and scheduling
| Technique | Where | Notes |
|---|---|---|
| One clock for all motion | `gsap.ticker` in `app/explorer/asset-viewer.ts` and `app/presentation/scene.ts` | GSAP tweens and the WebGL draw run in the same tick, so nothing renders twice per frame and the ticker can be removed when the view settles |
| Choreographed explode | `app/engine/motion.ts` (`ExplodeSequence`, `ARRANGEMENT`) | Outer parts leave first and the shaft last, and rotors turn slightly as they come off. Assembling takes 70 % of the time of coming apart, which feels decisive rather than mechanical |
| Split long work across painted frames | `app/engine/frames.ts` (`afterPaint`), its use in `asset-viewer.ts` | Each step starts just after a paint, so the page and its CSS intro show first and no single task holds a frame |
| Idle-time building | `app/presentation/scene.ts` (`prepareDrawing`), `app/core/idle-preload.ts` | `requestIdleCallback` with a timeout, and `setTimeout` where it is missing. It removed a 58 to 75 ms scroll hitch in the walkthrough |
| Scroll-driven sections | `app/presentation/studio-page.ts`, `studio-evidence.ts` | A passive scroll listener that only schedules one measurement per animation frame, plus IntersectionObserver and ResizeObserver; no layout work inside the listener |

## 6. Measuring motion truthfully
- **Headless and repeatable:** `scripts/motion_bench.mjs` measures frame times of scripted scenarios; `scripts/perf_lab.mjs` measures page loads, throttled and unthrottled. In-page counters: `app/lab/bench.ts`, `app/lab/motion-lab.ts` (routes `/lab/bench`, `/lab/motion`).
- **Native:** one Edge window with a throwaway profile, driven over the DevTools protocol from Windows Node, recording every frame interval plus input-to-next-frame latency. Method, the 14 cases, gates and every run are in `docs/phase3_1/MOTION_PERFORMANCE.md`, and raw results in `docs/phase3_1/measurements/`.
  - A fresh profile gives a true first visit: empty HTTP cache and empty GPU program cache.
  - Close only that profile's processes afterwards.
  - The driver script itself was a session tool and is not in the repository.
- **Gates used:** p95 at or under about 20 ms, p99 at or under 33.4 ms, no repeatable frame over 50 ms, no stall over 100 ms. Report the frame counts behind every percentile.
- **What is left:** a cold first visit shows one frame of about 0.4 s in the graphics driver, with no script running. Plan intros to finish before it (about 1 s after load) rather than trying to animate through it.

## 7. Testing and evidence
| Technique | Where | Notes |
|---|---|---|
| One script for every check, writing an evidence file | `scripts/verify.sh`, `scripts/collect_evidence.py` | Records each stage's result and duration, test counts, coverage and the commit, and whether the tree was clean. Failures are recorded, not hidden |
| End to end on an isolated, freshly seeded stack | `scripts/e2e.sh` (Compose project `aerotrace-e2e`, own ports) | Never touches the demo data. Tears itself down on exit |
| Screenshot comparisons in both tones | `frontend/e2e/00-visual.spec.ts`, `frontend/e2e/baselines/` | `toHaveScreenshot` with `maxDiffPixels`. Update deliberately with `--update-snapshots` and look at the new images |
| Accessibility scans | `frontend/e2e/*.spec.ts` with `@axe-core/playwright`, tags wcag2a, wcag2aa, wcag21aa | Run on every page state that matters, not only the home page |
| WebGL in headless CI | Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader` | Good for correctness and screenshots, not for performance |
| Backend coverage gate | `backend/pom.xml` (JaCoCo, 80 % lines and 65 % branches) | Enforced locally and in CI |
| Dependency scan with a positive control | `scripts/scan_dependencies.py` (OSV; Maven, npm and the Alpine packages inside the images) | It first checks that OSV reports Log4Shell for log4j 2.14.1, so an empty answer cannot hide a broken query |
| CI that mirrors the local run | `.github/workflows/ci.yml` | Backend, frontend, end to end, evidence and a final gate that requires every job |

## 8. Deployment and hardening
| Technique | Where | Notes |
|---|---|---|
| Static frontend on unprivileged nginx | `frontend/Dockerfile`, `frontend/nginx.conf` | The official `nginx:stable-alpine` runs as uid 101: the `user` directive removed, the pid file in `/tmp`, the cache writable |
| Security headers | `frontend/nginx.conf` | CSP with scripts from the origin only, `nosniff`, `same-origin` referrer, `frame-ancestors 'none'`, `server_tokens off` |
| Forwarded address replaced, not appended | `frontend/nginx.conf` (`X-Forwarded-For $remote_addr`) | The API trusts it for sign-in throttling, so a client must not be able to set it |
| Ports bound to localhost, health checks on every service | `compose.yaml` | The API is reachable only inside the Compose network. The web health check uses `wget` |
| Alpine security updates at build time | `RUN apk upgrade` in every Dockerfile | Trades exact reproducibility for current fixes. Pin digests when an exact rebuild matters (`docs/OPERATIONS.md`, *Deployed images*) |
| Image provenance record | `docs/OPERATIONS.md` | Image ids and base digests of what is running |

## 9. Pitfalls that cost the most time
1. **Base images lag.** `nginxinc/nginx-unprivileged` was still on nginx 1.30.6 while the official image had 1.30.9 with 16 fixes. Compare the variant against the official image before assuming a rebuild will help.
2. **Compose project names decide image tags.** With a fixed top-level `name:`, running the build in a second checkout retags the first checkout's images. Build checks under their own `COMPOSE_PROJECT_NAME` (now done in `scripts/verify.sh`).
3. **`${VAR:?}` in a Compose file applies to `build` too.** A checkout without `.env` cannot even build. Give test builds their own throwaway values.
4. **Do not edit files while the full check runs.** It mixes two states into one result. Prepare edits elsewhere and apply them afterwards.
5. **First-use GPU costs hide in libraries.** Lazy shader linking, shadow programs, log readback and buffer reallocation each looked like "random jank" until measured one by one on the target hardware.
6. **Software WebGL lies about text and timing.** SwiftShader rendered tight letter spacing and very different frame times. Judge typography and motion in a real browser on a real GPU.
7. **The containerd image store drops untagged image records** while their containers keep running. Tag a rollback image before replacing a container.

## 10. Recommendations for other web projects
- **Treat 3D as an enhancement.** Every page here works without its 3D view: the stage shows a "no WebGL" state (`app/explorer/asset-viewer.spec.ts` tests it) and the records stay usable, so the site keeps working on weak or blocked GPUs.
- **Budget by device class.** Reuse `TIERS` and adaptive resolution from `app/engine/stage.ts`. Start conservative on integrated GPUs and raise quality only from measured frame times.
- **Lift the engine as a package:** `renderer-pool.ts`, `stage.ts`, `frames.ts`, `passes.ts` (the bake-and-composite pattern) and `lens.ts` are independent of the AeroTrace domain. `turbofan-model.ts`, `overlay.ts`, `ledger.ts` and the engineering pages are not.
- **Make one signature moment and keep the rest quiet.** The lens reveal carried the design; everything around it is static type and layout.
- **Check licences per project.** Three.js is MIT. GSAP is free under its standard licence, including commercial use, but read its terms for each project. Fonts came from Fontsource under OFL-1.1 (Archivo, Geist, IBM Plex Mono). All are listed in `THIRD_PARTY_NOTICES.md`.
- **Ship the evidence habit.** A one-command check that writes an evidence file, an isolated end-to-end stack, screenshot baselines and an accessibility scan are cheap to copy and make performance and quality claims defensible.
