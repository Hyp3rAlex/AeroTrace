import { Command, ComponentStatus, FindingStatus, Role, Severity } from './models';

export type Tone = 'bad' | 'warn' | 'info' | 'idle' | 'ok';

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
export const SEVERITY: Record<Severity, string> = { MINOR: 'Minor', MAJOR: 'Major', CRITICAL: 'Critical' };
export const ROLE: Record<Role, string> = { ENGINEER: 'Engineer', REVIEWER: 'Reviewer', ADMIN: 'Administrator' };
export const COMMAND: Record<Command, { label: string; note: string | null }> = {
  START: { label: 'Start work', note: null },
  SUBMIT: { label: 'Submit for verification', note: 'What was done, and why is the evidence sufficient?' },
  APPROVE: { label: 'Approve and resolve', note: 'What did you check?' },
  REJECT: { label: 'Reject', note: 'What is missing or wrong?' },
  REOPEN: { label: 'Reopen', note: 'Why does this finding need more work?' },
};

/** Local calendar date as yyyy-mm-dd, the format of date inputs and of the API. */
export function isoDate(daysFromToday = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
