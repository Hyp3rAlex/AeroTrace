import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TestCategory } from '../../core/models';
import { CATEGORY } from '../../core/labels';
import { HERO_RIG } from '../engine/motion';
import { Palette, RevealMode } from '../engine/passes';
import { ConceptBase } from './base';
import { ModelStage } from './model-stage';

const DARK: Palette = {
  stageTop: 0x121c26,
  stageBottom: 0x070b0f,
  glow: 0x2f6c9a,
  glowStrength: 0.26,
  paper: 0x0b1520,
  paperEdge: 0x060c13,
  grid: 0x1d3347,
  line: 0xbfe3ff,
  crease: 0x6aa5d6,
  accent: 0x6cc4ff,
};
const LIGHT: Palette = {
  stageTop: 0xeef2f5,
  stageBottom: 0xcdd6de,
  glow: 0xffffff,
  glowStrength: 0.22,
  paper: 0xe7eef4,
  paperEdge: 0xd2dce5,
  grid: 0xbccbd8,
  line: 0x0f3a5c,
  crease: 0x4d7598,
  accent: 0x0b6fb8,
};

/** Concept B, Flight deck: a dark, visualisation-first engineering workstation around one persistent model viewport. */
@Component({
  selector: 'app-concept-b',
  imports: [ModelStage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './concept-b.html',
  styleUrl: './concept-b.css',
})
export class ConceptB extends ConceptBase {
  readonly concept = 'b' as const;
  protected readonly defaultTone = 'dark' as const;
  protected readonly palette = computed(() => (this.dark() ? DARK : LIGHT));
  protected readonly ink = computed<[string, string]>(() => (this.dark() ? ['#cfe8ff', '#6f8fae'] : ['#0f3a5c', '#5d7f9c']));
  protected readonly tint = computed(() => (this.dark() ? 0x6cc4ff : 0x0b6fb8));
  protected readonly view = signal<RevealMode>('metal');
  protected readonly views: { id: RevealMode | 'explode'; label: string }[] = [
    { id: 'metal', label: 'Rendered' },
    { id: 'drawing', label: 'Drawing' },
    { id: 'lens', label: 'Lens' },
    { id: 'explode', label: 'Exploded' },
  ];
  protected readonly mode = computed<RevealMode>(() =>
    this.screen() === 'sign-in' ? (this.swept() ? 'metal' : 'scan') : this.screen() === 'explorer' ? this.view() : 'metal',
  );
  protected readonly rig = computed(() => {
    switch (this.screen()) {
      case 'sign-in':
        return { ...HERO_RIG, theta: -0.55, distance: 14, tx: 1.6, ty: -0.1 };
      case 'explorer':
        return { ...HERO_RIG, theta: -0.62, distance: 15.5, tx: 0.2, ty: 0 };
      default:
        return { ...HERO_RIG, theta: -0.75, distance: 14.5, tx: 0.1, ty: -0.1 };
    }
  });
  /** sign-in: the scan sweeps once from the drawing to the rendering */
  protected readonly sweep = signal(0);
  /** once the sweep has passed the model the plain rendering takes over, so no scan line is left on the backdrop */
  protected readonly swept = signal(false);
  protected readonly categories = computed(() => {
    const suites = this.data.run()?.suites ?? [];
    const by = new Map<TestCategory, { name: string; passed: number; total: number; failed: number; ms: number; suites: number }>();
    for (const s of suites) {
      const row = by.get(s.category) ?? { name: CATEGORY[s.category], passed: 0, total: 0, failed: 0, ms: 0, suites: 0 };
      row.passed += s.counts.passed;
      row.total += s.counts.total;
      row.failed += s.counts.failed + s.counts.errors;
      row.ms += s.durationMs;
      row.suites += 1;
      by.set(s.category, row);
    }
    return [...by.values()];
  });
  protected readonly slowest = computed(() => [...(this.data.run()?.suites ?? [])].sort((a, b) => b.durationMs - a.durationMs).slice(0, 8));

  constructor() {
    super();
    setTimeout(() => this.swept.set(true), 2600);
    setTimeout(() => this.sweep.set(1), 700);
  }

  protected pickView(id: RevealMode | 'explode'): void {
    if (id === 'explode') {
      this.exploded.set(!this.exploded());
      return;
    }
    this.exploded.set(false);
    this.view.set(id);
  }

  protected seconds(ms: number): string {
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
  }
}
