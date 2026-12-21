import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, resource } from '@angular/core';
import { Router } from '@angular/router';
import { LoadError } from '../ui/load-error';
import { needsAttention } from './first-asset';

/** Shown only when no asset could be opened. */
@Component({
  selector: 'app-no-assets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadError],
  template: `
    <div class="mx-auto grid max-w-2xl gap-3 p-8">
      <h1>Assets</h1>
      @if (first.error(); as e) {
        <app-load-error [error]="e" (retry)="first.reload()" />
      } @else if (first.hasValue()) {
        <p class="notice">No asset is registered yet. Start the application with the demo data to see an example.</p>
      } @else {
        <p class="muted">Loading assets</p>
      }
    </div>
  `,
})
export class NoAssets {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  /** Retrying here opens the asset as soon as the server answers again. */
  protected readonly first = resource({
    loader: async () => {
      const ref = await needsAttention(this.http);
      if (ref) await this.router.navigate(['/assets', ref], { replaceUrl: true });
      return ref;
    },
  });
}
