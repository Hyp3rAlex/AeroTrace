# Phase 3.1, first checkpoint: concepts and motion prototypes

> **Superseded on 2026-12-23.** The owner chose Design A. It is now built into the application; the concept routes
> under `/lab/concepts` were removed afterwards (their code is in commit `2ee6b87`). For the finished state see
> [HANDOVER.md](HANDOVER.md). This page records the checkpoint as it was.

Branch `design/phase-3-1-concepts`, not merged. This checkpoint asks the owner to choose a direction. Nothing in the
running application changed: the concepts and experiments live under `/lab/...` routes beside it, read the real API and
write nothing.

## How to look at it
1. Start the API and a database (the preview stack used here was a disposable copy of the owner's data, see
   "How this was made"), then `cd frontend && npx ng serve --proxy-config <proxy to the API>`.
2. Open, in a normal browser on the laptop:
   - Concept A: `/lab/concepts/a/sign-in`, then `/dashboard`, `/explorer`, `/verification`
   - Concept B: `/lab/concepts/b/...` (same four screens)
   - Concept C: `/lab/concepts/c/...`
   - Add `?tone=light` or `?tone=dark` to any concept screen; each concept also has a tone button.
   - Motion lab with the five experiments and a live frame counter: `/lab/motion?experiment=reveal-cursor`
     (`reveal-scan`, `reveal-layers`, `explode`, `hologram`).
   - Self-running benchmark: `/lab/bench` (see [MOTION_PERFORMANCE.md](MOTION_PERFORMANCE.md)).
3. Sign in on a concept's own sign-in screen with a demo user; the form uses the real sign-in.

## What is in this checkpoint
| Deliverable | Where |
|---|---|
| Three concepts (A, B, C): sign-in, overview, Asset Explorer, Verification; light and dark; desktop and mobile | `frontend/src/app/lab/concepts`, [CONCEPTS.md](CONCEPTS.md) |
| 48 screenshots (3 concepts x 4 screens x 2 tones x 2 sizes) and contact sheets | [screenshots/](screenshots/) |
| Blueprint-to-metal reveals: measuring lens, scan plane, pre-rendered layers (no WebGL), sweep on sign-in, detail-view lens on the chosen part | `lab/engine/passes.ts`, `lab/motion-lab.ts`, concepts |
| Exploded assembly: one GSAP timeline advanced by the render loop, staggered parts, camera dolly, labels that follow the parts | `lab/engine/motion.ts`, Explorer screens |
| GPU point cloud: 60 000 points sampled from the model surfaces, revolved into place from the side profile, handed to the metal by a scan plane | `lab/engine/hologram.ts` |
| Shared-element and microinteraction motion: the model viewport travels between screens in a view transition, nav markers slide, rows bring parts forward | concepts |
| Measured motion performance, before and after, on the owner's GPU | [MOTION_PERFORMANCE.md](MOTION_PERFORMANCE.md), [measurements/](measurements/) |
| Recordings of pointer, scroll and model transitions | [recordings/](recordings/) |
| Resource utilisation matrix | [RESOURCE_MATRIX.md](RESOURCE_MATRIX.md) |

## Recommendation
**Concept B (Flight deck) as the application, with two pieces of C.** Reasons, from what the screenshots and the
measurements show:
- B keeps one framed model viewport on the overview and in the Explorer and moves it between the two in a view
  transition. The model stays the centre of the product, and the inspector beside it carries every status in text.
- B's view switch (Rendered, Drawing, Lens, Exploded) turns the reveal experiments into a tool a user chooses, not a
  show that plays at them.
- From C: the detail-view lens on the chosen part (the drawing gives way to metal exactly where the user works) and the
  item balloons that tie list rows to the model. Both cost one composite pass and nothing else.
- A is the strongest first impression (the lens on sign-in) but its editorial layout spends a lot of space; it suits the
  public `/studio` tour better than daily work. Its sign-in lens can move to the tour.

The owner may see this differently on the real screen. Nothing is decided until the owner has looked at the running
screens; the screenshots are a reference, not the experience.

## Assumptions made (please correct any that are wrong)
1. "Owner's hardware" means the laptop in use: Intel UHD 620 driving a 1920x1080 display at 125 % scaling, Edge on Windows.
2. The concepts may use only the existing fonts (Geist, IBM Plex Mono). No font package was added; see "Decisions for the owner".
3. The concepts show only what the API reports. Where a concept would want a figure the API does not have (trend lines,
   durations of stages, history per part), it is left out rather than invented.
4. Station numbers 1 to 8 follow the order of the parts along the engine axis in `turbofan-model.ts`; the "sheet" numbers
   in C follow the order of the screens. Both are real orders, not decoration.
5. The reference videos named in the brief are not available here (see below), so the motion was designed from the brief's
   words and from the reference sites.

## Missing reference material
The brief mentions original reference videos and recordings of the MotionLab effects. None were found in the
repository, in the downloads folder or in the specification folders. The four videos in the downloads folder are
unrelated to AeroTrace and were not used. **Please provide the MotionLab reference clips** (or tell me where they
are) if the effects should match them more closely.

## Decisions for the owner
1. Which direction: A, B, C, or B with C's detail lens (recommended).
2. Fonts: the concepts use Geist and IBM Plex Mono only. If a concept should get its own display face, candidates with
   open licences are Archivo (width axis, for A), Saira or Barlow (B), Instrument Serif (C). Adding one is a new
   third-party asset, so it waits for approval.
3. Small uppercase mono labels: nearly every reference uses them for instrument chrome; `DESIGN.md` bans uppercase
   labels. The concepts keep the ban. Allow it at 9 to 11 px mono for chrome only, or keep the ban?
4. The component-style budget in `angular.json` was raised from 8 kB to 24 kB on this branch so the concept stylesheets
   build. Before a merge the chosen concept's styles would be split into the real components and the budget restored.

## How this was made
- Worktree and branch `design/phase-3-1-concepts` from `main` at `566f43d`.
- Preview stack: a separate Compose project (`aerotrace-p31`, ports 5633 and 8288) restored from a read-only `pg_dump` of
  the owner's database. The owner's own stack and data were not touched.
- No package was added. Three.js 0.187 and GSAP 3.15 were already dependencies.
- Research: two research agents read the reference sites and resource pages (one rendered 16 sites in a headless
  browser, one read sources and licences). One page (uiverse.io) was read through the Firecrawl connector after a
  direct fetch was refused, which may have used Firecrawl credits on the account.
