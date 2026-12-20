# AeroTrace design system

Direction: **Titanium Precision** for the workspace, **Aerospace Studio** for the 3D stage. Tokens live in
`frontend/src/styles.css`; this file explains how to use them.

## Idea
An engineering drawing and a measuring bench, not a dashboard. The asset is the centre of the screen. Two elements carry
the identity, everything else stays quiet:
1. **Leader line**: the selected part is tied to its reference by a drawing-style callout.
2. **Tolerance gauge**: a measured value is always shown against its limits, never as a bare number.

## Colour
| Token | Light value | Use |
|---|---|---|
| `--canvas` | `#e6e9ea` titanium | page background |
| `--surface` / `--sunken` | `#fbfcfc` / `#f0f2f3` | panels / inset areas |
| `--ink` / `--ink-2` | `#1c2327` / `#515d64` | text / secondary text |
| `--line` | `#d0d6d9` | hairlines |
| `--aero` | `#1a4fb4` | actions, selection, focus. Nothing else. |
| `--studio` | `#171c20` | 3D stage only |

The dark theme (`data-theme="dark"`) gives the same roles other values; light is the default. Never write a colour outside
the tokens, except on the 3D stage, which looks the same in both themes.

Status colours always appear with a text label and an icon: `--bad` red (open finding), `--warn` amber (deviation),
`--info` blue-violet (in verification), `--idle` grey (inspection due), `--ok` green (conforming).

## Type
Geist Variable for everything; IBM Plex Mono only for record identifiers and measured values.
Scale: 12, 13, 14 (base), 16, 20, 28 px. Sentence case. No uppercase labels, no label above a heading.

## Layout
Top bar 52 px. Workspace: 280 px registry, flexible stage, 400 px inspector. Below 1100 px the inspector moves under
the stage; below 760 px everything stacks and the stage is 46 vh high. Spacing in steps of 4 px.
Radius: 4 px for controls, 8 px for dialogs, 0 for panes, which meet at hairlines.

## Components
- Buttons: one `btn-primary` per area; `btn` for the rest; `btn-quiet` inside dense rows. Minimum height 34 px, 40 px on touch.
- A blocked step stays visible, is disabled, and shows the server's reason next to it.
- Forms: label above field, error below field in words, server errors at the top of the dialog.
- Dialogs: Angular CDK, focus is trapped and returns to the trigger, Escape closes.
- Severity is shown as filled bars plus the word, in text colour, because it is not a status.
- `Ctrl K` opens the search across records and pages.
- Tables become stacked rows below 760 px.
- A register (reviews, work packages, risks, decisions) is a list of rows. The selected record opens beside it, or above it
  on small screens, and the selection is part of the address.
- Figures are sentences with their total ("2 of 4 corrective actions are open") and lead to the records. No KPI cards.
- The risk matrix is a real table. Its colours show the scale; the number and the level in words carry the meaning.
- Every data area has loading, empty and error states.
- Icons: Lucide, 16 px, always next to text or with an accessible name.

## Paper
The review packet is always light, A4, black on white, without navigation. Each page carries the finding reference and the
page number. It states when and by whom it was created, which version of the record it shows, and that it is not signed.

## Motion
150 to 250 ms with `--ease`. Only where it shows a change: selection, dialog, isolation. The exploded view takes 900 ms
(GSAP). With `prefers-reduced-motion` all durations are 0. Nothing moves by itself.

## 3D
- Mesh group name equals `asset_component.mesh_key`.
- Each part has a real HTML button on the stage and an entry in the list; both select the same record.
- Frames are rendered on demand. No idle loop.
- All camera movement goes through `camera-rig.ts`. The person's own movement always stops an animation.
- Lighting is a generated photo studio (`studio.ts`). Soft shadows are dropped on slow or software-only graphics.
- Pressed toolbar buttons are light, so the state does not depend on hue. Status colours always come with the legend.
- Shortcuts work only while the 3D view has the focus. Where the page scrolls, the wheel scrolls it; Ctrl and wheel zooms.
- If WebGL is missing or the context is lost, the stage explains it and the list keeps working.
