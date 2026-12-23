# Resource utilisation matrix

Legend:
- **Inspected:** yes, partial (only public parts or only source), or no.
- **Used where:** the file or screen in this branch.

The research notes behind this table came from two research agents in this session: one rendered the 16 reference
sites in a browser, one read sources, documentation and licences. Their reports were scratch files and are not part of
the repository. Third-party agent skills were read as text and never executed.

## In production: Design A, Titanium Ledger
The tables after this one describe the concept phase (Designs A, B and C). Design A was chosen, and B, C and the concept
screens of A were then removed from the application. This table says what reached the production screens, where it
lives, and where it came from. Nothing in it was copied: each line is a technique rebuilt in this code base.

| What is in production | Where | Taken from (provenance) | Licence or terms of what is used |
|---|---|---|---|
| Measuring lens: drawing and metal from one camera, a circular mask with a short decaying wake | `engine/lens.ts`, `engine/passes.ts`, `engine/overlay.ts`; entrance, overview, workspace drawing mode | MOT-02 blueprint reveal and MOT-10 portal, studied in the MotionLab clip (frames only); registration lesson from the same clip | Own code on Three.js (MIT) |
| Lens grows to cover the stage after sign-in | `engine/scene.ts` `revealAll`, `shell/sign-in.ts` | MOT-10, "a mask that scales from one point" (refs report, lesson 4) | Own code |
| Construction drawing: station labels with leaders, overall dimension, text kept clear of edges | `engine/overlay.ts` | Exploded-view clip (labels in rows with thin leaders); engineering drawing convention | Own code |
| Exploded view: separate along one axis, labels follow, collapse faster than it opens | `explorer/asset-viewer.ts`, `engine/motion.ts` | MOT-04, refs report timing (rotate, separate, label; collapse about 70 %) | GSAP standard no-charge licence |
| Pins on parts, each also a list row and a button | `explorer/asset-viewer.ts` | MOT-13 | Own code |
| Headline from real counts: "3 of 8 components need attention", the run reference as the Verification headline | `overview/overview.html`, `verification/run-report.html` | MOT-16, component.gallery (headline from real numbers) | Own code |
| Ruled row of figures with words below | `styles.css` `.figures`; overview open work, Verification tests and coverage | MIRAGE clip (stats row under large numerals) | Own code |
| Tally strips in place of pill chips | `styles.css` `.chips`; findings, reviews | MIRAGE clip lesson 4 (no pill badges) | Own code |
| Chamfered primary button, square geometry, marker yellow used sparingly | `styles.css` `.btn-primary`, `--marker` | MIRAGE clip (chamfered button, one accent used twice) | Own code |
| Title blocks on the drawing plates | `styles.css` `.title-block`; sign-in, overview | Engineering drawing convention; detailing-studio clip (square caption cards) | Own code |
| Pipeline rail with one node per stage | `verification/run-report.css` | MOT-14 | Own code |
| Graph-paper ground under every 3D stage, the walkthrough included | `styles.css`, `presentation/studio-page.css` | component.gallery (graph-paper ground) | Own code |
| Motion durations and easings | `styles.css` `--t-*`, `--ease-*` | transitions.dev free tokens; kenisbuilding.com rules (length and purpose) | Values only; no code copied |
| Smoothness rules: one renderer pool, shaders linked before the first visible frame, on-demand drawing, one ticker | `engine/renderer-pool.ts`, `engine/stage.ts`, `explorer/asset-viewer.ts` | threejs-skills and gsap-skills (read as text, never executed); measured on the owner's laptop | Own code |
| Display face | `--font-display` | Archivo Variable | OFL-1.1, listed in `THIRD_PARTY_NOTICES.md` |

Not used in production, though prototyped in the concepts: the point cloud (MOT-01, MOT-22), the scan plane (MOT-23) and
the pre-rendered layers (MOT-11). They stay in the motion lab (`/lab/motion`), which no screen of the application links to.

## MotionLab effects (MOT-01 to MOT-23)
| Effect | Inspected | Technique extracted | Prototyped / used where | Rejected alternative and why |
|---|---|---|---|---|
| MOT-01 Particle scatter | Brief text only, no clip | Points sampled from the model surfaces, animated in the vertex shader | `engine/hologram.ts`, lab `hologram` | A random scatter cloud: tried first, read as noise; replaced by a revolve from the side profile |
| MOT-02 Blueprint reveal | Brief text only | Drawing and metal from the same camera, combined by a mask (lens, scan, CSS mask) | lab `reveal-cursor`, `reveal-scan`, `reveal-layers`; A sign-in, B and C sign-in sweep, C detail lens | A cut between two images: no continuity |
| MOT-03 Gravity page | Brief text | none | not used | Physics in a work tool hides records |
| MOT-04 Exploded view | Brief text | One paused GSAP timeline, staggered parts on one axis, camera dolly, labels following the parts | `engine/motion.ts`, lab `explode`, Explorer in A, B, C | Free-floating parts: harder to read which part is which |
| MOT-05 Jelly scroll | Brief text | none | not used | Native scrolling stays |
| MOT-06 Page road | Brief text | Input drives one camera move | lab `reveal-scan` (wheel moves the scan plane) | Scroll-jacking the page |
| MOT-07 Flavour spin | Brief text | Switch of looks on the same model | B view switch (Rendered, Drawing, Lens, Exploded) | Invented colourways |
| MOT-08 Photo tunnel | Brief text | none | not used | No photographic content in the product |
| MOT-09 Spiral gallery | Brief text | none | not used | No gallery content |
| MOT-10 Letter portal | Brief text | Circular mask as a portal into the metal | the lens in A and C | Type-shaped masks: hurt legibility |
| MOT-11 Scroll-scrub product reveal | Brief text | Scrub with smoothing; still frames as fallback | lab `reveal-scan`; `reveal-layers` is the no-WebGL fallback | ScrollTrigger pinning: not needed in the app screens |
| MOT-12 Fluid splash on sign-in | Brief text | none | not used | Sign-in stays immediate; the sweep runs behind a usable form |
| MOT-13 Clickable 3D hotspots | Brief text | Picking under the pointer; ring-and-dot pins; every hotspot also a button or row | `model-stage.ts` pick, B pins, C balloons | Hotspots only on the canvas: not keyboard accessible |
| MOT-14 Graph, pipeline, timeline | Brief text | Pipeline as a connected stage track | Verification in A (track), B (nodes) | Animated flow particles: imply activity that did not happen |
| MOT-15 Before and after | Brief text | Two real states only | Assembled versus exploded in all Explorers | Invented before/after data |
| MOT-16 Kinetic type, chart transitions, launch film | Brief text | Headline from real counts; recordings from the real screens | A and C headlines, `recordings/` | Typed-in headlines: not yet built |
| MOT-17 Action spiral | Brief text | none | not used | No fitting content |
| MOT-18 Dynamic hand | Brief text | none | not applicable | No camera or gesture input |
| MOT-19 Infinite gallery | Brief text | none | not used | No gallery content |
| MOT-20 Zero-gravity panels | Brief text | Glass panels over the stage | A sign-in card, B console and flags | Floating, drifting panels: distract from records |
| MOT-21 3D environment | Brief text | Procedural studio room (PMREM), AgX tone mapping, contact shadow | `engine/look.ts`, all concepts | Shadow maps: costly and caused v0.4.0 hitches |
| MOT-22 Dust hologram | Brief text | Additive points, hot band at the scan plane | `engine/hologram.ts` | Bloom pass: extra full-screen cost |
| MOT-23 Luminous wave | Brief text | The scan plane's glowing contour | `engine/passes.ts` scan mode | A free wave across the page: no meaning |

No reference clip of any MotionLab effect was available (see README, "Missing reference material").

## Visual references
| Resource | Inspected | Technique extracted | Used where | Rejected |
|---|---|---|---|---|
| getdesign.md | Yes, rendered | Hairline panels sharing edges, counts in navigation | B panels, B telemetry | Acid accent |
| styles.refero.design | Yes | A one-line mood per style | CONCEPTS.md moods | |
| awesome-design-md | Yes, README and 3 files | Measurable rules in a design file (accent only as status dot, tracking values) | CONCEPTS.md token tables | Copying files: their own licence |
| httpster.net | Yes | Dot rail as an index of a long list | not yet | |
| land-book.com | Yes | Point-sphere as data | point cloud idea | |
| component.gallery | Yes | Headline built from real numbers, graph-paper ground | A and C headlines, C grid | Serif display: needs a new font |
| getlayers.ai (+ docs) | Yes, public parts | Claim plus proof panel, film grain on dark | not yet | Paid sources not opened |
| motionsites.ai | Yes | Exploded products along one axis with generous gaps | exploded arrangement | |
| webild.io | Yes | Nested frame | B framed viewport | |
| immersive-g.com | Yes | Quiet numeric loader | not yet | |
| activetheory.net | Partial: only its fallback rendered | A designed no-WebGL state | `reveal-layers`, model-stage fallback text | |
| terminal-industries.com | Yes | Wire and points over shaded objects; glass chips on detection; hairline grid | B flags, point cloud handover | Notched corners: not adopted yet |
| igloo.inc | Yes | Staged materialisation: edges, then glow, then metal, then exploded | scan sweep and point cloud | |
| mechacorp.ai | Partial (browser crashed after 5 frames) | Inset framed stage with margin text | B viewport margin | Orange wire boxes: too loud for status |
| era-residence.com | Yes | Chamfered frame, hotspots, day/night toggle | C sheet frame, tone toggles | Arch mask |
| shopify.com/editions | Yes | The scene takes the wheel only where the page is the scene | lab scan only | Wheel capture in app screens |

## Motion and component resources
| Resource | Inspected | Technique extracted | Used where | Rejected |
|---|---|---|---|---|
| kenisbuilding.com/resources | Yes | UX rules for motion length and purpose; text-animation rules | durations and easings in the concepts | No licence stated: rules only |
| transitions.dev | Yes (free parts) | Motion tokens: 80/150/250/400 ms; ease-out `0.22,1,0.36,1`; expo `0.16,1,0.3,1` | concept CSS (150, 250, 400, 600 ms; expo out) | Pro set not opened (paid) |
| horizonx.so UI Motion Kit | Partial (public listing) | Duration ranges | none | Premium |
| bencho.dev | Partial | none beyond listing | none | Block code paid |
| uiverse.io | Partial (via Firecrawl; direct fetch refused) | Press and hover microinteractions | button press scale in concepts | Copying components |
| reactbits.dev | Source read | Ideas only | none | MIT plus Commons Clause; React |
| motion-primitives.com | Source read (MIT) | Spring values for tabs and numbers | nav marker motion (as view transition) | React/Motion dependency |
| kokonutui.com | Source read (MIT) | Firm spring for tab indicators | same | React dependency |

## Technologies
| Technology | Inspected | Used where | Notes |
|---|---|---|---|
| Three.js 0.187 (existing) | Yes, examples r187 read | the whole engine | shadow-contact, MeshSurfaceSampler, PMREM, render targets with depth |
| threejs-skills (CloudAI-X) | Yes, 10 skill files read | performance rules (render on demand, warm-up, no per-frame allocation) | targets r188; not executed |
| GSAP 3.15 (existing) | Yes | timeline in `motion.ts`, advanced by the stage loop | |
| ScrollTrigger | Yes | not used | the app screens do not scroll-scrub |
| Flip | Yes | not used | native view transitions move the viewport and markers with no plugin; Flip stays an option for list-to-detail inside one screen |
| gsap-skills | Yes | the single-loop rule: the timeline is paused and advanced by the stage loop | not executed |
| GLSL | | composite, lines, point-cloud shaders | |
| Blender, glTF/GLB | No | not used | the model is procedural (`turbofan-model.ts`); a glTF model would be a new asset needing approval |
| WebGL 2 | | engine | |
| WebGPU | No | not used | Edge on this laptop runs WebGL 2 well; no gain shown |
| CSS masks, clip-path, transforms | | `reveal-layers` (radial mask), C callout draw-in (clip-path), view transitions | |
| Rive | No | not used | would add a runtime and assets for effects the engine already does |
| Spline | No | not used | hosted runtime and scene files |
| Image sequences, pre-rendered video | | two stills rendered by the engine (`public/lab/turbofan-*.webp`) | video sequences not needed so far |
| Apache ECharts | No | not used | the concept charts are plain HTML bars with text; ECharts would be a new package |

## AI workflows and skills
| Resource | Inspected | Used |
|---|---|---|
| simpliscale.io vault, pro-design-skill, fable-build-prompts | Public parts | Their review steps (plan, critique against the brief, then build) matched the frontend-design skill already used. Gated content was not accessed. |
| Frontend design skill | Used | Token plans and the review against generic defaults for the three concepts |
| Data visualisation skill | Used | Bars with text labels, tabular figures, no colour-only status |
| Three.js, animation and browser QA skills named in the specification | Read as guidance | Browser QA was done with Playwright screenshots, recordings and the native Edge benchmark |
