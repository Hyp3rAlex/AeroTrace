/**
 * Every figure the presentation page shows, with where it comes from. The page calls no API, so these are copied from
 * recorded evidence and seed data, and each one names its source. Update them only from a new verified record.
 */

/** Hosted run on the commit tagged v0.3.0, from its evidence file (GitHub Actions run 50845738752). */
export const RELEASE_RUN = {
  release: 'v0.3.0',
  commit: 'b541194',
  run: '50845738752',
  runUrl: 'https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50845738752',
  executedAt: '2026-12-21T16:36:20Z',
  tests: [
    { label: 'Backend unit', passed: 54 },
    { label: 'Backend integration', passed: 45 },
    { label: 'Frontend', passed: 49 },
    { label: 'End to end', passed: 29 },
  ],
  failed: 0,
  coverage: [
    { label: 'Backend lines', covered: 1528, total: 1571, gate: 0.8 },
    { label: 'Backend branches', covered: 513, total: 585, gate: 0.65 },
  ],
  stages: ['Build', 'Unit tests', 'Integration tests', 'Frontend tests', 'Coverage gate', 'Container build', 'End-to-end tests'],
} as const;

/**
 * The controlled regression experiment of draft pull request 19, closed without merging; main never held the defect.
 * Figures from the two imported runs, as the Verification Center shows them.
 */
export const EXPERIMENT = {
  pullRequest: 19,
  defect: 'The upper inspection limit was made exclusive.',
  failed: {
    commit: 'b2ebe41',
    run: '50836859330',
    runUrl: 'https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50836859330',
    tests: 99,
    failures: 1,
    test: 'InspectionOutcomeTest#limitsAreInclusiveOnBothSides',
    message: 'expected PASS, got FAIL at exactly 1.80 mm',
    /** as the evidence file records them: skipped by the pipeline, or with no result at all */
    skipped: ['Integration tests', 'Coverage gate'],
    notRun: ['Container build', 'End-to-end tests'],
  },
  fixed: {
    commit: '9950ddc',
    run: '50837362132',
    runUrl: 'https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50837362132',
    tests: 166,
    failures: 0,
  },
} as const;

/** One chain from the synthetic demo data (backend/src/main/resources/db/demo). */
export const SEED_CHAIN = {
  asset: { ref: 'AT-0042', name: 'Turbofan display assembly' },
  component: { ref: 'CMP-0002', name: 'Fan rotor', meshKey: 'fan-rotor' },
  requirement: { ref: 'REQ-0101', title: 'Fan tip clearance', min: 1.2, max: 1.8, unit: 'mm' },
  inspection: { ref: 'INS-0002', measured: 1.94, outcome: 'Fail', note: 'Feeler gauge at position 4, repeated twice.' },
  finding: { ref: 'QA-0001', title: 'Fan tip clearance above limit', severity: 'Major' },
  action: { ref: 'CA-0001', text: 'Adjust fan case shims at gauge position 4 and document the shim set.' },
} as const;
