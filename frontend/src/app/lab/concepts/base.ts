import { ApplicationRef, Directive, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ComponentStatus, ComponentSummary, Coverage } from '../../core/models';
import { COMPONENT_STATUS, DUE_TYPE, EVIDENCE_STATUS, FINDING_STATUS, RUN_STATUS, SEVERITY, STAGE, STAGE_STATUS } from '../../core/labels';
import { ConceptData, SCREENS, Screen, relative, shortDate, transition } from './data';

const ORDER: ComponentStatus[] = ['FINDING_OPEN', 'DEVIATION', 'IN_VERIFICATION', 'INSPECTION_DUE', 'CONFORMING'];

/** Short station names for the construction overlay, keyed by mesh key (as in turbofan-model.ts). */
export const STATIONS: Record<string, string> = {
  spinner: 'Spinner cone',
  'fan-rotor': 'Fan rotor',
  'fan-case': 'Fan case',
  'compressor-drum': 'Compressor drum',
  'main-shaft': 'Main shaft',
  'combustor-casing': 'Combustor casing',
  'turbine-rotor': 'Turbine rotor',
  'exhaust-nozzle': 'Exhaust nozzle',
};

/** Where each part's label sits relative to the part, in CSS pixels; chosen so the labels of the hero camera fan out. */
const LEADER: Record<string, [number, number]> = {
  spinner: [-150, 70],
  'fan-rotor': [-170, -120],
  'fan-case': [-60, -190],
  'compressor-drum': [30, -200],
  'main-shaft': [60, 150],
  'combustor-casing': [110, -170],
  'turbine-rotor': [170, -90],
  'exhaust-nozzle': [170, 90],
};

/** What the three concepts share: route, tone, data, selection and navigation. Each concept only adds its look. */
@Directive()
export abstract class ConceptBase {
  abstract readonly concept: 'a' | 'b' | 'c';
  /** route parameter */
  readonly screen = input<Screen>('dashboard');
  /** query parameter: light or dark */
  readonly tone = input<'light' | 'dark' | undefined>(undefined);

  protected readonly data = inject(ConceptData);
  private readonly router = inject(Router);
  private readonly app = inject(ApplicationRef);
  protected readonly screens = SCREENS;
  protected readonly labels = { COMPONENT_STATUS, FINDING_STATUS, RUN_STATUS, STAGE, STAGE_STATUS, EVIDENCE_STATUS, SEVERITY, DUE_TYPE };
  protected readonly relative = relative;
  protected readonly shortDate = shortDate;
  protected readonly stations = STATIONS;

  /** phones and narrow windows: fewer labels on the model, the lens replaced by a sweep */
  protected readonly narrow = signal(matchMedia('(max-width: 800px)').matches);
  protected readonly finePointer = matchMedia('(pointer: fine)').matches;
  protected readonly selected = signal<string | null>(null);
  protected readonly hovered = signal<string | null>(null);
  protected readonly exploded = signal(false);
  protected readonly signInError = signal<string | null>(null);
  protected readonly signingIn = signal(false);
  /** the default tone of the concept; the query parameter overrides it */
  protected abstract readonly defaultTone: 'light' | 'dark';
  protected readonly dark = computed(() => (this.tone() ?? this.defaultTone) === 'dark');

  protected readonly components = computed(() =>
    [...(this.data.asset()?.components ?? [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)),
  );
  protected readonly attention = computed(() => this.components().filter((c) => c.status !== 'CONFORMING'));
  protected readonly focusKey = computed(() => this.hovered() ?? this.selected());
  protected readonly focused = computed<ComponentSummary | null>(
    () => this.components().find((c) => c.meshKey === this.focusKey()) ?? null,
  );
  protected readonly latest = computed(() => this.data.runs()[0] ?? null);
  protected readonly lineCoverage = computed(() => this.latest()?.coverage.find((c) => c.metric === 'LINE') ?? null);
  protected readonly branchCoverage = computed(() => this.latest()?.coverage.find((c) => c.metric === 'BRANCH') ?? null);
  protected readonly statusCounts = computed(() => {
    const counts = new Map<ComponentStatus, number>();
    this.components().forEach((c) => counts.set(c.status, (counts.get(c.status) ?? 0) + 1));
    return ORDER.filter((s) => counts.has(s)).map((s) => ({ status: s, count: counts.get(s)!, ...COMPONENT_STATUS[s] }));
  });
  protected readonly evidenceRows = computed(() => {
    const e = this.data.evidence();
    if (!e) return [];
    return (Object.keys(e) as (keyof typeof e)[]).filter((k) => e[k] > 0).map((k) => ({ key: k, count: e[k], ...EVIDENCE_STATUS[k] }));
  });
  protected readonly evidenceTotal = computed(() => this.evidenceRows().reduce((a, r) => a + r.count, 0));

  constructor() {
    effect(() => {
      if (this.screen() !== 'sign-in') void this.data.load(this.concept);
    });
    effect(() => document.documentElement.style.setProperty('color-scheme', this.dark() ? 'dark' : 'light'));
  }

  /** Screen positions of the parts on the stage, refreshed whenever the layers were redrawn. */
  protected readonly anchors = signal<Record<string, { x: number; y: number }>>({});
  protected place(stage: { anchor(key: string): { x: number; y: number } | null }): void {
    const next: Record<string, { x: number; y: number }> = {};
    for (const c of this.components()) {
      const a = stage.anchor(c.meshKey);
      if (a) next[c.meshKey] = a;
    }
    this.anchors.set(next);
  }
  /** Labels for the parts that need attention, set off from their part along a leader so they never overlap. */
  protected readonly tags = computed(() => {
    const a = this.anchors();
    return this.attention()
      .filter((c) => a[c.meshKey])
      .map((c) => {
        const [dx, dy] = LEADER[c.meshKey] ?? [0, -90];
        const p = a[c.meshKey];
        return { c, x: p.x, y: p.y, lx: p.x + dx, ly: p.y + dy, ...COMPONENT_STATUS[c.status] };
      });
  });
  protected findingsOf(c: ComponentSummary | null) {
    return c ? this.data.findings().filter((f) => f.component.ref === c.ref) : [];
  }
  protected stationOrder = Object.keys(STATIONS);
  protected readonly byStation = computed(() =>
    [...(this.data.asset()?.components ?? [])].sort((a, b) => this.stationOrder.indexOf(a.meshKey) - this.stationOrder.indexOf(b.meshKey)),
  );

  protected plural(n: number, one: string, many: string): string {
    return n === 1 ? one : many;
  }

  protected pct(c: Coverage | null): string {
    return c ? `${((c.covered / c.total) * 100).toFixed(1)} %` : 'not reported';
  }

  protected go(screen: Screen, event?: Event): void {
    event?.preventDefault();
    if (screen === this.screen()) return;
    transition(async () => {
      await this.router.navigate(['/lab/concepts', this.concept, screen], { queryParamsHandling: 'preserve' });
      this.app.tick();
    });
  }

  protected setTone(dark: boolean): void {
    transition(async () => {
      await this.router.navigate([], { queryParams: { tone: dark ? 'dark' : 'light' }, queryParamsHandling: 'merge' });
      this.app.tick();
    });
  }

  /** On the overview a part opens the Explorer with that part chosen; in the Explorer it toggles the choice. */
  protected onPick(key: string | null): void {
    if (this.screen() === 'dashboard') {
      if (!key) return;
      this.selected.set(key);
      this.go('explorer');
    } else this.select(key);
  }

  protected select(key: string | null): void {
    transition(() => {
      this.selected.set(key === this.selected() ? null : key);
      this.app.tick();
    });
  }

  protected async signIn(form: HTMLFormElement, event: Event): Promise<void> {
    event.preventDefault();
    const fields = new FormData(form);
    this.signingIn.set(true);
    this.signInError.set(null);
    try {
      await this.data.signIn(String(fields.get('username') ?? ''), String(fields.get('password') ?? ''));
      this.go('dashboard');
    } catch {
      this.signInError.set('The user name or password is not correct. Check both and try again.');
    } finally {
      this.signingIn.set(false);
    }
  }

  protected status(c: ComponentSummary) {
    return COMPONENT_STATUS[c.status];
  }
}
