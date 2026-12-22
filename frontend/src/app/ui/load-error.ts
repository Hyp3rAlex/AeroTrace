import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toProblem } from '../core/api';

/**
 * A load that failed. A refusal by role or a missing record cannot be fixed by trying again,
 * so those get a plain explanation and a way back instead of a retry button.
 */
@Component({
  selector: 'app-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @switch (kind()) {
      @case ('forbidden') {
        <div class="state" role="alert">
          <h2>No access</h2>
          <p class="muted">{{ message() }} Ask a reviewer or an administrator if you need this page.</p>
          <a class="btn" routerLink="/assets">Go to assets</a>
        </div>
      }
      @case ('missing') {
        <div class="state" role="alert">
          <h2>Not found</h2>
          <p class="muted">{{ message() }}</p>
          <a class="btn" routerLink="/assets">Go to assets</a>
        </div>
      }
      @default {
        <p class="notice notice-bad" role="alert">
          <span>{{ message() }}</span> <button type="button" class="underline font-medium" (click)="retry.emit()">Try again</button>
        </p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      margin: 16px;
    }
    .state {
      display: grid;
      justify-items: start;
      gap: 8px;
      max-width: 56ch;
      padding: 24px;
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      background: var(--surface);
    }
    .state .btn {
      margin-top: 8px;
    }
  `,
})
export class LoadError {
  readonly error = input.required<unknown>();
  readonly retry = output<void>();
  protected readonly message = computed(() => toProblem(this.error()).message);
  protected readonly kind = computed(() => {
    const e = this.error();
    if (!(e instanceof HttpErrorResponse)) return 'other';
    return e.status === 403 ? 'forbidden' : e.status === 404 ? 'missing' : 'other';
  });
}
