import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideBox, LucideSearch } from '@lucide/angular';
import { toProblem } from '../core/api';
import { COMPONENT_STATUS, LIFECYCLE } from '../core/labels';
import { AssetDetail, AssetSummary, ComponentDetail, ComponentStatus, ComponentSummary, Page } from '../core/models';
import { Session } from '../core/session';
import { AssetViewer } from '../explorer/asset-viewer';
import { Forms } from '../ui/forms';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { Inspector } from './inspector';

/** One sentence over the statuses the API reports for the parts; the bar beside it only repeats it. */
export function componentTally(components: ComponentSummary[]): { text: string; segments: { tone: string; share: number }[] } {
  const order: ComponentStatus[] = ['FINDING_OPEN', 'DEVIATION', 'IN_VERIFICATION', 'INSPECTION_DUE', 'CONFORMING'];
  const total = components.length;
  const count = (s: ComponentStatus) => components.filter((c) => c.status === s).length;
  const conforming = count('CONFORMING');
  const rest = total - conforming;
  const text = !total
    ? 'No components recorded.'
    : `${conforming} of ${total} ${total === 1 ? 'component' : 'components'} conforming` +
      (rest ? `, ${rest} ${rest === 1 ? 'needs' : 'need'} attention.` : '.');
  const segments = order.map((s) => ({ tone: COMPONENT_STATUS[s].tone, share: total ? count(s) / total : 0 })).filter((x) => x.share);
  return { text, segments };
}

@Component({
  selector: 'app-workspace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AssetViewer, Inspector, LoadError, LucideBox, LucideSearch, RouterLink, Status],
  templateUrl: './workspace.html',
  styleUrl: './workspace.css',
})
export class Workspace {
  /** Route and query parameters: the selection is part of the address, so it survives reload and can be shared. */
  readonly ref = input.required<string>();
  readonly component = input<string>();
  private readonly router = inject(Router);

  protected readonly query = signal('');
  protected readonly pageSize = 25;
  /** Starts again at the first page whenever the search changes. */
  protected readonly page = linkedSignal({ source: this.query, computation: () => 0 });
  protected readonly assets = httpResource<Page<AssetSummary>>(() => ({
    url: '/api/assets',
    params: { q: this.query(), page: this.page(), size: this.pageSize },
  }));
  protected readonly session = inject(Session);
  private readonly forms = inject(Forms);
  protected readonly problem = signal<string | null>(null);
  protected readonly lifecycle = LIFECYCLE;
  protected readonly asset = httpResource<AssetDetail>(() => `/api/assets/${encodeURIComponent(this.ref())}`);

  /** The chosen component, or the most urgent one when the address names none. */
  protected readonly selected = computed(() => {
    const parts = this.asset.hasValue() ? this.asset.value().components : [];
    const wanted = this.component();
    if (wanted && parts.some((p) => p.ref === wanted)) return wanted;
    const order = ['FINDING_OPEN', 'DEVIATION', 'IN_VERIFICATION', 'INSPECTION_DUE', 'CONFORMING'];
    return [...parts].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))[0]?.ref ?? null;
  });
  protected readonly detail = httpResource<ComponentDetail>(() => {
    const ref = this.selected();
    return ref ? `/api/components/${ref}` : undefined;
  });

  /** Keep the last data on screen while the next request runs, so panes do not flicker. */
  protected readonly shownAssets = linkedSignal<Page<AssetSummary> | undefined, Page<AssetSummary> | undefined>({
    source: () => (this.assets.hasValue() ? this.assets.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });
  protected readonly shownDetail = linkedSignal<ComponentDetail | undefined, ComponentDetail | undefined>({
    source: () => (this.detail.hasValue() ? this.detail.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected openCount(a: AssetSummary): string {
    if (!a.activeFindings) return 'No open findings';
    const count = a.activeFindings === 1 ? '1 open finding' : `${a.activeFindings} open findings`;
    return a.overdueFindings ? `${count}, ${a.overdueFindings} overdue` : count;
  }

  protected readonly tally = componentTally;

  protected select(ref: string): void {
    void this.router.navigate([], { queryParams: { component: ref }, queryParamsHandling: 'merge' });
  }

  protected async edit(current: AssetDetail): Promise<void> {
    this.problem.set(null);
    try {
      await this.forms.editAsset(current);
    } catch (error) {
      this.problem.set(toProblem(error).message);
    }
    this.refresh();
  }

  protected refresh(): void {
    this.asset.reload();
    this.detail.reload();
    this.assets.reload();
  }
}
