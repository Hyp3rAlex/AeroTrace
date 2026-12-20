import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FINDING_STATUS, SEVERITY } from '../core/labels';
import { FindingSummary, Page, User } from '../core/models';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { FindingPreview } from './finding-preview';

const PAGE_SIZE = 25;

/** Filters live in the address, so a filtered list can be bookmarked and survives reload. */
@Component({
  selector: 'app-finding-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FindingPreview, LoadError, RouterLink, SeverityMark, Status],
  templateUrl: './finding-list.html',
  styleUrl: './finding-list.css',
})
export class FindingList {
  readonly q = input<string>();
  readonly status = input<string>();
  readonly severity = input<string>();
  readonly owner = input<string>();
  readonly overdue = input<string>();
  readonly preview = input<string>();
  readonly sort = input<string>();
  readonly direction = input<string>();
  readonly page = input<string>();
  private readonly router = inject(Router);

  protected readonly statuses = Object.entries(FINDING_STATUS).map(([value, v]) => ({ value, label: v.label }));
  protected readonly severities = Object.entries(SEVERITY).map(([value, label]) => ({ value, label }));
  protected readonly users = httpResource<User[]>(() => '/api/users', { defaultValue: [] });
  protected readonly pageSize = PAGE_SIZE;

  protected readonly findings = httpResource<Page<FindingSummary>>(() => {
    const params: Record<string, string | number> = {
      sort: this.sort() ?? 'dueDate',
      direction: this.direction() ?? 'asc',
      page: Number(this.page()) || 0,
      size: PAGE_SIZE,
    };
    const filters = { q: this.q(), status: this.status(), severity: this.severity(), owner: this.owner(), overdue: this.overdue() };
    for (const [key, value] of Object.entries(filters)) if (value) params[key] = value;
    return { url: '/api/findings', params };
  });
  protected readonly shown = linkedSignal<Page<FindingSummary> | undefined, Page<FindingSummary> | undefined>({
    source: () => (this.findings.hasValue() ? this.findings.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected filter(change: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: { page: null, ...change }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected clear(): void {
    this.filter({ q: null, status: null, severity: null, owner: null, overdue: null });
  }
  protected select(ref: string | null): void {
    void this.router.navigate([], { queryParams: { preview: ref }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** The row is a shortcut for the mouse. Links, buttons and selected text keep their own meaning. */
  protected rowClick(event: MouseEvent, ref: string): void {
    if ((event.target as Element).closest('a, button') || getSelection()?.toString()) return;
    this.select(ref);
  }
  /** Severity and change date start with the most important or newest record. */
  protected sortBy(column: string): void {
    const first = column === 'severity' || column === 'updatedAt' ? 'desc' : 'asc';
    const current = (this.sort() ?? 'dueDate') === column ? (this.direction() ?? 'asc') : null;
    this.filter({ sort: column, direction: current ? (current === 'asc' ? 'desc' : 'asc') : first });
  }
  protected ariaSort(column: string): 'ascending' | 'descending' | 'none' {
    if ((this.sort() ?? 'dueDate') !== column) return 'none';
    return (this.direction() ?? 'asc') === 'asc' ? 'ascending' : 'descending';
  }
}
