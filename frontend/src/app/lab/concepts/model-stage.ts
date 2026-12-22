import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Rig } from '../engine/motion';
import { Palette, PALETTE_GRAPHITE, RevealMode } from '../engine/passes';
import { TurbofanScene } from '../engine/scene';

/**
 * The 3D model as a component the concept screens place anywhere. One canvas, one render-on-demand loop; the element
 * stays in the page while the screens change, so the model can travel between layouts in a view transition.
 */
@Component({
  selector: 'app-model-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #canvas aria-hidden="true"></canvas>
    @if (failed()) {
      <p class="failed">This browser could not start WebGL, so the model is not shown. Every record stays available in the lists.</p>
    }`,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
      touch-action: pan-y;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
    .failed {
      position: absolute;
      inset: auto 1rem 1rem;
      margin: 0;
      font-size: 0.8125rem;
      opacity: 0.75;
    }
  `,
  host: {
    '(pointermove)': 'move($event)',
    '(pointerleave)': 'leave()',
    '(click)': 'click($event)',
    '[style.cursor]': 'hovering() ? "pointer" : null',
  },
})
export class ModelStage {
  readonly mode = input<RevealMode>('metal');
  readonly palette = input<Palette>(PALETTE_GRAPHITE);
  readonly rig = input<Partial<Rig> | null>(null);
  readonly focus = input<string | null>(null);
  readonly exploded = input(false);
  /** 0 to 1: how far the scan plane has turned the drawing into metal; null leaves the scan alone */
  readonly scan = input<number | null>(null);
  readonly lens = input(false);
  /** holds the lens on a point (CSS pixels of the stage) instead of the pointer; null hands it back */
  readonly lensAt = input<{ x: number; y: number; r?: number } | null>(null);
  readonly pickable = input(false);
  readonly labels = input<Record<string, string>>({});
  readonly title = input<[string, string, string]>(['', '', '']);
  readonly ink = input<[string, string]>(['#cfe8ff', '#7f9fbd']);
  readonly tint = input(0x6cc4ff);

  readonly hovered = output<string | null>();
  readonly picked = output<string | null>();
  /** the layers were redrawn: annotations can follow the parts */
  readonly moved = output<void>();

  protected readonly failed = signal(false);
  protected readonly hovering = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly scene = signal<TurbofanScene | null>(null);
  private lastHover: string | null = null;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => void this.start(destroy));
    effect(() => this.scene()?.setMode(this.mode()));
    effect(() => this.scene()?.setPalette(this.palette()));
    effect(() => {
      const [color, dim] = this.ink();
      this.scene()?.setInk(color, dim);
    });
    effect(() => {
      const rig = this.rig();
      if (rig) this.scene()?.setRig(rig);
    });
    effect(() => this.scene()?.focus(this.focus(), this.tint()));
    effect(() => {
      const scene = this.scene();
      const exploded = this.exploded();
      if (scene) untracked(() => scene.playExplode(exploded));
    });
    effect(() => {
      const at = this.lensAt();
      const scene = this.scene();
      if (!scene) return;
      if (at) {
        if (at.r) scene.setLensRadius(at.r);
        scene.pointLens(at.x, at.y);
      } else if (!this.lens()) scene.pointLens(null);
    });
    effect(() => {
      const p = this.scan();
      if (p !== null) this.scene()?.scanTo(p);
    });
  }

  private async start(destroy: DestroyRef): Promise<void> {
    let scene: TurbofanScene;
    try {
      scene = new TurbofanScene(this.canvas().nativeElement, {
        construction: {
          font: 'Geist Variable, system-ui, sans-serif',
          color: this.ink()[0],
          dim: this.ink()[1],
          labels: this.labels(),
          title: this.title(),
        },
        palette: this.palette(),
        mode: this.mode(),
      });
    } catch {
      this.failed.set(true);
      return;
    }
    const fit = () => {
      const box = this.host.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) scene.setSize(box.width, box.height);
    };
    const sized = new ResizeObserver(fit);
    sized.observe(this.host);
    fit();
    const rig = this.rig();
    if (rig) scene.setRig(rig);
    if (this.scan() !== null) scene.scanTo(this.scan()!, true);
    scene.moved = () => this.moved.emit();
    await scene.start();
    this.scene.set(scene);
    (window as unknown as { __lab: unknown }).__lab = {
      ready: true,
      scene,
      stats: () => scene.stage.stats(),
      bench: async () => undefined,
    };
    destroy.onDestroy(() => {
      sized.disconnect();
      scene.dispose();
    });
  }

  protected move(e: PointerEvent): void {
    const scene = this.scene();
    if (!scene) return;
    const box = this.host.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (this.lens() && !this.lensAt()) scene.pointLens(x, y);
    if (this.pickable() && e.pointerType === 'mouse') {
      const key = scene.pick(x, y);
      this.hovering.set(key !== null);
      if (key !== this.lastHover) {
        this.lastHover = key;
        this.hovered.emit(key);
      }
    }
  }

  protected leave(): void {
    if (!this.lensAt()) this.scene()?.pointLens(null);
    if (this.lastHover !== null) {
      this.lastHover = null;
      this.hovering.set(false);
      this.hovered.emit(null);
    }
  }

  protected click(e: MouseEvent): void {
    const scene = this.scene();
    if (!scene || !this.pickable()) return;
    const box = this.host.getBoundingClientRect();
    this.picked.emit(scene.pick(e.clientX - box.left, e.clientY - box.top));
  }

  /** Where a part sits on screen, in CSS pixels of the stage, for annotations. */
  anchor(key: string): { x: number; y: number } | null {
    return this.scene()?.anchor(key) ?? null;
  }
}
