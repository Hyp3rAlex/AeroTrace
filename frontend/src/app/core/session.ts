import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom, tap } from 'rxjs';
import { Role, User } from './models';

/** The signed-in user. This only drives what is shown; the server checks every request itself. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  readonly user = this.current.asReadonly();
  readonly isEngineer = computed(() => this.current()?.role === 'ENGINEER');

  has(...roles: Role[]): boolean {
    const user = this.current();
    return !!user && roles.includes(user.role);
  }

  /** Restores the session after a page reload. Returns false when nobody is signed in. */
  async restore(): Promise<boolean> {
    if (this.current()) return true;
    try {
      this.current.set(await firstValueFrom(this.http.get<User>('/api/auth/me')));
      return true;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) return false;
      throw error;
    }
  }

  async signIn(username: string, password: string): Promise<void> {
    await firstValueFrom(this.http.get('/api/auth/csrf'));
    await firstValueFrom(this.http.post('/api/auth/login', new HttpParams({ fromObject: { username, password } })));
    this.current.set(await firstValueFrom(this.http.get<User>('/api/auth/me')));
  }

  async signOut(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', null));
    this.clear();
  }

  clear(): void {
    this.current.set(null);
  }
}

export const signedIn: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const session = inject(Session);
  const toLogin = router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
  try {
    return (await session.restore()) || toLogin;
  } catch {
    return toLogin; // the sign-in page shows that the server is unavailable
  }
};

/** Sends the user to sign-in when the session expires while working. */
export const sessionExpiry: HttpInterceptorFn = (req, next) => {
  const session = inject(Session);
  const router = inject(Router);
  return next(req).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401 && session.user()) {
          session.clear();
          void router.navigate(['/sign-in'], { queryParams: { next: router.url, expired: 1 } });
        }
      },
    }),
  );
};
