import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ELEVATION_RIG, HERO_RIG } from '../engine/motion';
import { Palette } from '../engine/passes';
import { ConceptBase } from './base';
import { ModelStage } from './model-stage';

const WHITEPRINT: Palette = {
  stageTop: 0xf3f5f7,
  stageBottom: 0xf3f5f7,
  glow: 0xffffff,
  glowStrength: 0,
  paper: 0xf3f5f7,
  paperEdge: 0xeef1f4,
  grid: 0xdbe3ea,
  line: 0x1b4b75,
  crease: 0x5c84a6,
  accent: 0x1b4b75,
};
const BLUEPRINT: Palette = {
  stageTop: 0x10213a,
  stageBottom: 0x0b182b,
  glow: 0x1a3a5c,
  glowStrength: 0.1,
  paper: 0x0e1d33,
  paperEdge: 0x091426,
  grid: 0x24456b,
  line: 0xd4ecff,
  crease: 0x7fb4e0,
  accent: 0x8fd3ff,
};
const ZONES_X = ['1', '2', '3', '4', '5', '6', '7', '8'];
const ZONES_Y = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Concept C, Drawing office: the workspace is a live engineering drawing. The model is drawn, and the part you work on
 * opens as a detail view in which the drawing gives way to the rendered metal.
 */
@Component({
  selector: 'app-concept-c',
  imports: [ModelStage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './concept-c.html',
  styleUrl: './concept-c.css',
})
export class ConceptC extends ConceptBase {
  readonly concept = 'c' as const;
  protected readonly defaultTone = 'light' as const;
  protected readonly zonesX = ZONES_X;
  protected readonly zonesY = ZONES_Y;
  protected readonly palette = computed(() => (this.dark() ? BLUEPRINT : WHITEPRINT));
  protected readonly ink = computed<[string, string]>(() => (this.dark() ? ['#d4ecff', '#7fa6c9'] : ['#1b4b75', '#6a8cab']));
  protected readonly tint = computed(() => (this.dark() ? 0x8fd3ff : 0x1b4b75));
  protected readonly sweep = signal(0);
  /** once the sweep has passed the model the plain rendering takes over, so no scan line is left on the backdrop */
  protected readonly swept = signal(false);
  protected readonly rig = computed(() => {
    switch (this.screen()) {
      case 'sign-in':
        return { ...ELEVATION_RIG, distance: 15.5, tx: -2.2, ty: -0.4 };
      case 'explorer':
        return { ...HERO_RIG, theta: -0.62, distance: 15, tx: 0.3, ty: 0 };
      default:
        return { ...HERO_RIG, theta: -0.8, distance: 14.5, tx: -0.9, ty: 0.1 };
    }
  });
  /** the detail view: a lens held on the focused part */
  protected readonly detail = computed(() => {
    const key = this.focusKey();
    const p = key ? this.anchors()[key] : null;
    return p ? { x: p.x, y: p.y, r: 120 } : null;
  });
  protected readonly sheet = computed(() => ({ dashboard: 1, explorer: 2, verification: 3, 'sign-in': 0 })[this.screen()]);

  constructor() {
    super();
    setTimeout(() => this.swept.set(true), 2600);
    setTimeout(() => this.sweep.set(1), 600);
  }
}
