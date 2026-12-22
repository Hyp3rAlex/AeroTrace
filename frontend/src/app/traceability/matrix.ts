import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { EVIDENCE_STATUS, REQUIREMENT_CATEGORY } from '../core/labels';
import { EvidenceStatus, RequirementRow, TraceMatrix } from '../core/models';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { RequirementPanel } from './requirement-panel';

/** Which evidence exists for each requirement. Filters and selection live in the address. */
@Component({
  selector: 'app-traceability-matrix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RequirementPanel, RouterLink, RouterLinkActive, Status],
  templateUrl: './matrix.html',
  styleUrl: './matrix.css',
})
export class TraceabilityMatrix {
  readonly q = input<string>();
  readonly category = input<string>();
  readonly status = input<string>();
  readonly ref = input<string>();
  private readonly router = inject(Router);

  protected readonly statusView = EVIDENCE_STATUS;
  protected readonly statuses = Object.keys(EVIDENCE_STATUS) as EvidenceStatus[];
  protected readonly categoryLabel = REQUIREMENT_CATEGORY;
  protected readonly categories = Object.entries(REQUIREMENT_CATEGORY).map(([value, label]) => ({ value, label }));

  protected readonly matrix = httpResource<TraceMatrix>(() => {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries({ q: this.q(), category: this.category(), status: this.status() }))
      if (value) params[key] = value;
    return { url: '/api/requirements', params };
  });
  protected readonly shown = linkedSignal<TraceMatrix | undefined, TraceMatrix | undefined>({
    source: () => (this.matrix.hasValue() ? this.matrix.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  /** One sentence with total, applicable and missing, so the figures agree with the planning overview. */
  protected summary(m: TraceMatrix): string {
    return matrixSummary(m.counts, !!(this.q() || this.category()));
  }

  protected filter(change: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: change, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected evidenceText(r: RequirementRow): string {
    if (r.status === 'NOT_APPLICABLE') return 'Reason documented';
    if (!r.evidence.length) return 'None';
    const passed = r.evidence.filter((e) => e.check === 'PASSED').length;
    const kind = r.evidence[0].type === 'TEST' ? 'tests' : 'components';
    return `${passed} of ${r.evidence.length} ${kind} passed`;
  }
  protected newest(r: RequirementRow): string | null {
    return r.evidence.reduce<string | null>((max, e) => (e.at && (!max || e.at > max) ? e.at : max), null);
  }
}

export function matrixSummary(counts: Record<EvidenceStatus, number>, filtered: boolean): string {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const applicable = total - counts.NOT_APPLICABLE;
  const missing = applicable - counts.PASSED;
  const head = `${total} ${total === 1 ? 'requirement' : 'requirements'}${filtered ? (total === 1 ? ' matches' : ' match') : ''}`;
  if (!total) return head + '.';
  return `${head}, ${applicable} ${applicable === 1 ? 'applies' : 'apply'}. Passing evidence is missing for ${missing} of ${applicable}.`;
}
