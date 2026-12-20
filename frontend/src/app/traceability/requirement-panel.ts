import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, toProblem } from '../core/api';
import { EDGE_TYPE, EVIDENCE_CHECK, EVIDENCE_STATUS, REQUIREMENT_CATEGORY } from '../core/labels';
import { Evidence, RequirementDetail } from '../core/models';
import { Session } from '../core/session';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';

/** One requirement with every planned check, its newest result and its neighbours. */
@Component({
  selector: 'app-requirement-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Status],
  templateUrl: './requirement-panel.html',
  styleUrl: './requirement-panel.css',
})
export class RequirementPanel {
  readonly ref = input.required<string>();
  readonly changed = output<void>();
  protected readonly session = inject(Session);
  private readonly api = inject(Api);

  protected readonly status = EVIDENCE_STATUS;
  protected readonly check = EVIDENCE_CHECK;
  protected readonly category = REQUIREMENT_CATEGORY;
  protected readonly relation = EDGE_TYPE;
  protected readonly detail = httpResource<RequirementDetail>(() => `/api/requirements/${encodeURIComponent(this.ref())}`);

  protected readonly linking = linkedSignal({ source: this.ref, computation: () => false });
  protected readonly query = linkedSignal({ source: this.ref, computation: () => '' });
  protected readonly problem = linkedSignal<string, string | null>({ source: this.ref, computation: () => null });
  protected readonly keys = httpResource<string[]>(
    () => (this.linking() ? { url: '/api/test-keys', params: { q: this.query() } } : undefined),
    {
      defaultValue: [],
    },
  );
  private readonly busy = signal(false);

  protected link(event: SubmitEvent, key: string, rationale: string): Promise<void> {
    event.preventDefault();
    return this.run(async () => {
      this.detail.set(await firstValueFrom(this.api.linkTest(this.ref(), key.trim(), rationale.trim())));
      this.linking.set(false);
    });
  }
  protected unlink(e: Evidence): Promise<void> {
    return this.run(async () => this.detail.set(await firstValueFrom(this.api.unlinkTest(this.ref(), e.target))));
  }

  private async run(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work();
      this.changed.emit();
    } catch (error) {
      this.problem.set(toProblem(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
