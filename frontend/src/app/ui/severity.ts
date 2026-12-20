import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SEVERITY } from '../core/labels';
import { Severity } from '../core/models';

/** Severity as filled bars plus the word. It uses no status colour, because severity is not a status. */
@Component({
  selector: 'app-severity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 14 12" width="14" height="12" aria-hidden="true">
      @for (n of [1, 2, 3]; track n) {
        <rect [attr.x]="(n - 1) * 5" [attr.y]="12 - n * 4" width="3.5" [attr.height]="n * 4" [class.off]="n > level()" />
      }
    </svg>
    <span>{{ label() }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      white-space: nowrap;
    }
    rect {
      fill: var(--ink);
    }
    .off {
      fill: var(--line);
    }
  `,
})
export class SeverityMark {
  readonly value = input.required<Severity>();
  protected readonly level = computed(() => ({ MINOR: 1, MAJOR: 2, CRITICAL: 3 })[this.value()]);
  protected readonly label = computed(() => SEVERITY[this.value()]);
}
