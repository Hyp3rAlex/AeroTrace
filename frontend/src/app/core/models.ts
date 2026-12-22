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

export type LifecycleStatus = 'IN_ASSEMBLY' | 'ACTIVE' | 'IN_STORAGE' | 'RETIRED';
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
  version: number;
  assetType: string;
  serialNumber: string;
  description: string;
  location: string;
  lifecycleStatus: LifecycleStatus;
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
  /** review that asked for this action when it rejected the evidence */
  requestedByReview: string | null;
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
export type ReviewOutcome = NonNullable<Review['outcome']>;
export interface ReviewSummary {
  ref: string;
  /** null while the review waits for a decision */
  outcome: ReviewOutcome | null;
  finding: FindingSummary;
  requirementRef: string;
  submittedBy: User;
  submittedAt: string;
  reviewer: User | null;
  decidedAt: string | null;
}
export interface ReviewDetail {
  review: ReviewSummary;
  finding: FindingDetail;
}
/** One finding with its whole chain, read for a printed record. */
export interface Packet {
  generatedAt: string;
  generatedBy: User;
  applicationVersion: string | null;
  finding: FindingDetail;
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
  followUp?: { description: string; owner: string; dueDate: string } | null;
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
  /** the gate's ratio recorded with the run; null when the run recorded none */
  minimum?: number | null;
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

export type HitType = 'ASSET' | 'COMPONENT' | 'REQUIREMENT' | 'FINDING' | 'TEST_RUN' | 'WORK_PACKAGE' | 'RISK' | 'DECISION';
export interface Hit {
  type: HitType;
  ref: string;
  title: string;
  parent: string | null;
}

export type RequirementCategory = 'ASSET' | 'PROCESS' | 'SOFTWARE';
export type EvidenceStatus = 'FAILED' | 'STALE' | 'NOT_RUN' | 'UNVERIFIED' | 'PASSED' | 'NOT_APPLICABLE';
export type EvidenceCheck = 'PASSED' | 'FAILED' | 'STALE' | 'MISSING';

export interface Evidence {
  type: 'INSPECTION' | 'TEST';
  /** component reference or stable test identifier */
  target: string;
  label: string;
  check: EvidenceCheck;
  recordRef: string | null;
  at: string | null;
  version: string | null;
  assetRef: string | null;
  rationale: string | null;
  note: string | null;
}
export interface RequirementRow {
  ref: string;
  title: string;
  description: string;
  category: RequirementCategory;
  acceptanceCriteria: string;
  status: EvidenceStatus;
  notApplicableReason: string | null;
  evidence: Evidence[];
}
export interface TraceMatrix {
  items: RequirementRow[];
  counts: Record<EvidenceStatus, number>;
  referenceVersion: string | null;
  referenceIsRunningApp: boolean;
}
export interface Relation {
  source: string;
  target: string;
  type: 'REFINES' | 'DEPENDS_ON';
  rationale: string;
}
export interface RequirementDetail {
  requirement: RequirementRow;
  relations: Relation[];
  findings: { ref: string; title: string; status: FindingStatus; componentRef: string }[];
}
export type NodeType = 'COMPONENT' | 'REQUIREMENT' | 'INSPECTION' | 'TEST' | 'FINDING';
export type EdgeType = 'HAS_REQUIREMENT' | 'CHECKED_BY' | 'RAISED' | 'EVIDENCED_BY' | 'REFINES' | 'DEPENDS_ON';
export interface TraceNode {
  id: string;
  type: NodeType;
  label: string;
  state: string | null;
  parent: string | null;
  componentRef: string | null;
}
export interface TraceEdge {
  source: string;
  target: string;
  type: EdgeType;
}
export interface TraceGraph {
  nodes: TraceNode[];
  edges: TraceEdge[];
}
export type TimelineType = 'INSPECTION' | 'FINDING' | 'ACTION' | 'REVIEW' | 'TEST_RUN' | 'IMPORT' | 'PLANNING' | 'OTHER';
export interface TimelineEvent {
  id: string;
  at: string;
  type: TimelineType;
  actor: string | null;
  actorName: string | null;
  summary: string;
  recordRef: string;
  findingRef: string | null;
  componentRef: string | null;
  assetRef: string | null;
  seeded: boolean;
}

export type WorkPackageStatus = 'PLANNED' | 'ACTIVE' | 'DONE' | 'CANCELLED';
export type RiskStatus = 'OPEN' | 'MITIGATED' | 'ACCEPTED' | 'CLOSED';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type DecisionStatus = 'PROPOSED' | 'ACCEPTED' | 'REJECTED' | 'SUPERSEDED';
export type Person = Pick<User, 'username' | 'displayName'>;
export interface RecordLink {
  ref: string;
  title: string;
}
export interface WorkPackage {
  ref: string;
  version: number;
  title: string;
  scope: string;
  deliverable: string;
  owner: Person;
  dueDate: string;
  overdue: boolean;
  status: WorkPackageStatus;
  actions: number;
  actionsDone: number;
  risks: number;
  updatedAt: string;
}
export interface LinkedAction {
  ref: string;
  description: string;
  status: 'OPEN' | 'DONE';
  dueDate: string;
  findingRef: string;
}
export interface Risk {
  ref: string;
  version: number;
  title: string;
  description: string;
  likelihood: number;
  impact: number;
  /** likelihood times impact, computed by the server */
  score: number;
  level: RiskLevel;
  mitigation: string;
  residualLikelihood: number | null;
  residualImpact: number | null;
  residualScore: number | null;
  residualLevel: RiskLevel | null;
  owner: Person;
  dueDate: string;
  overdue: boolean;
  status: RiskStatus;
  workPackage: RecordLink | null;
  updatedAt: string;
}
export interface Decision {
  ref: string;
  version: number;
  title: string;
  context: string;
  alternatives: string;
  outcome: string;
  rationale: string;
  status: DecisionStatus;
  proposedBy: Person;
  decidedBy: Person | null;
  decidedAt: string | null;
  decisionNote: string | null;
  workPackage: RecordLink | null;
  requirement: RecordLink | null;
  review: RecordLink | null;
  supersedes: RecordLink | null;
  supersededBy: string | null;
  updatedAt: string;
}
export interface WorkPackageDetail {
  workPackage: WorkPackage;
  actions: LinkedAction[];
  risks: Risk[];
  decisions: Decision[];
  history: AuditEvent[];
}
export type DueType = 'FINDING' | 'ACTION' | 'WORK_PACKAGE' | 'RISK';
export interface DueItem {
  type: DueType;
  ref: string;
  title: string;
  parent: string | null;
  owner: string;
  dueDate: string;
  overdue: boolean;
}
export interface PlanningCounts {
  findings: number;
  findingsActive: number;
  findingsOverdue: number;
  reviewsPending: number;
  oldestPendingReview: string | null;
  actions: number;
  actionsOpen: number;
  actionsOverdue: number;
  workPackages: number;
  workPackagesOpen: number;
  workPackagesOverdue: number;
  risks: number;
  risksActive: number;
  risksHigh: number;
  decisions: number;
  decisionsProposed: number;
}
export interface RiskCell {
  likelihood: number;
  impact: number;
  count: number;
}
export interface PlanningOverview {
  counts: PlanningCounts;
  requirements: { applicable: number; gaps: number };
  due: DueItem[];
  dueTotal: number;
  dueWithinDays: number;
  riskMatrix: RiskCell[];
}
