import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DECISION_STATUS } from '../core/labels';
import { Decision, Page } from '../core/models';
import { Session } from '../core/session';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { PlanningForms } from './planning-forms';
import { Register } from './register';

@Component({
  selector: 'app-decisions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Status],
  template: `
    <div class="page" [class.open]="!!ref()">
      <header class="head">
        <div>
          <h1>Decisions</h1>
          <p class="muted">
            An engineer proposes, a reviewer decides. A decided record stays as it is and can only be replaced by a new one.
          </p>
        </div>
        @if (session.isEngineer()) {
          <button type="button" class="btn btn-primary" (click)="create()">Propose a decision</button>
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
          aria-label="Search decisions"
          placeholder="Reference, title or linked record"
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
              <ul class="list" aria-label="Decisions" [attr.aria-busy]="list.isLoading()">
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
                    <p class="muted">
                      Proposed by {{ r.proposedBy.displayName }}{{ r.decidedBy ? ', decided by ' + r.decidedBy.displayName : '' }}
                    </p>
                    <span class="muted">{{ r.workPackage?.ref ?? '' }}</span>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="notice">
              No decision matches these filters.
              <button type="button" class="underline" (click)="go({ q: null, status: null })">Clear filters</button>
            </p>
          }
          @if (ref()) {
            <aside aria-label="Selected decision">
              <button type="button" class="btn btn-quiet close" (click)="go({ ref: null })">Close details</button>
              @if (detail.error(); as e) {
                <app-load-error [error]="e" (retry)="detail.reload()" />
              } @else if (detail.hasValue()) {
                @let d = detail.value();
                <div class="panel">
                  <header>
                    <p class="line">
                      <span class="ref">{{ d.ref }}</span><app-status [state]="label[d.status]" />
                    </p>
                    <h2>{{ d.title }}</h2>
                    @if (d.supersededBy) {
                      <p class="notice">
                        Replaced by&ngsp;<a [routerLink]="[]" [queryParams]="{ ref: d.supersededBy }" queryParamsHandling="merge">{{
                          d.supersededBy
                        }}</a>
                      </p>
                    }
                    @if (d.supersedes; as old) {
                      <p>
                        {{ d.status === 'PROPOSED' ? 'Would replace' : 'Replaces' }}
                        <a [routerLink]="[]" [queryParams]="{ ref: old.ref }" queryParamsHandling="merge">{{ old.ref }} {{ old.title }}</a>
                      </p>
                    }
                  </header>
                  <section aria-label="Decision record">
                    <dl>
                      <div>
                        <dt>Context</dt>
                        <dd class="text">{{ d.context }}</dd>
                      </div>
                      <div>
                        <dt>Alternatives considered</dt>
                        <dd class="text">{{ d.alternatives }}</dd>
                      </div>
                      <div>
                        <dt>Outcome</dt>
                        <dd class="text">{{ d.outcome }}</dd>
                      </div>
                      <div>
                        <dt>Reasons</dt>
                        <dd class="text">{{ d.rationale }}</dd>
                      </div>
                      @if (d.workPackage || d.requirement || d.review) {
                        <div>
                          <dt>Linked records</dt>
                          @if (d.workPackage; as w) {
                            <dd>
                              <a routerLink="/planning/work-packages" [queryParams]="{ ref: w.ref }">{{ w.ref }} {{ w.title }}</a>
                            </dd>
                          }
                          @if (d.requirement; as q) {
                            <dd>
                              <a routerLink="/traceability" [queryParams]="{ ref: q.ref }">{{ q.ref }} {{ q.title }}</a>
                            </dd>
                          }
                          @if (d.review; as v) {
                            <dd>
                              <a [routerLink]="['/reviews', v.ref]">{{ v.ref }} {{ v.title }}</a>
                            </dd>
                          }
                        </div>
                      }
                    </dl>
                  </section>
                  <section aria-label="Decision">
                    @if (d.decidedBy) {
                      <p class="muted">Decided by {{ d.decidedBy.displayName }}, {{ d.decidedAt | date: 'd MMM y, HH:mm' }}</p>
                      <p class="text">{{ d.decisionNote }}</p>
                    } @else {
                      <p class="muted">Proposed by {{ d.proposedBy.displayName }}. A reviewer decides.</p>
                    }
                    <div class="buttons">
                      @if (d.status === 'PROPOSED' && session.has('REVIEWER')) {
                        <button type="button" class="btn btn-primary" (click)="decide(d, true)">Accept decision</button>
                        <button type="button" class="btn" (click)="decide(d, false)">Reject proposal</button>
                      }
                      @if (d.status === 'PROPOSED' && session.isEngineer()) {
                        <button type="button" class="btn" (click)="edit(d)">Edit proposal</button>
                      }
                      @if (d.status === 'ACCEPTED' && session.isEngineer()) {
                        <button type="button" class="btn" (click)="replace(d)">Propose a replacement</button>
                      }
                      <a class="btn btn-quiet" routerLink="/timeline" [queryParams]="{ record: d.ref }">Show history</a>
                    </div>
                  </section>
                </div>
              } @else {
                <p class="muted">Loading decision</p>
              }
            </aside>
          }
        </div>
        <footer>
          <button type="button" class="btn" [disabled]="l.page === 0" (click)="go({ page: '' + (l.page - 1) })">Previous</button>
          <button type="button" class="btn" [disabled]="(l.page + 1) * pageSize >= l.total" (click)="go({ page: '' + (l.page + 1) })">
            Next
          </button>
          <span class="muted">{{ l.total }} {{ l.total === 1 ? 'decision' : 'decisions' }}</span>
        </footer>
      } @else {
        <p class="muted">Loading decisions</p>
      }
    </div>
  `,
  styleUrl: './planning.css',
})
export class Decisions extends Register<Decision> {
  protected readonly session = inject(Session);
  private readonly forms = inject(PlanningForms);
  protected readonly label = DECISION_STATUS;
  protected readonly statuses = Object.entries(DECISION_STATUS).map(([value, s]) => ({ value, label: s.label }));
  protected readonly list = httpResource<Page<Decision>>(() => ({ url: '/api/planning/decisions', params: this.params() }));
  protected readonly shown = this.keep(this.list);
  protected readonly detail = httpResource<Decision>(() =>
    this.ref() ? `/api/planning/decisions/${encodeURIComponent(this.ref()!)}` : undefined,
  );

  protected create(): void {
    this.run(() => this.forms.decision());
  }
  protected edit(current: Decision): void {
    this.run(() => this.forms.decision(current));
  }
  protected replace(current: Decision): void {
    this.run(() => this.forms.decision(undefined, current));
  }
  protected decide(current: Decision, accept: boolean): void {
    this.run(() => this.forms.decide(current, accept));
  }
  private run(form: () => Promise<Decision | undefined>): void {
    void this.save(
      async () => (await form())?.ref,
      () => this.refresh(),
    );
  }
  private refresh(): void {
    this.list.reload();
    this.detail.reload();
  }
}
