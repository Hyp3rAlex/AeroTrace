-- A reviewer who rejects evidence can ask for a specific follow-up action. The link shows which review asked for it.
ALTER TABLE corrective_action ADD COLUMN requested_by_review_id uuid REFERENCES technical_review (id);
CREATE INDEX idx_action_review ON corrective_action (requested_by_review_id);
CREATE INDEX idx_review_submitted ON technical_review (submitted_at);
