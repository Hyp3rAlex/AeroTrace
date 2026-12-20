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
      <form [formGroup]="form" (ngSubmit)="submit()">
        <app-wordmark />
        <div>
          <h1>Sign in</h1>
          <p class="muted">Trace every finding from requirement to verified evidence.</p>
        </div>
        @if (message(); as m) {
          <p class="notice notice-bad" role="alert">{{ m }}</p>
        }
        <div class="field">
          <label for="username">User name</label>
          <input id="username" class="input" formControlName="username" autocomplete="username" autocapitalize="none" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" class="input" type="password" formControlName="password" autocomplete="current-password" />
        </div>
        <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in' : 'Sign in' }}</button>
        <p class="muted note">
          Local demo accounts: <span class="ref">engineer</span>, <span class="ref">reviewer</span>, <span class="ref">admin</span>. The
          password is the one set in <span class="ref">.env</span>.
        </p>
      </form>
      <p class="muted note legal">Independent portfolio demonstrator. All records are synthetic and not for operational use.</p>
    </main>
  `,
  styles: `
    main {
      min-height: 100dvh;
      display: grid;
      grid-template-rows: 1fr auto;
      justify-items: center;
      align-items: center;
      gap: 24px;
      padding: 24px;
    }
    form {
      display: grid;
      gap: 16px;
      width: min(380px, 100%);
      padding: 32px;
      background: var(--surface);
      border-top: 3px solid var(--aero);
    }
    app-wordmark {
      margin-bottom: 8px;
    }
    .note {
      font-size: 12.5px;
    }
    .legal {
      text-align: center;
    }
  `,
})
export class SignIn {
  readonly next = input<string>();
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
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
      this.message.set(refused ? 'User name or password is wrong.' : toProblem(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
