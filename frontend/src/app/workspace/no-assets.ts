import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AssetSummary, Page } from '../core/models';
import { LoadError } from '../ui/load-error';
import { mostUrgent } from './first-asset';

/** Shown only when no asset could be opened. */
@Component({
  selector: 'app-no-assets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadError],
  template: `
    <div class="mx-auto grid max-w-2xl gap-3 p-8">
      <h1>Assets</h1>
      @if (assets.error(); as e) {
        <app-load-error [error]="e" (retry)="assets.reload()" />
      } @else if (assets.hasValue()) {
        <p class="notice">No asset is registered yet. Start the application with the demo data to see an example.</p>
      } @else {
        <p class="muted">Loading assets</p>
      }
    </div>
  `,
})
export class NoAssets {
  protected readonly assets = httpResource<Page<AssetSummary>>(() => ({ url: '/api/assets', params: { size: 50 } }));
  constructor() {
    const router = inject(Router);
    effect(() => {
      const first = this.assets.hasValue() && mostUrgent(this.assets.value().items);
      if (first) void router.navigate(['/assets', first.ref], { replaceUrl: true });
    });
  }
}
