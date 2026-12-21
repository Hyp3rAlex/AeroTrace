import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DECISION_STATUS, RISK_LEVEL, RISK_STATUS, WORK_PACKAGE_STATUS } from '../core/labels';
import { Page, WorkPackage, WorkPackageDetail } from '../core/models';
import { Session } from '../core/session';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { PlanningForms } from './planning-forms';
import { Register } from './register';

@Component({
  selector: 'app-work-packages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Status],
  template: `
    <div class="page" [class.open]="!!ref()">
      <header class="head">
        <div>
          <h1>Work packages</h1>
          <p class="muted">Planned work with an owner, a result and a date. Corrective actions, risks and decisions are linked to it.</p>
        </div>
        @if (session.isEngineer()) {
          <button type="button" class="btn btn-primary" (click)="create()">New work package</button>
        }
      </header>
      @if (problem(); as p) {
        <p class="notice notice-bad" role="alert">{{ p }}</p>
      }
      <form class="filters" (submit)="$event.preventDefault()">
        <input
          type="search"
          class="input"
          maxlength="100"
          aria-label="Search work packages"
          placeholder="Reference, title or owner"
          [value]="q() ?? ''"
          (input)="go({ q: $any($event.target).value || null })"
        />
        <select class="input" aria-label="Filter by status" (change)="go({ status: $any($event.target).value || null })">
          <option value="">All states</option>
          @for (s of statuses; track s.value) {
            <option [value]="s.value" [selected]="s.value === status()">{{ s.label }}</option>
          }
        </select>
      </form>
      @if (list.error(); as e) {
        <app-load-error [error]="e" (retry)="list.reload()" />
      } @else if (shown(); as l) {
        <div class="split">
          @if (l.items.length) {
            <div>
              <ul class="list" aria-label="Work packages" [attr.aria-busy]="list.isLoading()">
                @for (r of l.items; track r.ref) {
                  <li [class.on]="r.ref === ref()">
                    <a
                      class="main"
                      [routerLink]="[]"
                      [queryParams]="{ ref: r.ref }"
                      queryParamsHandling="merge"
                      [attr.aria-current]="r.ref === ref() ? 'true' : null"
                      ><span class="ref">{{ r.ref }}</span
                      ><strong>{{ r.title }}</strong></a
                    >
                    <app-status [state]="label[r.status]" />
                    <p class="muted">{{ r.owner.displayName }}, {{ r.actionsDone }} of {{ r.actions }} actions done</p>
                    <span [class.late]="r.overdue">{{ r.dueDate | date: 'd MMM y' }}{{ r.overdue ? ' (overdue)' : '' }}</span>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="notice">
              No work package matches these filters.
              <button type="button" class="underline" (click)="go({ q: null, status: null })">Clear filters</button>
            </p>
          }
          @if (ref()) {
            <aside aria-label="Selected work package">
              <button type="button" class="btn btn-quiet close" (click)="go({ ref: null })">Close details</button>
              @if (detail.error(); as e) {
                <app-load-error [error]="e" (retry)="detail.reload()" />
              } @else if (detail.hasValue()) {
                @let d = detail.value();
                @let w = d.workPackage;
                <div class="panel">
                  <header>
                    <p class="line">
                      <span class="ref">{{ w.ref }}</span><app-status [state]="label[w.status]" />
                    </p>
                    <h2>{{ w.title }}</h2>
                    <p class="text">{{ w.scope }}</p>
                    <dl>
                      <div>
                        <dt>Deliverable</dt>
                        <dd class="text">{{ w.deliverable }}</dd>
                      </div>
                      <div>
                        <dt>Owner</dt>
                        <dd>{{ w.owner.displayName }}</dd>
                      </div>
                      <div>
                        <dt>Due</dt>
                        <dd [class.late]="w.overdue">{{ w.dueDate | date: 'd MMM y' }}{{ w.overdue ? ' (overdue)' : '' }}</dd>
                      </div>
                    </dl>
                    @if (session.isEngineer()) {
                      <div class="buttons"><button type="button" class="btn" (click)="edit(d)">Edit work package</button></div>
                    }
                  </header>
                  <section aria-labelledby="wp-actions">
                    <h3 id="wp-actions">Corrective actions</h3>
                    <ul class="items">
                      @for (a of d.actions; track a.ref) {
                        <li>
                          <span>{{ a.description }}</span>
                          <span class="muted"
                            >{{ a.ref }}, {{ a.status === 'DONE' ? 'done' : 'open, due ' + (a.dueDate | date: 'd MMM y') }},
                            <a [routerLink]="['/findings', a.findingRef]">{{ a.findingRef }}</a></span
                          >
                        </li>
                      } @empty {
                        <li class="muted">None linked.</li>
                      }
                    </ul>
                  </section>
                  <section aria-labelledby="wp-risks">
                    <h3 id="wp-risks">Risks</h3>
                    <ul class="items">
                      @for (k of d.risks; track k.ref) {
                        <li>
                          <a routerLink="/planning/risks" [queryParams]="{ ref: k.ref }">{{ k.title }}</a>
                          <span class="muted"
                            >{{ k.ref }}, {{ riskStatus[k.status].label }}, level {{ level[k.level] }} ({{ k.score }})</span
                          >
                        </li>
                      } @empty {
                        <li class="muted">None linked.</li>
                      }
                    </ul>
                  </section>
                  <section aria-labelledby="wp-decisions">
                    <h3 id="wp-decisions">Decisions</h3>
                    <ul class="items">
                      @for (k of d.decisions; track k.ref) {
                        <li>
                          <a routerLink="/planning/decisions" [queryParams]="{ ref: k.ref }">{{ k.title }}</a>
                          <span class="muted">{{ k.ref }}, {{ decisionStatus[k.status].label }}</span>
                        </li>
                      } @empty {
                        <li class="muted">None linked.</li>
                      }
                    </ul>
                  </section>
                  <section aria-labelledby="wp-history">
                    <h3 id="wp-history">History</h3>
                    <ol class="items">
                      @for (e of d.history; track e.id) {
                        <li>
                          <span>{{ e.summary }}</span><span class="muted"
                            >{{ e.occurredAt | date: 'd MMM y, HH:mm' }}, {{ e.actor }}{{ e.source === 'SEED' ? ' (seeded)' : '' }}</span
                          >
                        </li>
                      }
                    </ol>
                  </section>
                </div>
              } @else {
                <p class="muted">Loading work package</p>
              }
            </aside>
          }
        </div>
        <footer>
          <button type="button" class="btn" [disabled]="l.page === 0" (click)="go({ page: '' + (l.page - 1) })">Previous</button>
          <button type="button" class="btn" [disabled]="(l.page + 1) * pageSize >= l.total" (click)="go({ page: '' + (l.page + 1) })">
            Next
          </button>
          <span class="muted">{{ l.total }} {{ l.total === 1 ? 'work package' : 'work packages' }}</span>
        </footer>
      } @else {
        <p class="muted">Loading work packages</p>
      }
    </div>
  `,
  styleUrl: './planning.css',
})
export class WorkPackages extends Register<WorkPackage> {
  protected readonly session = inject(Session);
  private readonly forms = inject(PlanningForms);
  protected readonly label = WORK_PACKAGE_STATUS;
  protected readonly statuses = Object.entries(WORK_PACKAGE_STATUS).map(([value, s]) => ({ value, label: s.label }));
  protected readonly list = httpResource<Page<WorkPackage>>(() => ({ url: '/api/planning/work-packages', params: this.params() }));
  protected readonly shown = this.keep(this.list);
  protected readonly detail = httpResource<WorkPackageDetail>(() =>
    this.ref() ? `/api/planning/work-packages/${encodeURIComponent(this.ref()!)}` : undefined,
  );
  protected readonly riskStatus = RISK_STATUS;
  protected readonly decisionStatus = DECISION_STATUS;
  protected readonly level = RISK_LEVEL;

  protected create(): void {
    void this.save(
      async () => (await this.forms.workPackage())?.workPackage.ref,
      () => this.refresh(),
    );
  }
  protected edit(current: WorkPackageDetail): void {
    void this.save(
      async () => (await this.forms.workPackage(current))?.workPackage.ref,
      () => this.refresh(),
    );
  }
  private refresh(): void {
    this.list.reload();
    this.detail.reload();
  }
}
