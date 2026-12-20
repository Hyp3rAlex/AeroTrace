import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ROLE } from '../core/labels';
import { Session } from '../core/session';
import { Wordmark } from '../ui/wordmark';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Wordmark],
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Skip to content</a>
    <header>
      <a routerLink="/assets" aria-label="AeroTrace, go to assets"><app-wordmark /></a>
      <nav aria-label="Main">
        <a routerLink="/assets" routerLinkActive="on" ariaCurrentWhenActive="page">Assets</a>
        <a routerLink="/findings" routerLinkActive="on" ariaCurrentWhenActive="page">Findings</a>
        <a routerLink="/traceability" routerLinkActive="on" ariaCurrentWhenActive="page">Traceability</a>
        <a routerLink="/timeline" routerLinkActive="on" ariaCurrentWhenActive="page">Timeline</a>
        <a routerLink="/verification" routerLinkActive="on" ariaCurrentWhenActive="page">Verification</a>
        @if (session.has('REVIEWER', 'ADMIN')) {
          <a routerLink="/audit" routerLinkActive="on" ariaCurrentWhenActive="page">Audit log</a>
        }
      </nav>
      <span class="demo">Synthetic demo data, not for operational use</span>
      @if (session.user(); as user) {
        <div class="user">
          <span
            >{{ user.displayName }}<small>{{ role[user.role] }}</small></span
          >
          <button type="button" class="btn btn-quiet" (click)="signOut()">Sign out</button>
        </div>
      }
    </header>
    <main id="main" tabindex="-1"><router-outlet /></main>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-rows: auto 1fr;
      grid-template-columns: minmax(0, 1fr); /* the menu must not widen the page */
      height: 100dvh;
    }
    header {
      display: flex;
      align-items: stretch;
      gap: 28px;
      min-height: 52px;
      padding: 0 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--line);
    }
    header > a {
      display: flex;
      align-items: center;
      color: var(--ink);
      text-decoration: none;
    }
    nav {
      display: flex;
      gap: 20px;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    nav a {
      flex: none;
      display: flex;
      align-items: center;
      color: var(--ink-2);
      font-weight: 500;
      text-decoration: none;
      border-block: 2px solid transparent;
    }
    nav a:hover {
      color: var(--ink);
    }
    nav a.on {
      color: var(--ink);
      border-bottom-color: var(--aero);
    }
    .demo {
      margin-left: auto;
      align-self: center;
      font-size: 12.5px;
      color: var(--ink-2);
    }
    .user {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .user span {
      display: grid;
      line-height: 1.25;
      font-size: 13px;
      font-weight: 500;
      text-align: right;
    }
    .user small {
      font-size: 12px;
      font-weight: 400;
      color: var(--ink-2);
    }
    main {
      min-height: 0;
      overflow: auto;
      outline: none;
    }
    .skip {
      position: absolute;
      top: -60px;
      left: 8px;
      z-index: 10;
      padding: 8px 12px;
      background: var(--surface);
    }
    .skip:focus {
      top: 8px;
    }
    @media (max-width: 1000px) {
      .demo {
        display: none;
      }
    }
    @media (max-width: 640px) {
      header {
        flex-wrap: wrap;
        gap: 0 16px;
      }
      header > a {
        min-height: 46px;
      }
      nav {
        order: 3;
        width: 100%;
        min-height: 40px;
      }
      .user {
        margin-left: auto;
      }
      .user small {
        display: none;
      }
    }
  `,
})
export class Shell {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly role = ROLE;

  constructor() {
    // on narrow screens the menu scrolls sideways; keep the current entry visible
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const injector = inject(Injector);
    const reveal = () =>
      afterNextRender(() => host.querySelector('nav a.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), { injector });
    reveal();
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(reveal);
  }

  protected skip(event: Event): void {
    event.preventDefault();
    document.getElementById('main')?.focus();
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigate(['/sign-in']);
  }
}
