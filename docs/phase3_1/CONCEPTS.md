# The three concepts

Each concept is a working Angular screen set on the same data and the same 3D engine. They differ in what they make
memorable, in layout, colour and motion. Status always has text next to its colour in all three.

Contact sheets (top row light, bottom row dark; sign-in, overview, Explorer, verification):
- A: [desktop](screenshots/sheet-a-desktop.webp), [mobile](screenshots/sheet-a-mobile.webp)
- B: [desktop](screenshots/sheet-b-desktop.webp), [mobile](screenshots/sheet-b-mobile.webp)
- C: [desktop](screenshots/sheet-c-desktop.webp), [mobile](screenshots/sheet-c-mobile.webp)

Single screens: `screenshots/<concept>-<screen>-<tone>-<desktop|mobile>.webp`.

## A. Titanium ledger (cinematic industrial precision, editorial)
**Mood:** an inspection report printed on brushed titanium, with one paint-pen mark.

| Token | Light | Dark | Role |
|---|---|---|---|
| ground | `#e6e9eb` | `#0f1214` | page |
| surface | `#f6f7f8` | `#171b1e` | panels, sign-in card |
| ink | `#14191d` | `#e8ebed` | text, primary button |
| rule | `#c5cbd0` | `#2a3136` | hairlines between ledger columns |
| marker | `#f2c230` | `#f2c230` | focus, current place, the part in hand; never text on light |

- **Type:** Geist at display sizes with -3.5 % tracking; figures with tabular numbers; IBM Plex Mono for references.
- **Layout:** the model fills the hero, and the headline is a sentence built from real counts ("3 of 8 components need
  attention"). Below sit a four-figure band and a three-column ledger (due next, requirement evidence, latest run),
  then recent activity. The Explorer is the model on the left with leader-line labels and a station ledger on the right.
- **Signature:** the measuring lens on sign-in. The pointer opens a circle in which the metal shows over the construction
  drawing. On touch screens the scan plane sweeps once instead.
- **Motion:** the nav marker slides between tabs (view transition), the model moves between the overview hero and the
  Explorer, and the parts separate along the axis.

## B. Flight deck (aerospace workstation, visualisation first)
**Mood:** a quiet night console; one lit instrument in the middle.

| Token | Dark | Light | Role |
|---|---|---|---|
| ground | `#070b0f` | `#dde4ea` | behind the panels |
| panel | `#0d141b` | `#f5f7f9` | rail, bar, inspector |
| panel-2 | `#121b24` | `#ebf0f4` | hover, nested cards |
| line | `#1c2834` | `#d2dbe3` | 1 px hairlines; panels share edges |
| accent | `#6cc4ff` | `#0b6fb8` | selection and the primary action only |

- **Type:** Geist at small, dense sizes; IBM Plex Mono for references and the margin text of the viewport.
- **Layout:** a left rail, a context bar (asset, latest run with its counts, user), a framed model viewport inset in the
  page, and an inspector on the right. A telemetry strip of six real counts sits under the viewport.
- **Signature:** the viewport persists. Overview and Explorer use the same canvas, which travels between the two layouts
  in a view transition. Ring-and-dot pins with flags carry the part name and status in text.
- **The view switch:** Rendered, Drawing, Lens and Exploded are the reveal experiments offered as tools.
- **Verification:** the pipeline as connected stage nodes, tests by kind with meters, the longest suites as bars, and
  coverage gauges with the gate marked.

## C. Drawing office (original hybrid)
**Mood:** the engineering drawing is the workspace; the metal appears where you work.

| Token | Whiteprint (light) | Blueprint (dark) | Role |
|---|---|---|---|
| paper | `#f3f5f7` | `#0e1d33` | sheet and drawing paper, with a 24 px grid |
| rule | `#1b4b75` | `#a8d4f5` | the sheet border, tables, balloons |
| rule-soft | `#c4d2de` | `#2c4e76` | inner cell lines, zone dividers |
| pen | `#1b4b75` | `#8fd3ff` | selection, primary action |

- **Type:** Geist; IBM Plex Mono for references and the zone letters in the margin.
- **Layout:** a ruled sheet with zone references (1 to 8, A to F) in the margin and sheet tabs. The drawing view sits on
  the left, notes and parts lists on the right, and a title block (asset, sheet, evidence revision as the commit, user)
  at the bottom right.
- **Signature:** the detail-view lens. The model is drawn; pointing at a part, a balloon or a parts-list row opens a
  circular detail view on that part in which the drawing turns to metal, with a drawn callout naming the part and its
  status. On sign-in the scan plane sweeps the whole drawing into metal once.
- **Verification:** coverage drawn as dimension lines with the gate as a dashed limit, stages as a parts list, and the
  runs as a revision history.

## Shared behaviour
- **Data:** read from the API by `lab/concepts/data.ts`: planning overview, assets, the featured asset, findings, runs and
  the latest run's detail, the timeline and requirement evidence counts. Nothing is invented.
- **Model:** `lab/concepts/model-stage.ts` wraps the engine. It provides focus by part, picking under the pointer,
  explode, the lens (free or held on a point), the scan, palettes per tone, and labels that follow the parts.
- **Accessibility:** every part reachable on the model is also a button or a table row. Status is always given in text.
  Keyboard focus is visible. View transitions and pings are off when the user asks for reduced motion.
- **Mobile:** the model sits on top at about half the height, lists follow, and the nav moves to the bottom (A, B).
  Part labels on the model show only for the focused part.
