import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toProblem } from '../core/api';
import { Session } from '../core/session';
import { AssemblyDrawing } from '../ui/assembly-drawing';
import { Wordmark } from '../ui/wordmark';

@Component({
  selector: 'app-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AssemblyDrawing, ReactiveFormsModule, RouterLink, Wordmark],
  template: `
    <main>
      <section class="stage" aria-labelledby="claim">
        <app-wordmark />
        <div class="claim">
          <h2 id="claim">Trace every requirement to its evidence.</h2>
          <p>Inspections, findings, independent reviews and real software test results, linked in one record.</p>
          <a class="tour" routerLink="/studio">See how it works, without signing in</a>
        </div>
        <app-assembly-drawing class="drawing" />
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
    }
    .tour {
      justify-self: start;
      color: #9db8f2;
      font-size: 14px;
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
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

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
