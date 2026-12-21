import { Directive, Signal, inject, input, linkedSignal, signal } from '@angular/core';
import { HttpResourceRef } from '@angular/common/http';
import { Router } from '@angular/router';
import { toProblem } from '../core/api';
import { Page } from '../core/models';

export const PAGE_SIZE = 25;

/** What the three registers have in common: filters and selection in the address, paging, and saving through a form. */
@Directive()
export abstract class Register<T> {
  readonly q = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly ref = input<string>();
  private readonly router = inject(Router);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly problem = signal<string | null>(null);
  private busy = false;

  protected params(): Record<string, string | number> {
    const params: Record<string, string | number> = { page: Number(this.page()) || 0, size: PAGE_SIZE };
    const q = this.q();
    const status = this.status();
    if (q) params['q'] = q;
    if (status) params['status'] = status;
    return params;
  }
  /** Keeps the last list on screen while the next one loads. */
  protected keep(list: HttpResourceRef<Page<T> | undefined>): Signal<Page<T> | undefined> {
    return linkedSignal<Page<T> | undefined, Page<T> | undefined>({
      source: () => (list.hasValue() ? list.value() : undefined),
      computation: (next, previous) => next ?? previous?.value,
    });
  }
  protected go(change: Record<string, string | null>): void {
    const page = 'ref' in change ? {} : { page: null };
    void this.router.navigate([], { queryParams: { ...page, ...change }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** Runs a form, opens the saved record and refreshes what is shown. */
  protected async save(work: () => Promise<string | undefined>, refresh: () => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.problem.set(null);
    try {
      const ref = await work();
      if (ref) this.go({ ref });
    } catch (error) {
      this.problem.set(toProblem(error).message);
    } finally {
      this.busy = false;
      refresh(); // also after cancelling, because the dialog may have shown a conflict
    }
  }
}
