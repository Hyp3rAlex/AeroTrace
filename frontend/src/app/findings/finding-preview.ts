import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FindingDetail } from '../core/models';
import { LoadError } from '../ui/load-error';
import { SeverityMark } from '../ui/severity';
import { Status } from '../ui/status';
import { ToleranceGauge } from '../ui/tolerance-gauge';

/** The essentials of one finding next to the list. Work on it happens on its own page. */
@Component({
  selector: 'app-finding-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, SeverityMark, Status, ToleranceGauge],
  template: `
    @if (finding.error(); as e) {
      <app-load-error [error]="e" (retry)="finding.reload()" />
    } @else if (finding.hasValue()) {
      @let f = finding.value();
      <header>
        <p class="line">
          <span class="ref">{{ f.ref }}</span><app-status [finding]="f.status" />
        </p>
        <h2>{{ f.title }}</h2>
        <p>{{ f.description }}</p>
        <p class="facts">
          <app-severity [value]="f.severity" /><span>{{ f.owner.displayName }}</span>
        </p>
        <a class="btn btn-primary" [routerLink]="['/findings', f.ref]">Open finding</a>
      </header>
      <section aria-label="Cause">
        <p class="line">
          <strong>{{ f.requirement.title }}</strong><a class="ref" routerLink="/traceability" [queryParams]="{ ref: f.requirement.ref }">{{
            f.requirement.ref
          }}</a>
        </p>
        <p class="muted">{{ f.requirement.acceptanceCriteria }}</p>
        @if (f.inspection.measuredValue !== null) {
          <app-tolerance-gauge
            [value]="f.inspection.measuredValue"
            [min]="f.requirement.minValue"
            [max]="f.requirement.maxValue"
            [unit]="f.inspection.unit"
          />
        }
        <p>
          <a [routerLink]="['/assets', f.asset.ref]" [queryParams]="{ component: f.component.ref }">{{ f.component.name }}</a>,
          {{ f.asset.name }}
        </p>
      </section>
      <section aria-label="Progress">
        <h3>Progress</h3>
        <p>{{ done(f) }} of {{ f.actions.length }} corrective actions done</p>
        @for (c of f.commands; track c.command) {
          @if (c.reason) {
            <p class="muted">{{ c.reason }}</p>
          }
        }
        <h3>Latest events</h3>
        <ol>
          @for (e of latest(f); track e.id) {
            <li>
              {{ e.summary }}<span class="muted">{{ e.occurredAt | date: 'd MMM y' }}, {{ e.actor }}</span>
            </li>
          }
        </ol>
        <a routerLink="/timeline" [queryParams]="{ record: f.ref }">Show timeline</a>
      </section>
    } @else {
      <p class="muted">Loading finding</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      align-content: start;
      background: var(--surface);
      border: 1px solid var(--line);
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
      gap: 4px 18px;
    }
    .btn {
      justify-self: start;
    }
    strong {
      font-weight: 500;
    }
    li {
      display: grid;
      padding: 5px 0;
    }
  `,
})
export class FindingPreview {
  readonly ref = input.required<string>();
  protected readonly finding = httpResource<FindingDetail>(() => `/api/findings/${encodeURIComponent(this.ref())}`);

  protected done(f: FindingDetail): number {
    return f.actions.filter((a) => a.status === 'DONE').length;
  }
  protected latest(f: FindingDetail): FindingDetail['history'] {
    return [...f.history].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 3);
  }
}
