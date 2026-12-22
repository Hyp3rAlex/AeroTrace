import { ComponentStatus, ComponentSummary } from '../core/models';
import { componentTally } from './workspace';

const parts = (...statuses: ComponentStatus[]) => statuses.map((status, i) => ({ ref: `CMP-${i}`, status }) as ComponentSummary);

describe('component tally', () => {
  it('counts conforming parts against all parts and names the rest', () => {
    const t = componentTally(parts('CONFORMING', 'FINDING_OPEN', 'CONFORMING', 'INSPECTION_DUE'));
    expect(t.text).toBe('2 of 4 components conforming, 2 need attention.');
    expect(t.segments).toEqual([
      { tone: 'bad', share: 0.25 },
      { tone: 'idle', share: 0.25 },
      { tone: 'ok', share: 0.5 },
    ]);
  });

  it('handles one part, all conforming and none', () => {
    expect(componentTally(parts('FINDING_OPEN')).text).toBe('0 of 1 component conforming, 1 needs attention.');
    expect(componentTally(parts('CONFORMING', 'CONFORMING')).text).toBe('2 of 2 components conforming.');
    expect(componentTally([])).toEqual({ text: 'No components recorded.', segments: [] });
  });
});
