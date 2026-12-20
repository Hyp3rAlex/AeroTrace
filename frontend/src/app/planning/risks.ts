import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMPACT, LIKELIHOOD, RISK_LEVEL, RISK_STATUS } from '../core/labels';
import { Page, Risk } from '../core/models';
import { Session } from '../core/session';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { PlanningForms } from './planning-forms';
import { Register } from './register';

@Component({
  selector: 'app-risks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Status],
  template: `
    <div class="page" [class.open]="!!ref()">
      <header class="head">
        <div>
          <h1>Risks</h1>
          <p class="muted">
            Likelihood times impact, each from 1 to 5: up to 5 is low, 6 to 12 medium, from 15 high. A planning aid for this demo, not a
            safety assessment.
          </p>
        </div>
        @if (session.isEngineer()) {
          <button type="button" class="btn btn-primary" (click)="create()">New risk</button>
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
          aria-label="Search risks"
          placeholder="Reference, title, owner or work package"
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
              <ul class="list" aria-label="Risks" [attr.aria-busy]="list.isLoading()">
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
                    <p class="muted">{{ r.owner.displayName }}, due {{ r.dueDate | date: 'd MMM y' }}{{ r.overdue ? ' (overdue)' : '' }}</p>
                    <span
                      >Score {{ r.score }}, {{ level[r.level] }}
                      @if (r.residualScore !== null && r.residualLevel) {
                        <span class="muted">then {{ r.residualScore }}, {{ level[r.residualLevel] }}</span>
                      }
                    </span>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="notice">
              No risk matches these filters.
              <button type="button" class="underline" (click)="go({ q: null, status: null })">Clear filters</button>
            </p>
          }
          @if (ref()) {
            <aside aria-label="Selected risk">
              <button type="button" class="btn btn-quiet close" (click)="go({ ref: null })">Close details</button>
              @if (detail.error(); as e) {
                <app-load-error [error]="e" (retry)="detail.reload()" />
              } @else if (detail.hasValue()) {
                @let r = detail.value();
                <div class="panel">
                  <header>
                    <p class="line">
                      <span class="ref">{{ r.ref }}</span><app-status [state]="label[r.status]" />
                    </p>
                    <h2>{{ r.title }}</h2>
                    <p class="text">{{ r.description }}</p>
                  </header>
                  <section aria-label="Assessment">
                    <dl>
                      <div>
                        <dt>Now</dt>
                        <dd>{{ rating(r.likelihood, r.impact) }}: score {{ r.score }}, {{ level[r.level] }}</dd>
                      </div>
                      <div>
                        <dt>Mitigation</dt>
                        <dd class="text">{{ r.mitigation }}</dd>
                      </div>
                      <div>
                        <dt>After mitigation</dt>
                        <dd>
                          @if (r.residualLikelihood && r.residualImpact && r.residualLevel) {
                            {{ rating(r.residualLikelihood, r.residualImpact) }}: score {{ r.residualScore }}, {{ level[r.residualLevel] }}
                          } @else {
                            Not assessed yet
                          }
                        </dd>
                      </div>
                      <div>
                        <dt>Owner and date</dt>
                        <dd [class.late]="r.overdue">
                          {{ r.owner.displayName }}, {{ r.dueDate | date: 'd MMM y' }}{{ r.overdue ? ' (overdue)' : '' }}
                        </dd>
                      </div>
                      @if (r.workPackage; as w) {
                        <div>
                          <dt>Work package</dt>
                          <dd>
                            <a routerLink="/planning/work-packages" [queryParams]="{ ref: w.ref }">{{ w.ref }} {{ w.title }}</a>
                          </dd>
                        </div>
                      }
                    </dl>
                    <div class="buttons">
                      @if (session.isEngineer()) {
                        <button type="button" class="btn" (click)="edit(r)">Edit risk</button>
                      }
                      <a class="btn btn-quiet" routerLink="/timeline" [queryParams]="{ record: r.ref }">Show history</a>
                    </div>
                  </section>
                </div>
              } @else {
                <p class="muted">Loading risk</p>
              }
            </aside>
          }
        </div>
        <footer>
          <button type="button" class="btn" [disabled]="l.page === 0" (click)="go({ page: '' + (l.page - 1) })">Previous</button>
          <button type="button" class="btn" [disabled]="(l.page + 1) * pageSize >= l.total" (click)="go({ page: '' + (l.page + 1) })">
            Next
          </button>
          <span class="muted">{{ l.total }} {{ l.total === 1 ? 'risk' : 'risks' }}</span>
        </footer>
      } @else {
        <p class="muted">Loading risks</p>
      }
    </div>
  `,
  styleUrl: './planning.css',
})
export class Risks extends Register<Risk> {
  protected readonly session = inject(Session);
  private readonly forms = inject(PlanningForms);
  protected readonly label = RISK_STATUS;
  protected readonly statuses = Object.entries(RISK_STATUS).map(([value, s]) => ({ value, label: s.label }));
  protected readonly list = httpResource<Page<Risk>>(() => ({ url: '/api/planning/risks', params: this.params() }));
  protected readonly shown = this.keep(this.list);
  protected readonly detail = httpResource<Risk>(() => (this.ref() ? `/api/planning/risks/${encodeURIComponent(this.ref()!)}` : undefined));
  protected readonly level = RISK_LEVEL;

  protected rating(likelihood: number, impact: number): string {
    return `${LIKELIHOOD[likelihood - 1]}, ${IMPACT[impact - 1].toLowerCase()} impact`;
  }
  protected create(): void {
    void this.save(
      async () => (await this.forms.risk())?.ref,
      () => this.refresh(),
    );
  }
  protected edit(current: Risk): void {
    void this.save(
      async () => (await this.forms.risk(current))?.ref,
      () => this.refresh(),
    );
  }
  private refresh(): void {
    this.list.reload();
    this.detail.reload();
  }
}
