import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  isDevMode,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Rig } from './motion';
import { Palette, PALETTE_GRAPHITE, RevealMode } from './passes';
import { TurbofanScene } from './scene';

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
    '(pointerdown)': 'down($event)',
    '(pointerup)': 'up($event)',
    '(pointercancel)': 'up($event)',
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
  /** 0 to 1: how long the metal lingers behind the lens */
  readonly wake = input(0);
  /** where the lens rests when the pointer is not on the stage, as fractions of its size; null closes it */
  readonly rest = input<{ fx: number; fy: number } | string | null>(null);
  /** an element that follows the lens rim, moved by transform on every drawn frame, outside change detection */
  readonly readout = input<HTMLElement | null>(null);
  /** the part under the lens centre, by mesh key, at most every 120 ms */
  readonly aimed = output<string | null>();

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
  private lastAim: string | null = null;
  private aimAt = 0;
  private touching = false;
  /** the pointer is over the stage */
  private inside = false;
  /** the pointer is on the stage but too far from the assembly for the lens to follow */
  private away = false;
  /** where the lens follows the pointer: the assembly on screen, widened by half a lens; null until measured */
  private reach: { left: number; top: number; right: number; bottom: number } | null = null;
  private size = { width: 0, height: 0 };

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
      const scene = this.scene();
      if (!rig || !scene) return;
      scene.setRig(rig);
      // the model's size on screen changes with the camera, and the instrument with it
      untracked(() => this.sizeLens(scene));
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
    effect(() => this.scene()?.setWake(this.wake()));
    effect(() => {
      const scene = this.scene();
      const rest = this.rest();
      if (scene && rest && this.lens() && !this.lensAt()) untracked(() => this.park());
    });
  }

  private async start(destroy: DestroyRef): Promise<void> {
    // released with the view, also when the view goes while the scene is made or its shaders compile
    let gone = false;
    let made: TurbofanScene | null = null;
    let sized: ResizeObserver | undefined;
    destroy.onDestroy(() => {
      gone = true;
      sized?.disconnect();
      made?.dispose();
    });
    let scene: TurbofanScene | null;
    try {
      scene = await TurbofanScene.create(
        this.canvas().nativeElement,
        {
          construction: {
            font: 'Geist Variable, system-ui, sans-serif',
            color: this.ink()[0],
            dim: this.ink()[1],
            labels: this.labels(),
            title: this.title(),
          },
          palette: this.palette(),
          mode: this.mode(),
        },
        () => gone,
      );
    } catch {
      if (!gone) this.failed.set(true);
      return;
    }
    if (!scene) return;
    if (gone) {
      scene.dispose();
      return;
    }
    made = scene;
    const ready = scene;
    // sized from the observer's own measurement, which comes after layout: reading the box here forced a layout of
    // the whole page inside this task, 60 to 110 ms on a first visit
    const fit = (width: number, height: number) => {
      if (width > 0 && height > 0) {
        this.size = { width, height };
        this.reach = null;
        ready.setSize(width, height);
        this.sizeLens(ready);
        if ((!this.inside || this.away) && this.rest() && this.lens() && !this.lensAt()) this.park();
      }
    };
    sized = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0];
      if (box) fit(box.inlineSize, box.blockSize);
      else fit(entry.contentRect.width, entry.contentRect.height);
    });
    sized.observe(this.host);
    const rig = this.rig();
    if (rig) scene.setRig(rig);
    if (this.scan() !== null) scene.scanTo(this.scan()!, true);
    scene.moved = () => {
      this.reach = null;
      this.moved.emit();
      if ((!this.inside || this.away) && this.rest() && this.lens() && !this.lensAt()) this.park();
    };
    scene.lensMoved = (x, y, r) => {
      const el = this.readout();
      if (!el) return;
      // the readout sits on the rim, up and to the right, at 45 degrees
      const k = r * 0.7071;
      el.style.transform = `translate3d(${(x + k + 10).toFixed(1)}px, ${(y - k - 10).toFixed(1)}px, 0)`;
      el.style.opacity = r > 8 ? '1' : '0';
    };
    await scene.start();
    if (gone) return;
    this.scene.set(scene);
    // a handle for measurements: in development, under /lab, or where a measuring browser has asked for it
    if (measuring()) {
      (window as unknown as { __lab: unknown }).__lab = {
        ready: true,
        scene,
        stats: () => scene.stage.stats(),
        bench: async () => undefined,
      };
    }
  }

  protected move(e: PointerEvent): void {
    const scene = this.scene();
    if (!scene) return;
    const box = this.host.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    this.inside = e.pointerType !== 'touch' || this.touching;
    if (this.lens() && !this.lensAt() && (e.pointerType === 'mouse' || e.pointerType === 'pen' || this.touching)) {
      if (this.touching || this.withinReach(scene, x, y)) {
        this.away = false;
        scene.pointLens(x, y);
        this.aim(scene, x, y, e.timeStamp);
      } else if (!this.away) {
        // over the headline, the header or the form the lens goes back to its part instead of hiding under them
        this.away = true;
        if (this.rest()) this.park();
        else scene.pointLens(null);
      }
    }
    if (this.pickable() && e.pointerType === 'mouse') {
      const key = scene.pick(x, y);
      this.hovering.set(key !== null);
      if (key !== this.lastHover) {
        this.lastHover = key;
        this.hovered.emit(key);
      }
    }
  }

  /** On touch the lens follows a held finger; a tap puts it there. */
  protected down(e: PointerEvent): void {
    if (e.pointerType !== 'touch' || !this.lens()) return;
    this.touching = true;
    this.move(e);
  }
  protected up(e: PointerEvent): void {
    if (e.pointerType === 'touch') this.touching = false;
  }

  protected leave(): void {
    if (this.touching) return;
    this.inside = false;
    this.away = false;
    if (!this.lensAt()) {
      if (this.rest() && this.lens()) this.park();
      else this.scene()?.pointLens(null);
    }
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

  private withinReach(scene: TurbofanScene, x: number, y: number): boolean {
    const extent = (this.reach ??= scene.screenExtent());
    if (!extent) return true;
    const margin = Math.min(this.size.width, this.size.height) * 0.12;
    return x > extent.left - margin && x < extent.right + margin && y > extent.top - margin && y < extent.bottom + margin;
  }

  /**
   * The instrument keeps its proportion to the stage, about a quarter of the short side, and to the model: at most
   * 0.3 of its height on screen, so at rest its bezel stays clear of the station labels above and below the model.
   */
  private sizeLens(scene: TurbofanScene): void {
    const { width, height } = this.size;
    if (!width || !height) return;
    const extent = scene.screenExtent();
    const model = extent ? (extent.bottom - extent.top) * 0.3 : Infinity;
    scene.setLensRadius(Math.round(Math.min(170, model, Math.max(78, Math.min(width, height) * 0.23))));
  }

  /** Puts the lens at its rest position. */
  park(): void {
    const scene = this.scene();
    const rest = this.rest();
    if (!scene || !rest) return;
    const { width, height } = this.size;
    // a mesh key parks the lens on that part, wherever the camera puts it
    const at = typeof rest === 'string' ? scene.anchor(rest) : { x: rest.fx * width, y: rest.fy * height };
    if (!at) return;
    scene.pointLens(at.x, at.y);
    this.aim(scene, at.x, at.y, performance.now(), true);
  }

  /** Lets the metal take the whole stage; resolves when it has. */
  revealAll(duration?: number): Promise<void> {
    return this.scene()?.revealAll(duration) ?? Promise.resolve();
  }

  private aim(scene: TurbofanScene, x: number, y: number, now: number, force = false): void {
    if (!force && now - this.aimAt < 120) return;
    this.aimAt = now;
    const key = scene.pick(x, y);
    if (key !== this.lastAim) {
      this.lastAim = key;
      this.aimed.emit(key);
    }
  }

  /** Where a part sits on screen, in CSS pixels of the stage, for annotations. */
  anchor(key: string): { x: number; y: number } | null {
    return this.scene()?.anchor(key) ?? null;
  }
}

/** Whether to publish the scene for measurements: never on an ordinary visit to a production build. */
function measuring(): boolean {
  if (isDevMode() || location.pathname.startsWith('/lab')) return true;
  try {
    return localStorage.getItem('aerotrace.bench') === '1';
  } catch {
    return false;
  }
}
