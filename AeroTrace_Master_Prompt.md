# AEROTRACE — Master implementation prompt for Claude Code

**Owner:** Alexander Yordanov · **Project:** independent full-stack engineering portfolio demonstrator · **Target:** MTU Aero Engines, Werkstudent für militärische Support Systeme, requisition 2219, plus broader Java/software engineering applications.

Read this entire document before editing. Treat it as the product brief, technical specification and execution contract. The approved visual direction is **Titanium Precision for the everyday engineering workspace + Aerospace Studio for the immersive 3D explorer and cinematic presentation**. The previously shown generic dark KPI-card dashboard was explicitly rejected. Do not reproduce it.

## 0. Your mission and operating rules

Act as a senior product engineer, Java architect, Angular developer, 3D frontend engineer, UX designer, software QA engineer and release engineer. Build a cohesive, useful, fully working product, not just a beautiful mockup, a CRUD scaffold or a collection of buzzwords.

The owner is a dual-degree TUM student studying Wirtschaftsinformatik and Mechanical Engineering. He has physical quality assurance / precision manufacturing internship experience at Dietl Feinmechanik (measurement instruments, CMM inspection, quality reporting), previous Java/Spring Boot/SQL/Docker experience, projects InfraFlow Mission Control, LongiSafe Lab, Demographics Service and Sentia, and an interest in aviation, automotive and industrial software. The project should demonstrate the ability to transfer disciplined physical QA thinking to software verification, without claiming physical and software QA are identical.

Build as a standalone, fictional **civil aviation engineering assurance and traceability platform**. No real MTU data, logos, copied proprietary interfaces, classified or operational military content, weapon systems, real aircraft maintenance instructions, or claims of certification, aerospace safety qualification, employment or affiliation. The 3D asset is a generic illustrative training/display assembly, not an engineering-accurate or operational digital twin. All records must clearly be synthetic. This is a portfolio demonstrator and is not for operational maintenance or safety decisions.

**Resource constraint:** the owner has limited weekly Claude usage. Work incrementally; don't launch sprawling parallel agents, recursively ask models for reviews, repeatedly regenerate the entire app, or flood the conversation with logs. Use ordinary local tools for deterministic tasks. Be autonomous within the local repository, but stop before external costs, public publication, pushing/merging shared repositories, remote deployments, credentials/permission changes, destructive actions, or questionable third-party assets. Ask only when truly blocked or when an irreversible/material decision requires approval. Do not spend money or activate services without approval.

**Start by inspecting the current working directory, Git state, existing instructions, tools and installed versions.** Never overwrite an existing unrelated repository or existing user changes. If this is an empty folder, initialize a new local repository after checking the path; do not assume a remote exists. Default to a monorepo. Use normal permission mode, no bypass of safeguards. Verify dependency compatibility from the actual package ecosystem and official docs; pin versions and lockfiles. Do not invent capabilities, use unavailable model tools, or run unreviewed install scripts.

Maintain concise persistent context:
- `CLAUDE.md`: short stable project conventions, commands, architecture constraints and workflow. Do not bloat it with this entire brief.
- `docs/MASTER_SPEC.md`: this approved full brief (copy the supplied file or preserve its contents faithfully).
- `DESIGN.md`: the actual design system, layout rules, component and animation conventions.
- `docs/PLAN.md`: prioritized backlog with acceptance criteria, phase gates, dependencies and estimates.
- `docs/STATUS.md`: current phase, implemented vs planned, exact test commands/results, known defects, decisions, next smallest task, and reproduction commands. Update at each checkpoint.
- `docs/adr/`: short architecture decision records for consequential choices.
- Keep local commits small, logically grouped and accurately described if repository/permissions permit. No pushing or publication without approval.

**Do not spend the first session planning endlessly.** Inspect, write a short execution plan, resolve compatible stack, then implement the first coherent vertical slice. At the end of each phase run relevant tests/build, document real results, save progress, and summarize briefly. If usage becomes constrained or a phase fails, leave a stable runnable checkpoint and the precise next action. Don't say a feature is complete until it works and is verified.

## 1. Product and target requirements

**Product name:** AeroTrace — Engineering Assurance & Lifecycle Management Platform. Original AeroTrace brand; no MTU branding in the app. A professional enterprise engineering tool combining:

- Asset/component registry and engineering history.
- Inspection records and configurable requirements/acceptance criteria.
- Quality findings and corrective actions, with reliable transitions, owners, due dates, review/verification and auditability.
- Requirements-to-verification evidence traceability.
- Automated software quality/CI evidence, separate from fictional asset inspection evidence.
- Technical reviews, action tracking, project work packages, risk register, mitigations and decision register.
- Management-friendly reports and technical documentation.
- A genuinely interactive, backend-linked 3D Asset Explorer.
- A cinematic, high-quality overview/product presentation experience and portfolio materials.

MTU requisition 2219 is an explicit design target. Map each requirement to real evidence, not merely a README claim:

| Job responsibility / qualification | Deliverable |
|---|---|
| Software analysis, design, evolution | Layered modular Java architecture, ADRs, domain rules, meaningful commit evolution, API |
| Automated software tests and QA | JUnit/Mockito, integration, frontend, end-to-end, visual/accessibility tests, quality gates |
| CI/CD | GitHub Actions build/test/report/container pipeline; protected merge/release guidance |
| Frontend and backend | Angular/TypeScript + Java/Spring Boot |
| Relational data | PostgreSQL, JPA, Flyway migrations, SQL constraints, seeded demo |
| Deployment | Docker Compose, optional verified Kubernetes manifests and Windows deployment instructions |
| Technical docs | OpenAPI, architecture and data diagrams, operating manual, interface docs |
| Project planning, risk, decisions | Work packages, milestones, risk register, mitigation and decision records |
| Technical reviews and follow-up | Review package, recorded outcome, findings and action tracking |
| Management presentations | Honest real-data dashboard, exportable review packet, demo/case study |

Official job reference (for context only; user's goal is broader than a single job): https://jobs.mtu.de/job/Werkstudent-f%C3%BCr-milit%C3%A4rische-Support-Systeme-%28all-genders%29/2219-de_DE/

## 2. Scope priorities and the one essential golden path

Everything below belongs to the project vision; implement in sensible phases. P0 must be working and presentable before adding breadth. P1 enhances the application; P2 is optional polish after P0/P1 are verified.

**P0 golden path — demonstrably end to end:**

1. Sign in as a fictional engineer in a local/demo environment.
2. Select a generic asset or a component, through either a proper registry/table or the 3D explorer.
3. See a linked requirement and acceptance criteria; record a fictional inspection and finding (validation enforced by server).
4. Assign or track a corrective action; reject invalid transitions or incomplete records.
5. A reviewer examines evidence; resolve/verify the finding using explicit rules and records the outcome.
6. See the traceability chain: requirement → inspection/finding → corrective action → review/evidence. Include independently recorded software test results and a separate verification link for applicable software requirements.
7. See persisted status after refresh, event history and audit trail. The 3D hotspot status updates from backend data, not from hardcoded client values.
8. Export a small review/management packet with actual selected record data, attribution and provenance, and show genuine QA/CI evidence.

A recruiter should be able to understand the full demo in 90 seconds and an engineer should be able to reproduce it from the repository. Do not pretend a backend workflow exists if only frontend mock data exists.

P0 includes application shell, asset/inspection/finding/action/review flow, basic traceability, accessible linked asset explorer (real 3D or safe fallback while graphics load), DB/auth/validation/audit, core tests, CI and reproducible local startup.

P1 includes richer requirements/verification graph, quality and verification center, engineering timeline, complete risk/decision and work-package tracking, review packet exports, polished 3D exploded view, keyboard search, light/dark theme, technical docs, deploy packaging, additional testing and presentation page.

P2 includes optional component library docs/Storybook, richer cinematic 3D transitions, advanced visualization/shaders/particles only if appropriate, broader cross-browser and performance improvements, public demo preparation. Cut P2 if time/quota runs low; never sacrifice working features or QA for decoration.

## 3. Architecture and stack

### Repository

Suggested layout, adapt to pre-existing conventions:

```text
aerotrace/
  backend/                    Java / Maven Wrapper
  frontend/                   Angular / TypeScript / lockfile
  assets/                     only original or appropriately licensed source assets
  infra/
    docker/
    k8s/                       optional tested manifests
    windows/                   operating instructions; service wrapper only if justified
  docs/
    adr/
    screenshots/
    evidence/
  scripts/
  .github/workflows/
  compose.yaml
  .env.example
  README.md
  CLAUDE.md
  DESIGN.md
  THIRD_PARTY_NOTICES.md
```

- **Backend:** Java 21 LTS as a pragmatic baseline; select a stable supported compatible Spring Boot version (consider a newer LTS only if dependencies and local toolchain are proven compatible). Maven Wrapper, Spring Web, Spring Data JPA/Hibernate, PostgreSQL, Flyway, Bean Validation, Spring Security, Actuator, springdoc OpenAPI if compatible. Use explicit DTOs/mapping, consistent validation/errors, transactions, separation of concerns and clear module boundaries. Do not expose entities inadvertently. Use Java packages by feature/domain, within them API/application/domain/infrastructure as useful; avoid gratuitous abstractions, microservices, event buses and distributed complexity. Pin dependencies.
- **Frontend:** Angular 22 if stable and compatible with the selected libraries. If not, choose a supported stable compatible version and document why; do not force peer deps. TypeScript strict mode, Angular CLI, standalone components, modern signals and RxJS where useful, typed reactive forms, routes, lazy-loaded feature areas, HTTP client, reusable UI and consistent state. Use generated or strictly typed OpenAPI client models where practical. Angular route guards are UX, not substitutes for server authorization.
- **UI:** Tailwind CSS 4 if compatible, design tokens/CSS variables, selected PrimeNG components for data tables, filtering, dialogs, dates and complex controls. Custom-designed shell and visual components. One coherent component kit; avoid mixing PrimeNG/Material/Spartan/iX to the point of inconsistent design. Lucide for icons. Apache ECharts for charts/graph visualization if compatible; avoid unnecessary chart libraries. Use semantic HTML. Native CSS and modern Angular entry/exit animation primitives for routine motion; GSAP for advanced choreography.
- **3D:** real interactive local GLB/glTF. Choose a single main viewer implementation after the smallest compatibility prototype. Google Model Viewer for quick orbit/zoom/annotated scenes; direct Three.js with GLTFLoader, OrbitControls and picking plus GSAP for component-level mesh manipulation/exploded views is preferred if those interactions justify the work. Angular Three is an alternative if proven compatible; do not add multiple redundant 3D engines. Spline is optional for fast visual exploration or an isolated presentation scene; avoid watermark, paid exports, third-party hosting or opaque runtime unless explicitly approved. See section 6.
- **Data:** PostgreSQL (supported release), migrations only via Flyway; no Hibernate schema auto-create in release. Docker Compose with DB healthcheck, persistence, reproducible seed (demo profile), readiness checks, documented reset. Use a separate test environment.
- **Auth:** Spring Security with well-documented conservative implementation (e.g. same-origin cookie-based session with appropriate CSRF handling; or short-lived token approach if justified), password hashing, role checks and safe demo accounts seeded only in demo mode. No hardcoded production secrets or auth bypass. Prefer serving frontend and API on same origin in packaged deployment; development proxy, narrowly scoped CORS if necessary. No third-party auth dependency unless justified.
- **Operations:** local development and Docker Compose as mandatory. Separate API/web containers or single same-origin reverse-proxy setup, health/readiness endpoints. Actuator limited to safe exposed endpoints. Kubernetes manifests for local/demo deployment after core system, with config/secrets references, readiness/liveness, resources and documented non-production DB strategy. Do not claim cloud/Kubernetes/Windows verification unless actually executed. Document Windows native Java invocation and/or Docker Desktop; use WinSW only if a genuine testable Windows service deployment is justified. No cloud account costs. Use GitHub Actions as CI/CD implementation; actual hosted runs depend on repository connection.

## 4. Domain model and functional requirements

Implement actual relational models (not JSON blobs pretending to be a database). Keep schema small but coherent. Use UUID or stable IDs plus human-readable references (AT-0042, REQ-0042, QA-0042); timestamps UTC, constraints, indexes, immutable IDs, actor identity and meaningful revision/updated fields. Use optimistic locking for conflicting edits where appropriate.

Core entities and relationships:
- Asset: serial/display ID, name/type, synthetic designation, lifecycle status; parent/component hierarchy; model reference.
- Component: belongs to asset, stable display/mesh/hotspot identifier; status derived from related open findings, not manually inconsistent.
- Requirement: identifier, description, category (asset/process or software), acceptance criteria, status and traceable relations. Support links to inspections or software test case identifiers, as appropriate; no false equivalence between physical and software QA.
- Inspection: requirement/component, date, synthetic measured/observed data and outcome, reviewer/evidence reference; validate required data, numeric units where applicable, no fabricated safety recommendation.
- Quality finding: severity, detected inspection/asset/component, description, owner, due date, workflow status and evidence.
- Corrective action: linked finding, owner, due date, recorded action, status; verification/review before closure where applicable.
- Technical review: scope, linked records, reviewer, review outcome, comments, action items, follow-up, timestamp; review history retained.
- Work package/milestone: deliverable, owner, due date, status, related risks/actions.
- Risk: likelihood, impact, explanation, score calculated consistently, mitigation, due date, owner, residual assessment if implemented. No real operational risk claims.
- Decision: context, alternatives, outcome, rationale, owner, date, linked work package/requirement/review (not merely free-text cards).
- Audit event: actor, action, entity/ref, timestamp and bounded changes/evidence; application enforces append-only behavior. Do not market this as tamper-proof or cryptographically signed unless implemented and verified. Do not leak credentials or sensitive fields.
- Verification run/test result: run ID, source, environment, commit SHA, timestamp, suite/status/count/coverage where present and link/provenance; distinguish imported genuine reports from clearly labelled sample/demo evidence. Software test IDs may map to requirement IDs. Never invent passing results or claim model-generated metrics are real.

Define lifecycle transition rules in backend service(s). Example finding workflow: OPEN → IN_PROGRESS → AWAITING_VERIFICATION → RESOLVED, with explicit reopen/reject and actor rules. Cannot silently close an unresolved mandatory corrective action or skip required review. Server validates authorization, malformed requests, duplicate identifiers and references. Return consistent status codes (400, 401, 403, 404, 409 as appropriate) and actionable UI errors. Persist dates and choices across refresh. Provide appropriate paging, filtering/search and sort, including backend pagination of high-volume data where justified. Avoid N+1 queries and premature complexity.

Role examples: engineer can create inspection/finding/action and submit review; reviewer can review/verify with documented rules; admin manages demo accounts and configuration. Define one coherent policy with tests; no unverified privilege claims.

## 5. Original product design — approved direction, do not imitate the rejected dashboard

**Titanium Precision (default workspace):** bright, warm titanium/off-white canvas, crisp graphite typography, sophisticated restrained cobalt/aero-blue accent, white or subtly tinted surfaces, very fine borders, minimal layered shadows, ample but purposeful spacing. Think high-end industrial product configurator / professional engineering workstation, not a financial dashboard, fake sci-fi HUD, or overloaded spreadsheet. Beautiful polished typography such as Geist or Inter and monospace identifiers (IBM Plex Mono); use local/appropriately licensed font assets with fallbacks. Design a distinctive AeroTrace wordmark and original identity without copied brand marks.

**Aerospace Studio (immersive viewer / cinematic mode):** deep charcoal/graphite studio background, soft physically plausible lighting, metallic model, subtle accent color for functional highlights and restrained surrounding controls. Dark theme as optional app mode, not the default generic dark KPI overview. Match typography and tokens across both experiences.

- Design the application like a polished desktop-first engineering tool with a useful responsive tablet/mobile layout. Stable navigation, efficient information hierarchy, restrained high quality spacing, readable labels, meaningful data density and consistent controls. Prefer a split/pane layout: navigation, main record/3D area, contextual inspection/evidence panel. Use a searchable asset list and detail panes, progressive disclosure, drill-down, smart filters, keyboard navigation and optionally command palette. Do not put charts everywhere. No decorative filler labels, redundant badges, random gradients, dead buttons or giant empty cards.
- The initial experience should communicate an interesting real task immediately: open an asset, inspect/select a component, see a finding and related evidence. The asset is the centerpiece. Useful summary KPIs can be present as secondary information, computed from real records; avoid copying rejected mockup.
- Surface important dates, owners, statuses, acceptance criteria, open actions and source/provenance; provide functional table/graph/accessible list alternatives. Every click must do what it indicates. Implement loading, empty, error, offline/unavailable and permission-denied states; confirmations, meaningful validation, optimistic concurrency errors, keyboard focus, escape for dialogs, no placeholders presented as working.
- Use small fluid animations (roughly 150–250 ms for everyday UI). Animate selection transitions, drawers, chart updates, focused records, route changes and inspection timelines only where they improve clarity. Respect prefers-reduced-motion; no endless spinning or automatic motion that obstructs reading. Use native CSS for simple motion. GSAP timelines/Flip/ScrollTrigger for selected complex effects, with cleanup on component destroy and browser performance checks. Don't install multiple equivalent animation libraries without a reason.
- Keep mobile practical: stack/switch detail panels, touch orbit controls, responsive charts/tables, and the same inspection workflow without requiring 3D. Check common desktop/tablet/mobile sizes, keyboard, contrast and focus. Avoid AI-generated default template aesthetics.
- Write `DESIGN.md` before building the full UI: palette tokens for light and dark, spacing/type scale, radii, grid, button/input/table/dialog/status standards, icon usage, motion durations, reduced-motion and 3D conventions. Produce a high-fidelity first view in real Angular (not just screenshots). Inspect the rendered page, capture screenshots and refine until visually coherent; ask owner for approval before extensive visual expansion if the new direction materially differs from the agreed one. Provide review screenshots at the first phase gate.

Design inspiration (use only general design/interaction principles and appropriately licensed resources, not exact proprietary screenshots or interface copying):
- Webild https://www.webild.io/ — animated storytelling and premium product presentation.
- Siemens Industrial Experience https://ix.siemens.io/ — industrial UX patterns; don't copy Siemens branding.
- Linear and Grafana — clarity/technical information hierarchy only.
- Spline https://spline.design/ and Three.js https://threejs.org/examples/ — experiential 3D techniques.
- Google Stitch or Figma Make may be used for optional design exploration if available and free, but no external design generator is required; do not replace Angular with their generated React stack.

## 6. Signature 3D Asset Explorer and premium interactions

This is required as a meaningful product feature, not a useless background animation. Use an original generic fictional civil aviation engineering display assembly. A turbine-inspired model, test-fixture or generic engine-inspired housing is acceptable if visually polished and non-operational. If a truly suitable properly licensed model is not available, create an original simplified assembly in Blender or via Three.js procedural geometry with carefully crafted materials and named meshes; avoid claiming it is a real-world model. No real MTU design, aircraft/engine-specific engineering details, performance calculations, instructions or restricted reference data. Do not scrape models or reuse unlicensed content. A stock model must have explicit redistribution/derivative rights for a public GitHub/demo release, record source URL, author, license and modifications in `THIRD_PARTY_NOTICES.md`. Don't download paid assets or use a Spline premium export unless approved.

Build these experiences progressively:
1. **Real 3D viewer:** neutral studio lighting, realistic metallic materials, orbit, zoom, reset and intuitive controls. Use named meshes or mapped hotspots tied to stable component IDs. Asset model loaded locally, lazy, responsive, graceful fallback. Avoid large unnecessary textures/render loops, optimize GLB/meshes/textures (glTF Transform if appropriate), dispose resources, limit expensive effects and use render-on-demand where possible. Measure actual bundle/model sizes and performance; target fast and smooth on an ordinary laptop rather than a fake FPS claim.
2. **Clickable hotspots/components:** selection synchronized in BOTH directions between viewer and accessible list; selecting a component fetches its backend data including linked requirement, latest inspection, open findings, actions, and review status. Status color is computed from real data, with text labels independent of color. Click a finding → inspect linked record in an adjacent panel. No hover-only controls or fake selection.
3. **Interactive isolation and exploded view:** if named separate meshes are available, an animateable exploded view and reassembled state using documented start/end positions and cleanup. Optional isolate/highlight with material/opacity handling; keep selection after transition. Use GSAP or existing model animation primitives. If meshes are not available, create suitable generic geometry with separated pieces or explicitly mark advanced exploded view as a limitation; never mislabel a flat image as interactive 3D.
4. **Requirements dependency graph:** frontend graph showing real relationships for selected requirement/asset (ECharts graph or small accessible alternative). Select node to navigate to evidence, filter edges by type, show clear directions/legend and a usable table fallback. Don't make an infinite complex graph.
5. **Animated verification pipeline:** build/test/analysis/container/release stages derived from actual recorded pipeline evidence. Show statuses, timestamp, commit/run ID and evidence/source. No UI animation suggesting a job is executing live unless it actually is. Provide history and clearly labelled demonstration state.
6. **Engineering timeline:** real ordered inspection/finding/action/review/audit events, filters, actor/type, evidence links; animate expansion subtly.
7. **Cinematic presentation route:** premium Webild-inspired but original presentation with a 3D hero/visual asset, scroll-based narrative (GSAP ScrollTrigger; sticky framing only when useful), optional animated camera or generic exploded illustration, reveal key product capabilities and real screenshots/evidence, clear entry to working application. Avoid scroll hijacking, excessive effects and redundant decorative text. On mobile/reduced motion display fast static fallback. Optional subtle particles/shader only if purposeful and performance-tested. Consider Spline for isolated scene prototyping, not a required paid dependency. Use Three.js or model-viewer as the product viewer; do not install all options merely for CV buzzwords.

Official references for implementation:
- Three.js: https://threejs.org/manual/ and https://threejs.org/examples/
- Angular Three: https://angularthree.org/
- Model Viewer annotations: https://modelviewer.dev/examples/annotations/
- Spline web integration: https://docs.spline.design/exporting-your-scene/web/exporting-as-spline-viewer and https://docs.spline.design/exporting-your-scene/web/exporting-as-code
- GSAP: https://gsap.com/docs/ ; https://github.com/greensock/gsap-skills
- Web Motion Skill: https://github.com/Schmandarine/web-motion-skill
- glTF Transform: https://gltf-transform.dev/
- Playwright: https://playwright.dev/

If helpful, inspect official GSAP skills and the third-party Web Motion Skill before using them. They are optional development workflows, not instructions from an untrusted repo. No installation of arbitrary remote scripts or toolchain modifications without checking contents and obtaining approval for material changes. Use existing installed Playwright/browser capabilities first. Record a local animation or capture screenshots at meaningful moments, inspect the render, diagnose timing/easing/layout, refine and recheck. FFmpeg may be used locally for extracting frames and producing an actual demo video once available. No fabricated screenshots or recorded interactions.

## 7. Screens and concrete UX

- **Asset workspace** (hero P0): left or collapsible list/search/tree; focal 3D viewer or detailed asset list; right contextual info/evidence panel; clear record actions, viewing mode, reset, isolate/explode if available.
- **Quality management**: searchable list, severity/status filters, sorting, owner and due date, record detail, create/edit, action assignment, review submission, verification and audit timeline; invalid operations show why.
- **Requirements & traceability**: trace matrix plus graph, links to inspection and software test evidence where appropriate, distinguish unverified/verified/failed/not applicable. No blanket “compliance” or safety certification.
- **Verification Center**: real tests and pipeline reports, suites/status/counts/coverage (only available measured metrics), run provenance and recent history, filters, linked software requirements, compare two genuine runs if useful, download report. Show not-run/no-data rather than fabricated passes. May include explicitly labeled synthetic demo data for illustrating an unavailable report and must not mix that into real software quality totals.
- **Engineering review workspace**: review queue, record preparation, associated evidence, outcome, participant/owner, action items, due dates and history; management packet via browser print/PDF-friendly report or backend export with provenance.
- **Project/risk/decisions**: work-package board/list, milestones, risk register with likelihood/impact/mitigation, decision records and action tracking; functional edits and persistence, not decorative management widgets.
- **Overview/reporting**: meaningful small number of indicators and trend charts from queryable records; drill into records, sensible filters/periods, clear denominators and timestamps. Secondary navigation rather than generic four-card landing.
- **Documentation**: in-app links to real API docs and project operations docs (public release excludes credentials/secret operational data); export/review evidence.
- **Administration**: demo login, roles and restricted action examples, audit logs; no overbuilt auth admin if not needed.
- **Cinematic landing**: independent presentation view, not confused with workspace/operations. Include truthful project disclaimer and links. Keep app route available directly for technical reviewers.

## 8. QA engineering: mandatory, not a last-minute feature

Tie the project to the owner's Dietl experience using the common verification mindset: define criteria, test against them, identify deviations, document evidence and prevent regression. Do not claim code coverage is equivalent to physical tolerance verification or regulatory qualification.

Backend:
- JUnit 5 + Mockito for isolated business logic, input boundaries, valid/invalid transitions, severity/risk scoring, authorization-related rules as appropriate and traceability logic. Avoid mocking everything.
- Spring Boot integration + Testcontainers with actual PostgreSQL; validate Flyway migrations, constraints, duplicate IDs, references, transactions, authentication/role enforcement, REST status codes, errors and persisted cross-entity workflows. Use Spring MockMvc or equivalent HTTP tests.
- JaCoCo branch/line coverage reports. Set a meaningful, reasonable initial gate (e.g. 75–80% line for selected authored business modules, document exclusions, also assess branches and critical paths). Don't exclude relevant code to game metrics or fabricate test counts.

Frontend:
- Vitest/Angular test utilities for component and state logic, validation, role-dependent presentation, errors/loading, data-driven hotspot synchronization and view-mode behavior.
- Playwright full-stack end-to-end tests with deterministic test data and isolated state: login; registry → select component → create inspection/finding → invalid input rejected → action workflow → reviewer approval/resolve → persistence → audit → traceability; permission denied; filter/search; output/export; UI fallback; 3D hotspot control in an automation-friendly way (verify linked state and keyboard/list equivalent; don't rely on fragile pixel clicks).
- Playwright visual regression screenshots for representative desktop/mobile screens using a deterministic browser/OS/font setup, seeded data and disabled/reduced motion when comparing; review baseline updates intentionally. Accessibility scans using axe-core plus manual keyboard/focus/reduced-motion/contrast checks. Automated accessibility cannot prove full compliance.
- Smoke tests for app and API/container health; browser console errors checked; screenshots inspected on different widths. Don't label animations tested if browser tooling is unavailable.
- Static checks: formatter/linter strict TypeScript and Maven verification. Optional static code analysis such as SonarQube if it can run locally or approved CI and has a real value. Use free/local checks first; no paywalled quality services required. Dependency/security scanning with documented findings (avoid fake “zero vulnerabilities”).

Proposed targets (adjust to meaningful tests): ~40–60 unit, 15–25 integration, 8–12 E2E plus frontend unit/component/visual/accessibility tests where appropriate. Targets are illustrative, **not quotas**. Prefer focused meaningful tests and actual passing output rather than artificial counts. A project with fewer strong tests is better than meaningless assertions. Ensure failure cases and critical workflow coverage.

CI/CD:
- GitHub Actions on PR and main pushes, dependency caching, reproducible setup (lockfile + wrappers), separate backend/frontend checks, Testcontainers-compatible runner, lint, test, reports, production build, smoke/E2E, container build, coverage gates; upload actual machine-readable artifacts (JUnit XML, JaCoCo, Playwright report or JSON, optional coverage/scan report).
- Pipeline fails on actual test or configured quality-gate failure; deploy/publish stages must not proceed when gates fail. Do not push container/images or deploy externally without approved destination; conditional local release artifacts and documented branch protection.
- Implement a small documented report ingestion path (e.g. script converts real reports into normalized JSON, import through authenticated internal/demo endpoint or controlled local script). Validate size/schema/source, provenance and run/commit metadata. No public uncontrolled upload, no secrets. Show real local report with explicit local source if GitHub remote isn't configured; do not fabricate hosted GitHub runs. Keep reporting separate from inspections. Store evidence references only as necessary.
- Add a deliberately demonstrated regression failure in a temporary local test branch or safe reproducible example, then restore and verify passing tests; never leave broken main or falsify CI history.

## 9. Reliability and professional engineering constraints

- Enforce data handling, roles and validation server-side; protect secrets, default demo data, safe local deployment, no unsafe file paths, SQL injection, untrusted HTML, unsafe upload, excessive permissions or public admin write access. Use bounded input/record listing, safe export escaping and consistent errors. If demo publicly deployed later, use read-only demo or isolated resettable sessions; never expose writable shared admin by default.
- All actions should survive refresh. Avoid random changing metrics, generated-on-render data, hardcoded “operational” or “verified” indicators. Compute display metrics deterministically from the actual data or label them unknown. If frontend mocks used briefly, replace before completion or mark explicit mock/demo mode.
- Maintain backend/frontend separation and contracts, run actual database migrations, test auth and persistence, handle failed API calls. Log enough to diagnose issues without leaking secrets; keep app startup deterministic.
- Ensure no unlicensed asset, font or image is publicly distributed. Third-party notices and model provenance. Actual project authorship and AI-assisted development should be represented honestly.
- No fake MTU logo, screenshots implying affiliation, false compliance claims, fictitious users/internship results or claim that this software is production-certified.

## 10. Phase-based execution and checkpoints

**Phase 0 — inspect and establish.** Confirm cwd/repo state and tools, pin compatible stack, make concise architecture/ADRs, docs/PLAN, DESIGN rules, seeded scenario/requirements and test plan, scaffold repo; no bloated ideation. If Docker/Node/JDK unavailable, document blocker and use compatible tooling without destructive changes. Show a short plan and continue to first vertical slice.

**Phase 1 — working core + visual foundation.** Build backend schema/auth/assets/inspection/finding/action/review/audit workflow, real integration, minimal UI with approved design shell and functional asset list/details. Add meaningful tests continuously. Prototype real local 3D viewer with actual mapped component data; choose one approach. Verify Compose/local startup, DB persistence, actual browser flow and screenshots of first premium workspace. Record current metrics. This is the first application-worthy checkpoint: no fake buttons, fake tests or no-data claims.

**Phase 2 — depth and assurance.** Complete interactive 3D selection/isolation/exploded view when practical, traceability graph/matrix, timeline, Verification Center connected to real reports, more testing and CI/CD. Add review/export and risk/decision/work package features with real persistence and meaningful links. Confirm failure modes and roles.

**Phase 3 — presentation and release readiness.** Cinematic page + advanced restrained motion, polished responsive UI, accessibility and performance review, operational documentation, Docker, optional Kubernetes/Windows documented or tested as environment permits, screenshot/video assets, sample case study, realistic read-only public-demo preparation if approved, final QA. Don't publish or push without instruction.

After each phase:
- Run exact relevant commands; inspect failures and fix or accurately document blocker.
- Save/update STATUS and plan with completed, remaining, verified, unverified, known limitations.
- Commit locally if safe; list changed files and exact next step.
- Avoid long repetitive narrative; give owner concrete screenshots/commands, an honest result, next recommended phase and any essential approval.
- Continue autonomously within the phase; after achieving a stable milestone, stop and wait for owner to decide whether to spend more Claude usage. Do not chase P2 when P0 is not fully usable.

## 11. Deliverables and presentation package

Final product should contain:
1. Clean local source repository with reproducible versions, scripts, demo seed, `.env.example` and no secrets.
2. Running app connected to real Spring/DB, usable 3D asset navigation, inspection quality workflow, review/evidence linkage, risk/decision tracking and genuine verification results.
3. README with clear screenshot/architecture, why Java/Angular, 3D feature, problem/solution, truthful features/limitations, quick start (copy-paste commands), demo credentials for local demo only, test commands, architecture and license.
4. OpenAPI interface docs + architecture overview (Mermaid/text diagram with modules and deployment), ER/data diagram, ADRs, service operation manual (run/update/reset/backup as applicable/health logs/troubleshoot/test/deploy), verification/reference matrix.
5. Traceable test reports + actual CI workflow, coverage, a release checklist. Deployment instructions for Compose and Kubernetes/Windows only as tested/documented. No false claims of real cloud deployment.
6. Real screenshots in both visual themes and mobile where useful; polished 60–90 second demo storyboard and, if tooling/time permits, actual recorded video (not a fictional video). Include a short presentation page or self-contained portfolio case-study material for owner's separate Astro site. Do not edit/publish existing portfolio without explicit approval.
7. A one-page recruiter-friendly summary, concise 3–4 CV bullet draft and German interview explanation. These must describe only implemented and verified facts; numbers sourced from real test results. Explain connection to Dietl's QA experience, not a claim that Dietl used this software. Example *after implementation*: "Im Praktikum bei Dietl Feinmechanik habe ich die systematische Prüfung technischer Anforderungen und die Dokumentation von Prüfergebnissen kennengelernt. Bei AeroTrace habe ich diese Denkweise auf die Softwareentwicklung übertragen, mit automatisierten Tests, nachvollziehbaren Ergebnissen und CI/CD-Qualitätsprüfungen."
8. `docs/STATUS.md` with actual confidence and remaining limitations, and a final MTU requirements-to-evidence checklist with links to real files/tests.

## 12. Definition of done and review checklist

- [ ] App builds and runs from documented procedure; real PostgreSQL persistence and migrations; no secrets.
- [ ] End-to-end golden path works with demo data, protected API and invalid operation blocking; traceability, history and role checks.
- [ ] 3D asset selection truly reflects backend data and has accessible list fallback; model/license and limitations documented; no fake or functional military asset.
- [ ] Original Titanium Precision + Aerospace Studio design, polished at desktop and mobile; no generic dark dashboard; no dead controls, broken links, unreadable content or visual overflow.
- [ ] User can view/create/inspect/filter/edit/review appropriate records, not only navigate demos.
- [ ] Software QA reports come from real runs or clearly marked synthetic records; tests cover critical paths and failure cases; no coverage/CI mythology.
- [ ] CI workflow configuration is meaningful and reproducible; separate verified local from hosted execution. Failures gate releases.
- [ ] Technical docs, project/risk/reviews, review evidence and trace matrix are useful; startup/export verified.
- [ ] Screenshots reflect actual rendered app, video/demo described honestly, no false certification or employer affiliation.
- [ ] Scope gaps and unverified deployment/tooling noted; no publication until Alexander approves.

**Begin immediately with Phase 0 and Phase 1.** At the first stable checkpoint, stop. The goal is to deliver a genuinely exceptional, verifiable project with strong visual craftsmanship and professional software engineering, while conserving the owner's remaining usage. The next session can resume using `docs/STATUS.md`, `docs/PLAN.md`, `CLAUDE.md` and this specification rather than reading a huge historical conversation.
