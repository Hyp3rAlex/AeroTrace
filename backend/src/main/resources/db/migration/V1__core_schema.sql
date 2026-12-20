-- AeroTrace core schema. All timestamps are UTC (timestamptz). Human-readable refs come from sequences.

CREATE TABLE app_user (
    id            uuid PRIMARY KEY,
    version       bigint       NOT NULL DEFAULT 0,
    username      varchar(40)  NOT NULL UNIQUE,
    display_name  varchar(80)  NOT NULL,
    role          varchar(20)  NOT NULL CHECK (role IN ('ENGINEER', 'REVIEWER', 'ADMIN')),
    password_hash varchar(100),            -- NULL means the account cannot sign in
    enabled       boolean      NOT NULL DEFAULT true
);

CREATE TABLE asset (
    id               uuid PRIMARY KEY,
    version          bigint       NOT NULL DEFAULT 0,
    ref              varchar(20)  NOT NULL UNIQUE,
    name             varchar(120) NOT NULL,
    asset_type       varchar(60)  NOT NULL,
    serial_number    varchar(60)  NOT NULL UNIQUE,
    description      varchar(1000) NOT NULL,
    location         varchar(120) NOT NULL,
    lifecycle_status varchar(20)  NOT NULL CHECK (lifecycle_status IN ('IN_ASSEMBLY', 'ACTIVE', 'IN_STORAGE', 'RETIRED')),
    model_key        varchar(60),          -- NULL means no 3D model is registered
    created_at       timestamptz  NOT NULL,
    updated_at       timestamptz  NOT NULL
);

CREATE TABLE asset_component (
    id          uuid PRIMARY KEY,
    version     bigint       NOT NULL DEFAULT 0,
    asset_id    uuid         NOT NULL REFERENCES asset (id),
    parent_id   uuid         REFERENCES asset_component (id),
    ref         varchar(20)  NOT NULL UNIQUE,
    mesh_key    varchar(60)  NOT NULL,     -- stable identifier of the named 3D mesh
    name        varchar(120) NOT NULL,
    description varchar(500) NOT NULL,
    sort_index  integer      NOT NULL,
    UNIQUE (asset_id, mesh_key)
);

CREATE TABLE requirement (
    id                  uuid PRIMARY KEY,
    version             bigint        NOT NULL DEFAULT 0,
    ref                 varchar(20)   NOT NULL UNIQUE,
    title               varchar(160)  NOT NULL,
    description         varchar(1000) NOT NULL,
    category            varchar(20)   NOT NULL CHECK (category IN ('ASSET', 'PROCESS', 'SOFTWARE')),
    acceptance_criteria varchar(500)  NOT NULL,
    unit                varchar(20),
    min_value           numeric(12, 4),
    max_value           numeric(12, 4),
    status              varchar(20)   NOT NULL CHECK (status IN ('DRAFT', 'APPROVED', 'SUPERSEDED')),
    CHECK (min_value IS NULL OR max_value IS NULL OR min_value <= max_value),
    -- a requirement is quantitative (has a unit and at least one limit) or qualitative (has neither)
    CHECK ((unit IS NULL) = (min_value IS NULL AND max_value IS NULL))
);

CREATE TABLE component_requirement (
    component_id   uuid NOT NULL REFERENCES asset_component (id),
    requirement_id uuid NOT NULL REFERENCES requirement (id),
    PRIMARY KEY (component_id, requirement_id)
);
CREATE INDEX idx_component_requirement_req ON component_requirement (requirement_id);

CREATE TABLE inspection (
    id             uuid PRIMARY KEY,
    version        bigint        NOT NULL DEFAULT 0,
    ref            varchar(20)   NOT NULL UNIQUE,
    component_id   uuid          NOT NULL,
    requirement_id uuid          NOT NULL,
    inspector_id   uuid          NOT NULL REFERENCES app_user (id),
    performed_on   date          NOT NULL,
    observation    varchar(2000) NOT NULL,
    measured_value numeric(12, 4),
    outcome        varchar(10)   NOT NULL CHECK (outcome IN ('PASS', 'FAIL')),
    created_at     timestamptz   NOT NULL,
    -- only requirements that apply to the component can be inspected
    FOREIGN KEY (component_id, requirement_id) REFERENCES component_requirement (component_id, requirement_id)
);
CREATE INDEX idx_inspection_component ON inspection (component_id, requirement_id, created_at DESC);

CREATE TABLE finding (
    id            uuid PRIMARY KEY,
    version       bigint        NOT NULL DEFAULT 0,
    ref           varchar(20)   NOT NULL UNIQUE,
    inspection_id uuid          NOT NULL REFERENCES inspection (id),
    title         varchar(160)  NOT NULL,
    description   varchar(2000) NOT NULL,
    severity      varchar(10)   NOT NULL CHECK (severity IN ('MINOR', 'MAJOR', 'CRITICAL')),
    status        varchar(25)   NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'AWAITING_VERIFICATION', 'RESOLVED')),
    owner_id      uuid          NOT NULL REFERENCES app_user (id),
    created_by_id uuid          NOT NULL REFERENCES app_user (id),
    due_date      date          NOT NULL,
    created_at    timestamptz   NOT NULL,
    updated_at    timestamptz   NOT NULL,
    resolved_at   timestamptz,
    CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL))
);
CREATE INDEX idx_finding_inspection ON finding (inspection_id);
CREATE INDEX idx_finding_status_due ON finding (status, due_date);

CREATE TABLE corrective_action (
    id              uuid PRIMARY KEY,
    version         bigint        NOT NULL DEFAULT 0,
    ref             varchar(20)   NOT NULL UNIQUE,
    finding_id      uuid          NOT NULL REFERENCES finding (id),
    description     varchar(1000) NOT NULL,
    mandatory       boolean       NOT NULL,
    status          varchar(15)   NOT NULL CHECK (status IN ('OPEN', 'DONE')),
    owner_id        uuid          NOT NULL REFERENCES app_user (id),
    due_date        date          NOT NULL,
    completion_note varchar(1000),
    created_at      timestamptz   NOT NULL,
    completed_at    timestamptz,
    CHECK ((status = 'DONE') = (completed_at IS NOT NULL)),
    CHECK (status <> 'DONE' OR completion_note IS NOT NULL)
);
CREATE INDEX idx_action_finding ON corrective_action (finding_id);

CREATE TABLE technical_review (
    id                     uuid PRIMARY KEY,
    version                bigint        NOT NULL DEFAULT 0,
    ref                    varchar(20)   NOT NULL UNIQUE,
    finding_id             uuid          NOT NULL REFERENCES finding (id),
    evidence_inspection_id uuid          NOT NULL REFERENCES inspection (id),
    submitted_by_id        uuid          NOT NULL REFERENCES app_user (id),
    submitted_at           timestamptz   NOT NULL,
    submission_note        varchar(1000) NOT NULL,
    reviewer_id            uuid          REFERENCES app_user (id),
    outcome                varchar(10)   CHECK (outcome IN ('APPROVED', 'REJECTED')),
    comment                varchar(1000),
    decided_at             timestamptz,
    CHECK ((outcome IS NULL) = (reviewer_id IS NULL) AND (outcome IS NULL) = (decided_at IS NULL)),
    CHECK (outcome IS NULL OR comment IS NOT NULL),
    CHECK (reviewer_id IS NULL OR reviewer_id <> submitted_by_id)  -- four-eyes principle
);
CREATE INDEX idx_review_finding ON technical_review (finding_id);
-- at most one undecided review per finding
CREATE UNIQUE INDEX uq_review_pending ON technical_review (finding_id) WHERE outcome IS NULL;

CREATE TABLE audit_event (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at timestamptz  NOT NULL,
    actor       varchar(80)  NOT NULL,
    action      varchar(40)  NOT NULL,
    entity_type varchar(30)  NOT NULL,
    entity_ref  varchar(20)  NOT NULL,
    finding_ref varchar(20),
    summary     varchar(500) NOT NULL,
    source      varchar(10)  NOT NULL CHECK (source IN ('APP', 'SEED'))
);
CREATE INDEX idx_audit_finding ON audit_event (finding_ref, id);
CREATE INDEX idx_audit_entity ON audit_event (entity_ref, id);

-- Append-only guard. It stops accidental edits through the application; a database owner can still remove it.
CREATE FUNCTION audit_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_event is append-only';
END;
$$;
CREATE TRIGGER trg_audit_append_only BEFORE UPDATE OR DELETE ON audit_event
    FOR EACH ROW EXECUTE FUNCTION audit_event_append_only();
CREATE TRIGGER trg_audit_no_truncate BEFORE TRUNCATE ON audit_event
    FOR EACH STATEMENT EXECUTE FUNCTION audit_event_append_only();

CREATE SEQUENCE inspection_ref_seq START 1001;
CREATE SEQUENCE finding_ref_seq START 1001;
CREATE SEQUENCE action_ref_seq START 1001;
CREATE SEQUENCE review_ref_seq START 1001;
