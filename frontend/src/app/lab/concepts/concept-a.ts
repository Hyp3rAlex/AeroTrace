import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { HERO_RIG } from '../../engine/motion';
import { Palette } from '../../engine/passes';
import { ConceptBase } from './base';
import { ModelStage } from '../../engine/model-stage';

const LIGHT: Palette = {
  stageTop: 0xf3f4f5,
  stageBottom: 0xcfd4d8,
  glow: 0xffffff,
  glowStrength: 0.3,
  paper: 0xeceef0,
  paperEdge: 0xd8dce0,
  grid: 0xcdd3d9,
  line: 0x1c2730,
  crease: 0x5d6c78,
  accent: 0xb88a00,
};
const DARK: Palette = {
  stageTop: 0x252b30,
  stageBottom: 0x0d1012,
  glow: 0x66727c,
  glowStrength: 0.16,
  paper: 0x15191c,
  paperEdge: 0x0b0e10,
  grid: 0x2b3238,
  line: 0xe6eaed,
  crease: 0x9aa6af,
  accent: 0xf2c230,
};

/** Concept A, Titanium ledger: cinematic industrial precision with an editorial reading order. */
@Component({
  selector: 'app-concept-a',
  imports: [ModelStage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './concept-a.html',
  styleUrl: './concept-a.css',
})
export class ConceptA extends ConceptBase {
  readonly concept = 'a' as const;
  protected readonly defaultTone = 'light' as const;
  protected readonly palette = computed(() => (this.dark() ? DARK : LIGHT));
  protected readonly ink = computed<[string, string]>(() => (this.dark() ? ['#e6eaed', '#8e9aa3'] : ['#1c2730', '#66737e']));
  protected readonly tint = computed(() => (this.dark() ? 0xf2c230 : 0xb88a00));
  protected readonly sweep = signal(0);
  protected readonly swept = signal(false);
  protected readonly rig = computed(() => {
    switch (this.screen()) {
      case 'sign-in':
        return { ...HERO_RIG, theta: -0.72, distance: 13.2, tx: -1.1, ty: -0.2 };
      case 'explorer':
        return { ...HERO_RIG, theta: -0.5, distance: 15.5, tx: 0.4, ty: 0.1 };
      default:
        return { ...HERO_RIG, theta: -0.9, phi: 1.28, distance: 12.5, tx: -1.6, ty: 0.3 };
    }
  });

  constructor() {
    super();
    if (!this.finePointer) {
      setTimeout(() => this.sweep.set(1), 600);
      setTimeout(() => this.swept.set(true), 2600);
    }
  }
}
