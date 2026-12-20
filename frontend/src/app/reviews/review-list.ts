import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { REVIEW_STATE } from '../core/labels';
import { Page, ReviewSummary } from '../core/models';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';

const PAGE_SIZE = 25;
const STATES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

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
  imports: [DatePipe, LoadError, RouterLink, SeverityMark, Status],
  template: `
    <div class="page">
      <header>
        <h1>Reviews</h1>
        <p class="muted">An engineer submits evidence, and a reviewer who did not work on the finding decides.</p>
      </header>
      <form class="filters" (submit)="$event.preventDefault()">
        <div class="states" role="group" aria-label="Filter by state">
          @for (s of states; track s) {
            <button type="button" [attr.aria-pressed]="current() === s" (click)="go({ state: s === 'PENDING' ? null : s })">
              {{ label[s].label }}
            </button>
          }
          <button type="button" [attr.aria-pressed]="current() === 'ALL'" (click)="go({ state: 'ALL' })">All</button>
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
          <ul class="list" aria-label="Reviews" [attr.aria-busy]="reviews.isLoading()">
            @for (r of list.items; track r.ref) {
              <li>
                <a [routerLink]="['/reviews', r.ref]" class="main">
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
            <button type="button" class="btn" [disabled]="list.page === 0" (click)="go({ page: '' + (list.page - 1) })">Previous</button>
            <button
              type="button"
              class="btn"
              [disabled]="(list.page + 1) * pageSize >= list.total"
              (click)="go({ page: '' + (list.page + 1) })"
            >
              Next
            </button>
            <span class="muted">{{ list.total }} {{ list.total === 1 ? 'review' : 'reviews' }}</span>
          </footer>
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
      max-width: 980px;
      margin: 0 auto;
      padding: 28px 20px 48px;
      display: grid;
      gap: 18px;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .filters .input {
      flex: 1 1 260px;
    }
    .states {
      display: flex;
      flex-wrap: wrap;
      border: 1px solid var(--line-strong);
      border-radius: 4px;
      background: var(--surface);
    }
    .states button {
      min-height: 34px;
      padding: 0 12px;
      font-weight: 500;
      color: var(--ink-2);
    }
    .states button[aria-pressed='true'] {
      color: var(--aero-deep);
      background: var(--aero-tint);
      box-shadow: inset 0 -2px 0 var(--aero);
    }
    .list {
      background: var(--surface);
      border: 1px solid var(--line);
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
  private readonly router = inject(Router);
  protected readonly states = STATES;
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
  protected readonly shown = linkedSignal<Page<ReviewSummary> | undefined, Page<ReviewSummary> | undefined>({
    source: () => (this.reviews.hasValue() ? this.reviews.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected go(change: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: { page: null, ...change }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
