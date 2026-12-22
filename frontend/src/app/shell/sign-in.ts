import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { toProblem } from '../core/api';
import { Session } from '../core/session';
import { Wordmark } from '../ui/wordmark';

@Component({
  selector: 'app-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Wordmark],
  template: `
    <main>
      <section class="stage" aria-labelledby="claim">
        <app-wordmark />
        <div class="claim">
          <h2 id="claim">Trace every requirement to its evidence.</h2>
          <p>Inspections, findings, independent reviews and real software test results, linked in one record.</p>
        </div>
        <!-- original drawing: front view of the illustrative display assembly with a leader-line callout -->
        <svg class="drawing" viewBox="0 0 540 300" role="img" aria-label="Line drawing of the illustrative display assembly">
          <g class="centre">
            <path d="M150 20v260M20 150h260" />
          </g>
          <g class="part">
            <circle cx="150" cy="150" r="120" />
            <circle cx="150" cy="150" r="104" />
            <circle cx="150" cy="150" r="30" />
            <circle cx="150" cy="150" r="12" />
            @for (a of blades; track a) {
              <path [attr.d]="blade(a)" />
            }
          </g>
          <g class="callout">
            <circle cx="214" cy="96" r="5" />
            <path d="M214 96 268 52h120" />
            <text x="272" y="44">Selected part</text>
            <text x="272" y="70" class="small">Requirement, inspection, evidence</text>
          </g>
          <g class="gauge">
            <path d="M272 226h120" class="track" />
            <path d="M296 226h66" class="band" />
            <path d="M296 218v16M362 218v16" />
            <path d="M338 210v32" class="mark" />
            <text x="272" y="258" class="small">Measured value against its limits</text>
          </g>
        </svg>
        <p class="legal">Independent portfolio demonstrator. All records are synthetic and not for operational use.</p>
      </section>

      <section class="form-side">
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div>
            <h1>Sign in</h1>
            <p class="muted">Use one of the local demo accounts.</p>
          </div>
          @if (message(); as m) {
            <p class="notice notice-bad" role="alert">{{ m }}</p>
          } @else if (expired()) {
            <p class="notice" role="status">Your session has ended. Sign in again to return to the page you were on.</p>
          }
          <div class="field">
            <label for="username">User name</label>
            <input id="username" class="input" formControlName="username" autocomplete="username" autocapitalize="none" />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <div class="secret">
              <input
                id="password"
                class="input"
                [type]="reveal() ? 'text' : 'password'"
                formControlName="password"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="btn btn-quiet"
                aria-controls="password"
                [attr.aria-pressed]="reveal()"
                (click)="reveal.set(!reveal())"
              >
                {{ reveal() ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>
          <button class="btn btn-primary" type="submit" [disabled]="busy()" [attr.aria-busy]="busy()">
            {{ busy() ? 'Signing in' : 'Sign in' }}
          </button>
          <p class="muted note">
            Accounts: <span class="ref">engineer</span>, <span class="ref">engineer2</span>, <span class="ref">reviewer</span>,
            <span class="ref">admin</span>. The password is the one set in <span class="ref">.env</span> on this computer.
          </p>
        </form>
      </section>
    </main>
  `,
  styles: `
    main {
      min-height: 100dvh;
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(360px, 1fr);
    }
    .stage {
      display: grid;
      grid-template-rows: auto auto 1fr auto;
      gap: 32px;
      padding: 40px 48px;
      background: radial-gradient(120% 80% at 30% 40%, var(--studio-3) 0%, var(--studio) 70%), var(--studio);
      color: var(--studio-ink);
      --mark: #8fb0f5;
    }
    .claim {
      display: grid;
      gap: 12px;
      max-width: 30ch;
    }
    .claim h2 {
      font-size: clamp(28px, 3.2vw, 40px);
      line-height: 1.1;
      letter-spacing: -0.03em;
      font-weight: 600;
    }
    .claim p {
      color: var(--studio-ink-2);
      max-width: 44ch;
    }
    .drawing {
      align-self: center;
      width: min(100%, 640px);
      height: auto;
      fill: none;
      stroke-linecap: round;
    }
    .drawing .centre path {
      stroke: #3b4855;
      stroke-dasharray: 14 4 2 4;
    }
    .drawing .part {
      stroke: #9fb0bf;
      stroke-width: 1.2;
    }
    .drawing .callout circle {
      fill: #8fb0f5;
      stroke: none;
    }
    .drawing .callout path {
      stroke: #8fb0f5;
      stroke-width: 1.2;
    }
    .drawing text {
      fill: var(--studio-ink);
      stroke: none;
      font-size: 13px;
      font-weight: 500;
    }
    .drawing text.small {
      fill: var(--studio-ink-2);
      font-size: 11px;
      font-weight: 400;
    }
    .drawing .gauge path {
      stroke: #9fb0bf;
      stroke-width: 1.2;
    }
    .drawing .gauge .track {
      stroke: #3b4855;
      stroke-width: 4;
    }
    .drawing .gauge .band {
      stroke: #3f8a63;
      stroke-width: 4;
    }
    .drawing .gauge .mark {
      stroke: #e8edf0;
      stroke-width: 2;
    }
    .legal {
      font-size: 12.5px;
      color: var(--studio-ink-2);
    }
    .form-side {
      display: grid;
      place-items: center;
      padding: 40px 24px;
      background: var(--surface);
    }
    form {
      display: grid;
      gap: 18px;
      width: min(360px, 100%);
    }
    .secret {
      display: flex;
      gap: 6px;
    }
    .secret .input {
      flex: 1;
    }
    .note {
      font-size: 12.5px;
    }
    @media (max-width: 900px) {
      main {
        grid-template-columns: 1fr;
      }
      .stage {
        grid-template-rows: auto auto;
        gap: 16px;
        padding: 24px;
      }
      .drawing {
        display: none;
      }
      .legal {
        order: 3;
      }
    }
  `,
})
export class SignIn {
  readonly next = input<string>();
  /** Set by the session check when the server ended the session while the person was working. */
  readonly expired = input<string>();
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly reveal = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly blades = Array.from({ length: 18 }, (_, i) => i * 20);
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  /** A swept blade between hub and casing, as a single quadratic curve. */
  protected blade(deg: number): string {
    const p = (r: number, d: number) => {
      const a = ((deg + d) * Math.PI) / 180;
      return `${(150 + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}`;
    };
    return `M${p(30, 0)}Q${p(70, 14)} ${p(104, 8)}`;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.message.set('Enter your user name and password.');
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    try {
      const { username, password } = this.form.getRawValue();
      await this.session.signIn(username.trim(), password);
      const next = this.next();
      await this.router.navigateByUrl(next?.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch (error) {
      const refused = error instanceof HttpErrorResponse && error.status === 401;
      // 429 carries the server's own wait time in its detail
      this.message.set(refused ? 'User name or password is wrong.' : toProblem(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
