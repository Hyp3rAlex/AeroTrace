import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="nf">
      <h1 id="nf">Page not found</h1>
      <p class="muted">This address does not lead to a page. It may be mistyped, or the link may be from an older version.</p>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/assets">Go to assets</a>
        <a class="btn" routerLink="/findings">Open findings</a>
      </div>
      <p class="muted hint">To find a record by its reference, use Search in the top bar.</p>
    </section>
  `,
  styles: `
    section {
      display: grid;
      justify-items: start;
      gap: 12px;
      max-width: 60ch;
      margin: 64px auto;
      padding: 0 24px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
    }
    .hint {
      font-size: 13px;
    }
  `,
})
export class NotFound {}
