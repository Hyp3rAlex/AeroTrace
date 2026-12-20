import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideClipboardCheck,
  LucideFilePen,
  LucideFlag,
  LucideFlaskConical,
  LucideImport,
  LucideLayers,
  LucideScale,
  LucideWrench,
} from '@lucide/angular';
import { TIMELINE_TYPE } from '../core/labels';
import { Page, TimelineEvent, User } from '../core/models';
import { LoadError } from '../ui/load-error';

const PAGE_SIZE = 30;

/** Recorded engineering events and software test runs, newest first. */
@Component({
  selector: 'app-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    LoadError,
    LucideClipboardCheck,
    LucideFilePen,
    LucideFlag,
    LucideFlaskConical,
    LucideImport,
    LucideLayers,
    LucideScale,
    LucideWrench,
    RouterLink,
  ],
  templateUrl: './timeline.html',
  styleUrl: './timeline.css',
})
export class Timeline {
  readonly type = input<string>();
  readonly actor = input<string>();
  readonly q = input<string>();
  readonly record = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();
  private readonly router = inject(Router);

  protected readonly typeLabel = TIMELINE_TYPE;
  protected readonly types = Object.entries(TIMELINE_TYPE).map(([value, label]) => ({ value, label }));
  protected readonly pageSize = PAGE_SIZE;
  protected readonly users = httpResource<User[]>(() => '/api/users', { defaultValue: [] });
  protected readonly expanded = signal<string | null>(null);

  protected readonly events = httpResource<Page<TimelineEvent>>(() => {
    const params: Record<string, string | number> = { page: Number(this.page()) || 0, size: PAGE_SIZE };
    const from = localDay(this.from(), 0);
    const to = localDay(this.to(), 1); // the chosen last day is included
    for (const [key, value] of Object.entries({ type: this.type(), actor: this.actor(), q: this.q(), record: this.record(), from, to }))
      if (value) params[key] = value;
    return { url: '/api/timeline', params };
  });
  protected readonly shown = linkedSignal<Page<TimelineEvent> | undefined, Page<TimelineEvent> | undefined>({
    source: () => (this.events.hasValue() ? this.events.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });
  protected readonly days = computed(() => groupByDay(this.shown()?.items ?? []));
  protected readonly filtered = computed(() => !!(this.type() || this.actor() || this.q() || this.record() || this.from() || this.to()));

  protected filter(change: Record<string, string | null>): void {
    this.expanded.set(null);
    void this.router.navigate([], { queryParams: { page: null, ...change }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected clear(): void {
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
  protected planningPath(ref: string): string | null {
    const page = { WP: 'work-packages', RSK: 'risks', DEC: 'decisions' }[ref.split('-')[0]];
    return page ? `/planning/${page}` : null;
  }
  protected toggle(id: string): void {
    this.expanded.update((open) => (open === id ? null : id));
  }
}

/** Start of a local calendar day as an instant, so that filters follow the clock of the person looking. */
export function localDay(day: string | undefined, plusDays: number): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? '');
  return match ? new Date(+match[1], +match[2] - 1, +match[3] + plusDays).toISOString() : undefined;
}

export function groupByDay(events: TimelineEvent[]): { day: string; events: TimelineEvent[] }[] {
  const days: { day: string; events: TimelineEvent[] }[] = [];
  for (const e of events) {
    const day = new Date(e.at).toDateString();
    if (days.at(-1)?.day !== day) days.push({ day, events: [] });
    days.at(-1)!.events.push(e);
  }
  return days;
}
