import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { duration, percent } from '../core/labels';
import { RunDetail } from '../core/models';
import { RunReport } from './run-report';

const RUN: RunDetail = {
  run: {
    ref: 'VRN-9',
    status: 'INCOMPLETE',
    source: 'LOCAL',
    environment: 'test',
    commitSha: 'a'.repeat(40),
    branch: 'main',
    workingTreeClean: false,
    executedAt: '2026-01-01T10:00:00Z',
    ciRunUrl: null,
    counts: { total: 3, passed: 2, failed: 0, errors: 0, skipped: 1 },
    coverage: [],
    matchesRunningApp: false,
  },
  importedAt: '2026-01-01T11:00:00Z',
  importedBy: 'Demo Administrator',
  stages: [
    { stage: 'UNIT_TESTS', status: 'PASSED', durationMs: 1500, detail: '3 tests' },
    { stage: 'E2E_TESTS', status: 'NOT_RUN', durationMs: null, detail: null },
    { stage: 'RELEASE', status: 'NOT_RUN', durationMs: null, detail: null },
  ],
  suites: [
    {
      id: 's1',
      category: 'BACKEND_UNIT',
      name: 'A',
      durationMs: 10,
      reportName: 'TEST-A.xml',
      reportSha256: 'f'.repeat(64),
      counts: { total: 3, passed: 2, failed: 0, errors: 0, skipped: 1 },
    },
  ],
};

describe('RunReport', () => {
  let fixture: ComponentFixture<RunReport>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RunReport);
    fixture.componentRef.setInput('ref', 'VRN-9');
    TestBed.tick();
    http.expectOne('/api/verification/runs/VRN-9').flush(RUN);
    http
      .expectOne((r) => r.url === '/api/verification/runs/VRN-9/tests')
      .flush({
        items: [
          {
            key: 'k',
            name: 'breaks',
            status: 'FAILED',
            durationMs: 4,
            message: '<img src=x>',
            suiteId: 's1',
            suite: 'A',
            category: 'BACKEND_UNIT',
          },
        ],
        page: 0,
        size: 25,
        total: 1,
      });
    await fixture.whenStable();
  });

  const text = () => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

  it('says what was not run and what is unknown instead of implying success', () => {
    expect(text()).toContain('at least one required stage was not run');
    const stage = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.pipeline li')].find((li) =>
      li.textContent?.includes('End-to-end tests'),
    );
    expect(stage?.textContent).toContain('Not run');
    expect(stage?.textContent).not.toContain('Passed');
    expect(text()).toContain('coverage is unknown');
  });

  it('does not present a release made by hand as a stage of the run', () => {
    const stage = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.pipeline li')].find((li) =>
      li.textContent?.includes('Release'),
    );
    expect(stage?.textContent).toContain('Not recorded by CI');
    expect(stage?.textContent).toContain('made by hand');
    expect(stage?.textContent).not.toContain('Passed');
  });

  it('warns about uncommitted changes and about results of another version', () => {
    expect(text()).toContain('uncommitted changes');
    expect(text()).toContain('another version');
  });

  it('shows report messages as text, never as markup', () => {
    expect(text()).toContain('<img src=x>');
    expect((fixture.nativeElement as HTMLElement).querySelector('pre img')).toBeNull();
  });
});

describe('figures', () => {
  it('never rounds coverage up to a better value', () => {
    // the rule behind 97.2 % for 1528 of 1571 lines: one decimal, cut off, never rounded up
    expect(percent(1528, 1571)).toBe('97.2 %');
    expect(percent(513, 585)).toBe('87.6 %');
    expect(percent(2, 3)).toBe('66.6 %');
    expect(percent(4, 5)).toBe('80.0 %');
    expect(percent(9996, 10000)).toBe('99.9 %');
    expect(percent(10, 10)).toBe('100.0 %');
    expect(percent(0, 0)).toBe('unknown');
  });
  it('formats durations', () => {
    expect([duration(850), duration(12_340), duration(125_000)]).toEqual(['850 ms', '12.3 s', '2 min 5 s']);
  });
});
