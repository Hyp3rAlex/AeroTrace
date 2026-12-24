# Phase 3.1 handover: Design A, Titanium Ledger

Written on 24 Dec 2026 for the owner's review. Branch `design/phase-3-1-concepts` in the worktree `AeroTrace-p31`,
last code commit `12af7b6`, followed only by documentation commits. Pushed on 24 Dec with the owner's approval and
open as a pull request into `main`: **not merged, no tag, no release.** `main` and the running demo on port 8088 are
unchanged (v0.4.0).

## 1. What is finished
Design A is built into the application itself, on every route and state, in light and dark. Designs B and C were not
developed further, as decided on 23 Dec.

| Area | What changed |
|---|---|
| Design system | Titanium Ledger tokens for both tones, Archivo display type (OFL-1.1, bundled), five type styles, chamfered primary button, one marker colour used at most twice per view, title blocks, shared `.figures` row, tally strips with server counts, graph-paper stage. Written down in `DESIGN.md` |
| Entrance (sign-in) | The generated assembly as a construction drawing with stations and dimensions; a measuring lens shows the rendered part beneath, in registration (same mesh, same camera), with a short decaying wake. On sign-in the drawing gives way to the rendering, then the Overview opens |
| Overview (new first page) | Leads with the number of components that need attention, counted from the records, beside the assembly drawing; next due work and the last verification run |
| Workspace and 3D viewer | Titanium or graphite stage, *Drawing* mode with the lens, pins and callouts, explode and assemble, full screen that returns to the same framing, a lens that rests on the selected part without crossing the title |
| Lists, finding, reviews, traceability, planning, verification, audit | Ledger layout, tally strips, run reference as headline with tests and coverage as one figure row |
| Walkthrough (`/studio`) | On the application's tokens, follows the tone; its 3D lines take the theme's ink |
| States | Loading, empty, error, no access, unknown address, ended session, no WebGL, reduced motion, phone and tablet layouts |
| Smoothness | Measured and fixed in native Edge on the owner's laptop: pooled WebGL contexts, programs compiled before the first visible frame, painted steps, GSAP ticker, lower drawing resolution while moving, idle-time builds |

Changes made today, after the 23 Dec checkpoint: the walkthrough's 58 to 75 ms scroll hitch removed; the viewer's
stylesheet reduced from 562 to 252 bytes over its warning; the resting lens kept clear of the title and the tool bar;
assembling now takes 70 % of the time of coming apart, as in the reference; README, screenshots and measurements
brought up to date. Before the pull request: the web image moved to nginx 1.30.9 (the 16 nginx advisories are closed)
and `scripts/verify.sh` builds only the test stack's images.

## 2. Outstanding issues
- **First visit with an empty browser cache:** one frame of about 0.4 s, about 1 s after the entrance opens, from the
  graphics driver's first-use work. The intro has finished by then and nothing animates through it; warm visits do not
  show it. Details in [MOTION_PERFORMANCE.md](MOTION_PERFORMANCE.md).
- **Opening the walkthrough:** one frame of about 100 ms while its scene is built. A page change, not motion.
- **Style budget:** `asset-viewer.css` is 4.25 kB against the 4 kB warning (error at 8 kB, unchanged from `main`). The
  rest is the narrow-stage layout of the view bar; the only ways left to cut it are a contrived global utility or
  removing that layout, so the warning is reported, not hidden.
- **Small demo data:** list pages have generous empty space below a few rows; planning registers have no tally strip
  because the server reports no per-state counts there. Neither was padded with invented data.
- **Not verified:** real phones, WebKit, a real screen reader, other graphics hardware than the owner's laptop. The
  application still shows REQ-0213 (frame rate on a real graphics card) as a gap: the native measurements are
  documented here, not imported as test evidence.
- **Image tags (fixed):** `compose.yaml` names its project `aerotrace`, so `scripts/verify.sh` built the branch's
  images under `aerotrace-web:latest` and `aerotrace-api:latest`, the tags of the owner's stack. The running
  containers were not touched, and both tags were rebuilt from the clean `main` checkout (`566f43d`). Since `12af7b6`,
  `verify.sh` builds with `COMPOSE_PROJECT_NAME=aerotrace-e2e`, the images that `scripts/e2e.sh` then tests; the run on
  `12af7b6` left the owner's three tags unchanged. It also no longer needs a `.env` file.
- **Reference comparison** (section 4): the lens is a deliberate measuring instrument, not the organic paint trail of
  the reference; the explode does not turn the camera first.

## 3. Verification on the final commit
`scripts/verify.sh` on `12af7b6`, the last code commit, clean tree, 24 Dec 2026. Evidence file:
`evidence/local-20261224T102948Z.json` (not committed; `evidence/` is ignored). The commits after it change only
documentation. The same checks had passed on `ab41a52` before the nginx change. CI runs again on the pull request.

| Check | Result |
|---|---|
| Build (backend compile, frontend production build) | Passed. One budget warning, `asset-viewer.css` 4.25 kB against 4 kB |
| Backend unit tests | 54 passed |
| Backend integration tests on PostgreSQL 17 | 46 passed |
| Backend coverage gate | Passed: lines 1534 of 1577 (97.2 %), branches 517 of 589 (87.7 %); gate 80 % and 65 % |
| Frontend format check, unit and component tests | 77 passed |
| Container build | Passed, as the images of the test stack `aerotrace-e2e` |
| End to end, Chromium, isolated stack | 41 passed, including the axe scans, the width checks at 390, 820 and 1280 px and the screenshot comparisons in both tones |
| Release stage | Not run: it applies to a tagged release only |
| Dependency scan (`scripts/scan_dependencies.py`, OSV, images of the test stack) | No known vulnerability among 163 Maven, 490 npm and 122 Alpine packages. The web image reports nginx 1.30.9 and runs as uid 101. `main` still has the 16 nginx 1.30.6 advisories until the merge (see `docs/SECURITY.md`) |

On `ab41a52`, two attempts stopped at the container build: this worktree has no `.env`, and Compose needs
`AEROTRACE_DB_PASSWORD` and `AEROTRACE_DEMO_PASSWORD` even to build. All their other stages had passed, and a third run
with throwaway values passed completely. Since `12af7b6` the build stage supplies the test stack's own values.

Also run on this branch: a headless sweep of every route at 390, 820 and 1440 px in both tones; the native Edge runs
below.

## 4. Visual result against the references and the original Design A
Compared on 23 and 24 Dec with the reference clips (frames extracted locally; the clips stay outside the repository)
and with the Design A concept screenshots in [screenshots/](screenshots/) (`a-*.webp`).

What matches:
- **Registration** of drawing and rendering, the reason the reference blueprint reveal convinces: same mesh, same
  camera, lines on the edges of the metal.
- **Static composition first:** large display type, the attention count as the Overview's headline, title blocks,
  five type styles, chamfered buttons, no pill badges, the marker as the "marker on the defect".
- **Explaining reveal:** the lens carries real station names and the workspace shows measured values against limits,
  as the detailing-studio reference pairs its reveal with a diagram.
- **Exploded choreography:** separation with pins that follow the parts; assembling is faster than coming apart.

Where it differs, on purpose or not:
- The reference reveal is an organic paint trail that fades over 600 to 800 ms. AeroTrace keeps a circular measuring
  lens with a short wake (fade constant 0.26 s). It reads as an instrument rather than a brush. This was Design A's
  choice; a looser trail would be a change of direction.
- The reference explode turns the camera to three-quarter view first. The workspace leaves the camera where the user
  put it, because it is a working view, not a show reel.
- Compared with the Design A concept, the production screens carry more real content (inspectors, history, figures),
  so they are denser than the concept frames. The concept's large empty plates did not survive contact with the data.
- The walkthrough is closest to the original v0.4.0 tour in structure; it now shares the ledger tokens but is the least
  changed screen.

## 5. Performance (native Edge, Intel UHD 620, 1528 x 732 CSS px at ratio 1.25)
Measured in one temporary Edge window per run, with the owner's permission, closed afterwards (no bench process left).

| Run | Motion frames | over 50 ms | over 100 ms | Longest | Transition frames | over 100 ms | Longest |
|---|---|---|---|---|---|---|---|
| run 2, start of the phase | 2938 | 29 | 0 | 83.3 ms | 1375 | 10 | 899.2 ms |
| run 9, build of `7a4bf7e` | 4275 | 0 | 0 | 33.4 ms | 1682 | 4 (all cold) | 382.9 ms |

Run 9 is the last native run; the two later commits change only the lens's rest position and the assembling time,
and were checked headless, not natively. Every motion case in run 9 has p95 at or under 16.9 ms and p99 at or under 17.0 ms; input to next frame p95 at most
15.7 ms. The gates that are not met are all transitions, listed with their causes in
[MOTION_PERFORMANCE.md](MOTION_PERFORMANCE.md). Screenshots of the GPU-rendered application in both tones, and the
v0.4.0 screens they replace: [screenshots/production](screenshots/production).

## 6. Commits and branches
- Branch `design/phase-3-1-concepts` on top of `main` `566f43d`, listed by
  `git log --oneline main..design/phase-3-1-concepts`. No backend or database change; outside the frontend, only
  `scripts/verify.sh` changed.
- Commit `7a012e8` was made with `git -c core.hooksPath=/dev/null` by mistake. The repository has no hooks, so nothing
  was skipped; it was not used again.
- Pushed to the same-named branch on GitHub and opened as a pull request into `main` on 24 Dec, with the owner's
  approval. Not merged, no tag, no release. Protections and visibility untouched.

## 7. Where things are
| What | Where |
|---|---|
| This report | `docs/phase3_1/HANDOVER.md` |
| Measurements, method, gates | [MOTION_PERFORMANCE.md](MOTION_PERFORMANCE.md), raw results in [measurements/](measurements/) |
| Resources, their provenance and licences | [RESOURCE_MATRIX.md](RESOURCE_MATRIX.md), section *In production* |
| Design rules | `DESIGN.md` |
| Third-party notices (Archivo added) | `THIRD_PARTY_NOTICES.md` |
| Status of the whole project | `docs/STATUS.md` |
| Earlier checkpoint, concepts B and C | [README.md](README.md), [CONCEPTS.md](CONCEPTS.md); the concept code is in commit `2ee6b87` and was removed from the application after the choice |

The motion lab (`/lab/motion`) and the bench (`/lab/bench`) stay in the build for measurements; no screen links to
them.

## 8. How to open and demonstrate it
The finished branch runs in the disposable preview stack `aerotrace-p31` (a copy of the demo data, separate from the
owner's stack): http://localhost:8288. Sign in as `engineer`, `reviewer` or `admin` with that stack's demo password.

To start the branch on its own, isolated from the owner's data:
```bash
cd ~/projects/AeroTrace-p31
COMPOSE_PROJECT_NAME=aerotrace-review AEROTRACE_DB_PORT=5833 AEROTRACE_WEB_PORT=8488 \
  AEROTRACE_DB_PASSWORD=<choose> AEROTRACE_DEMO_PASSWORD=<choose> docker compose up -d --build --wait
# open http://localhost:8488; remove it later with the same variables and: docker compose down -v
```
A demonstration in this order: the entrance (move the pointer over the drawing), sign in, the Overview, **Open the
assembly**, *Explode*, *Drawing*, the finding QA-0001, Reviews, Verification, then `/studio` without signing in. The
90-second tour in the README follows the same path.

Tests: `scripts/verify.sh` (everything, writes the evidence file), or separately `cd backend && ./mvnw verify`,
`cd frontend && npx ng test --watch=false`, `scripts/e2e.sh`.

## 9. Ready for portfolio presentation?
Yes for the application, with two conditions before it is shown publicly.

- What holds up: a working engineering application, not a mock-up. Server-side rules, an append-only audit trail,
  imported test evidence, 218 automated tests on this commit, a coverage gate, an accessibility scan. The design is
  distinctive and consistent across every screen and both tones, and its motion is measured on modest hardware rather
  than claimed. Synthetic data and the independent, uncertified nature of the project are stated in the README, on
  the entrance and in the shell.
- Conditions:
  1. Your visual acceptance and the merge into `main`. Until then the README on GitHub still shows v0.4.0.
  2. For a public showing: the repository is private and has no licence, which is your choice to make.
- A reviewer may notice the small demo data on the list pages, and the one-time stall on a first visit with an empty
  browser cache. Both are documented, neither is hidden.
- Not claimed: real phones, Safari, screen readers, other graphics hardware.
- A recorded walkthrough video (`docs/DEMO.md`) predates this design and should be recorded again after the merge.

## Waiting for the owner
- Visual acceptance of the branch.
- The merge of the pull request into `main` (pushing and opening it were approved on 24 Dec).
- Separately, as before: any public release, deployment or change of visibility.
