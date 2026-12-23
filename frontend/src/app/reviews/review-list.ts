import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { REVIEW_STATE } from '../core/labels';
import { Page, ReviewSummary } from '../core/models';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { ReviewPreview } from './review-preview';

const PAGE_SIZE = 25;

/** Whole days since the submission, in words. */
export function waitingText(submittedAt: string, now = Date.now()): string {
  const days = Math.floor((now - Date.parse(submittedAt)) / 86_400_000);
  if (days < 1) return 'Waiting since today';
  return days === 1 ? 'Waiting for 1 day' : `Waiting for ${days} days`;
}

/** Opens with the reviews that wait for a decision, the oldest first. */
@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, ReviewPreview, RouterLink, SeverityMark, Status],
  template: `
    <div class="page" [class.open]="!!open()">
      <div class="page-head">
        <div>
          <h1>Reviews</h1>
          <p>An engineer submits evidence, and a reviewer who did not work on the finding decides.</p>
        </div>
      </div>
      <form class="filters" (submit)="$event.preventDefault()">
        <div class="chips" role="group" aria-label="Filter by state">
          @for (c of chips(); track c.value) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="current() === c.value"
              (click)="go({ state: c.value === 'PENDING' ? null : c.value, open: null })"
            >
              {{ c.label }}<span class="count">{{ c.count ?? '' }}</span>
            </button>
          }
        </div>
        <input
          type="search"
          class="input"
          maxlength="100"
          aria-label="Search reviews"
          placeholder="Review, finding, component or asset"
          [value]="q() ?? ''"
          (input)="go({ q: $any($event.target).value || null })"
        />
      </form>
      @if (reviews.error(); as e) {
        <app-load-error [error]="e" (retry)="reviews.reload()" />
      } @else if (shown(); as list) {
        @if (list.items.length) {
          <div class="split">
            <div class="column">
              <ul class="list" aria-label="Reviews" [attr.aria-busy]="reviews.isLoading()">
                @for (r of list.items; track r.ref) {
                  <li [class.selected]="r.ref === open()">
                    <a
                      [routerLink]="[]"
                      [queryParams]="{ open: r.ref }"
                      queryParamsHandling="merge"
                      [attr.aria-current]="r.ref === open() ? 'true' : null"
                      class="main"
                    >
                      <span class="ref">{{ r.ref }}</span><strong>{{ r.finding.title }}</strong>
                    </a>
                    <app-status [state]="label[r.outcome ?? 'PENDING']" />
                    <p class="muted">
                      <span class="ref">{{ r.finding.ref }}</span> on {{ r.finding.component.name }}, {{ r.finding.asset.name }}
                    </p>
                    <app-severity [value]="r.finding.severity" />
                    <p class="when">
                      @if (r.decidedAt) {
                        Decided by {{ r.reviewer?.displayName }} on {{ r.decidedAt | date: 'd MMM y' }}
                      } @else {
                        {{ waiting(r.submittedAt) }}, submitted by {{ r.submittedBy.displayName }}
                      }
                    </p>
                  </li>
                }
              </ul>
              <footer>
                @if (list.total > pageSize) {
                  <button type="button" class="btn" [disabled]="list.page === 0" (click)="go({ page: '' + (list.page - 1) })">
                    Previous
                  </button>
                  <button
                    type="button"
                    class="btn"
                    [disabled]="(list.page + 1) * pageSize >= list.total"
                    (click)="go({ page: '' + (list.page + 1) })"
                  >
                    Next
                  </button>
                }
                <span class="muted">{{ list.total }} {{ list.total === 1 ? 'review' : 'reviews' }}</span>
              </footer>
            </div>
            @if (open(); as ref) {
              <aside aria-label="Review preview">
                <button type="button" class="btn btn-quiet close" (click)="go({ open: null })">Close preview</button>
                <app-review-preview [ref]="ref" />
              </aside>
            } @else {
              <p class="hint muted">Select a review to see what was wrong, what was done and the evidence offered.</p>
            }
          </div>
        } @else {
          <p class="notice">
            {{
              q()
                ? 'No review matches this search.'
                : current() === 'PENDING'
                  ? 'No review is waiting for a decision.'
                  : 'No review in this state.'
            }}
          </p>
        }
      } @else {
        <p class="muted">Loading reviews</p>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 1360px;
      margin: 0 auto;
      padding: 28px 20px 48px;
      display: grid;
      gap: 18px;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .filters .input {
      flex: 1 1 260px;
    }
    .split {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      gap: 20px;
      align-items: start;
    }
    .column {
      display: grid;
      gap: 12px;
    }
    aside {
      display: grid;
      gap: 6px;
      position: sticky;
      top: 16px;
    }
    .close {
      justify-self: end;
    }
    .hint {
      padding: 16px;
      border: 1px dashed var(--line);
      border-radius: var(--r-panel);
      font-size: 13px;
    }
    li.selected {
      background: var(--aero-tint);
      box-shadow: inset 3px 0 0 var(--marker);
    }
    @media (max-width: 1100px) {
      .split {
        grid-template-columns: minmax(0, 1fr);
      }
      /* on narrow screens the selected review comes first */
      aside {
        order: -1;
        position: static;
      }
      .hint {
        display: none;
      }
    }
    .list {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      overflow: hidden;
    }
    li {
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 2px 20px;
      padding: 14px 16px;
      border-top: 1px solid var(--line);
    }
    li:first-child {
      border-top: 0;
    }
    li:hover {
      background: var(--sunken);
    }
    .main {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 2px 12px;
    }
    /* the whole row opens the review */
    .main::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    strong {
      font-weight: 500;
      color: var(--ink);
    }
    li > :nth-child(even) {
      justify-self: end;
    }
    .when {
      grid-column: 1 / -1;
      font-size: 13px;
    }
    footer {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    @media (max-width: 560px) {
      li {
        grid-template-columns: minmax(0, 1fr);
      }
      li > :nth-child(even) {
        justify-self: start;
      }
    }
  `,
})
export class ReviewList {
  readonly q = input<string>();
  readonly state = input<string>();
  readonly page = input<string>();
  readonly open = input<string>();
  private readonly router = inject(Router);
  protected readonly label = REVIEW_STATE;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly waiting = waitingText;
  protected readonly current = computed(() => this.state() ?? 'PENDING');
  protected readonly reviews = httpResource<Page<ReviewSummary>>(() => {
    const params: Record<string, string | number> = { page: Number(this.page()) || 0, size: PAGE_SIZE };
    if (this.current() !== 'ALL') params['state'] = this.current();
    const q = this.q();
    if (q) params['q'] = q;
    return { url: '/api/reviews', params };
  });
  /** Each count is the total the server reports for that state within the search; nothing is counted here. */
  private readonly totals = (['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((value) => ({
    value,
    page: httpResource<Page<ReviewSummary>>(() => {
      const params: Record<string, string | number> = { size: 1 };
      if (value !== 'ALL') params['state'] = value;
      if (this.q()) params['q'] = this.q()!;
      return { url: '/api/reviews', params };
    }),
  }));
  protected readonly chips = computed(() =>
    this.totals.map((t) => ({
      value: t.value as string,
      label: t.value === 'ALL' ? 'All' : this.label[t.value].label,
      count: t.page.hasValue() ? t.page.value().total : null,
    })),
  );
  protected readonly shown = linkedSignal<Page<ReviewSummary> | undefined, Page<ReviewSummary> | undefined>({
    source: () => (this.reviews.hasValue() ? this.reviews.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected go(change: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: { page: null, ...change }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
