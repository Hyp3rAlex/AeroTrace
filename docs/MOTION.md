# Motion in AeroTrace

One motion grammar for the working application and the product tour. Tokens are in `frontend/src/styles.css`; this
file lists the recipes that use them, so they can be reused without the rest of the stack. A recipe is listed here only
once it exists in the code; planned recipes are at the end and marked as such.

## Rules
1. Motion shows a change the person caused: a press, a selection, an opened panel, a camera move. In the working
   application nothing moves by itself.
2. Everything is interruptible. A new action cancels the running animation and starts from the current state.
3. Exits are shorter than entrances. Repeated tasks animate less than rare ones.
4. Only `transform` and `opacity` are animated in the interface, so layout never jumps.
5. Real values are never animated through invented intermediate numbers. A measured value, an identifier, a status or an
   error message appears in its final form at once.
6. `prefers-reduced-motion: reduce` sets every CSS duration to 0 (global rule in `styles.css`). JavaScript animations
   check the same media query and jump to their end state.
7. Anything that runs in a loop pauses when it is off screen or the tab is hidden, and is disposed when its view is
   destroyed.

## Tokens
| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | entrances, responses to an action |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | exits |
| `--ease-camera` | `cubic-bezier(0.65, 0, 0.35, 1)` | camera and graph focus moves |
| `--t-press` | 110 ms | press, toggle |
| `--t-hover` | 160 ms | hover, colour and border changes |
| `--t-list` | 200 ms | filter and list updates |
| `--t-panel` | 260 ms | drawer, dialog, panel |

Starting ranges from the Phase 3 brief: camera 300 to 750 ms, exploded view 400 to 900 ms, tour chapter 500 to 800 ms.

## Recipes in use

### Press
`.btn:active` moves the button 1 px down with `transform`, over `--t-press`. Its neighbours do not move and the focus
ring stays. Purpose: immediate tactile feedback without a spring on every control.

### Anchored drawer
The menu drawer (`shell.ts`) is a native `<dialog>` opened with `showModal()`. It enters from the edge it is attached
to: 16 px translate and fade over `--t-panel`, `--ease-out`. Closing has no animation, so the page is back at once.
Lifecycle: nothing to dispose; the browser handles focus trapping, Escape and focus return.

### Popover
The demo-data statement uses the native `popover` attribute: no JavaScript, light dismiss, Escape closes. It does not
animate, since it is read once and closed.

### Sheet entrance
`.sheet` (CDK dialogs) rises 8 px and fades in over 180 ms. Kept from Phase 2.

### Exploded view
The assembled and exploded positions are fixed per part; a GSAP tween moves between them over 900 ms. The slider sets
an exact position without animation. The person's own orbit stops a running camera move. Kept from Phase 2.

## Planned recipes
These are part of the Phase 3 plan and are not built yet. Each moves to the section above, with its parameters and
tests, when it is.
- Camera transition between presets with `--ease-camera` (Asset Explorer).
- Shared selection outline between the part list and the model (Asset Explorer).
- Evidence path: a pipeline connector drawn once when a run is opened (Verification Center).
- Mask rise for the tour headline, with the static heading as the accessible text.
- Scroll chapter for the tour: scroll progress mapped to one value from 0 to 1, with a static layout under reduced
  motion and on phones.
