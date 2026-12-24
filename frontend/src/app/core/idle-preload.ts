import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, switchMap } from 'rxjs';

/** Resolves when the main thread is idle, at the latest after `timeout` ms. */
function idle(timeout = 4000): Observable<void> {
  return new Observable<void>((sub) => {
    const done = () => {
      sub.next();
      sub.complete();
    };
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(done, { timeout });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(done, 1200);
    return () => clearTimeout(id);
  });
}

/**
 * Fetches the code of the pages marked `data: { preload: true }` once the browser is idle, so the step from the
 * entrance into the overview, and from there into the workspace, does not wait for a download and a parse. The
 * lab and the rarely used pages stay lazy.
 */
@Injectable({ providedIn: 'root' })
export class IdlePreload implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] ? idle().pipe(switchMap(() => load())) : EMPTY;
  }
}
