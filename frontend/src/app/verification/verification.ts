import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { RUN_SOURCE, RUN_STATUS } from '../core/labels';
import { Page, RunSummary } from '../core/models';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { RunReport } from './run-report';

const PAGE_SIZE = 12;

/** History on the left, one run on the right. Without a reference in the address the newest run is shown. */
@Component({
  selector: 'app-verification',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, RouterLinkActive, RunReport, Status],
  templateUrl: './verification.html',
  styleUrl: './verification.css',
})
export class Verification {
  readonly ref = input<string>();
  protected readonly page = signal(0);
  protected readonly status = signal('');
  protected readonly source = signal('');
  protected readonly pageSize = PAGE_SIZE;
  protected readonly runStatus = RUN_STATUS;
  protected readonly runSource = RUN_SOURCE;

  protected readonly latest = httpResource<Page<RunSummary>>(() => '/api/verification/runs?size=1');
  protected readonly runs = httpResource<Page<RunSummary>>(() => {
    const params: Record<string, string | number> = { page: this.page(), size: PAGE_SIZE };
    if (this.status()) params['status'] = this.status();
    if (this.source()) params['source'] = this.source();
    return { url: '/api/verification/runs', params };
  });
  protected readonly latestRef = computed(() => (this.latest.hasValue() ? this.latest.value().items[0]?.ref : undefined));
  protected readonly selected = computed(() => this.ref() ?? this.latestRef());

  protected filter(target: 'status' | 'source', value: string): void {
    this[target].set(value);
    this.page.set(0);
  }
}
