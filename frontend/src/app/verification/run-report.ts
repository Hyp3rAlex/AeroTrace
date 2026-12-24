import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import {
  CATEGORY,
  RUN_SOURCE,
  RUN_STATUS,
  STAGE,
  STAGE_STATUS,
  StatusView,
  TEST_STATUS,
  duration,
  percent,
  ratioText,
} from '../core/labels';
import {
  Coverage,
  Page,
  RunComparison,
  RunDetail,
  RunSummary,
  StageStatus,
  Suite,
  TestCategory,
  TestCounts,
  TestResult,
} from '../core/models';
import { RouterLink } from '@angular/router';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';

const LINEAGE = 20;
const PAGE_SIZE = 25;

interface CategoryResult extends TestCounts {
  category: TestCategory;
  durationMs: number;
  suites: Suite[];
}

/** Everything that is known about one imported run. All figures come from its reports. */
@Component({
  selector: 'app-run-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Status],
  templateUrl: './run-report.html',
  styleUrl: './run-report.css',
})
export class RunReport {
  readonly ref = input.required<string>();
  readonly latest = input(false);
  readonly history = input<RunSummary[]>([]);

  protected readonly runStatus = RUN_STATUS;
  protected readonly runSource = RUN_SOURCE;
  protected readonly stageName = STAGE;
  protected readonly stageStatus = STAGE_STATUS;
  protected readonly testStatus = TEST_STATUS;
  protected readonly category = CATEGORY;
  protected readonly duration = duration;
  protected readonly percent = percent;
  protected readonly ratio = ratioText;
  /** The CI workflow never records a release; a hand-made tag must not read as a skipped or passed stage. */
  protected stageView(s: { stage: string; status: StageStatus }): StatusView {
    return s.stage === 'RELEASE' && s.status === 'NOT_RUN' ? { label: 'Not recorded by CI', tone: 'idle' } : this.stageStatus[s.status];
  }
  protected readonly pageSize = PAGE_SIZE;

  protected readonly detail = httpResource<RunDetail>(() => `/api/verification/runs/${encodeURIComponent(this.ref())}`);
  /** Runs imported before gate minimums were recorded show no mark rather than an assumed one. */
  protected readonly gateUnrecorded = computed(
    () => this.detail.hasValue() && this.detail.value().run.coverage.some((c) => c.minimum == null),
  );

  // a new run starts with clean filters
  protected readonly query = linkedSignal({ source: this.ref, computation: () => '' });
  protected readonly result = linkedSignal({ source: this.ref, computation: () => '' });
  protected readonly suite = linkedSignal({ source: this.ref, computation: () => '' });
  protected readonly page = linkedSignal({ source: () => [this.query(), this.result(), this.suite()], computation: () => 0 });
  protected readonly base = linkedSignal({ source: this.ref, computation: () => '' });

  protected readonly tests = httpResource<Page<TestResult>>(() => {
    const params: Record<string, string | number> = { page: this.page(), size: PAGE_SIZE };
    if (this.query()) params['q'] = this.query();
    if (this.result()) params['status'] = this.result();
    if (this.suite()) params['suite'] = this.suite();
    return { url: `/api/verification/runs/${encodeURIComponent(this.ref())}/tests`, params };
  });
  protected readonly comparison = httpResource<RunComparison>(() =>
    this.base() ? { url: `/api/verification/runs/${encodeURIComponent(this.ref())}/comparison`, params: { with: this.base() } } : undefined,
  );
  /** The runs of the selected run's branch, matched exactly by the server. */
  private readonly branchRuns = httpResource<Page<RunSummary>>(() =>
    this.detail.hasValue()
      ? { url: '/api/verification/runs', params: { branch: this.detail.value().run.branch, size: LINEAGE } }
      : undefined,
  );
  /** Oldest first, with the run just before the selected one; null when the branch has a single run. */
  protected readonly lineage = computed(() => {
    if (!this.branchRuns.hasValue() || this.branchRuns.value().total < 2) return null;
    const runs = [...this.branchRuns.value().items].reverse();
    const at = runs.findIndex((r) => r.ref === this.ref());
    return { runs, total: this.branchRuns.value().total, before: at > 0 ? runs[at - 1].ref : null };
  });
  protected readonly others = computed(() => {
    const seen = new Map(this.history().map((r) => [r.ref, r]));
    for (const r of this.lineage()?.runs ?? []) seen.set(r.ref, r);
    return [...seen.values()].filter((r) => r.ref !== this.ref());
  });
  protected compareWith(ref: string): void {
    this.base.set(ref);
    document.getElementById('compare')?.scrollIntoView({ block: 'start' });
  }

  protected readonly categories = computed<CategoryResult[]>(() => {
    if (!this.detail.hasValue()) return [];
    const groups = new Map<TestCategory, CategoryResult>();
    for (const s of this.detail.value().suites) {
      const g = groups.get(s.category) ?? {
        category: s.category,
        durationMs: 0,
        suites: [],
        total: 0,
        passed: 0,
        failed: 0,
        errors: 0,
        skipped: 0,
      };
      g.suites.push(s);
      g.durationMs += s.durationMs;
      g.total += s.counts.total;
      g.passed += s.counts.passed;
      g.failed += s.counts.failed;
      g.errors += s.counts.errors;
      g.skipped += s.counts.skipped;
      groups.set(s.category, g);
    }
    return [...groups.values()];
  });

  /** One coverage figure's words: what was measured, how much of it, and the gate recorded with the run. */
  protected coverageText(c: Coverage): string {
    const what = `${c.scope === 'BACKEND' ? 'Backend' : 'Frontend'} ${c.metric === 'LINE' ? 'lines' : 'branches'}, ${c.covered} of ${c.total}`;
    return c.minimum == null ? what : `${what}, gate ${ratioText(c.minimum)}`;
  }

  protected summary(c: TestCounts): string {
    const parts = [`${c.passed} passed`];
    if (c.failed) parts.push(`${c.failed} failed`);
    if (c.errors) parts.push(`${c.errors} with errors`);
    if (c.skipped) parts.push(`${c.skipped} skipped`);
    return parts.join(', ');
  }
}
