import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuditEvent, Page } from '../core/models';
import { LoadError } from '../ui/load-error';

@Component({
  selector: 'app-audit-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink],
  template: `
    <div class="page">
      <header>
        <h1>Audit log</h1>
        <p class="muted">Every change, newest first. Entries marked as seeded belong to the demo data and were not made by a person.</p>
      </header>
      @if (events.error(); as e) {
        <app-load-error [error]="e" (retry)="events.reload()" />
      } @else if (events.hasValue()) {
        <ol>
          @for (e of events.value().items; track e.id) {
            <li>
              <time class="muted" [attr.datetime]="e.occurredAt">{{ e.occurredAt | date: 'd MMM y, HH:mm' }}</time>
              <span>{{ e.summary }}</span>
              <span class="muted">{{ e.actor }}{{ e.source === 'SEED' ? ' (seeded)' : '' }}</span>
              @if (e.findingRef) {
                <a class="ref" [routerLink]="['/findings', e.findingRef]">{{ e.findingRef }}</a>
              } @else {
                <span class="ref">{{ e.entityRef }}</span>
              }
            </li>
          } @empty {
            <li>No changes have been recorded yet.</li>
          }
        </ol>
        <footer>
          <button class="btn" type="button" [disabled]="page() === 0" (click)="page.set(page() - 1)">Newer</button>
          <button class="btn" type="button" [disabled]="(page() + 1) * 25 >= events.value().total" (click)="page.set(page() + 1)">
            Older
          </button>
          <span class="muted">{{ events.value().total }} entries</span>
        </footer>
      } @else {
        <p class="muted">Loading audit log</p>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 1000px;
      margin: 0 auto;
      padding: 28px 20px 48px;
      display: grid;
      gap: 20px;
    }
    ol {
      background: var(--surface);
      border: 1px solid var(--line);
    }
    li {
      display: grid;
      grid-template-columns: 150px 1fr auto 80px;
      gap: 16px;
      padding: 10px 14px;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    footer {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    @media (max-width: 760px) {
      li {
        grid-template-columns: 1fr auto;
        gap: 2px 12px;
      }
      li span:nth-child(2) {
        grid-column: 1 / -1;
        grid-row: 1;
      }
    }
  `,
})
export class AuditLog {
  protected readonly page = signal(0);
  protected readonly events = httpResource<Page<AuditEvent>>(() => `/api/audit?page=${this.page()}&size=25`);
}
