import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideMoon, LucideSearch, LucideSun } from '@lucide/angular';
import { filter } from 'rxjs';
import { ROLE } from '../core/labels';
import { Session } from '../core/session';
import { Theme } from '../core/theme';
import { Wordmark } from '../ui/wordmark';
import { PaletteLauncher } from './palette';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
  imports: [LucideMoon, LucideSearch, LucideSun, RouterLink, RouterLinkActive, RouterOutlet, Wordmark],
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Skip to content</a>
    <header>
      <a routerLink="/assets" aria-label="AeroTrace, go to assets"><app-wordmark /></a>
      <nav aria-label="Main">
        <a routerLink="/assets" routerLinkActive="on" ariaCurrentWhenActive="page">Assets</a>
        <a routerLink="/findings" routerLinkActive="on" ariaCurrentWhenActive="page">Findings</a>
        <a routerLink="/reviews" routerLinkActive="on" ariaCurrentWhenActive="page">Reviews</a>
        <a routerLink="/traceability" routerLinkActive="on" ariaCurrentWhenActive="page">Traceability</a>
        <a routerLink="/planning" routerLinkActive="on" ariaCurrentWhenActive="page">Planning</a>
        <a routerLink="/timeline" routerLinkActive="on" ariaCurrentWhenActive="page">Timeline</a>
        <a routerLink="/verification" routerLinkActive="on" ariaCurrentWhenActive="page">Verification</a>
        @if (session.has('REVIEWER', 'ADMIN')) {
          <a routerLink="/audit" routerLinkActive="on" ariaCurrentWhenActive="page">Audit log</a>
        }
      </nav>
      <span class="demo">Synthetic demo data, not for operational use</span>
      <div class="global">
        <button type="button" class="btn find" aria-keyshortcuts="Control+K Meta+K" (click)="palette.toggle()">
          <svg lucideSearch aria-hidden="true"></svg><span>Search</span><kbd>{{ modifier }} K</kbd>
        </button>
        <button
          type="button"
          class="btn btn-quiet"
          [attr.aria-label]="theme.name() === 'dark' ? 'Use light colours' : 'Use dark colours'"
          [title]="theme.name() === 'dark' ? 'Use light colours' : 'Use dark colours'"
          (click)="theme.toggle()"
        >
          @if (theme.name() === 'dark') {
            <svg lucideSun aria-hidden="true"></svg>
          } @else {
            <svg lucideMoon aria-hidden="true"></svg>
          }
        </button>
      </div>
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
      gap: 18px;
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
      white-space: nowrap;
    }
    .global {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: -12px;
    }
    .find {
      min-height: 32px;
      font-weight: 400;
      color: var(--ink-2);
    }
    kbd {
      font-family: inherit;
      font-size: 12px;
      padding-left: 6px;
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
      white-space: nowrap;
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
    /* Widths measured so that no menu item is cut off, for the longest menu (administrator). */
    @media (min-width: 1440px) and (max-width: 1520px), (max-width: 1240px) {
      .find span,
      kbd {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
    @media (max-width: 1439px) {
      .demo {
        display: none;
      }
      .global {
        margin-left: auto;
      }
    }
    @media (max-width: 1240px) {
      header {
        gap: 20px;
      }
      nav {
        gap: 14px;
      }
    }
    @media (max-width: 1180px) {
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
    }
    @media (max-width: 1000px) {
      .user small {
        display: none;
      }
    }
    @media (max-width: 640px) {
      .user span {
        display: none;
      }
    }
  `,
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly theme = inject(Theme);
  protected readonly palette = inject(PaletteLauncher);
  protected readonly modifier = /mac/i.test(navigator.userAgent) ? '⌘' : 'Ctrl';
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

  protected shortcut(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    this.palette.toggle();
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
