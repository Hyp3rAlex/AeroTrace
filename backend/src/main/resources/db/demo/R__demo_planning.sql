-- Synthetic planning records around the demo findings. Not a real project or a real risk analysis.
-- Dates are relative to the day of seeding. Re-running is safe: existing rows are kept.

INSERT INTO work_package (id, ref, title, scope, deliverable, owner_id, due_date, status, created_at, updated_at)
SELECT m.id::uuid, m.ref, m.title, m.scope, m.deliverable, u.id, current_date + m.due, m.status, now() - make_interval(days => m.age), now() - make_interval(days => m.age)
FROM (VALUES
 ('80000000-0000-4000-8000-000000000001', 'WP-0001', 'Close open deviations on the display unit',
  'Findings QA-0001 and QA-0002 on asset AT-0042, from corrective action to independent review.',
  'Both findings resolved, with review packets printed for the stand.', 'engineer', 14, 'ACTIVE', 8),
 ('80000000-0000-4000-8000-000000000002', 'WP-0002', 'First inspection of the turbine rotor',
  'Bore diameter check against REQ-0108. The rotor has not been inspected yet.',
  'Recorded inspection with measured value.', 'engineer2', 21, 'PLANNED', 5),
 ('80000000-0000-4000-8000-000000000003', 'WP-0003', 'Nozzle surface rework',
  'Polish the nozzle surface and measure the roughness again.',
  'Finding QA-0003 resolved.', 'engineer', -40, 'DONE', 60)
) AS m (id, ref, title, scope, deliverable, owner, due, status, age)
JOIN app_user u ON u.username = m.owner
ON CONFLICT DO NOTHING;

INSERT INTO work_package_action (action_id, work_package_id)
SELECT a.id, w.id FROM (VALUES ('CA-0001', 'WP-0001'), ('CA-0002', 'WP-0001'), ('CA-0003', 'WP-0003')) AS m (action_ref, wp_ref)
JOIN corrective_action a ON a.ref = m.action_ref JOIN work_package w ON w.ref = m.wp_ref
ON CONFLICT DO NOTHING;

INSERT INTO risk (id, ref, title, description, likelihood, impact, mitigation, residual_likelihood, residual_impact, owner_id, due_date, status,
                  work_package_id, created_at, updated_at)
SELECT m.id::uuid, m.ref, m.title, m.description, m.likelihood, m.impact, m.mitigation, m.rl, m.ri, u.id, current_date + m.due, m.status, w.id,
       now() - make_interval(days => m.age), now() - make_interval(days => m.age)
FROM (VALUES
 ('81000000-0000-4000-8000-000000000001', 'RSK-0001', 'Shim adjustment moves the clearance at other positions',
  'The fan case shims act on the whole ring. Correcting gauge position 4 can push another position out of its limits.',
  3, 4, 'Measure all gauge positions after the adjustment and not only position 4.', NULL::int, NULL::int, 'engineer', 7, 'OPEN', 'WP-0001', 8),
 ('81000000-0000-4000-8000-000000000002', 'RSK-0002', 'Turbine rotor inspection needs a borrowed bore gauge',
  'The gauge for the 80 mm bore is shared with another bench. Without it the inspection date moves.',
  4, 2, 'Reserve the gauge for the planned week.', 2, 2, 'engineer2', 10, 'MITIGATED', 'WP-0002', 5),
 ('81000000-0000-4000-8000-000000000003', 'RSK-0003', 'Display unit is needed before the findings are closed',
  'The unit could be requested for a demonstration while QA-0001 is still open.',
  3, 5, 'Keep the open status visible at the stand and agree the date with the demo hall.', NULL, NULL, 'engineer', 12, 'OPEN', 'WP-0001', 6)
) AS m (id, ref, title, description, likelihood, impact, mitigation, rl, ri, owner, due, status, wp_ref, age)
JOIN app_user u ON u.username = m.owner JOIN work_package w ON w.ref = m.wp_ref
ON CONFLICT DO NOTHING;

INSERT INTO decision (id, ref, title, context, alternatives, outcome, rationale, status, proposed_by_id, decided_by_id, decided_at, decision_note,
                      work_package_id, requirement_id, review_id, created_at, updated_at)
SELECT m.id::uuid, m.ref, m.title, m.context, m.alternatives, m.outcome, m.rationale, m.status, p.id, d.id,
       CASE WHEN d.id IS NULL THEN NULL ELSE now() - make_interval(days => m.age - 1) END, m.note, w.id, q.id, v.id,
       now() - make_interval(days => m.age), now() - make_interval(days => m.age)
FROM (VALUES
 ('82000000-0000-4000-8000-000000000001', 'DEC-0001', 'Rework the nozzle instead of replacing it',
  'The measured roughness of the lower quadrant was 2.10 µm against a limit of 1.60 µm.',
  'Replace the nozzle. Accept the deviation for the display unit.',
  'Polish the lower quadrant and measure again.',
  'The deviation is local and polishing removes it without a new part.',
  'ACCEPTED', 'engineer', 'reviewer', 'Agreed, as long as the re-measurement is recorded as evidence.', 'WP-0003', 'REQ-0104', 'REV-0002', 58),
 ('82000000-0000-4000-8000-000000000002', 'DEC-0002', 'Measure the tip clearance at all gauge positions',
  'QA-0001 was found at position 4. RSK-0001 says that the correction can move the other positions.',
  'Measure only position 4 again. Measure positions 3 to 5.',
  'Measure all positions after the shim adjustment.',
  'It takes a few minutes more and covers the known side effect.',
  'PROPOSED', 'engineer', NULL, NULL, 'WP-0001', 'REQ-0101', NULL, 4)
) AS m (id, ref, title, context, alternatives, outcome, rationale, status, proposer, decider, note, wp_ref, req_ref, rev_ref, age)
JOIN app_user p ON p.username = m.proposer LEFT JOIN app_user d ON d.username = m.decider
LEFT JOIN work_package w ON w.ref = m.wp_ref LEFT JOIN requirement q ON q.ref = m.req_ref LEFT JOIN technical_review v ON v.ref = m.rev_ref
ON CONFLICT DO NOTHING;

-- History for the seeded planning records, marked SEED like the other demo history.
INSERT INTO audit_event (occurred_at, actor, action, entity_type, entity_ref, finding_ref, summary, source)
SELECT e.at, e.actor, e.action, e.type, e.ref, NULL, e.summary, 'SEED' FROM (
  SELECT w.created_at AS at, u.username AS actor, 'WORK_PACKAGE_CREATED' AS action, 'WORK_PACKAGE' AS type, w.ref AS ref, 'Work package created' AS summary
    FROM work_package w JOIN app_user u ON u.id = w.owner_id WHERE w.ref LIKE 'WP-0%'
  UNION ALL SELECT r.created_at, u.username, 'RISK_CREATED', 'RISK', r.ref, 'Risk recorded: score ' || r.score
    FROM risk r JOIN app_user u ON u.id = r.owner_id WHERE r.ref LIKE 'RSK-0%'
  UNION ALL SELECT d.created_at, u.username, 'DECISION_PROPOSED', 'DECISION', d.ref, 'Decision proposed'
    FROM decision d JOIN app_user u ON u.id = d.proposed_by_id WHERE d.ref LIKE 'DEC-0%'
  UNION ALL SELECT d.decided_at, u.username, 'DECISION_ACCEPTED', 'DECISION', d.ref, 'Decision accepted'
    FROM decision d JOIN app_user u ON u.id = d.decided_by_id WHERE d.ref = 'DEC-0001'
) e
WHERE NOT EXISTS (SELECT 1 FROM audit_event a WHERE a.entity_ref = e.ref AND a.source = 'SEED')
ORDER BY e.at;
