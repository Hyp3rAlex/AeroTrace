import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REVIEW_STATE } from '../core/labels';
import { ReviewDetail } from '../core/models';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { ToleranceGauge } from '../ui/tolerance-gauge';
import { waitingText } from './review-list';

/**
 * The chain a reviewer checks, next to the inbox: what was wrong, what was done and what is offered as proof.
 * The decision itself is taken on the review page, where the server's rules are shown in full.
 */
@Component({
  selector: 'app-review-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, SeverityMark, Status, ToleranceGauge],
  template: `
    @if (detail.error(); as e) {
      <app-load-error [error]="e" (retry)="detail.reload()" />
    } @else if (detail.hasValue()) {
      @let r = detail.value().review;
      @let f = detail.value().finding;
      <header>
        <p class="line">
          <span class="ref">{{ r.ref }}</span><app-status [state]="state[r.outcome ?? 'PENDING']" />
        </p>
        <h2>{{ f.title }}</h2>
        <p class="facts">
          <span class="ref">{{ f.ref }}</span><app-severity [value]="f.severity" /><span>{{ f.component.name }}, {{ f.asset.name }}</span>
        </p>
        <p class="muted">
          @if (r.decidedAt) {
            Decided by {{ r.reviewer?.displayName }} on {{ r.decidedAt | date: 'd MMM y' }}
          } @else {
            {{ waiting(r.submittedAt) }}, submitted by {{ r.submittedBy.displayName }}
          }
        </p>
        <a class="btn btn-primary" [routerLink]="['/reviews', r.ref]">{{ r.decidedAt ? 'Open review' : 'Open review to decide' }}</a>
      </header>
      <section aria-label="What was wrong">
        <h3>What was wrong</h3>
        <p class="line">
          <strong>{{ f.requirement.title }}</strong><span class="ref">{{ f.requirement.ref }}</span>
        </p>
        @if (f.inspection.measuredValue !== null) {
          <app-tolerance-gauge
            [value]="f.inspection.measuredValue"
            [min]="f.requirement.minValue"
            [max]="f.requirement.maxValue"
            [unit]="f.inspection.unit"
          />
        }
        <p>{{ f.inspection.observation }}</p>
        <p class="muted">{{ f.inspection.ref }}, {{ f.inspection.performedOn | date: 'd MMM y' }}</p>
      </section>
      <section aria-label="What was done">
        <h3>What was done</h3>
        <p>{{ done() }} of {{ f.actions.length }} corrective {{ f.actions.length === 1 ? 'action' : 'actions' }} done</p>
      </section>
      @if (evidence(); as e) {
        <section aria-label="Evidence offered">
          <h3>Evidence offered</h3>
          @if (e.measuredValue !== null) {
            <app-tolerance-gauge [value]="e.measuredValue" [min]="f.requirement.minValue" [max]="f.requirement.maxValue" [unit]="e.unit" />
          }
          <p>{{ e.observation }}</p>
          <p class="muted">{{ e.ref }}, {{ e.performedOn | date: 'd MMM y' }}, {{ e.inspector.displayName }}</p>
        </section>
      }
    } @else {
      <p class="muted">Loading review</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      align-content: start;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      font-size: 13px;
    }
    :host > * {
      display: grid;
      gap: 8px;
      padding: 16px;
    }
    section {
      border-top: 1px solid var(--line);
    }
    .line {
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 14px;
    }
    .btn {
      justify-self: start;
    }
    strong {
      font-weight: 500;
    }
  `,
})
export class ReviewPreview {
  readonly ref = input.required<string>();
  protected readonly detail = httpResource<ReviewDetail>(() => `/api/reviews/${encodeURIComponent(this.ref())}`);
  protected readonly state = REVIEW_STATE;
  protected readonly waiting = waitingText;
  protected readonly done = computed(() =>
    this.detail.hasValue() ? this.detail.value().finding.actions.filter((a) => a.status === 'DONE').length : 0,
  );
  /** The inspection this submission offers as proof, as stored with the review. */
  protected readonly evidence = computed(() => {
    if (!this.detail.hasValue()) return null;
    const { review, finding } = this.detail.value();
    return finding.reviews.find((r) => r.ref === review.ref)?.evidence ?? null;
  });
}
