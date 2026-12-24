import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { COMPONENT_STATUS, DUE_TYPE, EVIDENCE_STATUS, RUN_STATUS, percent } from '../core/labels';
import {
  AssetDetail,
  AssetSummary,
  ComponentStatus,
  ComponentSummary,
  Coverage,
  EvidenceStatus,
  Page,
  PlanningOverview,
  RunSummary,
  TimelineEvent,
} from '../core/models';
import { Theme } from '../core/theme';
import { FOCUS_TINT, GRAPHITE, INK, TITANIUM, station } from '../engine/ledger';
import { HERO_RIG } from '../engine/motion';
import { ModelStage } from '../engine/model-stage';
import { dueTarget } from '../planning/overview';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';

/** Worst first: the order a reader should look at the parts in. */
const ORDER: ComponentStatus[] = ['FINDING_OPEN', 'DEVIATION', 'IN_VERIFICATION', 'INSPECTION_DUE', 'CONFORMING'];
const EVIDENCE_ORDER: EvidenceStatus[] = ['FAILED', 'STALE', 'UNVERIFIED', 'NOT_RUN', 'PASSED', 'NOT_APPLICABLE'];

export function relative(iso: string, now = Date.now()): string {
  const days = Math.round((new Date(iso).getTime() - now) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/**
 * The first page after signing in: the asset with a 3D model as a drawing, the parts that need attention beside it,
 * then what is open, what is due and what the last verification run found. Every figure is read from the API.
 */
@Component({
  selector: 'app-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadError, ModelStage, RouterLink, Status],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview {
  private readonly theme = inject(Theme);
  protected readonly labels = { DUE_TYPE, RUN_STATUS };
  protected readonly relative = relative;
  protected readonly target = dueTarget;
  protected readonly station = station;

  protected readonly overview = httpResource<PlanningOverview>(() => '/api/planning/overview');
  protected readonly assets = httpResource<Page<AssetSummary>>(() => '/api/assets?size=50');
  protected readonly runs = httpResource<Page<RunSummary>>(() => '/api/verification/runs?size=1');
  protected readonly timeline = httpResource<Page<TimelineEvent>>(() => '/api/timeline?size=6');
  protected readonly requirements = httpResource<{ counts: Record<EvidenceStatus, number> }>(() => '/api/requirements');

  /** the asset shown in the drawing: the first with a 3D model */
  protected readonly featuredRef = computed(() => {
    const items = this.assets.hasValue() ? this.assets.value().items : [];
    return (items.find((a) => a.hasModel) ?? items[0])?.ref ?? null;
  });
  protected readonly asset = httpResource<AssetDetail>(() => {
    const ref = this.featuredRef();
    return ref ? `/api/assets/${encodeURIComponent(ref)}` : undefined;
  });

  protected readonly components = computed<ComponentSummary[]>(() =>
    this.asset.hasValue() ? [...this.asset.value().components].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)) : [],
  );
  protected readonly attention = computed(() => this.components().filter((c) => c.status !== 'CONFORMING'));
  protected readonly conforming = computed(() => this.components().length - this.attention().length);

  /** the part the reader points at, in the list or on the model; it is marked in both */
  protected readonly marked = signal<string | null>(null);
  protected readonly lensRest = computed(() => this.marked() ?? this.attention()[0]?.meshKey ?? null);

  protected readonly dark = computed(() => this.theme.name() === 'dark');
  protected readonly palette = computed(() => (this.dark() ? GRAPHITE : TITANIUM));
  protected readonly ink = computed(() => INK[this.theme.name()]);
  protected readonly tint = computed(() => FOCUS_TINT[this.theme.name()]);
  protected readonly rig = { ...HERO_RIG, theta: -0.66, distance: 10.4, tx: -0.7, ty: -0.2 };

  protected readonly latest = computed(() => (this.runs.hasValue() ? (this.runs.value().items[0] ?? null) : null));
  protected readonly coverage = computed(() =>
    (this.latest()?.coverage ?? [])
      .filter((c) => c.metric === 'LINE')
      .map((c: Coverage) => ({ scope: c.scope === 'BACKEND' ? 'Backend' : 'Frontend', text: percent(c.covered, c.total) })),
  );
  protected readonly evidence = computed(() => {
    if (!this.requirements.hasValue()) return [];
    const counts = this.requirements.value().counts;
    const max = Math.max(1, ...EVIDENCE_ORDER.map((k) => counts[k] ?? 0));
    return EVIDENCE_ORDER.filter((k) => (counts[k] ?? 0) > 0).map((k) => ({
      key: k,
      count: counts[k],
      share: counts[k] / max,
      view: EVIDENCE_STATUS[k],
    }));
  });
  protected readonly evidenceTotal = computed(() => this.evidence().reduce((a, r) => a + r.count, 0));

  protected status(c: ComponentSummary) {
    return COMPONENT_STATUS[c.status];
  }
  protected plural(n: number, one: string, many: string): string {
    return n === 1 ? one : many;
  }
}
