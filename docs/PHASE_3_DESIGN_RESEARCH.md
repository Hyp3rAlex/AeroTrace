# Phase 3 design research and decision register

This register records, for each family of design resources collected for Phase 3, whether AeroTrace **used** it,
**adapted** its principles, **evaluated and deferred** it, or found it **not applicable**, and why. It is a decision log,
not a list of endorsements.

**Method and limits, stated plainly.** No external design site was opened while this register was written. The
dispositions below rest on the role each resource was given in the Phase 3 brief and on what AeroTrace actually needs.
A resource marked *adapted* means its general principle shaped an original AeroTrace decision. No code, asset, copy,
layout or brand was copied from any of them. If a later slice visits a site for a specific decision, the entry is
updated with the date and what was learnt. No package was added because of this register; any package that is added
gets its licence checked and is listed in `THIRD_PARTY_NOTICES.md`.

## Constraints that decide most entries
- Angular 22 with CDK, Tailwind 4, Three.js 0.187 and GSAP 3.15 are already in place. React-only libraries and
  component kits cannot be used without a framework change, which is out of scope (ADR 0002, no PrimeNG).
- The working application is used repeatedly by engineers and reviewers: density, legibility and stable layout beat
  spectacle. Motion stays in the product tour.
- All data is synthetic and every figure comes from the API or from a recorded test run.

## 6.1 Design intelligence and review
| Resource family | Disposition | Decision |
|---|---|---|
| DESIGN.md collections (getdesign.md, Refero styles, awesome-design-md) | Adapted | Took the structure of a design brief (idea, tokens, type, layout, components, motion) for our own `DESIGN.md`. No branded file copied. |
| Curated galleries (httpster, Land-book, Awwwards, Cosmos) | Deferred | A mood board is useful for the tour only; to be revisited in slice 6 if a composition question comes up. |
| Pattern libraries (Mobbin, Component Gallery, 60fps) | Adapted | Standard patterns chosen on their own merits: modal drawer for narrow navigation, popover for supplementary text, segmented control for views, filter chips with counts. |
| Design process vaults (Simpliscale pro design, Textura AI design vault) | Adapted | The screenshot-and-critique loop is used for every slice (`shoot.mjs` captures at several widths, themes and roles before and after each change). |
| Anti-generic reviews (unslop, impeccable) | Adapted | Self-review checks applied: no tracked uppercase eyebrows, no KPI cards, no decorative numbering, one accent colour with one job, no gradient washes in the application. Nothing installed. |
| Ken's UX principles and text animation list | Adapted | Principles applied as listed in `docs/MOTION.md` and below; the 18 text techniques are decided one by one below. |
| Web interface guidelines (Vercel agent skills) | Adapted | Checks for focus, labels, landmarks, touch targets and forms are part of the browser tests and the axe scan. |
| Browser automation (Chrome DevTools MCP, Playwright) | Used | Playwright 1.65.2 (already pinned) for tests, screenshots and layout measurement. No MCP server added. |
| Logo skills (logo-design-skill, designway) | Adapted | The existing mark was rendered at 16, 24 and 32 px on the light canvas, the dark canvas and in black only (22 December 2026). The A and the datum line read at every size; at 16 px the measuring point merges into the line, which is acceptable for a mark that is never smaller in the interface. The favicon reads at 16 px. The mark stays; no rebrand. |
| Skill optimisation (SkillOpt, skill builder) | Deferred | Not part of this product. |
| Industrial UX (Siemens iX; Linear and Grafana for clarity) | Adapted | Information density, quiet chrome and a single accent for action. No visual element copied. |
| Figma Make, Google Stitch | Not applicable | Not used; the implementation is written directly in Angular. |

## 6.2 UI, buttons, charts and transitions
| Resource family | Disposition | Decision |
|---|---|---|
| Micro-interaction snippets (Uiverse, Galaxy) | Adapted | One original button set: 1 px press with `transform`, busy label, kept size. No snippet copied. |
| transitions.dev | Adapted | Origin-aware entrance for the drawer; exits shorter than entrances. |
| Motion and dashboard references (HorizonX, Bencho, BoardUI) | Deferred | React-only; principles covered by the entries above. |
| Chart kits (beui, evilcharts, uiarc, bklit) | Not applicable as code | React wrappers. Charts in AeroTrace are SVG or CSS drawn from API data, with a text equivalent. |
| Apache ECharts | Deferred | The figures needed (stacked bars, coverage against a gate, a 5 by 5 matrix) are small enough for SVG and CSS. Revisit only if the graph needs a layout engine. |
| Kobra systems | Deferred | Candidate inspiration for one tour effect (halftone or point cloud), decided in slice 6. |
| Animated component showcases (React Bits, Watermelon, Kokonut, Motion Primitives) | Not applicable as code | React components; any effect used is written independently in CSS or GSAP. |
| libraries.dev GPU effects | Deferred | Only the tour could use it, and only for one measured effect. |
| anime.js, Lenis, Rive, Matter.js | Deferred | GSAP and CSS already cover the motion; native scrolling is kept everywhere; no physics. |
| shadcn/ui and the React ecosystem | Not applicable | Angular with CDK stays the architecture. |
| Maps (mapcn, MapLibre) | Not applicable | AeroTrace has no geographic data. |
| Editorial type foundries | Not applicable | Geist and IBM Plex Mono are already self-hosted under the SIL Open Font Licence. |
| Interface sounds | Not applicable | The application is silent. |
| pixelfx | Not applicable | Pixel art does not fit an engineering tool. |

## 6.3 Three.js, cinematic work and provenance
| Resource family | Disposition | Decision |
|---|---|---|
| Three.js manual, examples and skill topics | Used | The viewer already uses Three.js 0.187. Changes in slice 3 are checked against that version's documentation; no WebGPU migration, no React Three Fiber. |
| GSAP, ScrollTrigger and GSAP skills | Used | GSAP 3.15 is in use for the exploded view. ScrollTrigger, which ships in the same package, is considered for the tour in slice 6. |
| Cinematic product sites (Webild, GetLayers, MotionSites) | Deferred | General principles only (one metallic object, layered depth, a scroll narrative); decided in slice 6. No paid download, embed or credit purchase. |
| Spline, model-viewer, Blender, glTF Transform, img2threejs | Not applicable | The procedural model in `turbofan-model.ts` stays the only model; no second engine. |
| Next.js starter | Not applicable | Different stack; not installed. |
| Build-prompt and motion-skill vaults | Deferred | Principles only, if any, in slice 6. |
| Studio site index (Immersive Garden, Terminal Industries, Igloo and others) | Deferred | Reference only for scroll staging and restraint in slice 6. No site, character, asset or layout reproduced. |
| Video generation (Higgsfield and similar) | Not applicable | No model or data is sent to an external service; the demo is captured from the real application. |

## Text techniques (brief section 3.1)
| Technique | Decision |
|---|---|
| Mask rise | Planned for the tour headline, with a static accessible heading. |
| Word stagger | Possible for one tour chapter title, at most a few words. |
| Scroll reveal | Planned for tour chapters, static under reduced motion. |
| Number count-up | Not used in the application. In the tour only for a recorded test count, with its final value in the markup. |
| Outline to fill, text mask, variable weight | At most one, chosen in slice 6, or none. |
| Split-flap, typewriter, scramble | Not used on any real identifier, value or status. Probably not used at all. |
| Marker highlight | Not used; emphasis comes from weight and colour tokens. |
| Gradient flow, rotating word, RGB glitch, text on path, squiggle underline, 3D extrude, strike and replace | Deferred: they would weaken legibility or imply something that did not happen. |

## MotionLab effects (brief section 6.4)
| Effect | Decision |
|---|---|
| MOT-01 Particle scatter | Candidate for the single tour signature effect, together with MOT-22 and MOT-23; at most one is built. |
| MOT-02 Blueprint reveal | Planned for the tour (slice 6). The sign-in page already uses an original static line drawing of the display assembly. |
| MOT-03 Gravity page | Deferred: physics in an interface obstructs work. |
| MOT-04 Exploded view | In use in the viewer; reused in the tour. |
| MOT-05 Jelly scroll | Deferred: native scrolling stays. |
| MOT-06 Page road | Adapted idea only: scroll progress can drive one camera move in the tour. |
| MOT-07 Flavour spin | Adapted as the Material and Status modes of the viewer; no invented colours. |
| MOT-08 Photo tunnel | Deferred. |
| MOT-09 Spiral gallery | Deferred. |
| MOT-10 Letter portal | Possible as the tour headline mask (see mask rise). |
| MOT-11 Scroll-scrub product reveal | Planned for the tour assembly chapter, with still frames as fallback. |
| MOT-12 Fluid splash on sign-in | Adapted as no splash: sign-in is immediate. |
| MOT-13 Clickable 3D hotspots | In use: every part has a real button and a list entry. Refined in slice 3. |
| MOT-14 Graph, pipeline, timeline | Planned for traceability, verification and timeline (slices 4 and 5), each with a text equivalent. |
| MOT-15 Before and after | Possible only for real assembled and exploded views or two real runs. |
| MOT-16 Kinetic typography, chart transitions, launch film | Typography in the tour; a demo recording from the real application in slice 7. |
| MOT-17 Action spiral | Deferred. |
| MOT-18 Dynamic hand | Not applicable: no camera or gesture input. |
| MOT-19 Infinite gallery | Deferred. |
| MOT-20 Zero-gravity panels | Deferred for the application; restrained depth possible in the tour. |
| MOT-21 3D environment | In use as the studio stage; refined in slice 3. |
| MOT-22 Dust hologram | Candidate signature effect (see MOT-01). |
| MOT-23 Luminous wave | Candidate signature effect (see MOT-01). |
