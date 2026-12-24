import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { ApiProblem, toProblem } from '../core/api';

export type FieldValue = string | number | boolean | string[] | null;
export interface FieldSpec {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'checklist';
  value?: FieldValue;
  options?: { value: string; label: string }[];
  hint?: string;
  required?: boolean;
  maxLength?: number;
  min?: string;
  max?: string;
}
export interface FormDialogData {
  title: string;
  intro?: string;
  submitLabel: string;
  fields: FieldSpec[];
  /** Sends the values. The dialog stays open and shows the problem if this fails. */
  submit: (values: Record<string, FieldValue>) => Observable<unknown>;
}

/** One dialog for all record forms, so validation, server errors and focus behave the same everywhere. */
@Component({
  selector: 'app-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form class="sheet panel" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <header>
        <h2 id="dialog-title">{{ data.title }}</h2>
        @if (data.intro) {
          <p class="muted">{{ data.intro }}</p>
        }
      </header>
      @if (problem(); as p) {
        <p class="notice notice-bad" role="alert">{{ p.message }}</p>
      }
      @for (f of data.fields; track f.key) {
        <div
          class="field"
          [class.check]="f.type === 'checkbox'"
          [attr.role]="f.type === 'checklist' ? 'group' : null"
          [attr.aria-label]="f.type === 'checklist' ? f.label : null"
        >
          @if (f.type === 'checklist') {
            <span class="name">{{ f.label }} (optional)</span>
          } @else {
            <label [for]="'f-' + f.key">{{ f.label }}{{ f.required === false ? ' (optional)' : '' }}</label>
          }
          @switch (f.type) {
            @case ('checklist') {
              <div class="checks">
                @for (o of f.options; track o.value) {
                  <label
                    ><input type="checkbox" [checked]="has(f.key, o.value)" (change)="toggle(f.key, o.value)" /><span>{{
                      o.label
                    }}</span></label
                  >
                } @empty {
                  <span class="muted">Nothing to choose.</span>
                }
              </div>
            }
            @case ('textarea') {
              <textarea
                class="input"
                [id]="'f-' + f.key"
                [formControlName]="f.key"
                [attr.aria-invalid]="!!errors()[f.key]"
                [attr.aria-describedby]="'d-' + f.key"
              ></textarea>
            }
            @case ('select') {
              <select
                class="input"
                [id]="'f-' + f.key"
                [formControlName]="f.key"
                [attr.aria-invalid]="!!errors()[f.key]"
                [attr.aria-describedby]="'d-' + f.key"
              >
                @if (f.required === false) {
                  <option value="">None</option>
                } @else {
                  <option value="" disabled>Choose</option>
                }
                @for (o of f.options; track o.value) {
                  <option [value]="o.value">{{ o.label }}</option>
                }
              </select>
            }
            @case ('checkbox') {
              <input type="checkbox" [id]="'f-' + f.key" [formControlName]="f.key" />
            }
            @case ('number') {
              <input
                class="input"
                type="number"
                step="any"
                inputmode="decimal"
                [id]="'f-' + f.key"
                [formControlName]="f.key"
                [attr.aria-invalid]="!!errors()[f.key]"
                [attr.aria-describedby]="'d-' + f.key"
              />
            }
            @default {
              <input
                class="input"
                [type]="f.type"
                [id]="'f-' + f.key"
                [formControlName]="f.key"
                [attr.min]="f.min"
                [attr.max]="f.max"
                [attr.aria-invalid]="!!errors()[f.key]"
                [attr.aria-describedby]="'d-' + f.key"
              />
            }
          }
          <div [id]="'d-' + f.key">
            @if (errors()[f.key]; as message) {
              <span class="error">{{ message }}</span>
            } @else if (f.hint) {
              <span class="hint">{{ f.hint }}</span>
            }
          </div>
        </div>
      }
      <footer>
        <button type="button" class="btn" (click)="ref.close()">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Saving' : data.submitLabel }}</button>
      </footer>
    </form>
  `,
  styles: `
    .panel {
      display: grid;
      gap: 16px;
      padding: 24px;
      width: min(520px, calc(100vw - 24px));
      max-height: calc(100dvh - 24px);
      overflow: auto;
      /* a focused field never hides under the title or the buttons */
      scroll-padding-block: 96px 84px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      box-shadow: var(--shadow-2);
    }
    /* a long form scrolls between its title and its buttons, which stay in view */
    header {
      position: sticky;
      z-index: 1;
      top: -24px;
      display: grid;
      gap: 4px;
      margin: -24px -24px 0;
      padding: 24px 24px 14px;
      border-bottom: 1px solid var(--line);
      background: var(--surface);
    }
    footer {
      position: sticky;
      z-index: 1;
      bottom: -24px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin: 0 -24px -24px;
      padding: 14px 24px 24px;
      border-top: 1px solid var(--line);
      background: var(--surface);
    }
    .check {
      grid-template-columns: 1fr auto;
      align-items: center;
    }
    .name {
      font-weight: 500;
      font-size: 13px;
    }
    .checks {
      display: grid;
      max-height: 168px;
      overflow: auto;
      border: 1px solid var(--line-strong);
      border-radius: 4px;
      background: var(--field);
      padding: 4px 0;
    }
    .checks label {
      display: flex;
      align-items: baseline;
      gap: 8px;
      padding: 5px 10px;
      cursor: pointer;
    }
    .checks input {
      accent-color: var(--aero);
    }
    .checks > .muted {
      padding: 5px 10px;
    }
    .check input {
      width: 18px;
      height: 18px;
      accent-color: var(--aero);
    }
  `,
})
export class FormDialog {
  protected readonly data = inject<FormDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<unknown>>(DialogRef);
  protected readonly busy = signal(false);
  protected readonly problem = signal<ApiProblem | null>(null);
  private readonly local = signal<Record<string, string>>({});
  protected readonly errors = computed(() => ({ ...(this.problem()?.fields ?? {}), ...this.local() }));

  protected readonly form = new FormRecord<FormControl<FieldValue>>(
    Object.fromEntries(
      this.data.fields.map((f) => [
        f.key,
        new FormControl<FieldValue>(f.value ?? (f.type === 'number' ? null : f.type === 'checklist' ? [] : ''), {
          validators: [
            ...(f.required === false || f.type === 'checkbox' || f.type === 'checklist' ? [] : [Validators.required]),
            ...(f.maxLength ? [Validators.maxLength(f.maxLength)] : []),
          ],
        }),
      ]),
    ),
  );

  protected has(key: string, value: string): boolean {
    return (this.form.controls[key].value as string[]).includes(value);
  }
  protected toggle(key: string, value: string): void {
    const control = this.form.controls[key];
    const chosen = control.value as string[];
    control.setValue(chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value]);
  }

  protected save(): void {
    this.problem.set(null);
    const invalid = this.data.fields.filter((f) => this.form.controls[f.key].invalid);
    this.local.set(
      Object.fromEntries(
        invalid.map((f) => [
          f.key,
          this.form.controls[f.key].hasError('maxlength') ? `Use at most ${f.maxLength} characters.` : 'This field is required.',
        ]),
      ),
    );
    if (invalid.length) {
      document.getElementById('f-' + invalid[0].key)?.focus();
      return;
    }
    this.busy.set(true);
    this.data
      .submit(this.form.getRawValue())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (result) => this.ref.close(result),
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) this.ref.close();
          else this.problem.set(toProblem(error));
        },
      });
  }
}
