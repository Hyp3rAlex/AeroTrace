import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  AssetDetail,
  AssetSummary,
  EvidenceStatus,
  FindingSummary,
  Page,
  PlanningOverview,
  RunDetail,
  RunSummary,
  TimelineEvent,
} from '../../core/models';
import { Session } from '../../core/session';

export type Screen = 'sign-in' | 'dashboard' | 'explorer' | 'verification';
export const SCREENS: { id: Screen; label: string }[] = [
  { id: 'sign-in', label: 'Sign in' },
  { id: 'dashboard', label: 'Overview' },
  { id: 'explorer', label: 'Asset Explorer' },
  { id: 'verification', label: 'Verification' },
];

/**
 * Everything the concept screens show, read from the running API of the preview stack. Nothing here is invented: a
 * value the API does not report is left out of the concepts.
 */
@Injectable({ providedIn: 'root' })
export class ConceptData {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private loading: Promise<void> | null = null;

  readonly overview = signal<PlanningOverview | null>(null);
  readonly assets = signal<AssetSummary[]>([]);
  readonly asset = signal<AssetDetail | null>(null);
  readonly findings = signal<FindingSummary[]>([]);
  readonly runs = signal<RunSummary[]>([]);
  readonly run = signal<RunDetail | null>(null);
  readonly timeline = signal<TimelineEvent[]>([]);
  readonly evidence = signal<Record<EvidenceStatus, number> | null>(null);
  readonly user = this.session.user;
  readonly ready = computed(() => this.overview() !== null && this.asset() !== null && this.run() !== null);

  /** Loads once per page; sends the visitor to the concept's own sign-in when no session exists. */
  async load(concept: string): Promise<boolean> {
    if (!(await this.session.restore().catch(() => false))) {
      await this.router.navigate(['/lab/concepts', concept, 'sign-in'], { queryParamsHandling: 'preserve' });
      return false;
    }
    this.loading ??= this.fetch();
    await this.loading;
    return true;
  }

  async signIn(username: string, password: string): Promise<void> {
    await this.session.signIn(username, password);
  }

  private async fetch(): Promise<void> {
    const get = <T>(url: string) => firstValueFrom(this.http.get<T>(url));
    const [overview, assets, findings, runs, timeline, requirements] = await Promise.all([
      get<PlanningOverview>('/api/planning/overview'),
      get<Page<AssetSummary>>('/api/assets?size=20'),
      get<Page<FindingSummary>>('/api/findings?size=20'),
      get<Page<RunSummary>>('/api/verification/runs?size=10'),
      get<Page<TimelineEvent>>('/api/timeline?size=8'),
      get<{ counts: Record<EvidenceStatus, number> }>('/api/requirements'),
    ]);
    const featured = assets.items.find((a) => a.hasModel) ?? assets.items[0];
    const [asset, run] = await Promise.all([
      get<AssetDetail>(`/api/assets/${featured.ref}`),
      runs.items[0] ? get<RunDetail>(`/api/verification/runs/${runs.items[0].ref}`) : Promise.resolve(null),
    ]);
    this.overview.set(overview);
    this.assets.set(assets.items);
    this.findings.set(findings.items);
    this.runs.set(runs.items);
    this.timeline.set(timeline.items);
    this.evidence.set(requirements.counts);
    this.asset.set(asset);
    this.run.set(run);
  }
}

/** Runs a DOM change inside a view transition where the browser has them; elsewhere it just runs. */
export function transition(change: () => Promise<unknown> | void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => Promise<unknown> | void) => unknown };
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) void change();
  else doc.startViewTransition(change);
}

export function relative(iso: string, now = Date.now()): string {
  const days = Math.round((new Date(iso).getTime() - now) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
