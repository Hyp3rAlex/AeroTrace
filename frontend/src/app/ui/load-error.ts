import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { toProblem } from '../core/api';

@Component({
  selector: 'app-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="notice notice-bad" role="alert">
    <span>{{ message() }}</span> <button type="button" class="underline font-medium" (click)="retry.emit()">Try again</button>
  </p>`,
  styles: `
    :host {
      display: block;
      margin: 16px;
    }
  `,
})
export class LoadError {
  readonly error = input.required<unknown>();
  readonly retry = output<void>();
  protected readonly message = computed(() => toProblem(this.error()).message);
}
