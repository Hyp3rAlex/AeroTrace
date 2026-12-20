import { AssetSummary } from '../core/models';
import { mostUrgent } from './first-asset';

const asset = (ref: string, activeFindings: number, overdueFindings: number, hasModel = false) =>
  ({ ref, activeFindings, overdueFindings, hasModel }) as AssetSummary;

describe('asset to open first', () => {
  it('prefers overdue work, then open findings, then a 3D model', () => {
    expect(mostUrgent([asset('A', 5, 0), asset('B', 1, 1)])?.ref).toBe('B');
    expect(mostUrgent([asset('A', 1, 0), asset('B', 2, 0)])?.ref).toBe('B');
    expect(mostUrgent([asset('A', 0, 0), asset('B', 0, 0, true)])?.ref).toBe('B');
    expect(mostUrgent([asset('B', 0, 0), asset('A', 0, 0)])?.ref).toBe('A');
  });
  it('has no answer for an empty registry', () => expect(mostUrgent([])).toBeUndefined());
});
