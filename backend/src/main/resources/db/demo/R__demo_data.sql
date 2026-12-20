-- Synthetic demonstration data. Nothing here describes a real aircraft, engine, supplier or person.
-- Dates are relative to the day of seeding. Re-running is safe: existing rows are kept.

INSERT INTO app_user (id, username, display_name, role) VALUES
 ('00000000-0000-4000-8000-000000000001', 'engineer', 'Demo Engineer One', 'ENGINEER'),
 ('00000000-0000-4000-8000-000000000002', 'engineer2', 'Demo Engineer Two', 'ENGINEER'),
 ('00000000-0000-4000-8000-000000000003', 'reviewer', 'Demo Reviewer', 'REVIEWER'),
 ('00000000-0000-4000-8000-000000000004', 'admin', 'Demo Administrator', 'ADMIN')
ON CONFLICT DO NOTHING;

INSERT INTO asset (id, ref, name, asset_type, serial_number, description, location, lifecycle_status, model_key, created_at, updated_at) VALUES
 ('10000000-0000-4000-8000-000000000042', 'AT-0042', 'Turbofan display assembly', 'Training and display unit', 'SYN-TDA-042',
  'Fictional, simplified turbofan-style assembly for demonstrating component-level inspection. Not a representation of a real engine.',
  'Demo hall A, stand 3', 'ACTIVE', 'turbofan-display', now() - interval '120 days', now() - interval '120 days'),
 ('10000000-0000-4000-8000-000000000043', 'AT-0043', 'Rotor balancing fixture', 'Test fixture', 'SYN-RBF-043',
  'Fictional bench fixture used to demonstrate inspection of tooling without a 3D model.',
  'Demo workshop, bay 1', 'ACTIVE', NULL, now() - interval '90 days', now() - interval '90 days'),
 ('10000000-0000-4000-8000-000000000044', 'AT-0044', 'Casing alignment stand', 'Assembly tooling', 'SYN-CAS-044',
  'Fictional alignment stand currently being assembled.',
  'Demo workshop, bay 2', 'IN_ASSEMBLY', NULL, now() - interval '30 days', now() - interval '30 days')
ON CONFLICT DO NOTHING;

INSERT INTO asset_component (id, asset_id, ref, mesh_key, name, description, sort_index) VALUES
 ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000042', 'CMP-0001', 'spinner', 'Spinner cone', 'Front aerodynamic cone with identification label.', 1),
 ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000042', 'CMP-0002', 'fan-rotor', 'Fan rotor', 'Bladed front rotor of the display unit.', 2),
 ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000042', 'CMP-0003', 'fan-case', 'Fan case', 'Cut-away outer ring around the fan rotor.', 3),
 ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000042', 'CMP-0004', 'compressor-drum', 'Compressor drum', 'Multi-stage drum with simplified blade rows.', 4),
 ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000042', 'CMP-0005', 'combustor-casing', 'Combustor casing', 'Cylindrical mid casing with fastener flange.', 5),
 ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000042', 'CMP-0006', 'turbine-rotor', 'Turbine rotor', 'Aft bladed rotor of the display unit.', 6),
 ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000042', 'CMP-0007', 'exhaust-nozzle', 'Exhaust nozzle', 'Aft nozzle with visible machined surface.', 7),
 ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000042', 'CMP-0008', 'main-shaft', 'Main shaft', 'Central shaft connecting the rotors.', 8),
 ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000043', 'CMP-0011', 'base-plate', 'Base plate', 'Ground reference plate.', 1),
 ('20000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000043', 'CMP-0012', 'bearing-block', 'Bearing block', 'Adjustable rotor support.', 2),
 ('20000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000044', 'CMP-0021', 'guide-rail', 'Guide rail', 'Linear guide for casing positioning.', 1)
ON CONFLICT DO NOTHING;

INSERT INTO requirement (id, ref, title, description, category, acceptance_criteria, unit, min_value, max_value, status) VALUES
 ('30000000-0000-4000-8000-000000000101', 'REQ-0101', 'Fan tip clearance', 'Clearance between fan blade tip and fan case, measured at the gauge position.', 'ASSET', 'Between 1.20 mm and 1.80 mm', 'mm', 1.20, 1.80, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000102', 'REQ-0102', 'Fan case roundness', 'Roundness deviation of the fan case bore.', 'ASSET', 'At most 0.080 mm', 'mm', NULL, 0.080, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000103', 'REQ-0103', 'Shaft run-out', 'Total indicated run-out at the centre bearing seat.', 'ASSET', 'At most 0.050 mm', 'mm', NULL, 0.050, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000104', 'REQ-0104', 'Nozzle surface roughness', 'Surface roughness Ra on the outer nozzle surface.', 'ASSET', 'At most 1.60 µm Ra', 'µm', NULL, 1.60, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000105', 'REQ-0105', 'Flange fasteners complete', 'All flange fasteners are present and carry a witness mark.', 'ASSET', 'Every fastener present and marked', NULL, NULL, NULL, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000106', 'REQ-0106', 'Identification label legible', 'The identification label is attached and readable without tools.', 'PROCESS', 'Label attached, all characters readable', NULL, NULL, NULL, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000107', 'REQ-0107', 'Drum flange flatness', 'Flatness of the forward drum flange.', 'ASSET', 'At most 0.100 mm', 'mm', NULL, 0.100, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000108', 'REQ-0108', 'Turbine disc bore diameter', 'Bore diameter measured at three positions, mean value recorded.', 'ASSET', 'Between 79.980 mm and 80.020 mm', 'mm', 79.980, 80.020, 'APPROVED'),
 ('30000000-0000-4000-8000-000000000109', 'REQ-0109', 'Reference surface flatness', 'Flatness of the fixture reference surface.', 'ASSET', 'At most 0.020 mm', 'mm', NULL, 0.020, 'APPROVED')
ON CONFLICT DO NOTHING;

INSERT INTO component_requirement (component_id, requirement_id)
SELECT c.id, r.id FROM (VALUES
 ('CMP-0001', 'REQ-0106'), ('CMP-0002', 'REQ-0101'), ('CMP-0003', 'REQ-0102'), ('CMP-0003', 'REQ-0105'),
 ('CMP-0004', 'REQ-0107'), ('CMP-0005', 'REQ-0105'), ('CMP-0006', 'REQ-0108'), ('CMP-0007', 'REQ-0104'),
 ('CMP-0008', 'REQ-0103'), ('CMP-0011', 'REQ-0109'), ('CMP-0012', 'REQ-0106'), ('CMP-0021', 'REQ-0106')
) AS m (component_ref, requirement_ref)
JOIN asset_component c ON c.ref = m.component_ref JOIN requirement r ON r.ref = m.requirement_ref
ON CONFLICT DO NOTHING;

INSERT INTO inspection (id, ref, component_id, requirement_id, inspector_id, performed_on, observation, measured_value, outcome, created_at)
SELECT m.id::uuid, m.ref, c.id, r.id, u.id, current_date - m.age, m.observation, m.measured, m.outcome, now() - make_interval(days => m.age)
FROM (VALUES
 ('40000000-0000-4000-8000-000000000001', 'INS-0001', 'CMP-0001', 'REQ-0106', 'engineer',  40, 'Label attached and readable from one metre.', NULL::numeric, 'PASS'),
 ('40000000-0000-4000-8000-000000000002', 'INS-0002', 'CMP-0002', 'REQ-0101', 'engineer',  12, 'Feeler gauge at position 4. Clearance above the upper limit; repeated twice with the same result.', 1.94, 'FAIL'),
 ('40000000-0000-4000-8000-000000000003', 'INS-0003', 'CMP-0003', 'REQ-0102', 'engineer2', 38, 'Bore scanned at 24 points.', 0.052, 'PASS'),
 ('40000000-0000-4000-8000-000000000004', 'INS-0004', 'CMP-0003', 'REQ-0105', 'engineer2', 38, 'All 24 fasteners present and marked.', NULL, 'PASS'),
 ('40000000-0000-4000-8000-000000000005', 'INS-0005', 'CMP-0004', 'REQ-0107', 'engineer',  35, 'Flatness checked on surface plate.', 0.061, 'PASS'),
 ('40000000-0000-4000-8000-000000000006', 'INS-0006', 'CMP-0005', 'REQ-0105', 'engineer2', 20, 'Two fasteners without witness mark at positions 7 and 8.', NULL, 'FAIL'),
 ('40000000-0000-4000-8000-000000000007', 'INS-0007', 'CMP-0005', 'REQ-0105', 'engineer2',  3, 'Both fasteners replaced, all witness marks present.', NULL, 'PASS'),
 ('40000000-0000-4000-8000-000000000008', 'INS-0008', 'CMP-0007', 'REQ-0104', 'engineer',  60, 'Roughness above limit on lower quadrant.', 2.10, 'FAIL'),
 ('40000000-0000-4000-8000-000000000009', 'INS-0009', 'CMP-0007', 'REQ-0104', 'engineer',  48, 'Re-measured after polishing, three traces averaged.', 1.22, 'PASS'),
 ('40000000-0000-4000-8000-000000000010', 'INS-0010', 'CMP-0008', 'REQ-0103', 'engineer2', 30, 'Dial gauge at centre bearing seat.', 0.031, 'PASS'),
 ('40000000-0000-4000-8000-000000000011', 'INS-0011', 'CMP-0011', 'REQ-0109', 'engineer2', 25, 'Reference surface checked on granite table.', 0.012, 'PASS')
) AS m (id, ref, component_ref, requirement_ref, username, age, observation, measured, outcome)
JOIN asset_component c ON c.ref = m.component_ref JOIN requirement r ON r.ref = m.requirement_ref JOIN app_user u ON u.username = m.username
ON CONFLICT DO NOTHING;

INSERT INTO finding (id, ref, inspection_id, title, description, severity, status, owner_id, created_by_id, due_date, created_at, updated_at, resolved_at)
SELECT m.id::uuid, m.ref, i.id, m.title, m.description, m.severity, m.status, o.id, o.id, current_date + m.due_in,
       i.created_at + interval '1 hour', i.created_at + interval '1 hour', CASE WHEN m.status = 'RESOLVED' THEN now() - interval '47 days' END
FROM (VALUES
 ('50000000-0000-4000-8000-000000000001', 'QA-0001', 'INS-0002', 'Fan tip clearance above limit', 'Measured 1.94 mm against an upper limit of 1.80 mm at gauge position 4.', 'MAJOR', 'IN_PROGRESS', 'engineer', 9),
 ('50000000-0000-4000-8000-000000000002', 'QA-0002', 'INS-0006', 'Missing witness marks on casing flange', 'Fasteners 7 and 8 carry no witness mark.', 'MINOR', 'AWAITING_VERIFICATION', 'engineer2', 4),
 ('50000000-0000-4000-8000-000000000003', 'QA-0003', 'INS-0008', 'Nozzle roughness above limit', 'Measured 2.10 µm Ra against a limit of 1.60 µm on the lower quadrant.', 'MINOR', 'RESOLVED', 'engineer', -45)
) AS m (id, ref, inspection_ref, title, description, severity, status, username, due_in)
JOIN inspection i ON i.ref = m.inspection_ref JOIN app_user o ON o.username = m.username
ON CONFLICT DO NOTHING;

INSERT INTO corrective_action (id, ref, finding_id, description, mandatory, status, owner_id, due_date, completion_note, created_at, completed_at)
SELECT m.id::uuid, m.ref, f.id, m.description, m.mandatory, m.status, f.owner_id, f.due_date, m.note, f.created_at + interval '2 hours',
       CASE WHEN m.status = 'DONE' THEN f.created_at + interval '9 days' END
FROM (VALUES
 ('60000000-0000-4000-8000-000000000001', 'CA-0001', 'QA-0001', 'Adjust fan case shims at gauge position 4 and document the shim set.', true, 'OPEN', NULL),
 ('60000000-0000-4000-8000-000000000002', 'CA-0002', 'QA-0002', 'Replace fasteners 7 and 8 and apply witness marks.', true, 'DONE', 'Both fasteners replaced and marked.'),
 ('60000000-0000-4000-8000-000000000003', 'CA-0003', 'QA-0003', 'Polish lower nozzle quadrant and re-measure.', true, 'DONE', 'Polished in two passes.')
) AS m (id, ref, finding_ref, description, mandatory, status, note)
JOIN finding f ON f.ref = m.finding_ref
ON CONFLICT DO NOTHING;

INSERT INTO technical_review (id, ref, finding_id, evidence_inspection_id, submitted_by_id, submitted_at, submission_note, reviewer_id, outcome, comment, decided_at)
SELECT m.id::uuid, m.ref, f.id, e.id, f.owner_id, e.created_at + interval '1 hour', m.note, u.id, m.outcome, m.comment,
       CASE WHEN m.outcome IS NOT NULL THEN e.created_at + interval '1 day' END
FROM (VALUES
 ('70000000-0000-4000-8000-000000000001', 'REV-0001', 'QA-0002', 'INS-0007', 'Fasteners replaced, re-inspection passed.', NULL, NULL, NULL),
 ('70000000-0000-4000-8000-000000000002', 'REV-0002', 'QA-0003', 'INS-0009', 'Surface polished, re-measurement within limit.', 'reviewer', 'APPROVED', 'Re-measurement of 1.22 µm is within the limit. Evidence complete.')
) AS m (id, ref, finding_ref, evidence_ref, note, reviewer, outcome, comment)
JOIN finding f ON f.ref = m.finding_ref JOIN inspection e ON e.ref = m.evidence_ref LEFT JOIN app_user u ON u.username = m.reviewer
ON CONFLICT DO NOTHING;

-- History for the seeded records, marked SEED so it is never confused with events recorded by the application.
INSERT INTO audit_event (occurred_at, actor, action, entity_type, entity_ref, finding_ref, summary, source)
SELECT * FROM (
  SELECT i.created_at AS at, u.username AS actor, 'INSPECTION_RECORDED' AS action, 'INSPECTION' AS type, i.ref AS ref, f.ref AS finding_ref, 'Inspection ' || i.ref || ' recorded: ' || i.outcome AS summary, 'SEED' AS source
    FROM inspection i JOIN app_user u ON u.id = i.inspector_id LEFT JOIN finding f ON f.inspection_id = i.id
  UNION ALL SELECT f.created_at, u.username, 'FINDING_RAISED', 'FINDING', f.ref, f.ref, 'Finding raised from ' || i.ref || ' with severity ' || f.severity, 'SEED'
    FROM finding f JOIN app_user u ON u.id = f.created_by_id JOIN inspection i ON i.id = f.inspection_id
  UNION ALL SELECT a.created_at, u.username, 'ACTION_ADDED', 'ACTION', a.ref, f.ref, 'Corrective action ' || a.ref || ' added', 'SEED'
    FROM corrective_action a JOIN finding f ON f.id = a.finding_id JOIN app_user u ON u.id = a.owner_id
  UNION ALL SELECT a.completed_at, u.username, 'ACTION_COMPLETED', 'ACTION', a.ref, f.ref, 'Corrective action ' || a.ref || ' completed', 'SEED'
    FROM corrective_action a JOIN finding f ON f.id = a.finding_id JOIN app_user u ON u.id = a.owner_id WHERE a.completed_at IS NOT NULL
  UNION ALL SELECT r.submitted_at, u.username, 'FINDING_SUBMIT', 'FINDING', f.ref, f.ref, 'Submitted for verification as ' || r.ref, 'SEED'
    FROM technical_review r JOIN finding f ON f.id = r.finding_id JOIN app_user u ON u.id = r.submitted_by_id
  UNION ALL SELECT r.decided_at, u.username, 'FINDING_APPROVE', 'FINDING', f.ref, f.ref, 'Review ' || r.ref || ' approved', 'SEED'
    FROM technical_review r JOIN finding f ON f.id = r.finding_id JOIN app_user u ON u.id = r.reviewer_id WHERE r.outcome = 'APPROVED'
) e
WHERE NOT EXISTS (SELECT 1 FROM audit_event)
ORDER BY at;
