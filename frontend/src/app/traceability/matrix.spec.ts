import { EvidenceStatus } from '../core/models';
import { matrixSummary } from './matrix';

const counts = (c: Partial<Record<EvidenceStatus, number>>): Record<EvidenceStatus, number> => ({
  FAILED: 0,
  STALE: 0,
  NOT_RUN: 0,
  UNVERIFIED: 0,
  PASSED: 0,
  NOT_APPLICABLE: 0,
  ...c,
});

describe('matrix summary', () => {
  it('names total and applicable requirements, so it matches the planning overview', () => {
    // the owner's screenshot: 1 failed, 2 not run, 2 no check, 23 passed, 1 not applicable
    expect(matrixSummary(counts({ FAILED: 1, NOT_RUN: 2, UNVERIFIED: 2, PASSED: 23, NOT_APPLICABLE: 1 }), false)).toBe(
      '29 requirements, 28 apply. Passing evidence is missing for 5 of 28.',
    );
  });
  it('says when search or category narrowed the figures', () => {
    expect(matrixSummary(counts({ PASSED: 1 }), true)).toBe('1 requirement matches, 1 applies. Passing evidence is missing for 0 of 1.');
    expect(matrixSummary(counts({}), true)).toBe('0 requirements match.');
  });
});
