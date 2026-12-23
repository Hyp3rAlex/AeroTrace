import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Frame of the planning pages. Each page has its own address. */
@Component({
  selector: 'app-planning',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <nav aria-label="Planning">
      <a routerLink="/planning" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Summary</a>
      <a routerLink="/planning/work-packages" routerLinkActive="on" ariaCurrentWhenActive="page">Work packages</a>
      <a routerLink="/planning/risks" routerLinkActive="on" ariaCurrentWhenActive="page">Risks</a>
      <a routerLink="/planning/decisions" routerLinkActive="on" ariaCurrentWhenActive="page">Decisions</a>
    </nav>
    <router-outlet />
  `,
  styles: `
    nav {
      display: flex;
      gap: 24px;
      max-width: 1360px;
      margin: 0 auto;
      padding: 14px 20px 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    a {
      flex: none;
      padding: 6px 0;
      font-weight: 500;
      color: var(--ink-2);
      text-decoration: none;
      border-bottom: 2px solid transparent;
    }
    a:hover {
      color: var(--ink);
    }
    a.on {
      color: var(--ink);
      border-color: var(--marker);
    }
  `,
})
export class Planning {}
