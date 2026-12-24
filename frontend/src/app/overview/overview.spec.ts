import { relative } from './overview';

describe('relative', () => {
  const now = Date.parse('2026-03-10T12:00:00Z');
  it('names the nearby days in words and the others in days', () => {
    expect(relative('2026-03-10T08:00:00Z', now)).toBe('today');
    expect(relative('2026-03-11T12:00:00Z', now)).toBe('tomorrow');
    expect(relative('2026-03-09T12:00:00Z', now)).toBe('yesterday');
    expect(relative('2026-03-16T12:00:00Z', now)).toBe('in 6 days');
    expect(relative('2026-03-01T12:00:00Z', now)).toBe('9 days ago');
  });
});
