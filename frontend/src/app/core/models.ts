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
