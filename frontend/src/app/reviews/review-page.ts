import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toProblem } from '../core/api';
import { COMMAND, REVIEW_STATE } from '../core/labels';
import { Command, FindingDetail, ReviewDetail } from '../core/models';
import { Forms } from '../ui/forms';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { ToleranceGauge, marginText } from '../ui/tolerance-gauge';
import { waitingText } from './review-list';

/** One submission: what was wrong, what was done, what is offered as proof, and the decision. */
@Component({
  selector: 'app-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, SeverityMark, Status, ToleranceGauge],
  templateUrl: './review-page.html',
  styleUrl: './review-page.css',
})
export class ReviewPage {
  readonly ref = input.required<string>();
  private readonly forms = inject(Forms);
  private readonly decision = viewChild<ElementRef<HTMLElement>>('decision');
  protected readonly detail = httpResource<ReviewDetail>(() => `/api/reviews/${encodeURIComponent(this.ref())}`);
  protected readonly problem = signal<string | null>(null);
  private busy = false;
  protected readonly state = REVIEW_STATE;
  protected readonly commandLabel = COMMAND;
  protected readonly waiting = waitingText;
  protected readonly margin = marginText;

  /** The full record of this submission, including notes and evidence. */
  protected readonly record = computed(() => {
    if (!this.detail.hasValue()) return null;
    const { review, finding } = this.detail.value();
    return finding.reviews.find((r) => r.ref === review.ref) ?? null;
  });
  protected readonly others = computed(() =>
    this.detail.hasValue() ? this.detail.value().finding.reviews.filter((r) => r.ref !== this.detail.value()!.review.ref) : [],
  );
  protected readonly followUps = computed(() =>
    this.detail.hasValue() ? this.detail.value().finding.actions.filter((a) => a.requestedByReview === this.ref()) : [],
  );
  /** Reopening concerns the finding and not this submission, so it stays on the finding page. */
  protected readonly commands = computed(() =>
    this.detail.hasValue() && !this.detail.value().review.outcome
      ? this.detail.value().finding.commands.filter((c) => c.command === 'APPROVE' || c.command === 'REJECT')
      : [],
  );

  protected async decide(finding: FindingDetail, command: Command): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.problem.set(null);
    try {
      await this.forms.transition(finding, command);
    } catch (error) {
      this.problem.set(toProblem(error).message);
    } finally {
      this.busy = false;
      this.detail.reload(); // also after cancelling, because the dialog may have shown a conflict
      setTimeout(() => document.activeElement === document.body && this.decision()?.nativeElement.focus());
    }
  }
}
