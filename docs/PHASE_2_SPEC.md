# AeroTrace — Phase 2 Master Implementation Prompt

**Owner:** Alexander Yordanov  
**Objective:** Complete the engineering assurance and traceability functionality of AeroTrace, elevate the existing frontend into a premium engineering workstation, and build a genuine, reviewable GitHub development history.

**Read this entire prompt before modifying code.** It consolidates the approved Phase 2 functionality, frontend improvements and repository workflow. Read the existing `CLAUDE.md`, `docs/STATUS.md`, `docs/PLAN.md`, `DESIGN.md`, relevant sections of `docs/MASTER_SPEC.md` and ADRs. Preserve the existing design and implementation where they work. Update these living documents as work progresses.

The user has approved the first visual direction. The focus is now to make a deeper, more polished application, not to restart it. The original master specification remains the source of product requirements, except that this prompt authorizes the scoped private GitHub operations below and supersedes the earlier instruction to stop before every push.

## 0. Existing baseline and operating rules

- Work in the existing AeroTrace repository (expected WSL path: `~/projects/AeroTrace`); confirm the actual path, Git status, current branch, history and remotes before touching anything.
- Phase 0 and Phase 1 were reported complete with five genuine local commits, a working Java/Spring Boot and Angular application, real PostgreSQL, Docker Compose, backend-linked procedural Three.js model, GSAP controls, local role-based sign-in and the inspection/finding/action/review/audit workflow.
- Reported baseline: 31 backend unit tests, 12 real PostgreSQL integration tests, 23 frontend tests and 10 Playwright E2E tests, for 76 passing tests; 97.3% line and 88.5% branch coverage on the initial backend. These are historical local results, not current guarantees. Establish a new baseline from actual commands. Reuse existing scripts and fixtures.
- Keep Java 21, Spring Boot, Angular, TypeScript, PostgreSQL, Flyway, Angular CDK, Tailwind, Three.js and GSAP. Reuse the chosen versions and lockfiles. Do not gratuitously upgrade, introduce redundant frameworks, add paid dependencies or reintroduce PrimeNG. Record meaningful changes in ADRs.
- Retain the original standalone **civil engineering portfolio demonstrator** character: fictional display assets, synthetic inspection records, no real OEM or MTU data, logos, proprietary designs, operational instructions or claims of certification, regulatory approval, affiliation or an engineering-accurate digital twin. Clearly distinguish real software verification evidence from synthetic physical inspection data.
- Continue in incremental, runnable vertical slices. Prioritize functionality, meaningful tests and design quality over arbitrary test counts, number of commits or breadth. No fake buttons, fake metrics, invented histories, fabricated reviews or unsupported claims. Use real browser validation.
- Do not overwrite unrelated work, upgrade system tools unnecessarily, delete existing database volumes, erase existing records, reset the user's demo data without consent, or expose the demo to the public internet. E2E tests must use an isolated disposable stack.
- Work autonomously through the ordered Phase 2 milestones below, using ordinary local tools efficiently. Pause only if genuinely blocked, if a choice materially changes scope, or if an action exceeds the authorization below. Do not start Phase 3's separate cinematic product page yet.

## 1. GitHub bootstrap — do this BEFORE Phase 2

The owner intends to create an **empty, private GitHub repository named AeroTrace** in his own account. The owner's confirmed repository URL or owner/repository identifier must be used. Do not assume an account, infer a remote from a different project, create a second repository, or use an unrelated repository.

**Authorization:** this prompt authorizes connecting to that confirmed empty private AeroTrace repository, pushing the existing authentic local history, creating and pushing scoped feature/test/fix branches, opening and updating pull requests, managing relevant issues and milestones, merging verified PRs via the normal workflow where permitted, and creating private tags/releases. It does NOT authorize making the repository public, creating an alternate repository, changing account settings, granting permissions, purchasing services, deploying publicly or pushing to any other repository. If the owner has not supplied/confirmed the repository URL, ask once before any remote write. Do not request or reproduce access tokens in chat or files.

### 1.1 Pre-push review

1. Inspect `git status`, `git log`, `git branch`, `git remote -v`, recent diffs and actual tracked-file history. Preserve all five original commits; do not squash, backdate, recreate or misrepresent them.
2. Check both the current working tree and the committed history for credentials, personal/private material, embedded tokens, private URLs, real customer data, accidental environment values, build artifacts and unlicensed assets. Use local checks, including a secret-history scanner if already safely available. Review screenshots and docs. Local demo placeholders in `.env.example` must be clearly labelled and must not be real credentials. Do not print secret values. Never commit `.env`, real credentials, databases, node_modules, Maven target directories, test-output clutter, browser traces with sensitive data or local machine paths as necessary configuration. Keep useful, sanitized screenshots, documentation and intentionally selected evidence.
3. If an actual secret or sensitive material is already committed, **stop before pushing** and give the owner a remediation plan; deleting the file from the most recent commit does not remove it from history. Do not rewrite history or rotate credentials without approval.
4. Verify `.gitignore`, README, existing repository docs, third-party notices and reproducible setup. Note that `docs/MASTER_SPEC.md` may contain owner/application context; ensure it contains nothing sensitive before the private push and flag it for a separate publication review. Preserve the original license decision: no software license is to be selected or added on the owner's behalf unless explicitly approved. Respect existing third-party license obligations.
5. Run the existing baseline checks: backend `./mvnw verify` (with the verified JDK), frontend formatting/lint/type checks as applicable, tests, production build and isolated E2E. Confirm Docker Compose health. Record exact pass/failure results, measured coverage and environment in STATUS. If failures exist, diagnose them; do not knowingly represent a red baseline as stable.

### 1.2 Connect to the private remote and push the baseline

- Check `gh auth status` or existing Git authentication; if login is required, ask the owner to authenticate via the normal GitHub flow. Do not collect credentials, disable safeguards or alter credential settings.
- Verify with GitHub/gh that the exact repository is owned by the intended account, is private and is empty/uninitialized (no competing README, license or initial remote commit). Check remote refs with `git ls-remote`. If it is nonempty or the existing origin points elsewhere, pause; never force push, blindly overwrite or replace an existing remote.
- If needed, use `git remote add origin <confirmed-private-repo-url>` on this project. Verify the default/stable branch and ensure it is named `main` without rewriting history or disturbing an existing branch. Push the original history with `git push -u origin main` when safe.
- Inspect the actual GitHub commit history and verify the remote SHA matches the local baseline. Preserve the current local five-commit history; any additional genuine baseline cleanup commits must be explained, not disguised as earlier work.
- Create an annotated tag `v0.1.0` for the verified core checkpoint **after** confirming the baseline and required checks. Push the tag; a private GitHub Release titled “v0.1.0 — Core Engineering Workspace” may be created with honest notes. If hosted CI is red or unavailable, clearly record this and resolve the blocker before declaring the hosted release green. Never duplicate/repoint an existing tag without authorization.
- No public visibility change, public Pages, public container registry or external hosting.

### 1.3 Establish an authentic engineering workflow

Use a lightweight main + feature/fix/test branch workflow rather than GitFlow complexity. Create only branches for real work:

- `main`: stable, verified, releasable checkpoint.
- `feat/verification-center`
- `feat/requirements-traceability`
- `feat/3d-explorer-enhancements`
- `feat/review-reporting`
- `feat/risk-management` (includes risks, decisions and work packages; split only if justified)
- `test/regression-workflow`
- `fix/<actual-defect>`, `chore/<real-maintenance-task>` when appropriate.

Add concise issue and PR templates, contributing conventions and a changelog. Create a small number of genuine GitHub issues with acceptance criteria and relevant milestone(s): v0.2.0 — Verification & Traceability, v0.3.0 — Engineering Management, v0.4.0 — Aerospace Studio, v1.0.0 — Portfolio Release. Tags should match the actual completed scope; do not prematurely tag an incomplete milestone. Prefer a simple issue-based board if supported by the account and already scoped to this project; do not create account-wide resources or enable paid features. Add appropriate labels (feature, testing, bug, documentation, frontend, backend, DevOps). Enable Dependabot/alerts only where available at no additional cost and without automatically merging upgrades. Avoid noisy issues and duplicate records.

**For EACH feature or fix vertical slice:**

1. Start from the latest verified `main`; update it with a fast-forward-only pull when appropriate. Create a narrowly scoped branch and link its real issue.
2. Make cohesive changes with logically grouped Conventional Commits. Review staged diffs before each commit. Examples:
   - `feat(verification): ingest JUnit XML reports with provenance`
   - `feat(api): persist verification runs and suite results`
   - `test(verification): cover malformed and duplicate report imports`
   - `feat(ui): render verification pipeline from stored results`
   - `fix(3d): preserve selection during exploded animation`
   - `perf(3d): reduce unnecessary render work`
   - `docs(architecture): document verification data flow`
   - `ci: enforce backend and frontend quality gates`
3. Include tests with the implementation, preferably in the same commit or a coherent sequence. Keep messages specific and truthful; never pad commit counts, disguise AI assistance, fabricate collaborators, reviews or dates.
4. Run relevant local tests and the build before pushing. If a hosted CI run fails, investigate and fix with real follow-up commits, not disabled checks, broad retries or unjustified timeout increases.
5. Push using `git push -u origin <branch>` and create an actual PR to main (e.g. `gh pr create` with a clear title/body), not a direct feature push to main. The PR contains summary, linked issue, motivation/design decisions, tests run and results, evidence/screenshots for UI work, known limitations and acceptance checklist. Use draft PRs for incomplete work only when useful.
6. Verify hosted checks (`gh pr checks`/run logs as appropriate). Inspect the diff, reports and screenshots yourself. This is a solo developer review, not an independent human approval. Respect PR requirements and branch rules. If protected-branch settings can be applied on this private account at no cost and with the owner's explicit authorization, require passing check(s), PR-based merges and avoid force pushes. Otherwise document the limitation and enforce the discipline through normal PR checks. Do not bypass existing protections. Do not configure a mandatory independent reviewer who does not exist.
7. Merge only green, locally verified, accepted PRs. When available use a normal merge commit so meaningful feature commits remain visible in main history; avoid indiscriminate squashing or rewrites. If required checks cannot run or are still pending, leave the PR open, report the reason, and continue safe independent local work without falsely calling the branch merged. Do not use admin bypass. Verify post-merge main and relevant CI checks.
8. Update the issue, changelog, STATUS/PLAN and evidence appropriately. Retain the PR and real commit history. Merged branch cleanup is optional; do not delete experimental branches or unrelated work without reason. Switch back to main and fast-forward before the next dependent feature.

Review CI configuration for minimal permissions (read-only by default), safe handling of untrusted PR inputs, no leaked secrets, no unapproved publication, predictable setup and artifacts. Avoid unnecessary paid CI usage; if the user's included Actions allowance or repository settings prevent execution, report it and keep local verification honest. Keep hosted CI and local results distinct. Improve the existing workflow where necessary; never claim it works until a hosted run succeeds.

## 2. Phase 2A — Verification Center (highest priority)

Implement this first, as an actual end-to-end feature. It must demonstrate software QA, test automation and CI/CD rather than merely show a graphical dashboard.

### Backend and evidence ingestion

- Design normalized relational verification-run, suite and individual-test-result storage using new Flyway migrations, stable identifiers and explicit DTOs. Store report type/source, provenance, execution timestamp, environment, commit SHA, job/run ID where available, status, counts, duration and coverage with denominators where supplied. Separate real imported evidence from any clearly labelled synthetic examples. Do not invent missing fields or pass results.
- Implement a controlled local report-normalization script for JUnit/Surefire/Failsafe XML, JaCoCo XML, and actual available machine-readable frontend and Playwright test reports. Respect each producer's actual format, avoid ambiguous aggregation/double counting, support failed/skipped/error results and show unknown/unavailable as such. Include schema validation, bounded size, safe parsing (no external entities or untrusted paths), robust invalid/malformed handling, deduplication/idempotency and provenance. Retain links/identifiers or safe hashes of original reports where useful.
- Use an authenticated, authorized import mechanism or controlled internal script, no public arbitrary report upload, no automatic fetching of arbitrary URLs, no secrets. Do not run external commands from untrusted input. Imported evidence must represent a real run, not the result of a button animation. Record import/audit metadata separately from test execution.
- Implement APIs for paginated histories, filtering, suite/test drill-down, coverage and status. Handle failed runs, missing coverage, stale/different commits, duplicate imports, inconsistent counts and no-data states. Ensure reports remain associated with their actual revision.

### Frontend

- Build the Verification Center with refined typography, real status indicators, a clear overview of latest run, test suites, pass/fail/skip/error counts, line and branch coverage, run history, execution source, timestamp and commit. Use measured values only. Keep the scope/denominators clear; distinguish latest run from cumulative history.
- Provide drill-down into failed tests, actionable error details (sanitized), suite filters, actual evidence/report references and comparison of genuine runs where useful.
- Build an animated pipeline visualization (build, unit tests, integration tests, frontend/E2E, quality gate, container build, release where applicable). Stages reflect actual recorded evidence, including pending, failed, skipped and not-run. Never animate a fictitious live job or imply deployment happened. Use subtle transitions and accessible text equivalents.
- Ensure software verification never contributes to a physical asset's conformity status unless an explicit appropriately typed relation is meaningful; never equate code coverage to physical tolerance verification or regulatory qualification.

### Acceptance

Run a genuine local suite, generate reports, import them, refresh the app and demonstrate persisted data. Re-import safely; reject malformed/unauthorized input; include real failed/unknown states and prove calculations by tests. Extend CI artifact generation/download as appropriate and ensure check failures gate subsequent release work. Merge the PR only after verification.

## 3. Phase 2B — Requirements-to-evidence traceability and engineering timeline

- Implement explicit links between software requirements and stable test case identifiers, with provenance and revision/run awareness. Keep asset/process/software requirement categories distinct.
- Add a searchable, filterable requirements traceability matrix with requirement reference, description, linked evidence, verification status, gaps and evidence timestamp/version. Support not run, unverified, failed, passed, not applicable (where documented), and stale evidence where relevant.
- Develop an interactive requirements dependency graph driven by actual relational data: select/navigate a node, follow typed relationships, search/filter, zoom/pan, clear legend and a keyboard-accessible table fallback. Use the existing stack or one justified small dependency; no fake edges or huge expensive graphs.
- Preserve the existing inspection → finding → corrective action → review/audit chain. Link relevant records, make navigation bidirectional, and provide context and deep links back to a selected component.
- Add an engineering timeline for real recorded inspections, findings, corrective actions, review decisions and relevant audit events (software evidence shown as a distinct type). Filter by actor/event/type/time, sort consistently, link to source records and display honest missing/empty states. Use subtle expand/reveal animation.
- Add tests for traceability correctness, status derivation, references, authorization, stale evidence, persistence and navigation.

## 4. Phase 2C — Upgrade the frontend and 3D engineering workspace

The owner has approved the current 3D model and overall direction. Preserve those foundations, current functionality, database links and the existing golden path. The current three-panel workspace is useful; the Findings page and surrounding controls look basic compared with the impressive model. Improve cohesion and polish throughout the working application rather than rebuilding from scratch.

Visual language: **Titanium Precision** — light, warm titanium/off-white canvas, graphite typography, restrained cobalt/aero-blue accent, crisp borders, excellent type hierarchy, subtle shadows and intentional density. **Aerospace Studio** — deep graphite 3D stage, high-quality metallic visualization, restrained functional accents. Original AeroTrace identity; no visually identical reproductions of existing products. Do not return to the rejected generic dark KPI dashboard.

### 4.1 High-value 3D improvements

- Improve the studio lighting with a subtle backdrop gradient, environment lighting, refined metallic materials/reflections, depth and soft shadows where they are performant. Preserve original procedural geometry and fictional illustrative status; do not use unlicensed assets or external services. Avoid flashy glow, excessive bloom and arbitrary extra shaders.
- Implement a continuous exploded-view slider with clear assembled/exploded endpoints, smooth GSAP transitions and working reassembly. Preserve component selection, labels and stable mesh identifiers; ensure isolation/reset functions remain correct while the slider changes. Dispose animations/resources correctly; support reduced motion and keyboard input.
- Add predefined front/rear/side/isometric views, a small orientation indicator, fullscreen inspection and a purposeful animated camera focus on the selected component. Do not fight the user's orbit controls or hijack scroll. Restore a sensible camera state when resetting/closing fullscreen.
- Add realistic-material and quality-status visualization modes. Status highlighting comes from the actual backend's synthetic inspection/finding state and keeps text labels/legend independent of color. No false operational or certification claims. Make hidden/occluded component hotspots and selected-part emphasis coherent.
- Refine the floating toolbar: compact grouped actions, coherent Lucide iconography, labels/tooltips, clear active/disabled states and meaningful keyboard shortcuts. Add loading/failure/no-WebGL fallback.
- Maintain responsive, accessible two-way synchronization between 3D selection and the component list. Keep the list fully functional independent of WebGL. Use render-on-demand, lazy loading, efficient mesh/material handling, sensible device pixel ratios and reduced motion. Benchmark actual performance on available hardware; do not claim GPU FPS unless measured.
- Validate the new functionality against real persisted records, not just snapshots. Re-run browser tests for picking, list sync, focus, isolate, explode/reassemble, reset, mode switching, fallback, refresh and mobile behavior. Investigate current intermittent software-rendered 3D tests; avoid hiding issues by simply adding arbitrary timeouts. Repeat representative tests.

### 4.2 Workspace, inspection and findings UI

- Refine header/navigation, sidebars, component tree, contextual panels, typography, spacing, controls, search, selection, empty/loading/error states and status presentation. Use coherent CSS tokens and component conventions in DESIGN.md. Keep the focal model prominent.
- Improve inspection panels with clear record IDs, actual inspection result, unit, acceptance criteria, measured value and margin when meaningful/applicable; explicit labels and accessible tolerance gauges. Clearly show one-sided, qualitative, out-of-range and missing-value cases. Do not suggest operational decisions from synthetic values.
- Upgrade Findings with professional searchable/sortable/filterable tables, compact filters, consistent severity and status indicators, clickable rows, hover/focus states, contextual finding preview and correctly computed overdue state (resolved records should not misleadingly show overdue). Retain high-density table as the primary professional view.
- Add a functional optional Kanban/workflow view only if it can reuse the same validated backend workflow and permissions. Do not allow arbitrary drag/drop to bypass corrective-action/review rules. If drag/drop is present, offer keyboard equivalent; if unable to implement reliably, document and defer the optional board rather than ship a mock. Integrate the actual finding/action/review timeline and context.
- Introduce useful global keyboard navigation/search (e.g. Ctrl/Command+K command palette for accessible routes/records, respecting permissions), consistent dialogs, keyboard focus restoration and reduced-motion behavior. Add a coherent dark/light theme for the workspace with persisted user preference, readable contrast and shared tokens; preserve the light default and dark studio.
- Apply consistent visual language to the Verification Center, requirements graph, engineering timeline and review/reporting screens. Charts must have functional data, clearly labelled axes/units, accessible alternatives and useful drill-down. Avoid excessive cards, decorative counters, badges without function or redundant text. Motion should improve comprehension and feel polished without interfering with inspection tasks.
- Review actual screenshots for desktop, narrower desktop/tablet and mobile, expanded/exploded model and selected/finding details. Check scroll, clipping, typography, contrast and focus. Test transitions with normal motion in addition to deterministic reduced-motion tests. Add intentional screenshot visual regression baselines for representative views with a documented stable rendering environment; axe scans alone are insufficient.

The separate cinematic Webild-inspired presentation/landing experience, scroll storytelling and advanced optional shaders/particles belong to **Phase 3**. Do not consume Phase 2 by building them. Retain a plan for the cinematic presentation and use safe representative screenshots already produced.

## 5. Phase 2D — Technical reviews, management reporting and project controls

- Complete the review workspace around the existing authorization and lifecycle rules: queue/list, record scope, evidence, reviewer decision and rationale, outcomes, associated action items and due dates, follow-up and history. Preserve independent reviewer constraints; record every write in the audit trail consistently. Validate stale/conflicting updates and required evidence.
- Implement a print-ready/exportable review/management packet for a selected finding/review. Include identifiers, timestamp, actor, requirement, applicable synthetic inspection/corrective-action/review chain, actual software verification evidence only when relevant, limitations, and provenance. Use accessible print/PDF-friendly HTML or a justified safe backend export. Verify that it contains the actual selected persisted data, escapes inputs correctly, has readable page layout and no credentials. Distinguish application-generated packet and genuine imported test evidence.
- Build persisted work packages/milestones with owner, scope, deliverable, due date, status, related risks and actions. Build a risk register with likelihood, impact, documented deterministic score, mitigation, residual assessment if implemented, due dates and ownership. Build a decision register with context, alternatives, outcome, rationale and links to work packages/requirements/reviews. Use those records meaningfully in the engineering workspace. Avoid generic fake project cards or claiming real aerospace risk analysis.
- Provide necessary create/edit/filter/search actions and auditability with validated backend permissions and constraints, sufficient test coverage, consistent UI and coherent relationships.
- Add a concise management view/overview with meaningful indicators actually derived from records (e.g., open findings, pending reviews, linked requirements gaps, upcoming actions). Give real denominators, time windows and drill-down; avoid a generic KPI-first landing screen.

## 6. Phase 2E — Assurance, regression and release-readiness tasks

### Real QA and CI/CD

- Continue backend unit, Testcontainers/PostgreSQL integration, frontend, E2E and accessibility testing throughout. Retain and expand meaningful existing coverage gates; review both line and branch coverage and critical paths. Do not optimize the percentage by excluding relevant code or adding trivial tests.
- Test authorization, invalid transitions, genuinely passing/failing inspection boundary cases, missing requirements, malformed/oversize/duplicate reports, role restrictions, cross-entity references, stale/mismatched evidence, concurrency where applicable, audit/transaction behavior, filters, exports, persistence across refresh, 3D fallback, loading/error states and previously reported bugs. Verify that a reviewer cannot approve with the wrong or stale inspection/evidence as defined by the business rules.
- Run dependency vulnerability scanning with available approved local/free tooling (backend and frontend), document actual findings/status and remediate justified issues. Do not publish sensitive reports externally, ignore alerts indiscriminately or claim zero vulnerabilities without evidence. Use safe default local demo networking; confirm web/API/database exposure, cookie/CSRF handling and role enforcement. Address login throttling or document the limitations and retain local-only restriction.
- Replace the hardcoded asset redirect with data-driven navigation; improve the read-only/limited registry where practical, including correct paging and useful editing only with proper roles/constraints. Do not conflate audit append-only behavior with tamper-proof security. Preserve actual existing data.
- Ensure the GitHub Actions workflow runs and uploads genuine JUnit, JaCoCo, frontend and browser reports as scoped private artifacts. Test/container build and quality gates must actually fail on failed verification. No external deployment or registry publishing. Document the actual hosted runs/checks and local verification separately.

### Genuine regression experiment

Create `test/regression-workflow` based on a verified main. In an isolated synthetic workflow, deliberately introduce one small documented testable regression (e.g. relax an existing validation guard) solely to demonstrate the value of the automated quality gate. Create a clearly labelled experimental commit and draft PR; run the corresponding test locally, and if hosted CI is available, push the experimental branch and allow CI to show a real failure. Capture the precise evidence. Restore the correct behavior using a new authentic follow-up commit, run tests again and verify the green gate locally and on hosted CI where available. Do not ever merge broken code into main or fabricate an accidental defect, red/green history or approval. Keep the experiment's PR/history identifiable as intentionally experimental; close it without merging the faulty sequence, or merge only genuine regression-proof tests/documentation through a separate green PR. Avoid destructive operations. Record and import real failing/passing evidence separately in the Verification Center where appropriate.

### Technical documentation

Update OpenAPI/interface docs, architecture/ER diagrams, relevant ADRs, operating instructions (start, reset isolated test stack, logs, troubleshooting, verification), requirements-to-evidence matrix, changelog, screenshots and lightweight 90-second tour. Document new migrations, data/provenance model, commands, exact test results, what is verified versus planned and constraints. Preserve source/asset notices and original non-affiliation disclaimer. Optional local Kubernetes and Windows operating notes remain lower priority; do not claim untested deployment, and do not spend a session on them before core assurance.

## 7. Ordering, phase gates, release history and stopping point

Recommended sequence:
1. GitHub bootstrap and verified v0.1.0 checkpoint (section 1).
2. Verification Center.
3. Requirements traceability and timeline.
4. Frontend/3D refinement, integrated with quality work.
5. Technical reviews and export; project/risk/decision functionality.
6. Regression demonstration, security/dependency/reliability improvements and final Phase 2 validation.

Use the actual appropriately named branch/PR for each coherent slice and progress through the gates in section 1. A small bugfix discovered during another branch may be handled there with explanation or in a real fix branch. Commit and push work throughout genuine development rather than at the end as one giant commit. Keep a runnable main; don't require unnecessary multi-branch complexity or merge a dependency before its checks pass. Use version tags/releases only for finished, verified scope: v0.1.0 baseline; v0.2.0 verification and traceability checkpoint; v0.3.0 engineering management checkpoint if its scope is finished; v0.4.0 cinematic Aerospace Studio and v1.0.0 portfolio release are later phases. If sequencing or scope makes these versions awkward, document the actual decision, do not misrepresent progress or retroactively fabricate releases. All releases remain private.

Phase 2 is complete only when software report ingestion and evidence traceability, functional graph/matrix/timeline, premium 3D and findings refinements, technical review reporting, persisted project controls, meaningful tests and documentation are implemented and verified or explicitly blocked with an honest status. Hosted CI must be labelled unverified if it cannot run; do not claim a green release on that basis. Scope optional extras (Kanban, command palette, run comparison, additional visual effects) sensibly: prioritize working essentials, document any deferred optional item, do not ship placeholders. Stop if resource limits prevent safe completion; leave the last green main and a precise next action.

At each checkpoint, update STATUS/PLAN with actual commands, test results (including failures), measurements, known limitations, implemented vs outstanding items, branch/PR status and honest hosted/local distinction. Make local commits and push only to the verified private repository. After every accepted slice verify the remote branch/commit and merge status.

At the end, provide a concise report:
- Implemented features and exact outstanding gaps against this prompt and the original master spec.
- Actual backend, frontend and E2E test counts and coverage; CI run links/status; security scan findings and limitations.
- Real screenshots for main workspace, exploded slider, quality mode, Findings/table/board if implemented, Verification Center, matrix/graph/timeline, reviews and reporting; responsive and accessibility checks.
- GitHub repository link and visibility, branch/PR links and statuses, issue/milestone progress, release/tag links and final SHA; clarify if anything remains local or open.
- Reproducible launch/demo commands, known risks, and the next proposed step.
- No final claims about results that were not executed or inspected.

**Begin immediately with section 1.** If the remote has not been confirmed or does not yet exist, complete the local preflight and ask for the exact private repository URL before any remote writes. Then complete Phase 2 as authorized above. Stop before Phase 3 or public release until Alexander explicitly approves.
