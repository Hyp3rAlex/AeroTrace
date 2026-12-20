import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AssetSummary, Page } from '../core/models';

/** The asset with the most overdue, then the most open findings. A 3D model and the reference decide ties. */
export function mostUrgent(assets: AssetSummary[]): AssetSummary | undefined {
  return [...assets].sort(
    (a, b) =>
      b.overdueFindings - a.overdueFindings ||
      b.activeFindings - a.activeFindings ||
      Number(b.hasModel) - Number(a.hasModel) ||
      a.ref.localeCompare(b.ref),
  )[0];
}

/** `/assets` opens the asset that needs attention first. Without assets or server the page itself explains the situation. */
export const openFirstAsset: CanActivateFn = async () => {
  const [http, router] = [inject(HttpClient), inject(Router)];
  try {
    const first = mostUrgent((await firstValueFrom(http.get<Page<AssetSummary>>('/api/assets', { params: { size: 50 } }))).items);
    return first ? router.createUrlTree(['/assets', first.ref]) : true;
  } catch {
    return true;
  }
};
