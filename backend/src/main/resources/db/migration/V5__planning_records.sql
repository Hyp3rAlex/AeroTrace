-- Work packages, risks and decisions around the engineering records.

CREATE TABLE work_package (
    id           uuid PRIMARY KEY,
    version      bigint        NOT NULL DEFAULT 0,
    ref          varchar(20)   NOT NULL UNIQUE,
    title        varchar(160)  NOT NULL,
    scope        varchar(2000) NOT NULL,
    deliverable  varchar(1000) NOT NULL,
    owner_id     uuid          NOT NULL REFERENCES app_user (id),
    due_date     date          NOT NULL,
    status       varchar(10)   NOT NULL CHECK (status IN ('PLANNED', 'ACTIVE', 'DONE', 'CANCELLED')),
    created_at   timestamptz   NOT NULL,
    updated_at   timestamptz   NOT NULL
);
CREATE INDEX idx_work_package_due ON work_package (status, due_date);

-- A corrective action belongs to at most one work package.
CREATE TABLE work_package_action (
    action_id       uuid PRIMARY KEY REFERENCES corrective_action (id),
    work_package_id uuid NOT NULL REFERENCES work_package (id)
);
CREATE INDEX idx_work_package_action ON work_package_action (work_package_id);

-- Score = likelihood times impact, both from 1 to 5. Computed here so that no client can store a different one.
CREATE TABLE risk (
    id                  uuid PRIMARY KEY,
    version             bigint        NOT NULL DEFAULT 0,
    ref                 varchar(20)   NOT NULL UNIQUE,
    title               varchar(160)  NOT NULL,
    description         varchar(2000) NOT NULL,
    likelihood          smallint      NOT NULL CHECK (likelihood BETWEEN 1 AND 5),
    impact              smallint      NOT NULL CHECK (impact BETWEEN 1 AND 5),
    score               smallint      GENERATED ALWAYS AS (likelihood * impact) STORED,
    mitigation          varchar(2000) NOT NULL,
    residual_likelihood smallint      CHECK (residual_likelihood BETWEEN 1 AND 5),
    residual_impact     smallint      CHECK (residual_impact BETWEEN 1 AND 5),
    residual_score      smallint      GENERATED ALWAYS AS (residual_likelihood * residual_impact) STORED,
    owner_id            uuid          NOT NULL REFERENCES app_user (id),
    due_date            date          NOT NULL,
    status              varchar(10)   NOT NULL CHECK (status IN ('OPEN', 'MITIGATED', 'ACCEPTED', 'CLOSED')),
    work_package_id     uuid          REFERENCES work_package (id),
    created_at          timestamptz   NOT NULL,
    updated_at          timestamptz   NOT NULL,
    CHECK ((residual_likelihood IS NULL) = (residual_impact IS NULL)),
    CHECK (status <> 'MITIGATED' OR residual_likelihood IS NOT NULL),
    CHECK (residual_likelihood * residual_impact <= likelihood * impact)
);
CREATE INDEX idx_risk_work_package ON risk (work_package_id);
CREATE INDEX idx_risk_status ON risk (status, score DESC);

CREATE TABLE decision (
    id              uuid PRIMARY KEY,
    version         bigint        NOT NULL DEFAULT 0,
    ref             varchar(20)   NOT NULL UNIQUE,
    title           varchar(160)  NOT NULL,
    context         varchar(2000) NOT NULL,
    alternatives    varchar(2000) NOT NULL,
    outcome         varchar(2000) NOT NULL,
    rationale       varchar(2000) NOT NULL,
    status          varchar(10)   NOT NULL CHECK (status IN ('PROPOSED', 'ACCEPTED', 'REJECTED', 'SUPERSEDED')),
    proposed_by_id  uuid          NOT NULL REFERENCES app_user (id),
    decided_by_id   uuid          REFERENCES app_user (id),
    decided_at      timestamptz,
    decision_note   varchar(1000),
    work_package_id uuid          REFERENCES work_package (id),
    requirement_id  uuid          REFERENCES requirement (id),
    review_id       uuid          REFERENCES technical_review (id),
    supersedes_id   uuid          REFERENCES decision (id),
    created_at      timestamptz   NOT NULL,
    updated_at      timestamptz   NOT NULL,
    CHECK ((status = 'PROPOSED') = (decided_by_id IS NULL)),
    CHECK ((decided_by_id IS NULL) = (decided_at IS NULL) AND (decided_by_id IS NULL) = (decision_note IS NULL)),
    CHECK (decided_by_id <> proposed_by_id),
    CHECK (supersedes_id <> id)
);
CREATE INDEX idx_decision_work_package ON decision (work_package_id);
-- a decision is replaced by at most one accepted decision
CREATE UNIQUE INDEX uq_decision_successor ON decision (supersedes_id) WHERE status IN ('ACCEPTED', 'SUPERSEDED');

CREATE SEQUENCE work_package_ref_seq START 1001;
CREATE SEQUENCE risk_ref_seq START 1001;
CREATE SEQUENCE decision_ref_seq START 1001;
