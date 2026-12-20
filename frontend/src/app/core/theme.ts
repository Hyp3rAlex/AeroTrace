import { Injectable, signal } from '@angular/core';

export type ThemeName = 'light' | 'dark';
const KEY = 'aerotrace.theme';

/** Light is the default. The choice is kept in this browser only. */
function stored(): ThemeName {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light'; // storage can be blocked
  }
}
export function applyStoredTheme(): void {
  document.documentElement.dataset['theme'] = stored();
}

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly current = signal<ThemeName>(stored());
  readonly name = this.current.asReadonly();

  toggle(): void {
    const next = this.current() === 'dark' ? 'light' : 'dark';
    this.current.set(next);
    document.documentElement.dataset['theme'] = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // the theme still applies until the page is closed
    }
  }
}
