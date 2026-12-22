# AeroTrace design system

Direction: **Titanium Precision** for the working application, **Aerospace Studio** for the 3D stage and the product
tour. Tokens live in `frontend/src/styles.css`; shared classes are in the same file under `@layer components`. This file
explains how to use them. Motion recipes are in `docs/MOTION.md`; the decisions behind the Phase 3 redesign are in
`docs/PHASE_3_DESIGN_RESEARCH.md`.

## Idea
An engineering drawing and a measuring bench, not a dashboard. The asset is the centre of the screen. Two elements carry
the identity; everything else stays quiet:
1. **Leader line**: the selected part is tied to its reference by a drawing-style callout.
2. **Tolerance gauge**: a measured value is always shown against its limits, never as a bare number.

## Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | `#f4f5f6` | `#11161b` | page background |
| `--surface` | `#ffffff` | `#182027` | panels, top bar, dialogs |
| `--sunken` | `#f0f2f4` | `#141a20` | inset areas, segmented control track |
| `--ink` / `--ink-2` / `--ink-3` | `#16202a` / `#52616d` / `#637181` | `#e6ebee` / `#a8b5bf` / `#93a0ab` | text / secondary / muted (hints, group labels) |
| `--line` / `--line-strong` | `#dce2e7` / `#7d8994` | `#2b353f` / `#6f7c88` | hairlines / control borders |
| `--aero` | `#285ac7` | `#8fb0f5` | actions, selection, focus. Nothing else. |
| `--aero-tint` / `--aero-line` | `#e9effc` / `#b8c9f0` | `#1e2b45` / `#3d5488` | selected backgrounds and their edges |
| `--studio` / `-2` / `-3` | `#10161b` / `#171f27` / `#242e37` | same | 3D stage and tour only, identical in both themes |

Light is the default; the choice is stored in the browser. Never write a colour outside the tokens, except on the 3D
stage and the sign-in drawing, which look the same in both themes.

### Status
Status colours always appear with a text label and an icon. Each has a `-tint` for quiet backgrounds.

| Token | Meaning |
|---|---|
| `--bad` | open finding, failed result, rejected, failed test or run |
| `--warn` | deviation, in progress, due soon, overdue |
| `--info` | waiting for review or verification |
| `--idle` | inspection due, not run, not recorded, unknown |
| `--ok` | conforming, passed, approved |

Severity is not a status: it is shown as filled bars plus the word, in text colour. A physical inspection result and a
software test result use the same words (Passed, Failed) but are never mixed in one count.

## Type
Geist Variable for everything; IBM Plex Mono only for record identifiers, commits, measured values and code. Tables and
`.num` use tabular figures. Scale: 12, 13, 14 (base), 17 (section), 24 (page title) px; the tour headline uses
`clamp()` from 34 to 88 px. Sentence case. No uppercase labels, no tracked-out eyebrows, no label above a heading.

## Shape and spacing
Spacing in steps of 4 px (4, 8, 12, 16, 20, 24, 32, 40, 48, 64). Radius `--r-ctl` 6 px for controls, `--r-panel` 10 px
for panels and dialogs, 999 px only for filter chips and the demo-data label. Panes of the workspace meet at hairlines
and have no radius. Shadows: `--shadow-1` for a resting panel, `--shadow-2` only for something that floats (popover,
drawer, palette).

## Shell
- Top bar 52 px: menu button (below 1240 px), mark, **Demo data** label, main menu, search, theme, user and sign-out.
- The main menu is grouped by the kind of work: *Work* (Assets, Findings, Reviews), *Evidence* (Traceability, Timeline,
  Verification), *Management* (Planning) and, for reviewers and administrators, *Administration* (Audit log). Groups
  are separated by a hairline in the bar and headed in the drawer.
- From 1240 px every item is in the bar (measured need about 1220 px for the longest menu, the administrator's); it is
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
- `.chips` / `.chip`: filter toggles with `aria-pressed` and a count. They change the list, they are never decoration.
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
- The risk matrix is a real table. Its colours show the scale; the number and the level in words carry the meaning.
- Every data area has loading, empty and error states, and *empty because of a filter* differs from *no records*.
- Icons: Lucide, 16 px, always next to text or with an accessible name.

## Evidence
- The Verification Center shows imported runs as recorded. Run history on the left, one run on the right, the newest
  when the address names none. Earlier runs are labelled as such, never as the latest.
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
- Dark studio surfaces throughout, one cobalt accent for the call to action and links, the light card only where a piece
  of the working application is shown.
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
Named tokens: `--ease-out` (0.2, 0.8, 0.2, 1) for anything that enters or answers an action, `--ease-in` for exits,
`--ease-camera` for the 3D camera. Durations: `--t-press` 110 ms, `--t-hover` 160 ms, `--t-list` 200 ms, `--t-panel`
260 ms; camera moves 300 to 750 ms, the exploded view 900 ms (GSAP). Motion only shows a change the person caused, or
on the tour, a chapter they scrolled to. With `prefers-reduced-motion` all durations are 0 and the tour is static.
Nothing in the working application moves by itself. Recipes: `docs/MOTION.md`.

## 3D
- Mesh group name equals `asset_component.mesh_key`.
- Each part has a real HTML button on the stage and an entry in the list; both select the same record.
- The selected part keeps its finish (or its status colour). It is marked by drawn edges, 2 px in light cobalt where faces
  meet at more than 28 degrees, plus a faint rim along its silhouette (`selection.ts`). It is never repainted. Edges are
  built the first time a part is selected and never take part in picking.
- The registry states, for the open asset, how many parts conform out of all parts, with a bar that only repeats the
  sentence.
- Frames are rendered on demand. No idle loop.
- All camera movement goes through `camera-rig.ts`. The person's own movement always stops an animation.
- Lighting is a generated photo studio (`studio.ts`). Soft shadows are dropped on slow or software-only graphics.
- Pressed toolbar buttons are light, so the state does not depend on hue. Status colours always come with the legend.
- Shortcuts work only while the 3D view has the focus. Where the page scrolls, the wheel scrolls it; Ctrl and wheel
  zooms.
- If WebGL is missing or the context is lost, the stage explains it and the list keeps working.
