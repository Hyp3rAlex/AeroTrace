-- Software verification evidence imported from real test runs. It is kept apart from inspections of physical components:
-- nothing here influences the status of an asset. No rows are seeded, an empty table means nothing was imported.

CREATE TABLE verification_run (
    id                 uuid PRIMARY KEY,
    ref                varchar(20)  NOT NULL UNIQUE,
    source             varchar(20)  NOT NULL CHECK (source IN ('LOCAL', 'GITHUB_ACTIONS')),
    environment        varchar(200) NOT NULL,
    commit_sha         char(40)     NOT NULL CHECK (commit_sha ~ '^[0-9a-f]{40}$'),
    branch             varchar(200) NOT NULL,
    working_tree_clean boolean      NOT NULL,
    executed_at        timestamptz  NOT NULL,
    ci_run_id          varchar(40),
    ci_run_url         varchar(300),
    fingerprint        char(64)     NOT NULL UNIQUE,   -- same reports, commit and stages give the same value
    status             varchar(12)  NOT NULL CHECK (status IN ('PASSED', 'FAILED', 'INCOMPLETE')),
    imported_at        timestamptz  NOT NULL,          -- when it entered AeroTrace, not when the tests ran
    imported_by_id     uuid         NOT NULL REFERENCES app_user (id),
    CHECK (source <> 'GITHUB_ACTIONS' OR ci_run_id IS NOT NULL)
);
CREATE INDEX idx_verification_run_time ON verification_run (executed_at DESC);
CREATE UNIQUE INDEX uq_verification_run_ci ON verification_run (ci_run_id) WHERE ci_run_id IS NOT NULL;

CREATE TABLE verification_stage (
    run_id      uuid         NOT NULL REFERENCES verification_run (id),
    stage       varchar(20)  NOT NULL CHECK (stage IN ('BUILD', 'UNIT_TESTS', 'INTEGRATION_TESTS', 'FRONTEND_TESTS',
                                                       'QUALITY_GATE', 'CONTAINER_BUILD', 'E2E_TESTS', 'RELEASE')),
    position    integer      NOT NULL,
    status      varchar(10)  NOT NULL CHECK (status IN ('PASSED', 'FAILED', 'SKIPPED', 'NOT_RUN')),
    duration_ms bigint       CHECK (duration_ms >= 0),
    detail      varchar(300),
    PRIMARY KEY (run_id, stage)
);

CREATE TABLE verification_suite (
    id            uuid PRIMARY KEY,
    run_id        uuid         NOT NULL REFERENCES verification_run (id),
    position      integer      NOT NULL,
    category      varchar(20)  NOT NULL CHECK (category IN ('BACKEND_UNIT', 'BACKEND_INTEGRATION', 'FRONTEND', 'E2E')),
    name          varchar(300) NOT NULL,
    duration_ms   bigint       NOT NULL CHECK (duration_ms >= 0),
    report_name   varchar(200) NOT NULL,
    report_sha256 char(64)     NOT NULL CHECK (report_sha256 ~ '^[0-9a-f]{64}$'),
    UNIQUE (run_id, position)
);

CREATE TABLE verification_test (
    id          uuid PRIMARY KEY,
    suite_id    uuid         NOT NULL REFERENCES verification_suite (id),
    position    integer      NOT NULL,
    test_key    varchar(400) NOT NULL,   -- stable across runs, requirements refer to it
    name        varchar(400) NOT NULL,
    status      varchar(10)  NOT NULL CHECK (status IN ('PASSED', 'FAILED', 'ERROR', 'SKIPPED')),
    duration_ms bigint       NOT NULL CHECK (duration_ms >= 0),
    message     varchar(2000),
    UNIQUE (suite_id, position)
);
CREATE INDEX idx_verification_test_key ON verification_test (test_key);

CREATE TABLE verification_coverage (
    run_id  uuid        NOT NULL REFERENCES verification_run (id),
    scope   varchar(20) NOT NULL CHECK (scope IN ('BACKEND', 'FRONTEND')),
    metric  varchar(10) NOT NULL CHECK (metric IN ('LINE', 'BRANCH')),
    covered integer     NOT NULL CHECK (covered >= 0),
    total   integer     NOT NULL CHECK (total > 0 AND covered <= total),
    PRIMARY KEY (run_id, scope, metric)
);

CREATE SEQUENCE verification_run_ref_seq START 1001;
