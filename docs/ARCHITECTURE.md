# Architecture

```mermaid
flowchart LR
  B[Browser<br/>Angular 22, Three.js] -->|one origin, session cookie + CSRF| N[nginx :8088]
  N -->|/api| A[Spring Boot API :8081]
  A -->|JPA, Flyway| D[(PostgreSQL 17)]
```

The backend is one deployable with packages by feature. Dependencies point in one direction only:

```mermaid
flowchart TD
  quality[quality: inspections, findings, actions, reviews, workspace] --> asset[asset: registry, components, requirements]
  quality --> audit
  quality --> identity[identity: accounts, sign-in, roles]
  audit --> identity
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
```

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

The conditions for each step are in ADR 0004.

| Role | Can do |
|---|---|
| Engineer | record inspections, raise and edit findings, add and complete actions, start work, submit |
| Reviewer | approve, reject, reopen, read the audit log |
| Administrator | read records and the audit log |

Every signed-in account can read assets, findings and the API description at `/api/docs/ui`.
