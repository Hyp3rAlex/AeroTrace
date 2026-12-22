-- The coverage gate's minimum as the evidence file records it, a ratio from 0 to 1, for example 0.800.
-- Runs imported before this column existed keep NULL: their gate was not recorded, and nothing is filled in afterwards.
ALTER TABLE verification_coverage
    ADD COLUMN minimum numeric(4, 3) CHECK (minimum BETWEEN 0 AND 1);
