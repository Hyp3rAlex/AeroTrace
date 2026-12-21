# Architecture

```mermaid
flowchart LR
  B[Browser<br/>Angular 22, Three.js] -->|one origin, session cookie + CSRF| N[nginx :8088]
  N -->|/api| A[Spring Boot API :8081]
  A -->|JPA, Flyway| D[(PostgreSQL 17)]
```

The backend is one deployable with packages by feature. Java dependencies point in one direction only.
Dotted lines are read-only SQL on the tables of another package.

```mermaid
flowchart TD
  quality[quality: inspections, findings, actions, reviews, workspace] --> asset[asset: registry, components, requirements]
  quality --> audit
  quality --> identity[identity: accounts, sign-in, roles]
  audit --> identity
  verification[verification: imported test evidence] --> audit
  planning[planning: work packages, risks, decisions, overview] --> audit
  planning --> identity
  planning -. SQL .-> quality
  planning --> traceability
  traceability[traceability: matrix, graph, timeline, read only] -. SQL .-> quality
  traceability -. SQL .-> verification
  traceability -. SQL .-> planning
  asset --> common
  identity --> common
```

## Data model

```mermaid
erDiagram
  ASSET ||--o{ ASSET_COMPONENT : contains
  ASSET_COMPONENT }o--o{ REQUIREMENT : "must meet"
  ASSET_COMPONENT ||--o{ INSPECTION : "is inspected"
  REQUIREMENT ||--o{ INSPECTION : "is checked by"
  INSPECTION ||--o{ FINDING : "failure raises"
  FINDING ||--o{ CORRECTIVE_ACTION : "is corrected by"
  FINDING ||--o{ TECHNICAL_REVIEW : "is decided in"
  INSPECTION ||--o{ TECHNICAL_REVIEW : "is evidence for"
  FINDING ||--o{ AUDIT_EVENT : "is logged in"
  REQUIREMENT ||--o{ REQUIREMENT_RELATION : "refines or depends on"
  REQUIREMENT ||--o{ REQUIREMENT_TEST : "is checked by"
  WORK_PACKAGE |o--o{ CORRECTIVE_ACTION : "plans"
  WORK_PACKAGE |o--o{ RISK : "is affected by"
  WORK_PACKAGE |o--o{ DECISION : "is shaped by"
  DECISION |o--o| DECISION : "is replaced by"
  REQUIREMENT |o--o{ DECISION : "is concerned by"
  TECHNICAL_REVIEW |o--o{ DECISION : "leads to"
  TECHNICAL_REVIEW |o--o| CORRECTIVE_ACTION : "can request"
  VERIFICATION_RUN ||--o{ TEST_RESULT : contains
  REQUIREMENT_TEST }o..o{ TEST_RESULT : "same test key"
```

Inspections of synthetic assets and results of real software tests are separate records. They meet only in the requirement.

## Software evidence

```mermaid
flowchart LR
  R[JUnit and JaCoCo reports<br/>local run or GitHub Actions] --> C[collect_evidence.py] --> F[evidence.json<br/>commit, source, time]
  F -->|administrator imports| A[/api/verification/runs] --> D[(PostgreSQL)]
```
Nothing is imported automatically, and a run that was not executed is stored as not run (ADR 0005).

## Finding lifecycle

```mermaid
stateDiagram-v2
  [*] --> OPEN: engineer raises from a failed inspection
  OPEN --> IN_PROGRESS: START (engineer)
  IN_PROGRESS --> AWAITING_VERIFICATION: SUBMIT (engineer)
  AWAITING_VERIFICATION --> RESOLVED: APPROVE (reviewer)
  AWAITING_VERIFICATION --> IN_PROGRESS: REJECT (reviewer)
  RESOLVED --> IN_PROGRESS: REOPEN (reviewer)
```

The conditions for each step are in ADR 0004. A rejection can request a follow-up action (ADR 0007).

## Decision lifecycle

```mermaid
stateDiagram-v2
  [*] --> PROPOSED: engineer
  PROPOSED --> ACCEPTED: another person, reviewer
  PROPOSED --> REJECTED: another person, reviewer
  ACCEPTED --> SUPERSEDED: a later decision is accepted
```

| Role | Can do |
|---|---|
| Engineer | record inspections, raise and edit findings, add and complete actions, start work, submit, plan work packages and risks, propose decisions |
| Reviewer | approve, reject with a follow-up, reopen, decide proposals, read the audit log |
| Administrator | read records and the audit log |

Every signed-in account can read assets, findings and the API description at `/api/docs/ui`.
