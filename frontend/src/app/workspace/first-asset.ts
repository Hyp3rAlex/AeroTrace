import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

/** The server's answer for the asset with the most overdue, then the most open findings, across all pages. */
export async function needsAttention(http: HttpClient): Promise<string | null> {
  const response: HttpResponse<{ ref: string } | null> = await firstValueFrom(
    http.get<{ ref: string } | null>('/api/assets/needs-attention', { observe: 'response' }),
  );
  return response.status === 200 && response.body ? response.body.ref : null;
}

/** `/assets` opens the asset that needs attention first. Without assets or server the page itself explains the situation. */
export const openFirstAsset: CanActivateFn = async () => {
  const [http, router] = [inject(HttpClient), inject(Router)];
  try {
    const ref = await needsAttention(http);
    return ref ? router.createUrlTree(['/assets', ref]) : true;
  } catch {
    return true;
  }
};
