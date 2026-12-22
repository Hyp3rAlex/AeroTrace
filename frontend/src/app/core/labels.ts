import {
  Command,
  ComponentStatus,
  DecisionStatus,
  DueType,
  LifecycleStatus,
  EdgeType,
  EvidenceCheck,
  EvidenceStatus,
  FindingStatus,
  NodeType,
  RequirementCategory,
  ReviewOutcome,
  RiskLevel,
  RiskStatus,
  Role,
  RunSource,
  RunStatus,
  Severity,
  StageName,
  StageStatus,
  TestCategory,
  TestStatus,
  TimelineType,
  WorkPackageStatus,
} from './models';

export type Tone = 'bad' | 'warn' | 'info' | 'idle' | 'ok';
export interface StatusView {
  label: string;
  tone: Tone;
}

export const COMPONENT_STATUS: Record<ComponentStatus, { label: string; tone: Tone }> = {
  FINDING_OPEN: { label: 'Finding open', tone: 'bad' },
  DEVIATION: { label: 'Deviation without finding', tone: 'warn' },
  IN_VERIFICATION: { label: 'In verification', tone: 'info' },
  INSPECTION_DUE: { label: 'Inspection due', tone: 'idle' },
  CONFORMING: { label: 'Conforming', tone: 'ok' },
};
export const FINDING_STATUS: Record<FindingStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Open', tone: 'bad' },
  IN_PROGRESS: { label: 'In progress', tone: 'warn' },
  AWAITING_VERIFICATION: { label: 'Awaiting verification', tone: 'info' },
  RESOLVED: { label: 'Resolved', tone: 'ok' },
};
/** `PENDING` stands for a review without an outcome. */
export const REVIEW_STATE: Record<ReviewOutcome | 'PENDING', StatusView> = {
  PENDING: { label: 'Waiting for review', tone: 'info' },
  APPROVED: { label: 'Approved', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
};
export const SEVERITY: Record<Severity, string> = { MINOR: 'Minor', MAJOR: 'Major', CRITICAL: 'Critical' };
export const ROLE: Record<Role, string> = { ENGINEER: 'Engineer', REVIEWER: 'Reviewer', ADMIN: 'Administrator' };
export const COMMAND: Record<Command, { label: string; note: string | null }> = {
  START: { label: 'Start work', note: null },
  SUBMIT: { label: 'Submit for verification', note: 'What was done, and why is the evidence sufficient?' },
  APPROVE: { label: 'Approve and resolve', note: 'What did you check?' },
  REJECT: { label: 'Reject', note: 'What is missing or wrong?' },
  REOPEN: { label: 'Reopen', note: 'Why does this finding need more work?' },
};

export const RUN_STATUS: Record<RunStatus, StatusView> = {
  PASSED: { label: 'Passed', tone: 'ok' },
  FAILED: { label: 'Failed', tone: 'bad' },
  INCOMPLETE: { label: 'Incomplete', tone: 'warn' },
};
export const STAGE_STATUS: Record<StageStatus, StatusView> = {
  PASSED: { label: 'Passed', tone: 'ok' },
  FAILED: { label: 'Failed', tone: 'bad' },
  SKIPPED: { label: 'Skipped', tone: 'idle' },
  NOT_RUN: { label: 'Not run', tone: 'idle' },
};
export const TEST_STATUS: Record<TestStatus, StatusView> = {
  PASSED: { label: 'Passed', tone: 'ok' },
  FAILED: { label: 'Failed', tone: 'bad' },
  ERROR: { label: 'Error', tone: 'bad' },
  SKIPPED: { label: 'Skipped', tone: 'idle' },
};
export const STAGE: Record<StageName, string> = {
  BUILD: 'Build',
  UNIT_TESTS: 'Unit tests',
  INTEGRATION_TESTS: 'Integration tests',
  FRONTEND_TESTS: 'Frontend tests',
  QUALITY_GATE: 'Coverage gate',
  CONTAINER_BUILD: 'Container build',
  E2E_TESTS: 'End-to-end tests',
  RELEASE: 'Release',
};
export const CATEGORY: Record<TestCategory, string> = {
  BACKEND_UNIT: 'Backend unit',
  BACKEND_INTEGRATION: 'Backend integration',
  FRONTEND: 'Frontend',
  E2E: 'End to end',
};
export const RUN_SOURCE: Record<RunSource, string> = { LOCAL: 'Local run', GITHUB_ACTIONS: 'GitHub Actions' };

export const EVIDENCE_STATUS: Record<EvidenceStatus, StatusView> = {
  FAILED: { label: 'Failed', tone: 'bad' },
  STALE: { label: 'Outdated', tone: 'warn' },
  NOT_RUN: { label: 'Not run', tone: 'idle' },
  UNVERIFIED: { label: 'No check defined', tone: 'warn' },
  PASSED: { label: 'Passed', tone: 'ok' },
  NOT_APPLICABLE: { label: 'Not applicable', tone: 'idle' },
};
export const EVIDENCE_CHECK: Record<EvidenceCheck, StatusView> = {
  PASSED: { label: 'Passed', tone: 'ok' },
  FAILED: { label: 'Failed', tone: 'bad' },
  STALE: { label: 'Outdated', tone: 'warn' },
  MISSING: { label: 'No result', tone: 'idle' },
};
export const REQUIREMENT_CATEGORY: Record<RequirementCategory, string> = { ASSET: 'Asset', PROCESS: 'Process', SOFTWARE: 'Software' };
export const NODE_TYPE: Record<NodeType, string> = {
  COMPONENT: 'Component',
  REQUIREMENT: 'Requirement',
  INSPECTION: 'Inspection',
  TEST: 'Software test',
  FINDING: 'Finding',
};
/** Reads as a sentence from source to target, and backwards. */
export const EDGE_TYPE: Record<EdgeType, { forward: string; backward: string }> = {
  HAS_REQUIREMENT: { forward: 'has requirement', backward: 'applies to' },
  CHECKED_BY: { forward: 'is checked by', backward: 'checks' },
  RAISED: { forward: 'led to', backward: 'was raised from' },
  EVIDENCED_BY: { forward: 'was submitted with', backward: 'is evidence for' },
  REFINES: { forward: 'refines', backward: 'is refined by' },
  DEPENDS_ON: { forward: 'depends on', backward: 'is needed by' },
};
export const TIMELINE_TYPE: Record<TimelineType, string> = {
  INSPECTION: 'Inspection',
  FINDING: 'Finding',
  ACTION: 'Corrective action',
  REVIEW: 'Review',
  TEST_RUN: 'Software test run',
  IMPORT: 'Evidence import',
  PLANNING: 'Planning record',
  OTHER: 'Other change',
};

export const WORK_PACKAGE_STATUS: Record<WorkPackageStatus, StatusView> = {
  PLANNED: { label: 'Planned', tone: 'idle' },
  ACTIVE: { label: 'Active', tone: 'info' },
  DONE: { label: 'Done', tone: 'ok' },
  CANCELLED: { label: 'Cancelled', tone: 'idle' },
};
export const RISK_STATUS: Record<RiskStatus, StatusView> = {
  OPEN: { label: 'Open', tone: 'warn' },
  MITIGATED: { label: 'Mitigated', tone: 'ok' },
  ACCEPTED: { label: 'Accepted', tone: 'info' },
  CLOSED: { label: 'Closed', tone: 'idle' },
};
export const RISK_LEVEL: Record<RiskLevel, string> = { LOW: 'low', MEDIUM: 'medium', HIGH: 'high' };
export const LIKELIHOOD = ['Very unlikely', 'Unlikely', 'Possible', 'Likely', 'Very likely'];
export const IMPACT = ['Negligible', 'Minor', 'Noticeable', 'Serious', 'Severe'];
export const DECISION_STATUS: Record<DecisionStatus, StatusView> = {
  PROPOSED: { label: 'Proposed', tone: 'info' },
  ACCEPTED: { label: 'Accepted', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
  SUPERSEDED: { label: 'Replaced', tone: 'idle' },
};
export const DUE_TYPE: Record<DueType, string> = {
  FINDING: 'Finding',
  ACTION: 'Corrective action',
  WORK_PACKAGE: 'Work package',
  RISK: 'Open risk',
};

export const LIFECYCLE: Record<LifecycleStatus, string> = {
  IN_ASSEMBLY: 'In assembly',
  ACTIVE: 'Active',
  IN_STORAGE: 'In storage',
  RETIRED: 'Retired',
};

/** 850 ms, 12.3 s, 2 min 5 s */
export function duration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

/** Rounded down, so that 99.96 % is never shown as 100 %. */
export function percent(part: number, whole: number): string {
  return whole ? `${(Math.floor((part / whole) * 1000) / 10).toFixed(1)} %` : 'unknown';
}

/** A recorded ratio such as a gate minimum, exactly as recorded: 0.8 is 80 %, 0.655 is 65.5 %. */
export function ratioText(ratio: number): string {
  const tenths = Math.round(ratio * 1000);
  return `${tenths % 10 ? (tenths / 10).toFixed(1) : tenths / 10} %`;
}

/** Local calendar date as yyyy-mm-dd, the format of date inputs and of the API. */
export function isoDate(daysFromToday = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
