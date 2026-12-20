-- Links between requirements, and between software requirements and automated tests.

-- A documented reason replaces evidence: the requirement deliberately does not apply.
ALTER TABLE requirement ADD COLUMN not_applicable_reason varchar(300);

CREATE TABLE requirement_relation (
    source_id uuid         NOT NULL REFERENCES requirement (id),
    target_id uuid         NOT NULL REFERENCES requirement (id),
    type      varchar(12)  NOT NULL CHECK (type IN ('REFINES', 'DEPENDS_ON')),
    rationale varchar(300) NOT NULL,
    PRIMARY KEY (source_id, target_id, type),
    CHECK (source_id <> target_id)
);
CREATE INDEX idx_requirement_relation_target ON requirement_relation (target_id);

-- test_key is the stable identifier from imported reports (verification_test.test_key). It has no foreign key on purpose:
-- a test can be linked before its first run and stays linked when a later run no longer contains it, which is a gap to show.
CREATE TABLE requirement_test (
    requirement_id uuid         NOT NULL REFERENCES requirement (id),
    test_key       varchar(400) NOT NULL,
    rationale      varchar(300) NOT NULL,
    linked_by      varchar(80)  NOT NULL,
    linked_at      timestamptz  NOT NULL,
    PRIMARY KEY (requirement_id, test_key)
);
CREATE INDEX idx_requirement_test_key ON requirement_test (test_key);
CREATE INDEX idx_inspection_requirement ON inspection (requirement_id);
