/** Types of the AeroTrace API. They mirror the records in backend `QualityViews.java`. */
export type Role = 'ENGINEER' | 'REVIEWER' | 'ADMIN';
export type ComponentStatus = 'FINDING_OPEN' | 'IN_VERIFICATION' | 'DEVIATION' | 'INSPECTION_DUE' | 'CONFORMING';
export type FindingStatus = 'OPEN' | 'IN_PROGRESS' | 'AWAITING_VERIFICATION' | 'RESOLVED';
export type Severity = 'MINOR' | 'MAJOR' | 'CRITICAL';
export type Outcome = 'PASS' | 'FAIL';
export type Command = 'START' | 'SUBMIT' | 'APPROVE' | 'REJECT' | 'REOPEN';

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}
export interface User {
  username: string;
  displayName: string;
  role: Role;
}
export interface NamedRef {
  ref: string;
  name: string;
}

export interface AssetSummary extends NamedRef {
  assetType: string;
  serialNumber: string;
  lifecycleStatus: string;
  hasModel: boolean;
  components: number;
  activeFindings: number;
  overdueFindings: number;
}
export interface ComponentSummary extends NamedRef {
  meshKey: string;
  status: ComponentStatus;
  activeFindings: number;
}
export interface AssetDetail extends NamedRef {
  assetType: string;
  serialNumber: string;
  description: string;
  location: string;
  lifecycleStatus: string;
  modelKey: string | null;
  components: ComponentSummary[];
}
export interface Requirement {
  ref: string;
  title: string;
  description: string;
  category: string;
  acceptanceCriteria: string;
  unit: string | null;
  minValue: number | null;
  maxValue: number | null;
  status: string;
}
export interface Inspection {
  ref: string;
  requirementRef: string;
  performedOn: string;
  observation: string;
  measuredValue: number | null;
  unit: string | null;
  outcome: Outcome;
  inspector: User;
  recordedAt: string;
}
export interface RequirementCheck {
  requirement: Requirement;
  inspections: Inspection[];
}
export interface FindingSummary {
  ref: string;
  title: string;
  severity: Severity;
  status: FindingStatus;
  asset: NamedRef;
  component: NamedRef & { meshKey: string };
  owner: User;
  dueDate: string;
  overdue: boolean;
  updatedAt: string;
}
export interface ComponentDetail extends NamedRef {
  meshKey: string;
  description: string;
  asset: NamedRef;
  status: ComponentStatus;
  requirements: RequirementCheck[];
  findings: FindingSummary[];
}
export interface Action {
  ref: string;
  description: string;
  mandatory: boolean;
  status: 'OPEN' | 'DONE';
  owner: User;
  dueDate: string;
  completionNote: string | null;
  completedAt: string | null;
}
export interface Review {
  ref: string;
  evidence: Inspection;
  submittedBy: User;
  submittedAt: string;
  submissionNote: string;
  reviewer: User | null;
  outcome: 'APPROVED' | 'REJECTED' | null;
  comment: string | null;
  decidedAt: string | null;
}
export interface CommandOption {
  command: Command;
  allowed: boolean;
  reason: string | null;
}
export interface AuditEvent {
  id: number;
  occurredAt: string;
  actor: string;
  action: string;
  entityType: string;
  entityRef: string;
  findingRef: string | null;
  summary: string;
  source: 'APP' | 'SEED';
}
export interface FindingDetail extends FindingSummary {
  version: number;
  description: string;
  requirement: Requirement;
  inspection: Inspection;
  createdBy: User;
  createdAt: string;
  resolvedAt: string | null;
  editable: boolean;
  actions: Action[];
  reviews: Review[];
  evidenceCandidates: Inspection[];
  commands: CommandOption[];
  history: AuditEvent[];
}

export interface InspectionInput {
  componentRef: string;
  requirementRef: string;
  performedOn: string;
  observation: string;
  measuredValue: number | null;
  outcome: Outcome | null;
}
export interface FindingInput {
  title: string;
  description: string;
  severity: Severity;
  owner: string;
  dueDate: string;
}
export interface ActionInput {
  description: string;
  mandatory: boolean;
  owner: string;
  dueDate: string;
}
export interface TransitionInput {
  command: Command;
  version: number;
  note: string | null;
  evidenceInspectionRef: string | null;
}

export type RunStatus = 'PASSED' | 'FAILED' | 'INCOMPLETE';
export type RunSource = 'LOCAL' | 'GITHUB_ACTIONS';
export type StageName =
  'BUILD' | 'UNIT_TESTS' | 'INTEGRATION_TESTS' | 'FRONTEND_TESTS' | 'QUALITY_GATE' | 'CONTAINER_BUILD' | 'E2E_TESTS' | 'RELEASE';
export type StageStatus = 'PASSED' | 'FAILED' | 'SKIPPED' | 'NOT_RUN';
export type TestCategory = 'BACKEND_UNIT' | 'BACKEND_INTEGRATION' | 'FRONTEND' | 'E2E';
export type TestStatus = 'PASSED' | 'FAILED' | 'ERROR' | 'SKIPPED';

export interface TestCounts {
  total: number;
  passed: number;
  failed: number;
  errors: number;
  skipped: number;
}
export interface Coverage {
  scope: 'BACKEND' | 'FRONTEND';
  metric: 'LINE' | 'BRANCH';
  covered: number;
  total: number;
}
export interface RunSummary {
  ref: string;
  status: RunStatus;
  source: RunSource;
  environment: string;
  commitSha: string;
  branch: string;
  workingTreeClean: boolean;
  executedAt: string;
  ciRunUrl: string | null;
  counts: TestCounts;
  coverage: Coverage[];
  /** null: the running application does not know its own commit */
  matchesRunningApp: boolean | null;
}
export interface Stage {
  stage: StageName;
  status: StageStatus;
  durationMs: number | null;
  detail: string | null;
}
export interface Suite {
  id: string;
  category: TestCategory;
  name: string;
  durationMs: number;
  reportName: string;
  reportSha256: string;
  counts: TestCounts;
}
export interface RunDetail {
  run: RunSummary;
  importedAt: string;
  importedBy: string;
  stages: Stage[];
  suites: Suite[];
}
export interface TestResult {
  key: string;
  name: string;
  status: TestStatus;
  durationMs: number;
  message: string | null;
  suiteId: string;
  suite: string;
  category: TestCategory;
}
export interface TestChange {
  key: string;
  name: string;
  category: TestCategory;
  before: TestStatus | null;
  after: TestStatus | null;
}
export interface RunComparison {
  baseRef: string;
  ref: string;
  changes: TestChange[];
  notCompared: TestCategory[];
  baseCoverage: Coverage[];
  coverage: Coverage[];
}
