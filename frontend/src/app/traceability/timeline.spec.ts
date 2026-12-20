import { TimelineEvent } from '../core/models';
import { groupByDay, localDay } from './timeline';

const event = (id: string, at: Date) => ({ id, at: at.toISOString() }) as TimelineEvent;

describe('timeline', () => {
  it('groups by the local calendar day and keeps the order', () => {
    const days = groupByDay([
      event('c', new Date(2026, 4, 2, 0, 5)),
      event('b', new Date(2026, 4, 1, 23, 55)),
      event('a', new Date(2026, 4, 1, 8, 0)),
    ]);
    expect(days.map((d) => d.events.map((e) => e.id))).toEqual([['c'], ['b', 'a']]);
  });

  it('turns date filters into local day limits and ignores anything else', () => {
    expect(localDay('2026-05-01', 0)).toBe(new Date(2026, 4, 1).toISOString());
    expect(localDay('2026-05-31', 1)).toBe(new Date(2026, 5, 1).toISOString());
    expect(localDay('tomorrow', 0)).toBeUndefined();
    expect(localDay(undefined, 0)).toBeUndefined();
  });
});
