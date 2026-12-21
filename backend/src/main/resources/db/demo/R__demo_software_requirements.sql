-- Requirements on the AeroTrace software itself. They are real, and so are the linked test identifiers. REQ-0212 and REQ-0213
-- have no test on purpose: they describe checks that nobody has done yet. Relations of REQ-01xx belong to the synthetic asset.

INSERT INTO requirement (id, ref, title, description, category, acceptance_criteria, status, not_applicable_reason) VALUES
 ('30000000-0000-4000-8000-000000000201', 'REQ-0201', 'Inspection limits are evaluated correctly', 'Measured values are compared with inclusive limits, including one-sided limits.', 'SOFTWARE', 'Values at the limit pass, values beyond it fail', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000202', 'REQ-0202', 'Findings follow the documented lifecycle', 'Only the documented steps are possible, and each step checks its preconditions.', 'SOFTWARE', 'Every other step is refused with a reason', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000203', 'REQ-0203', 'Nobody reviews their own work', 'A finding is decided by a person who did not submit it.', 'SOFTWARE', 'The submitting person cannot approve or reject', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000204', 'REQ-0204', 'Component status is derived from records', 'The status of a component follows from its inspections and findings and is never entered by hand.', 'SOFTWARE', 'Status always matches the stored records', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000205', 'REQ-0205', 'Every change leaves an audit entry', 'A change and its audit entry are stored together, and entries cannot be edited through the application.', 'SOFTWARE', 'No change without entry, no edit or deletion', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000206', 'REQ-0206', 'Access depends on the role', 'Data needs a sign-in, and each write needs the right role and a request token.', 'SOFTWARE', 'Requests without permission are refused by the server', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000207', 'REQ-0207', 'Concurrent changes are not lost', 'If two people change the same record, the second one is told and nothing is overwritten.', 'SOFTWARE', 'Conflict message, first change stays', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000208', 'REQ-0208', 'Test evidence is imported truthfully', 'Contradictory, damaged or duplicate reports are refused or recognised, and missing reports never count as passed.', 'SOFTWARE', 'No run is shown better than its reports', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000209', 'REQ-0209', '3D view and list show the same selection', 'A part selected in the 3D view is selected in the list and the other way round.', 'SOFTWARE', 'Same record in both directions', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000210', 'REQ-0210', 'Work is possible without 3D graphics', 'All inspection data stays reachable when the browser cannot show 3D.', 'SOFTWARE', 'List and records work, the stage explains the reason', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000211', 'REQ-0211', 'Main screens are accessible', 'Main screens have no violations that an automatic check can find.', 'SOFTWARE', 'No finding in the automatic check (WCAG 2.2 A and AA rules of axe)', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000212', 'REQ-0212', 'Screens are usable with a screen reader', 'The inspection workflow can be completed with a screen reader.', 'SOFTWARE', 'Workflow completed by a tester with a screen reader', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000213', 'REQ-0213', '3D view is fluid on a graphics card', 'The 3D view keeps 30 frames per second on a reference computer.', 'SOFTWARE', 'Measured on documented hardware', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000214', 'REQ-0214', 'Operation without a network', 'The application can be used while the server is unreachable.', 'SOFTWARE', 'Not applicable', 'APPROVED', 'AeroTrace is a local demonstrator. Records are only valid when the server has stored them, so offline changes are excluded.'),
 ('30000000-0000-4000-8000-000000000215', 'REQ-0215', 'A review packet holds the stored record', 'The printed packet of a finding shows the same chain as the database, and stored text cannot add markup.', 'SOFTWARE', 'Content equals the record, markup appears as text, no account data beyond names', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000216', 'REQ-0216', 'A requested follow-up blocks the next submission', 'A rejection can ask for a corrective action. The finding cannot be submitted again before it is done.', 'SOFTWARE', 'Submission is refused with the reason', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000217', 'REQ-0217', 'Decisions need a second person and are not rewritten', 'The person who proposes a decision does not decide it. A decided record is replaced by a new one, never edited.', 'SOFTWARE', 'Own decisions and later edits are refused', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000218', 'REQ-0218', 'Planning figures come from the records', 'Risk scores, levels and the figures of the overview are calculated from stored records.', 'SOFTWARE', 'Figures equal the number of matching records', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000219', 'REQ-0219', 'Repeated failed sign-ins are slowed down', 'After repeated wrong passwords for one account from one address, further attempts are refused for a while, even with the right password.', 'SOFTWARE', 'Five failures in 15 minutes block that account at that address; others are not affected', 'APPROVED', NULL),
 ('30000000-0000-4000-8000-000000000220', 'REQ-0220', 'Asset details change only with the engineer role and an audit entry', 'Name, description, location and lifecycle of an asset can be edited. Identity fields cannot, and an asset with open findings cannot be retired.', 'SOFTWARE', 'Refused for other roles, outdated versions and open findings; each change is recorded', 'APPROVED', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO requirement_test (requirement_id, test_key, rationale, linked_by, linked_at)
SELECT r.id, m.test_key, m.rationale, 'seed', now() FROM (VALUES
 ('REQ-0201', 'backend:dev.aerotrace.quality.InspectionOutcomeTest#limitsAreInclusiveOnBothSides', 'Boundary values on both sides'),
 ('REQ-0201', 'backend:dev.aerotrace.quality.InspectionOutcomeTest#oneSidedLimitOnlyChecksThatSide', 'One-sided limits'),
 ('REQ-0201', 'backend:dev.aerotrace.quality.InspectionOutcomeTest#measuredRequirementRejectsMissingValueAndManualOutcome', 'A measured requirement needs a value'),
 ('REQ-0202', 'backend:dev.aerotrace.quality.FindingWorkflowTest#allowsExactlyTheDocumentedTransitions', 'All combinations of state and step'),
 ('REQ-0202', 'backend:dev.aerotrace.quality.FindingWorkflowTest#submissionNeedsAPassingReinspection', 'Evidence before submission'),
 ('REQ-0202', 'backend:dev.aerotrace.quality.FindingWorkflowTest#submissionIsBlockedByOpenMandatoryActions', 'Open mandatory actions'),
 ('REQ-0202', 'e2e:golden-path.spec.ts#a deviation goes from failed inspection to reviewed resolution and leaves a complete trace', 'Complete path in a browser'),
 ('REQ-0203', 'backend:dev.aerotrace.quality.FindingWorkflowTest#nobodyReviewsTheirOwnWork', 'Rule on the server'),
 ('REQ-0204', 'backend:dev.aerotrace.quality.ComponentStatusTest#conformsOnlyWhenEveryRequirementPassedLast', 'Conforming'),
 ('REQ-0204', 'backend:dev.aerotrace.quality.ComponentStatusTest#neverInspectedOrWithoutRequirementsIsNotReportedAsConforming', 'Missing inspections'),
 ('REQ-0204', 'backend:dev.aerotrace.quality.ComponentStatusTest#openFindingOutranksEverythingElse', 'Open finding'),
 ('REQ-0204', 'backend:dev.aerotrace.VerificationIT#softwareEvidenceDoesNotChangeAnyAssetStatus', 'Software tests have no influence'),
 ('REQ-0205', 'backend:dev.aerotrace.QualityWorkflowIT#databaseProtectsAuditTrailAndReferences', 'Database guard'),
 ('REQ-0205', 'backend:dev.aerotrace.QualityWorkflowIT#goldenPathFromFailedInspectionToVerifiedResolution', 'Entries for each step'),
 ('REQ-0206', 'backend:dev.aerotrace.SecurityIT#anonymousRequestsGetNoData', 'No sign-in'),
 ('REQ-0206', 'backend:dev.aerotrace.SecurityIT#writesNeedTheEngineerRoleAndACsrfToken', 'Wrong role or missing token'),
 ('REQ-0206', 'backend:dev.aerotrace.SecurityIT#auditLogIsOnlyForReviewersAndAdministrators', 'Audit log'),
 ('REQ-0206', 'e2e:workspace.spec.ts#roles limit what is offered and what is allowed', 'In the browser'),
 ('REQ-0207', 'backend:dev.aerotrace.QualityWorkflowIT#staleVersionIsAConflictAndNothingIsLost', 'Outdated version'),
 ('REQ-0208', 'backend:dev.aerotrace.verification.EvidenceRulesTest#refusesStagesThatContradictTheirReports', 'Contradictions'),
 ('REQ-0208', 'backend:dev.aerotrace.verification.EvidenceRulesTest#passesOnlyWhenEveryRequiredStagePassed', 'Missing stages'),
 ('REQ-0208', 'backend:dev.aerotrace.VerificationIT#importingTwiceChangesNothing', 'Repeated import'),
 ('REQ-0208', 'backend:dev.aerotrace.VerificationIT#contradictoryMalformedAndOversizedFilesAreRefusedAndLeaveNothingBehind', 'Damaged files'),
 ('REQ-0209', 'e2e:workspace.spec.ts#3D parts and the component list select the same record in both directions', 'Both directions'),
 ('REQ-0209', 'frontend:src/app/explorer/turbofan-model.spec.ts#buildTurbofan > names every mesh after its part so that picking finds the record', 'Mesh names'),
 ('REQ-0210', 'e2e:workspace.spec.ts#without WebGL the same inspection data stays reachable through the list', 'Browser without WebGL'),
 ('REQ-0210', 'frontend:src/app/explorer/asset-viewer.spec.ts#AssetViewer without WebGL > explains the problem and points to the list instead of showing an empty stage', 'Explanation'),
 ('REQ-0211', 'e2e:workspace.spec.ts#main screens have no automatically detectable accessibility violations', 'Automatic check'),
 ('REQ-0215', 'backend:dev.aerotrace.ReviewIT#packetHoldsTheStoredChainAndNoSecrets', 'Content of the packet'),
 ('REQ-0215', 'e2e:reviews.spec.ts#a reviewer finds the waiting review, rejects it with a follow-up, and the packet holds the stored record', 'Page and PDF in a browser'),
 ('REQ-0216', 'backend:dev.aerotrace.ReviewIT#rejectionCanRequestAFollowUpThatBlocksTheNextSubmission', 'Rule on the server'),
 ('REQ-0216', 'backend:dev.aerotrace.ReviewIT#followUpIsValidatedAndBelongsToARejection', 'Invalid follow-ups change nothing'),
 ('REQ-0217', 'backend:dev.aerotrace.PlanningIT#aDecisionNeedsASecondPersonAndIsReplacedNotEdited', 'Rule on the server'),
 ('REQ-0217', 'e2e:planning.spec.ts#a risk and a decision are planned, decided by a second person, and kept in the history', 'In the browser'),
 ('REQ-0218', 'backend:dev.aerotrace.PlanningIT#overviewCountsMatchTheRecords', 'Figures against the lists'),
 ('REQ-0218', 'backend:dev.aerotrace.planning.PlanningRulesTest#theRemainingRiskIsCompleteAndNeverHigher', 'Remaining risk'),
 ('REQ-0219', 'backend:dev.aerotrace.SecurityIT#repeatedFailedSignInsAreBlockedForThatAccountAndAddress', 'Through the real sign-in'),
 ('REQ-0219', 'backend:dev.aerotrace.identity.LoginThrottleTest#fifthFailureBlocksUntilTheFirstLeavesTheWindow', 'Time window'),
 ('REQ-0220', 'backend:dev.aerotrace.AssetIT#engineerEditsDescriptiveFieldsWithVersionAndAudit', 'Version and audit entry'),
 ('REQ-0220', 'backend:dev.aerotrace.AssetIT#assetWithActiveFindingsCannotBeRetired', 'Open findings'),
 ('REQ-0220', 'e2e:workspace.spec.ts#an engineer edits the details of an asset, and retiring one with open findings is refused', 'In the browser')
) AS m (requirement_ref, test_key, rationale) JOIN requirement r ON r.ref = m.requirement_ref
ON CONFLICT DO NOTHING;

INSERT INTO requirement_relation (source_id, target_id, type, rationale)
SELECT s.id, t.id, m.type, m.rationale FROM (VALUES
 ('REQ-0203', 'REQ-0202', 'REFINES', 'Independence is one condition of the decision step'),
 ('REQ-0207', 'REQ-0202', 'DEPENDS_ON', 'Steps are only reliable when outdated changes are refused'),
 ('REQ-0205', 'REQ-0202', 'DEPENDS_ON', 'Each step writes its entry'),
 ('REQ-0204', 'REQ-0201', 'DEPENDS_ON', 'Status uses the evaluated outcome'),
 ('REQ-0204', 'REQ-0202', 'DEPENDS_ON', 'Status uses open findings'),
 ('REQ-0202', 'REQ-0206', 'DEPENDS_ON', 'Steps depend on the role'),
 ('REQ-0210', 'REQ-0209', 'REFINES', 'The list is the fallback for the 3D selection'),
 ('REQ-0211', 'REQ-0210', 'DEPENDS_ON', 'The list carries the accessible path'),
 ('REQ-0212', 'REQ-0211', 'REFINES', 'Manual check beyond the automatic one'),
 ('REQ-0213', 'REQ-0209', 'REFINES', 'Speed of the same view'),
 ('REQ-0216', 'REQ-0202', 'REFINES', 'A follow-up is one more mandatory action'),
 ('REQ-0217', 'REQ-0206', 'DEPENDS_ON', 'The deciding person needs the reviewer role'),
 ('REQ-0219', 'REQ-0206', 'REFINES', 'Sign-in is the first access check'),
 ('REQ-0220', 'REQ-0205', 'DEPENDS_ON', 'Each change writes its entry'),
 ('REQ-0101', 'REQ-0102', 'DEPENDS_ON', 'Tip clearance is only meaningful with a round case'),
 ('REQ-0101', 'REQ-0103', 'DEPENDS_ON', 'Shaft run-out moves the blade tips'),
 ('REQ-0108', 'REQ-0103', 'DEPENDS_ON', 'The disc sits on the shaft')
) AS m (source_ref, target_ref, type, rationale) JOIN requirement s ON s.ref = m.source_ref JOIN requirement t ON t.ref = m.target_ref
ON CONFLICT DO NOTHING;
