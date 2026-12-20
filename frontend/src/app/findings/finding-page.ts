import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toProblem } from '../core/api';
import { COMMAND, REVIEW_STATE } from '../core/labels';
import { Action, Command, FindingDetail } from '../core/models';
import { Session } from '../core/session';
import { Forms } from '../ui/forms';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { ToleranceGauge } from '../ui/tolerance-gauge';

/** One finding as a trace: requirement, inspection, corrective actions, review. The steps come from the server. */
@Component({
  selector: 'app-finding-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, SeverityMark, Status, ToleranceGauge],
  templateUrl: './finding-page.html',
  styleUrl: './finding-page.css',
})
export class FindingPage {
  readonly ref = input.required<string>();
  protected readonly session = inject(Session);
  private readonly forms = inject(Forms);
  protected readonly finding = httpResource<FindingDetail>(() => `/api/findings/${encodeURIComponent(this.ref())}`);
  private readonly steps = viewChild<ElementRef<HTMLElement>>('steps');
  protected readonly problem = signal<string | null>(null);
  /** Guards against double clicks. Buttons stay enabled, because a disabled trigger cannot take focus back from a dialog. */
  private busy = false;
  protected readonly commandLabel = COMMAND;
  protected readonly reviewState = REVIEW_STATE;
  protected readonly canEdit = computed(() => this.session.isEngineer() && this.finding.hasValue() && this.finding.value().editable);
  protected readonly waitingFor = computed(() => {
    if (!this.finding.hasValue() || this.finding.value().commands.length) return null;
    const status = this.finding.value().status;
    if (status === 'RESOLVED') return 'This finding is resolved. A reviewer can reopen it.';
    return status === 'AWAITING_VERIFICATION'
      ? 'Waiting for a reviewer to check the evidence.'
      : 'Waiting for an engineer to continue the work.';
  });

  protected edit(f: FindingDetail): Promise<void> {
    return this.run(() => this.forms.editFinding(f));
  }
  protected addAction(f: FindingDetail): Promise<void> {
    return this.run(() => this.forms.addAction(f));
  }
  protected complete(action: Action): Promise<void> {
    return this.run(() => this.forms.completeAction(action));
  }
  protected step(f: FindingDetail, command: Command): Promise<void> {
    return this.run(() => this.forms.transition(f, command));
  }

  private async run(work: () => Promise<FindingDetail | undefined>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.problem.set(null);
    try {
      const updated = await work();
      if (updated) this.finding.set(updated);
      else this.finding.reload(); // a cancelled dialog may have shown a conflict, so fetch the current state
    } catch (error) {
      this.problem.set(toProblem(error).message);
      this.finding.reload();
    } finally {
      this.busy = false;
      // a finished step removes its button; continue at the place where the next one appears
      setTimeout(() => document.activeElement === document.body && this.steps()?.nativeElement.focus());
    }
  }
}
