import { DueItem, PlanningOverview } from '../core/models';
import { dueTarget, statements } from './overview';
import { levelOf } from './risk-matrix';

const NOW = Date.parse('2026-03-10T12:00:00Z');
const overview = (counts: Partial<PlanningOverview['counts']>): PlanningOverview => ({
  counts: {
    findings: 3,
    findingsActive: 1,
    findingsOverdue: 0,
    reviewsPending: 0,
    oldestPendingReview: null,
    actions: 4,
    actionsOpen: 2,
    actionsOverdue: 1,
    workPackages: 0,
    workPackagesOpen: 0,
    workPackagesOverdue: 0,
    risks: 0,
    risksActive: 0,
    risksHigh: 0,
    decisions: 1,
    decisionsProposed: 1,
    ...counts,
  },
  requirements: { applicable: 9, gaps: 2 },
  due: [],
  dueTotal: 0,
  dueWithinDays: 14,
  riskMatrix: [],
});

describe('statements', () => {
  it('names the total and marks only what is overdue', () => {
    const list = statements(overview({}), NOW);
    expect(list[0]).toMatchObject({ text: '1 of 3 findings is not resolved', note: null, late: false, path: '/findings' });
    expect(list[1]).toMatchObject({ text: '2 of 4 corrective actions are open', note: '1 overdue', late: true });
    expect(list[3].text).toBe('2 of the 9 requirements that apply lack passing evidence');
  });
  it('says how long the oldest review waits', () => {
    const list = statements(overview({ reviewsPending: 2, oldestPendingReview: '2026-03-07T08:00:00Z' }), NOW);
    expect(list[2]).toMatchObject({ text: '2 reviews wait for a decision', note: 'The oldest: waiting for 3 days' });
  });
});

describe('dueTarget', () => {
  it('opens the finding for a corrective action and the register entry for planning records', () => {
    const item = (type: DueItem['type'], parent: string | null): DueItem => ({
      type,
      ref: 'X-1',
      title: '',
      parent,
      owner: '',
      dueDate: '2026-03-10',
      overdue: false,
    });
    expect(dueTarget(item('ACTION', 'QA-0001')).path).toEqual(['/findings', 'QA-0001']);
    expect(dueTarget(item('RISK', null))).toEqual({ path: ['/planning/risks'], params: { ref: 'X-1' } });
  });
});

describe('levelOf', () => {
  it('uses the same limits as the server', () => {
    expect([levelOf(1, 5), levelOf(2, 3), levelOf(3, 4), levelOf(3, 5)]).toEqual(['LOW', 'MEDIUM', 'MEDIUM', 'HIGH']);
  });
});
