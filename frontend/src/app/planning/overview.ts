import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { DUE_TYPE } from '../core/labels';
import { DueItem, PlanningOverview } from '../core/models';
import { waitingText } from '../reviews/review-list';
import { LoadError } from '../ui/load-error';
import { RiskMatrix } from './risk-matrix';

interface Statement {
  /** "2 of 3 findings are not resolved" */
  text: string;
  note: string | null;
  late: boolean;
  path: string;
  params?: Params;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Every number is a count of stored records, with its total and a way to the records themselves. */
export function statements(o: PlanningOverview, now = Date.now()): Statement[] {
  const c = o.counts;
  const overdue = (n: number) => (n ? `${n} overdue` : null);
  return [
    {
      text: `${c.findingsActive} of ${c.findings} findings ${plural(c.findingsActive, 'is', 'are')} not resolved`,
      note: overdue(c.findingsOverdue),
      late: c.findingsOverdue > 0,
      path: '/findings',
    },
    {
      text: `${c.actionsOpen} of ${c.actions} corrective actions ${plural(c.actionsOpen, 'is', 'are')} open`,
      note: overdue(c.actionsOverdue),
      late: c.actionsOverdue > 0,
      path: '/findings',
      params: { status: 'IN_PROGRESS' },
    },
    {
      text: `${c.reviewsPending} ${plural(c.reviewsPending, 'review waits', 'reviews wait')} for a decision`,
      note: c.oldestPendingReview ? `The oldest: ${waitingText(c.oldestPendingReview, now).toLowerCase()}` : null,
      late: false,
      path: '/reviews',
    },
    {
      text: `${o.requirements.gaps} of the ${o.requirements.applicable} requirements that apply ${plural(o.requirements.gaps, 'lacks', 'lack')} passing evidence`,
      note: null,
      late: false,
      path: '/traceability',
    },
    {
      text: `${c.workPackagesOpen} of ${c.workPackages} work packages ${plural(c.workPackagesOpen, 'is', 'are')} open`,
      note: overdue(c.workPackagesOverdue),
      late: c.workPackagesOverdue > 0,
      path: '/planning/work-packages',
    },
    {
      text: `${c.decisionsProposed} of ${c.decisions} decisions ${plural(c.decisionsProposed, 'is', 'are')} still a proposal`,
      note: null,
      late: false,
      path: '/planning/decisions',
      params: { status: 'PROPOSED' },
    },
  ];
}

export function dueTarget(d: DueItem): { path: string[]; params?: Params } {
  switch (d.type) {
    case 'FINDING':
      return { path: ['/findings', d.ref] };
    case 'ACTION':
      return { path: ['/findings', d.parent!] };
    case 'WORK_PACKAGE':
      return { path: ['/planning/work-packages'], params: { ref: d.ref } };
    case 'RISK':
      return { path: ['/planning/risks'], params: { ref: d.ref } };
  }
}

/** What is due next comes first. The counts beside it lead to the lists they were counted from. */
@Component({
  selector: 'app-planning-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RiskMatrix, RouterLink],
  template: `
    <div class="page">
      <header>
        <h1>Planning overview</h1>
      </header>
      @if (overview.error(); as e) {
        <app-load-error [error]="e" (retry)="overview.reload()" />
      } @else if (overview.hasValue()) {
        @let o = overview.value();
        <div class="columns">
          <section aria-labelledby="due-h">
            <h2 id="due-h">Overdue or due within {{ o.dueWithinDays }} days</h2>
            @if (o.due.length) {
              <ol class="due">
                @for (d of o.due; track d.type + d.ref) {
                  @let t = target(d);
                  <li [class.late]="d.overdue">
                    <time [attr.datetime]="d.dueDate"
                      >{{ d.dueDate | date: 'd MMM' }}
                      @if (d.overdue) {
                        <small>overdue</small>
                      }
                    </time>
                    <div>
                      <a [routerLink]="t.path" [queryParams]="t.params">{{ d.title }}</a>
                      <p class="muted">
                        {{ type[d.type] }} <span class="ref">{{ d.ref }}</span>, {{ d.owner }}
                      </p>
                    </div>
                  </li>
                }
              </ol>
              @if (o.dueTotal > o.due.length) {
                <p class="muted">{{ o.due.length }} of {{ o.dueTotal }} shown, the earliest first.</p>
              }
            } @else {
              <p class="notice">Nothing is overdue or due in this time.</p>
            }
          </section>
          <div class="side">
            <section aria-labelledby="state-h">
              <h2 id="state-h">All records now</h2>
              <ul class="state">
                @for (s of list(); track s.text) {
                  <li>
                    <a [routerLink]="s.path" [queryParams]="s.params">{{ s.text }}</a>
                    @if (s.note) {
                      <span [class.bad]="s.late">{{ s.note }}</span>
                    }
                  </li>
                }
              </ul>
            </section>
            <section aria-labelledby="risk-h">
              <h2 id="risk-h">
                <a routerLink="/planning/risks">{{ o.counts.risksHigh }} of {{ o.counts.risksActive }} risks on a high level</a>
              </h2>
              <app-risk-matrix [cells]="o.riskMatrix" />
            </section>
          </div>
        </div>
      } @else {
        <p class="muted">Loading overview</p>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 1360px;
      margin: 0 auto;
      padding: 20px 20px 48px;
      display: grid;
      gap: 18px;
    }
    .columns {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 420px;
      gap: 20px 28px;
      align-items: start;
    }
    section,
    .side {
      display: grid;
      gap: 10px;
    }
    .side {
      gap: 26px;
    }
    .due,
    .state {
      background: var(--surface);
      border: 1px solid var(--line);
    }
    .due li {
      display: grid;
      grid-template-columns: 84px minmax(0, 1fr);
      gap: 14px;
      padding: 12px 16px;
      border-top: 1px solid var(--line);
    }
    .due a {
      font-weight: 500;
      color: var(--ink);
    }
    li:first-child {
      border-top: 0 !important;
    }
    time {
      font-weight: 500;
      display: grid;
      align-content: start;
    }
    small {
      font-size: 12px;
      font-weight: 400;
    }
    .late time,
    .bad {
      color: var(--bad);
    }
    .late {
      box-shadow: inset 3px 0 0 var(--bad);
    }
    .state li {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 2px 12px;
      padding: 10px 14px;
      border-top: 1px solid var(--line);
      font-size: 13px;
    }
    @media (max-width: 1000px) {
      .columns {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class PlanningOverviewPage {
  protected readonly overview = httpResource<PlanningOverview>(() => '/api/planning/overview');
  protected readonly list = computed(() => (this.overview.hasValue() ? statements(this.overview.value()) : []));
  protected readonly type = DUE_TYPE;
  protected readonly target = dueTarget;
}
