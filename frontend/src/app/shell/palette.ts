import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, Injectable, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { Params, Router } from '@angular/router';
import { LucideSearch } from '@lucide/angular';
import { Hit, HitType } from '../core/models';
import { Session } from '../core/session';
import { Theme } from '../core/theme';

interface Entry {
  id: string;
  label: string;
  ref?: string;
  kind: string;
  run: () => void;
}

const HIT: Record<HitType, { kind: string; target: (h: Hit) => { path: string[]; params?: Params } }> = {
  ASSET: { kind: 'Asset', target: (h) => ({ path: ['/assets', h.ref] }) },
  COMPONENT: { kind: 'Component', target: (h) => ({ path: ['/assets', h.parent!], params: { component: h.ref } }) },
  REQUIREMENT: { kind: 'Requirement', target: (h) => ({ path: ['/traceability'], params: { ref: h.ref } }) },
  FINDING: { kind: 'Finding', target: (h) => ({ path: ['/findings', h.ref] }) },
  WORK_PACKAGE: { kind: 'Work package', target: (h) => ({ path: ['/planning/work-packages'], params: { ref: h.ref } }) },
  RISK: { kind: 'Risk', target: (h) => ({ path: ['/planning/risks'], params: { ref: h.ref } }) },
  DECISION: { kind: 'Decision', target: (h) => ({ path: ['/planning/decisions'], params: { ref: h.ref } }) },
  TEST_RUN: { kind: 'Test run', target: (h) => ({ path: ['/verification', h.ref] }) },
};

/** Opens the search once, however often the shortcut is pressed. */
@Injectable({ providedIn: 'root' })
export class PaletteLauncher {
  private readonly dialog = inject(Dialog);
  private open?: DialogRef<unknown, Palette>;

  toggle(): void {
    if (this.open) return this.open.close();
    if (this.dialog.openDialogs.length) return; // never on top of a form with unsaved input
    this.open = this.dialog.open<unknown, unknown, Palette>(Palette, {
      ariaLabel: 'Search and go to',
      backdropClass: 'cdk-overlay-dark-backdrop',
    });
    this.open.closed.subscribe(() => (this.open = undefined));
  }
}

/** Search across records and pages, operated like a combobox with a list. */
@Component({
  selector: 'app-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideSearch],
  template: `
    <div class="box">
      <div class="query">
        <svg lucideSearch aria-hidden="true"></svg>
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-label="Search records and pages"
          placeholder="Search records and pages"
          maxlength="100"
          autocomplete="off"
          [attr.aria-activedescendant]="entries().length ? 'palette-' + active() : null"
          (input)="query.set($any($event.target).value)"
          (keydown)="key($event)"
        />
      </div>
      <ul id="palette-list" role="listbox" aria-label="Results">
        @for (e of entries(); track e.id) {
          <!-- the list is operated from the input field with the arrow keys -->
          <li
            role="option"
            [id]="'palette-' + $index"
            [attr.aria-selected]="$index === active()"
            (click)="choose(e)"
            (pointermove)="active.set($index)"
          >
            @if (e.ref) {
              <span class="ref">{{ e.ref }}</span>
            }
            <span class="label">{{ e.label }}</span>
            <span class="muted">{{ e.kind }}</span>
          </li>
        }
      </ul>
      <p class="muted hint" role="status">
        @if (hits.error()) {
          Records cannot be searched right now.
        } @else if (!entries().length) {
          {{ hits.isLoading() ? 'Searching' : 'Nothing found.' }}
        } @else {
          Arrow keys to choose, Enter to open, Escape to close
        }
      </p>
    </div>
  `,
  styles: `
    .box {
      width: min(620px, calc(100vw - 24px));
      background: var(--surface);
      border-radius: 8px;
      box-shadow: 0 24px 60px var(--shadow);
      overflow: hidden;
    }
    .query {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 16px;
      border-bottom: 1px solid var(--line);
    }
    input {
      flex: 1;
      min-width: 0;
      height: 52px;
      font-size: 16px;
      outline: none;
    }
    ul {
      max-height: min(420px, 60vh);
      overflow: auto;
      padding: 6px 0;
    }
    li {
      display: flex;
      align-items: baseline;
      gap: 12px;
      padding: 8px 16px;
      cursor: pointer;
    }
    li[aria-selected='true'] {
      background: var(--aero-tint);
      box-shadow: inset 3px 0 0 var(--marker);
    }
    .label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    li .muted {
      font-size: 12.5px;
    }
    .hint {
      padding: 8px 16px;
      border-top: 1px solid var(--line);
      font-size: 12.5px;
    }
  `,
})
export class Palette {
  private readonly router = inject(Router);
  private readonly ref = inject<DialogRef<unknown>>(DialogRef);
  private readonly session = inject(Session);
  private readonly theme = inject(Theme);

  protected readonly query = signal('');
  protected readonly hits = httpResource<Hit[]>(() => {
    const q = this.query().trim();
    return q ? { url: '/api/search', params: { q } } : undefined;
  });
  private readonly shownHits = linkedSignal<Hit[] | undefined, Hit[]>({
    source: () => (this.hits.hasValue() ? this.hits.value() : this.query().trim() ? undefined : []),
    computation: (next, previous) => next ?? previous?.value ?? [],
  });
  private readonly pages = computed<Entry[]>(() => {
    const page = (label: string, path: string): Entry => ({
      id: path,
      label,
      kind: 'Page',
      run: () => void this.router.navigateByUrl(path),
    });
    return [
      page('Assets', '/assets'),
      page('Findings', '/findings'),
      page('Overdue findings', '/findings?overdue=true'),
      page('Reviews', '/reviews'),
      page('Requirements and evidence', '/traceability'),
      page('Traceability graph', '/traceability/graph'),
      page('Timeline', '/timeline'),
      page('Planning summary', '/planning'),
      page('Work packages', '/planning/work-packages'),
      page('Risks', '/planning/risks'),
      page('Decisions', '/planning/decisions'),
      page('Software verification', '/verification'),
      ...(this.session.has('REVIEWER', 'ADMIN') ? [page('Audit log', '/audit')] : []),
      {
        id: 'theme',
        label: this.theme.name() === 'dark' ? 'Use light colours' : 'Use dark colours',
        kind: 'Setting',
        run: () => this.theme.toggle(),
      },
    ];
  });
  protected readonly entries = computed<Entry[]>(() => {
    const q = this.query().trim().toLowerCase();
    const records = this.shownHits().map<Entry>((h) => ({
      id: h.type + h.ref,
      label: h.title,
      ref: h.ref,
      kind: HIT[h.type].kind,
      run: () => {
        const { path, params } = HIT[h.type].target(h);
        void this.router.navigate(path, { queryParams: params });
      },
    }));
    // pages come first: results that arrive later must not move the entry that is about to be opened
    return [...this.pages().filter((p) => p.label.toLowerCase().includes(q)), ...records];
  });
  protected readonly active = linkedSignal({ source: this.query, computation: () => 0 });
  /** Enter was pressed. The entry opens as soon as the results belong to the current text. */
  private readonly openWhenReady = linkedSignal({ source: this.query, computation: () => false });

  constructor() {
    effect(() => {
      if (!this.openWhenReady() || this.hits.isLoading()) return;
      const entry = this.entries()[this.active()];
      untracked(() => {
        this.openWhenReady.set(false);
        if (entry) this.choose(entry);
      });
    });
  }

  protected key(event: KeyboardEvent): void {
    const count = this.entries().length;
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move && count) {
      event.preventDefault();
      this.active.update((i) => (i + move + count) % count);
      document.getElementById('palette-' + this.active())?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      this.openWhenReady.set(true);
    }
  }
  protected choose(entry: Entry): void {
    this.ref.close();
    entry.run();
  }
}
