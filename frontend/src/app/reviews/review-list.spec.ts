import { describe, expect, it } from 'vitest';
import { waitingText } from './review-list';

describe('waitingText', () => {
  const now = Date.parse('2026-03-10T12:00:00Z');
  it.each([
    ['2026-03-10T08:00:00Z', 'Waiting since today'],
    ['2026-03-09T11:00:00Z', 'Waiting for 1 day'],
    ['2026-03-04T12:00:00Z', 'Waiting for 6 days'],
  ])('says how long a review from %s waits', (at, text) => {
    expect(waitingText(at, now)).toBe(text);
  });
});
