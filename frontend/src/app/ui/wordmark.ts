import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Original mark: an A whose crossbar is a datum line with a measuring point. */
@Component({
  selector: 'app-wordmark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 26" width="30" height="24" aria-hidden="true">
      <path d="M6 23 16 3l10 20" fill="none" stroke="currentColor" stroke-width="2.6" />
      <path d="M2 16.5h28" stroke="var(--mark, var(--aero))" stroke-width="1.8" />
      <circle cx="16" cy="16.5" r="2.7" fill="var(--mark, var(--aero))" />
    </svg>
    <span>AeroTrace</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 17px;
      font-weight: 650;
      letter-spacing: -0.03em;
    }
  `,
})
export class Wordmark {}
