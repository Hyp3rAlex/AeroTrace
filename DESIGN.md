# AeroTrace design system

Direction: **Titanium Ledger** (Phase 3.1, chosen by the owner on 2026-12-23). The working application is titanium sheet
and graphite ink; the dark tone is graphite. The product tour at `/studio` uses the same tokens and follows the tone.
Tokens live in `frontend/src/styles.css`; shared classes are in the same file under `@layer components`. This file
explains how to use them. Motion recipes are in `docs/MOTION.md`; the earlier research is in `docs/PHASE_3_DESIGN_RESEARCH.md`.

## Idea
An engineering drawing and a ledger of records, not a dashboard. The asset is the centre of the screen. Three elements
carry the identity; everything else stays quiet:
1. **Lens**: the assembly is a construction drawing; a lens shows the same object, from the same camera, as rendered
   metal. It is the entrance, it sits on the overview, and it is the *Drawing* mode of the workspace.
2. **Leader line**: the selected part is tied to its reference by a drawing-style callout.
3. **Tolerance gauge**: a measured value is always shown against its limits, never as a bare number.

One yellow **marker** is the only accent. It marks what is selected or current (a 3 px bar on the leading edge, the
current menu item, the lens rim) and is never used for status or decoration.

## Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | `#e6e9eb` | `#0d1013` | page background |
| `--surface` / `--raised` | `#f3f5f6` / `#fafbfb` | `#14191d` / `#1a2025` | panels, top bar, dialogs / fields and plates |
| `--sunken` | `#dce0e3` | `#090c0e` | inset areas, segmented control track |
| `--ink` / `--ink-2` / `--ink-3` | `#10171c` / `#44515b` / `#59666f` | `#e6eaec` / `#a6b1b8` / `#8e9aa3` | text / secondary / muted |
| `--line` / `--line-strong` | `#c9cfd4` / `#7b868f` | `#242b31` / `#5d6a74` | hairlines / control borders |
| `--aero` / `--on-aero` | `#10171c` / `#f3f5f6` | `#e6eaec` / `#0d1013` | graphite action: primary buttons, pressed segments, links |
| `--marker` / `--marker-ink` | `#f2c230` / `#14110a` | same | selection and the current item. Nothing else. |
| `--aero-tint` / `--aero-line` | `#f4e6b0` / `#d9a91c` | `#2e2812` / `#a98516` | selected backgrounds and their 1 px edges |
| `--focus` | `#10171c` | `#f2c230` | focus outline |
| `--stage-*` | titanium | graphite | the 3D stage inside the application and the controls on it |

Light is the default; the choice is stored in the browser. Never write a colour outside the tokens. The 3D palettes
(`engine/ledger.ts`) are the same values in the renderer's terms.

### Status
Status colours always appear with a text label and an icon. Each has a `-tint` for quiet backgrounds.

| Token | Meaning |
|---|---|
| `--bad` | open finding, failed result, rejected, failed test or run |
| `--warn` | deviation, in progress, due soon, overdue. Orange, so it never reads as the yellow marker |
| `--info` | waiting for review or verification |
| `--idle` | inspection due, not run, not recorded, unknown |
| `--ok` | conforming, passed, approved |

Severity is not a status: it is shown as filled bars plus the word, in text colour. A physical inspection result and a
software test result use the same words (Passed, Failed) but are never mixed in one count.

## Type
- **Archivo** (variable, width axis; OFL-1.1, bundled from `@fontsource-variable/archivo` 5.3.1, see *Licences*) for
  headings and figures: h1 28 px/640 at 106 % width, h2 17 px/620, `.display` for the entrance claim, `.figure` for
  numbers read from the API (expanded, tabular).
- **Geist Variable** for body and controls. Scale 12, 13, 14 (base) px.
- **IBM Plex Mono** for record identifiers, commits, measured values and code.
- `.ident`: small uppercase mono, 11 px and larger, only for a concise functional identifier such as a station number
  or a title-block field (*Station 03*, *Drawing*). Never as a decorative label above a heading, never for sentences.
- Sentence case everywhere else. No tracked-out eyebrows.

## Shape and spacing
Spacing in steps of 4 px (4, 8, 12, 16, 20, 24, 32, 40, 48, 64). Radius `--r-ctl` 3 px for controls, `--r-panel` 4 px
for panels and dialogs; no pill shapes. The one signature corner is the **chamfer** (`--chamfer` 9 px) of the primary
button, cut with a gradient so the focus outline keeps its shape. `.plate` is a hairline panel with registration ticks
on two corners, for title-block panels (the sign-in plate, the overview's asset and ledger). Panes of the workspace meet
at hairlines. Shadows: `--shadow-1` for a resting panel, `--shadow-2` only for something that floats.

## Shell
- Top bar 52 px: menu button (below 1240 px), mark, **Demo data** label, main menu, search, theme, user and sign-out.
  The current item carries the marker as a 3 px underline; in the drawer, as a bar on the leading edge.
- `/` opens the **Overview**: the asset with a 3D model as a drawing with the lens, the parts that need attention beside
  it, open work as four figures that link to their lists, what is due, requirement evidence, the latest verification
  run and recent activity. Every figure is read from the API.
- The main menu is grouped by the kind of work: *Work* (Overview, Assets, Findings, Reviews), *Evidence* (Traceability, Timeline,
  Verification), *Management* (Planning) and, for reviewers and administrators, *Administration* (Audit log). Groups
  are separated by a hairline in the bar and headed in the drawer.
- From 1240 px every item is in the bar. For the longest menu (the administrator's) the gaps tighten to 12 px up to
  1536 px and the brand shows its mark alone up to 1340 px; measured free space is at least 32 px at every width. It is
  tested at 14 widths from 320 to 1920 px. Below that
  the menu is a modal drawer (native `<dialog>`): focus stays inside, Escape closes, focus returns to the menu button,
  choosing a page closes it.
- The demo-data label is visible at every width. It opens the full statement in a popover (click or keyboard, never
  hover only).
- Unknown addresses show *Page not found* inside the shell. A page the role may not open says *No access* and why,
  without a retry button. Other load failures offer *Try again*.

## Components
- Buttons: one `btn-primary` per area; `btn` for the rest; `btn-quiet` inside dense rows; `btn-icon` for icon-only
  buttons, which always have an accessible name. Minimum height 34 px, 40 px on touch. Pressing moves the button down
  1 px with `transform`, so nothing next to it moves. A running action sets `aria-busy`, keeps its size and changes its
  label ("Signing in").
- `.panel`: a bordered surface. Use it for real groups of content, not to box every element.
- `.page-head`: title, one line of context, actions on the right.
- `.chips` / `.chip`: square-cornered filter toggles with `aria-pressed` and a count; pressed carries the marker bar. They change the list, they are never decoration.
  Each count is the total the server reports for that value within the other filters (one request with page size 1
  per chip); the page never counts records itself. Used for finding status and review state.
- `.segmented`: a choice between real views (Matrix and Graph) or modes; the current one has `aria-current` or
  `aria-pressed`.
- `.tag`: a neutral label such as a category. Never a status.
- A blocked step stays visible, is disabled, and shows the server's reason next to it.
- Forms: label above the field, error below the field in words, server errors at the top of the dialog; typed values
  survive a failed save. Passwords can be shown with a real toggle (`aria-pressed`).
- Dialogs: Angular CDK, focus is trapped and returns to the trigger, Escape closes.
- `Ctrl K` opens the search across records and pages.
- Tables become stacked rows below 760 px.
- A register (reviews, work packages, risks, decisions) is a list of rows. The selected record opens beside it, or
  above it on small screens, and the selection is part of the address.
- Reviews are an inbox: the list stays, the selected review's chain (what was wrong, what was done, the evidence
  offered) is shown beside it, and the decision is taken on the review page, where the server's rules are shown in full.
- A pager appears only when there is more than one page; otherwise the list states its count.
- Matrix and Graph are two views of one page, *Requirements and evidence*, switched by a segmented control. Inside the
  graph, *Diagram* and *List of links* present the same relations.
- The risk matrix is a table with named axes; a filled cell shows its count and level in words and opens the register
  filtered to that cell by the server, with the same not-closed rule the overview counts with.
- Figures are sentences with their total ("2 of 4 corrective actions are open") and lead to the records. No KPI cards.
- `.figures`: a ruled row of large figures, each with its words below (the overview's open work, a run's tests and
  coverage). A figure that leads to records is a link, and its words underline in the marker on hover. On phones the
  row becomes two columns.
- The risk matrix is a real table. Its colours show the scale; the number and the level in words carry the meaning.
- Every data area has loading, empty and error states, and *empty because of a filter* differs from *no records*.
- Icons: Lucide, 16 px, always next to text or with an accessible name.

## Evidence
- The Verification Center shows imported runs as recorded. Run history on the left, one run on the right, the newest
  when the address names none. Earlier runs are labelled as such, never as the latest.
- The run's reference is the headline, set as a figure, with its status beside it. Tests passed and each coverage
  metric follow in the shared figure row, the coverage bar and its gate mark under each figure.
- The pipeline is a row of stages with a connector drawn once. Passed, failed and not run differ in colour, line style
  and words. A stage that was not run is never shown as failed.
- A coverage bar marks the gate's minimum only when the run recorded it. Whether the gate passed is the *Coverage
  gate* stage, never a comparison in the browser.
- *Runs on a branch* lists a branch's runs oldest first, from the server's exact branch filter, with a shortcut to
  compare with the run before. It describes records, not intentions: why a branch exists belongs in the documentation.

## Aerospace Studio
- `/studio` tells the product as one story without signing in and without calling the API. Every figure on it comes from
  `presentation/facts.ts`, which names the evidence file or seed data each one is copied from; a unit test adds them up.
  Update it only from a new verified record.
- The application's tokens in both tones: graph paper under the model, the marker on the trace labels and on the scan
  line, `btn-primary` for the call to action, a `.plate` where a piece of the working application is shown. The 3D
  lines take the theme's ink.
- Left column: chapters in reading order, each named on the trace line by the record type it is about. Right column on
  wide screens: one sticky canvas with the generated model. On phones the canvas follows the chapters and starts as the
  line drawing, with a button to show the model.
- It says plainly what it is: synthetic data, an original illustrative model, a private repository, no operational use,
  no certification. The experiment is shown as recorded: one failure, the later stages *not run*, never failed.
- Links into the application go through sign-in as usual.

## Paper
The review packet is always light, A4, black on white, without navigation. Each page carries the finding reference and
the page number. It states when and by whom it was created, which version of the record it shows, and that it is not
signed.

## Motion
Named tokens: `--ease-out` (0.16, 1, 0.3, 1) for anything that enters or answers an action, `--ease-in` for exits,
`--ease-camera` for the 3D camera. Durations: `--t-press` 100 ms, `--t-hover` 140 ms, `--t-list` 220 ms, `--t-panel`
360 ms, `--t-scene` 600 ms; the exploded view 900 ms (GSAP). Motion only shows a change the person caused, with one
exception: the entrance plays once per browser session (headline lines rise, the plate follows, about 1 s; the form
works from the first frame). After signing in, the lens opens over the whole screen in about 440 ms before the next page.
The lens centre follows on a critically damped spring, the radius opens slightly underdamped, the bezel turns with
travel, and the wake fades in about a quarter second of real time. With `prefers-reduced-motion` all durations are 0,
the entrance does not play, and the lens has no wake and no turning bezel. Recipes: `docs/MOTION.md`.

## 3D
- Mesh group name equals `asset_component.mesh_key`.
- Each part has a real HTML button on the stage and an entry in the list; both select the same record.
- The selected part keeps its finish (or its status colour). It is marked by drawn edges, 2 px in marker amber (`#e3ad16`, legible on titanium and graphite) where faces
  meet at more than 28 degrees, plus a faint rim along its silhouette (`selection.ts`). It is never repainted. Edges are
  built the first time a part is selected and never take part in picking.
- The registry states, for the open asset, how many parts conform out of all parts, with a bar that only repeats the
  sentence.
- Frames are rendered on demand. No idle loop.
- All camera movement goes through `camera-rig.ts`. The person's own movement always stops an animation.
- Lighting is a generated photo studio (`studio.ts`). Soft shadows are dropped on slow or software-only graphics.
- The stage is titanium in the light tone and graphite in the dark tone, never a dark island in a light page.
  Pressed toolbar buttons are graphite (light in the dark tone), so the state does not depend on hue. Status colours
  always come with the legend.
- *Drawing* (key D) draws the same scene as a construction drawing through the engine's passes
  (`engine/passes.ts`), with the lens following the pointer and resting on the selected part. The passes are made and
  their programs compiled the first time the mode is chosen, before the view switches. Construction lines appear only
  while the model is assembled.
- The shared lens instrument is `engine/lens.ts`; the entrance and the overview use it through `engine/model-stage.ts`.
- A page's own camera is kept: the exploded view blends from it and back (`ExplodeSequence.rigFrom`).
- Shortcuts work only while the 3D view has the focus. Where the page scrolls, the wheel scrolls it; Ctrl and wheel
  zooms.
- If WebGL is missing or the context is lost, the stage explains it and the list keeps working.
- Construction text never sits on an edge: the overlay is a mask whose red channel marks ink (1) or the clearance
  around text (0), where the part's own lines give way (`engine/overlay.ts`). Title blocks over a drawing are opaque,
  and the workspace frames the assembly in the band below the page's title block (`clearOf`).
- Inside the lens, where there is no part, the drawing's paper shows, not the studio backdrop.
- The view bar is placed by a container query. Leaving full screen, Chrome applies it a frame or two late and reports no
  size change, so the viewer measures again for a few frames whenever the bar moves (`followBar`).

### Smoothness rules (measured on an Intel UHD 620, native Edge)
- Each WebGL context comes from `engine/renderer-pool.ts`, one per kind of view, and is kept for the next visit:
  making one costs 0.1 to 0.2 s. Environment maps are made once per pooled context and key.
- No program is linked on a visible frame. Every program is compiled ahead with the render target it will draw into
  (`compileFor`), including override passes, the shadow map's depth pass (`warmShadowDepth`) and the PMREM passes
  (made with `render` standing in as `compile`), and the first frame waits for `whenLinked`.
- Shader logs are read only in development (`debug.checkShaderErrors`): each read waits for the GPU process.
- A view is made in steps after painted frames (`engine/frames.ts`), so the page shows and its intro moves while it
  is made. Sizes come from `ResizeObserver` callbacks; nothing reads layout inside a long task.
- Frames that follow a GSAP tween are drawn on GSAP's ticker, after the tween, in the same display frame. Booking a
  `requestAnimationFrame` from inside a tween update draws one frame late, which halved the rate to 30 per second.
- While the drawing moves, its layers are drawn at a lower pixel ratio (tier `minRatio` to 0.8 of the full ratio)
  and once more at the full ratio when the view rests; construction lines are drawn only at rest.
- Setting a canvas's size, even to the same value, reallocates it: sizes are set only when they change.
- Measure with `docs/MOTION.md`: frame gaps, long animation frames and input-to-frame, never average FPS alone.

## Licences
- Archivo: SIL Open Font License 1.1, copyright the Archivo Project Authors (Omnibus-Type). Bundled through the npm
  package `@fontsource-variable/archivo` 5.3.1, whose licence file travels with the package in `node_modules`; the
  production build copies the font files only. No other third-party visual asset was added in Phase 3.1.
