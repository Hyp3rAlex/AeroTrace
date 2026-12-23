import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideInfo, LucideLogOut, LucideMenu, LucideMoon, LucideSearch, LucideSun, LucideX } from '@lucide/angular';
import { filter } from 'rxjs';
import { ROLE } from '../core/labels';
import { Role } from '../core/models';
import { Session } from '../core/session';
import { Theme } from '../core/theme';
import { Wordmark } from '../ui/wordmark';
import { PaletteLauncher } from './palette';

interface NavGroup {
  label: string;
  links: { path: string; label: string }[];
  roles?: Role[];
}

/** Grouped by the kind of work, not alphabetically. The order is the order of the golden path. */
const GROUPS: NavGroup[] = [
  {
    label: 'Work',
    links: [
      { path: '/overview', label: 'Overview' },
      { path: '/assets', label: 'Assets' },
      { path: '/findings', label: 'Findings' },
      { path: '/reviews', label: 'Reviews' },
    ],
  },
  {
    label: 'Evidence',
    links: [
      { path: '/traceability', label: 'Traceability' },
      { path: '/timeline', label: 'Timeline' },
      { path: '/verification', label: 'Verification' },
    ],
  },
  { label: 'Management', links: [{ path: '/planning', label: 'Planning' }] },
  { label: 'Administration', links: [{ path: '/audit', label: 'Audit log' }], roles: ['REVIEWER', 'ADMIN'] },
];

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
  imports: [
    LucideInfo,
    LucideLogOut,
    LucideMenu,
    LucideMoon,
    LucideSearch,
    LucideSun,
    LucideX,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Wordmark,
  ],
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Skip to content</a>
    <header>
      <button type="button" class="btn btn-quiet menu" aria-haspopup="dialog" (click)="drawer.showModal()">
        <svg lucideMenu aria-hidden="true"></svg><span>Menu</span>
      </button>
      <a class="brand" routerLink="/overview" aria-label="AeroTrace, go to overview"><app-wordmark /></a>
      <button type="button" class="demo" popovertarget="demo-note" aria-describedby="demo-note-title">
        <svg lucideInfo aria-hidden="true"></svg>Demo data
      </button>
      <div id="demo-note" class="demo-note" popover>
        <p id="demo-note-title"><strong>Synthetic demo data, not for operational use.</strong></p>
        <p>
          Assets, inspections, findings and planning records are invented for this portfolio demonstrator. The 3D model is an illustrative
          display assembly, not a real engine.
        </p>
        <p>Results in Verification are real test runs of the AeroTrace software. They say nothing about any physical part.</p>
      </div>

      <nav class="bar" aria-label="Main">
        @for (g of groups(); track g.label; let last = $last) {
          <ng-container *ngTemplateOutlet="links; context: { $implicit: g }" />
          @if (!last) {
            <span class="sep" aria-hidden="true"></span>
          }
        }
      </nav>

      <div class="global">
        <button type="button" class="btn find" aria-keyshortcuts="Control+K Meta+K" (click)="palette.toggle()">
          <svg lucideSearch aria-hidden="true"></svg><span class="label">Search</span><kbd>{{ modifier }} K</kbd>
        </button>
        <button
          type="button"
          class="btn btn-quiet btn-icon"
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
        @if (session.user(); as user) {
          <div class="user">
            <span class="who"
              >{{ user.displayName }}<small>{{ role[user.role] }}</small></span
            >
            <button type="button" class="btn btn-quiet" (click)="signOut()">Sign out</button>
          </div>
        }
      </div>
    </header>

    <dialog #drawer class="drawer" aria-labelledby="drawer-title" (click)="closeOnBackdrop($event)">
      <div class="drawer-head">
        <h2 id="drawer-title"><app-wordmark /></h2>
        <button type="button" class="btn btn-quiet btn-icon" aria-label="Close menu" (click)="drawer.close()">
          <svg lucideX aria-hidden="true"></svg>
        </button>
      </div>
      <nav aria-label="Main">
        @for (g of groups(); track g.label) {
          <section>
            <h3>{{ g.label }}</h3>
            <ng-container *ngTemplateOutlet="links; context: { $implicit: g }" />
          </section>
        }
      </nav>
      @if (session.user(); as user) {
        <div class="drawer-user">
          <span class="who"
            >{{ user.displayName }}<small>{{ role[user.role] }}</small></span
          >
          <button type="button" class="btn" (click)="signOut()"><svg lucideLogOut aria-hidden="true"></svg>Sign out</button>
        </div>
      }
      <p class="drawer-note">Synthetic demo data, not for operational use.</p>
    </dialog>

    <ng-template #links let-g>
      @for (l of g.links; track l.path) {
        <a [routerLink]="l.path" routerLinkActive="on" ariaCurrentWhenActive="page">{{ l.label }}</a>
      }
    </ng-template>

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
      gap: 16px;
      min-height: 52px;
      padding: 0 12px 0 20px;
      background: var(--surface);
      border-bottom: 1px solid var(--line);
      --mark: var(--marker);
    }
    .brand {
      display: flex;
      align-items: center;
      color: var(--ink);
      text-decoration: none;
    }
    .menu {
      display: none;
      align-self: center;
    }
    /* always visible: the honest scope of the data, one click from its full statement */
    .demo {
      align-self: center;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 24px;
      padding: 0 7px;
      border: 1px solid var(--line-strong);
      border-radius: 2px;
      background: transparent;
      color: var(--ink-2);
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 500;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
    .demo:hover {
      color: var(--ink);
      border-color: var(--line-strong);
    }
    .demo-note {
      position: fixed;
      inset: 56px auto auto 16px;
      margin: 0;
      width: min(380px, calc(100vw - 32px));
      padding: 14px 16px;
      display: none;
      gap: 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-2);
      font-size: 13px;
    }
    .demo-note:popover-open {
      display: grid;
    }
    nav.bar {
      display: flex;
      align-items: stretch;
      gap: 18px;
      min-width: 0;
      margin-left: 8px;
    }
    nav.bar .sep {
      align-self: center;
      width: 1px;
      height: 18px;
      background: var(--line);
    }
    nav.bar a {
      flex: none;
      display: flex;
      align-items: center;
      color: var(--ink-2);
      font-weight: 500;
      text-decoration: none;
      border-block: 3px solid transparent;
      transition:
        color var(--t-hover) var(--ease-out),
        border-color var(--t-hover) var(--ease-out);
    }
    nav.bar a:hover {
      color: var(--ink);
    }
    nav.bar a.on {
      color: var(--ink);
      border-bottom-color: var(--marker);
    }
    .global {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .find {
      min-height: 32px;
      font-weight: 400;
      color: var(--ink-2);
    }
    kbd {
      font-family: inherit;
      font-size: 12px;
      padding: 0 5px;
      margin-left: 4px;
      border: 1px solid var(--line);
      border-radius: 4px;
      color: var(--ink-3);
    }
    .user {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-left: 8px;
      padding-left: 12px;
      border-left: 1px solid var(--line);
    }
    .who {
      display: grid;
      line-height: 1.25;
      font-size: 13px;
      font-weight: 500;
      text-align: right;
      white-space: nowrap;
    }
    .who small {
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

    /* menu drawer: a modal dialog, so focus stays inside, Escape closes and focus returns */
    .drawer {
      margin: 0;
      inset: 0 auto 0 0;
      width: min(320px, 88vw);
      max-height: none;
      height: 100dvh;
      padding: 0;
      border: 0;
      border-right: 1px solid var(--line);
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-2);
    }
    .drawer[open] {
      display: flex;
      flex-direction: column;
      animation: drawer-in var(--t-panel) var(--ease-out);
    }
    .drawer::backdrop {
      background: rgb(16 22 27 / 0.45);
    }
    .drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 52px;
      padding: 0 8px 0 16px;
      border-bottom: 1px solid var(--line);
    }
    .drawer-head h2 {
      font-size: inherit;
    }
    .drawer nav {
      display: grid;
      gap: 16px;
      padding: 16px 8px;
      overflow: auto;
    }
    .drawer section {
      display: grid;
      gap: 2px;
    }
    .drawer h3 {
      padding: 0 8px 4px;
      font-size: 12px;
      font-weight: 500;
      color: var(--ink-3);
    }
    .drawer nav a {
      display: flex;
      align-items: center;
      min-height: 40px;
      padding: 0 8px;
      border-radius: var(--r-ctl);
      color: var(--ink);
      font-weight: 500;
      text-decoration: none;
    }
    .drawer nav a:hover {
      background: var(--sunken);
    }
    .drawer nav a.on {
      background: var(--aero-tint);
      color: var(--ink);
      box-shadow: inset 3px 0 0 var(--marker);
    }
    .drawer-user {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: auto;
      padding: 16px;
      border-top: 1px solid var(--line);
    }
    .drawer-user .who {
      text-align: left;
    }
    .drawer-note {
      padding: 0 16px 16px;
      font-size: 12px;
      color: var(--ink-2);
    }
    @keyframes drawer-in {
      from {
        transform: translateX(-16px);
        opacity: 0;
      }
    }

    /* Widths measured for the longest menu (administrator); no menu item may be cut off. */
    @media (max-width: 1440px) {
      .find .label,
      kbd {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .find {
        width: 34px;
        padding: 0;
      }
    }
    /* measured 2026-12-23 with Overview in the menu: at 18 px gaps the administrator's menu is cut by up to 75 px between
       1240 and 1480. Tighter gaps up to 1536 and the mark alone up to 1340 leave at least 30 px of slack at every width
       (least at 1441, where the search label returns). */
    @media (max-width: 1536px) {
      nav.bar {
        gap: 12px;
      }
      header {
        gap: 12px;
      }
    }
    @media (max-width: 1340px) {
      .brand {
        width: 30px;
        overflow: hidden;
      }
    }
    /* below 1240 the drawer takes over */
    @media (max-width: 1239px) {
      nav.bar,
      .user {
        display: none;
      }
      .menu {
        display: inline-flex;
      }
    }
    /* the smallest phones keep the mark and the demo label; the link keeps its accessible name */
    @media (max-width: 400px) {
      .brand {
        width: 30px;
        overflow: hidden;
      }
    }
    @media (max-width: 480px) {
      .menu span {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      header {
        gap: 8px;
        padding: 0 8px;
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
  private readonly drawerRef = viewChild.required<ElementRef<HTMLDialogElement>>('drawer');
  protected readonly groups = computed(() => GROUPS.filter((g) => !g.roles || this.session.has(...g.roles)));

  constructor() {
    // a chosen page closes the menu
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        const d = this.drawerRef().nativeElement;
        if (d.open) d.close();
      });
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

  /** A click on the dimmed area outside the panel lands on the dialog element itself. */
  protected closeOnBackdrop(event: MouseEvent): void {
    const d = this.drawerRef().nativeElement;
    if (event.target !== d) return;
    const r = d.getBoundingClientRect();
    if (event.clientX > r.right || event.clientX < r.left) d.close();
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigate(['/sign-in']);
  }
}
