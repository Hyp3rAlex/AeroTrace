import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  LucideCrosshair,
  LucideExpand,
  LucideFocus,
  LucideMaximize,
  LucideMinimize,
  LucideMinus,
  LucidePlus,
  LucideRotateCcw,
  LucideShrink,
} from '@lucide/angular';
import gsap from 'gsap';
import { Box3, Group, Mesh, PerspectiveCamera, Raycaster, Scene, Sphere, Vector2, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COMPONENT_STATUS } from '../core/labels';
import { Theme } from '../core/theme';
import { GRAPHITE, INK, TITANIUM } from '../engine/ledger';
import { Lens } from '../engine/lens';
import { drawConstruction } from '../engine/overlay';
import { DrawingPasses, REVEAL_CODE } from '../engine/passes';
import { ComponentStatus, ComponentSummary } from '../core/models';
import { CameraState, VIEWS, ViewName, between, fitDistance, focusDistance, placeCamera, readCamera } from './camera-rig';
import { Studio, buildStudio, isSoftwareRenderer } from './studio';
import { Outlines, setRim } from './selection';
import { ModelPart, buildTurbofan, disposeParts } from './turbofan-model';

interface Pin {
  ref: string;
  name: string;
  label: string;
  tone: string;
  x: number;
  y: number;
  visible: boolean;
  hidden: boolean;
}

/** The same colours as the pins and the legend. */
const TONE: Record<string, number> = { bad: 0xff7a6b, warn: 0xf2b34c, info: 0xa7a1ff, idle: 0xa9b5bb, ok: 0x6fcf9c };
const SLOW_FRAME_MS = 90;

/**
 * Interactive 3D stage. It never invents state: parts, names and statuses come from the API through `components`.
 * Frames are drawn on demand only.
 */
/** Performance mark set once, when the first frame of the 3D view is submitted. */
export const FIRST_FRAME_MARK = 'aerotrace:explorer-first-frame';

@Component({
  selector: 'app-asset-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LucideCrosshair,
    LucideExpand,
    LucideFocus,
    LucideMaximize,
    LucideMinimize,
    LucideMinus,
    LucidePlus,
    LucideRotateCcw,
    LucideShrink,
  ],
  templateUrl: './asset-viewer.html',
  styleUrl: './asset-viewer.css',
})
export class AssetViewer {
  readonly components = input.required<ComponentSummary[]>();
  readonly selected = input<string | null>(null);
  readonly picked = output<string>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('stage');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly failure = signal<string | null>(null);
  /** Slider position in percent. The parts follow with a short movement. */
  protected readonly explosion = signal(0);
  protected readonly isolated = signal(false);
  /** material and status colour the metal; drawing shows the construction drawing with the lens over it */
  protected readonly mode = signal<'material' | 'status' | 'drawing'>('material');
  /** the drawing's programs are compiled before the view switches, so the switch never stalls */
  protected readonly drawingReady = signal(false);
  /** The last chosen viewpoint, until the person moves the camera. */
  protected readonly view = signal<ViewName | null>('iso');
  protected readonly focused = signal(false);
  protected readonly fullscreen = signal(false);
  protected readonly canFullscreen = document.fullscreenEnabled ?? false;
  protected readonly pins = signal<Pin[]>([]);
  protected readonly axes = signal<{ name: string; x: number; y: number; behind: boolean }[]>([]);
  /** Stage size, and how far down the view buttons reach (they move below the title on narrow stages). */
  protected readonly size = signal({ width: 0, height: 0, clear: 0 });
  protected readonly views = Object.entries(VIEWS).map(([name, v]) => ({ name: name as ViewName, ...v }));

  protected readonly callout = computed(() => {
    const pin = this.pins().find((p) => p.ref === this.selected());
    if (!pin) return null;
    const { width, height, clear } = this.size();
    const right = pin.x < width * 0.55;
    const endX = Math.min(Math.max(pin.x + (right ? 90 : -90), 150), Math.max(width - 150, 150));
    // the label is centred on endY and about 46 px tall: keep it clear of the title and of the view buttons
    const endY = Math.max(Math.min(pin.y, height) * 0.45, 108, clear + 34);
    return { pin, right, endX, endY, points: `${pin.x},${pin.y} ${endX},${endY} ${endX + (right ? 26 : -26)},${endY}` };
  });
  /** Statuses that occur on this asset, with their number of components. */
  protected readonly legend = computed(() => {
    const counts = new Map<ComponentStatus, number>();
    for (const c of this.components()) counts.set(c.status, (counts.get(c.status) ?? 0) + 1);
    return (Object.keys(COMPONENT_STATUS) as ComponentStatus[]).flatMap((s) =>
      counts.has(s) ? [{ ...COMPONENT_STATUS[s], count: counts.get(s)! }] : [],
    );
  });

  private renderer?: WebGLRenderer;
  private firstFrame = false;
  private studio?: Studio;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 120);
  private controls?: OrbitControls;
  private parts = new Map<string, ModelPart>();
  private readonly outlines = new Outlines();
  private readonly spread = { value: 0 };
  private readonly move = { t: 0 };
  private beforeFullscreen?: { state: CameraState; view: ViewName | null; focused: boolean };
  /** Fitting distance used for the current camera position. */
  private fitted = 1;
  private frame = 0;
  private lastFrame = 0;
  private slowFrames = 0;
  private settle?: ReturnType<typeof setTimeout>;
  /** Parts whose anchor is behind another part. Their pins are drawn hollow. */
  private covered = new Set<string>();
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly theme = inject(Theme);
  private passes?: DrawingPasses;
  private readonly lens = new Lens();
  /** the scene changed since the drawing's layers were made; lens movement alone keeps them */
  private layersStale = true;
  private lastTick = 0;
  private pointerInside = false;
  private readonly overlayCanvas = document.createElement('canvas');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      try {
        destroyRef.onDestroy(this.start());
      } catch {
        this.failure.set('This browser cannot show 3D graphics.');
      }
    });
    effect(() => {
      const [selected, isolated, mode] = [this.selected(), this.isolated(), this.mode()];
      this.components();
      untracked(() => {
        this.paint(selected, isolated, mode);
        // the lens moves to a newly selected part once its pin is placed
        requestAnimationFrame(() => this.restLens());
      });
    });
    effect(() => {
      const palette = this.theme.name() === 'dark' ? GRAPHITE : TITANIUM;
      untracked(() => {
        this.passes?.setPalette(palette);
        this.layersStale = true;
        this.invalidate();
      });
    });
    effect(() => {
      if (this.mode() === 'drawing') untracked(() => void this.openDrawing());
    });
    // a focused camera follows the selection
    effect(() => {
      this.selected();
      untracked(() => this.focused() && this.focus());
    });
  }

  protected explode(percent: number, duration = 0.9): void {
    this.explosion.set(percent);
    gsap.to(this.spread, {
      value: percent / 100,
      duration: this.reducedMotion ? 0 : duration,
      ease: duration > 0.5 ? 'power3.inOut' : 'power2.out',
      overwrite: true,
      onUpdate: () => this.arrange(),
    });
  }

  protected toggleIsolated(): void {
    if (this.selected()) this.isolated.update((v) => !v);
  }

  protected show(view: ViewName): void {
    this.focused.set(false);
    this.view.set(view);
    this.moveCamera({ ...VIEWS[view], zoom: 1, target: new Vector3() });
  }

  /** Brings the selected part closer and keeps the current direction. */
  protected focus(): void {
    const part = this.selectedPart();
    if (!part || !this.controls) return;
    const sphere = new Box3().setFromObject(part.group).getBoundingSphere(new Sphere());
    const now = this.cameraState();
    this.focused.set(true);
    this.view.set(null);
    this.moveCamera({ ...now, zoom: focusDistance(this.camera, sphere.radius) / this.fit(), target: sphere.center });
  }

  protected zoom(factor: number): void {
    const now = this.cameraState();
    const limit = (z: number) => Math.min(2.4, Math.max(0.2, z));
    this.moveCamera({ ...now, zoom: limit(now.zoom * factor) }, 0.25);
  }

  protected reset(): void {
    this.isolated.set(false);
    this.show('iso');
    this.explode(0);
  }

  protected toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void this.host()
        .nativeElement.requestFullscreen()
        .catch(() => undefined);
  }

  /** Shortcuts work only while the 3D view has the focus, so they never collide with typing elsewhere. */
  protected shortcut(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const own = event.target === this.host().nativeElement;
    const actions: Record<string, () => void> = {
      e: () => this.explode(this.explosion() < 50 ? 100 : 0),
      f: () => this.focus(),
      i: () => this.toggleIsolated(),
      m: () => this.mode.update((m) => (m === 'material' ? 'status' : 'material')),
      d: () => this.mode.update((m) => (m === 'drawing' ? 'material' : 'drawing')),
      r: () => this.reset(),
      '+': () => this.zoom(0.8),
      '-': () => this.zoom(1.25),
      ...Object.fromEntries(this.views.map((v) => [v.key, () => this.show(v.name)])),
      ...(own && {
        arrowleft: () => this.turn(-0.2, 0),
        arrowright: () => this.turn(0.2, 0),
        arrowup: () => this.turn(0, -0.15),
        arrowdown: () => this.turn(0, 0.15),
      }),
    };
    const action = actions[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  }

  private turn(theta: number, phi: number): void {
    const now = this.cameraState();
    this.view.set(null);
    this.moveCamera({ ...now, theta: now.theta + theta, phi: Math.min(3, Math.max(0.15, now.phi + phi)) }, 0.2);
  }

  private start(): () => void {
    const canvas = this.canvas().nativeElement;
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.studio = buildStudio(renderer, this.scene);
    if (isSoftwareRenderer(renderer)) this.simplify();

    this.parts = buildTurbofan();
    const assembly = new Group();
    this.parts.forEach((part) => assembly.add(part.group));
    assembly.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.scene.add(assembly);

    const controls = new OrbitControls(this.camera, canvas);
    this.controls = controls;
    controls.enableDamping = !this.reducedMotion;
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 40;
    controls.addEventListener('change', () => this.invalidate());
    // the person's own movement always wins over a running camera animation
    controls.addEventListener('start', () => {
      gsap.killTweensOf(this.move);
      this.view.set(null);
    });

    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host().nativeElement);
    this.resize();
    this.apply({ ...VIEWS.iso, zoom: 1, target: new Vector3() });

    const listeners = new AbortController();
    this.listen(canvas, listeners.signal);
    this.paint(this.selected(), this.isolated(), this.mode());

    return () => {
      listeners.abort();
      cancelAnimationFrame(this.frame);
      clearTimeout(this.settle);
      this.frame = -1;
      gsap.killTweensOf([this.spread, this.move]);
      observer.disconnect();
      controls.dispose();
      this.outlines.dispose();
      this.passes?.dispose();
      disposeParts(this.parts);
      this.studio?.dispose();
      renderer.dispose();
      // release the context now instead of waiting for garbage collection; the browser keeps only about 16 alive.
      // The listeners are already aborted, so this does not report a driver failure.
      renderer.forceContextLoss();
    };
  }

  private listen(canvas: HTMLCanvasElement, signal: AbortSignal): void {
    const stage = this.host().nativeElement;
    // a click selects; a drag only orbits
    let down = { x: 0, y: 0 };
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        down = { x: e.clientX, y: e.clientY };
        stage.focus({ preventScroll: true });
      },
      { signal },
    );
    canvas.addEventListener('pointerup', (e) => Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5 && this.pick(e), { signal });
    // in the drawing the lens follows the pointer, and rests on the selected part when the pointer leaves
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (this.mode() !== 'drawing') return;
        const box = canvas.getBoundingClientRect();
        this.pointerInside = true;
        this.lens.point(e.clientX - box.left, e.clientY - box.top);
        this.requestFrame();
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.pointerInside = false;
        this.restLens();
      },
      { signal },
    );
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.failure.set('The 3D view was stopped by the graphics driver. Reload the page to restore it.');
      },
      { signal },
    );
    // where the page itself scrolls, the wheel keeps scrolling it; Ctrl and wheel zooms
    stage.addEventListener('wheel', (e) => !e.ctrlKey && this.pageScrolls() && e.stopPropagation(), {
      signal,
      capture: true,
      passive: true,
    });
    document.addEventListener('fullscreenchange', () => this.fullscreenChanged(), { signal });
  }

  private pick(e: PointerEvent): void {
    const box = this.canvas().nativeElement.getBoundingClientRect();
    const point = new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    const raycaster = new Raycaster();
    raycaster.setFromCamera(point, this.camera);
    const hit = raycaster.intersectObjects(this.reachable(), true).find((h) => h.object instanceof Mesh);
    const component = hit && this.components().find((c) => c.meshKey === hit.object.name);
    if (component) this.picked.emit(component.ref);
  }
  /** While a part is isolated, the transparent ones must not catch the click. */
  private reachable(): Group[] {
    const only = this.isolated() && this.selectedPart();
    return only ? [only.group] : [...this.parts.values()].map((p) => p.group);
  }

  private fullscreenChanged(): void {
    const active = document.fullscreenElement === this.host().nativeElement;
    if (active === this.fullscreen()) return;
    this.fullscreen.set(active);
    if (active) {
      this.beforeFullscreen = { state: this.cameraState(), view: this.view(), focused: this.focused() };
    } else if (this.beforeFullscreen) {
      const { state, view, focused } = this.beforeFullscreen;
      this.view.set(view);
      this.focused.set(focused);
      this.moveCamera(state, 0);
    }
    this.resize();
  }

  private pageScrolls(): boolean {
    const main = this.host().nativeElement.closest('main');
    return !this.fullscreen() && !!main && main.scrollHeight > main.clientHeight + 1;
  }
  private selectedPart(): ModelPart | undefined {
    return this.parts.get(this.components().find((c) => c.ref === this.selected())?.meshKey ?? '');
  }
  private fit(): number {
    return fitDistance(this.size().width, this.size().height, this.spread.value);
  }
  private cameraState(): CameraState {
    return readCamera(this.camera, this.controls?.target ?? new Vector3(), this.fitted);
  }
  private apply(state: CameraState): void {
    this.controls?.target.copy(state.target);
    this.fitted = this.fit();
    placeCamera(this.camera, state, this.fitted);
    this.controls?.update();
    this.invalidate();
  }
  private moveCamera(to: CameraState, duration = 0.7): void {
    const from = this.cameraState();
    gsap.killTweensOf(this.move);
    if (this.reducedMotion || !duration) return this.apply(to);
    this.move.t = 0;
    gsap.to(this.move, { t: 1, duration, ease: 'power3.inOut', onUpdate: () => this.apply(between(from, to, this.move.t)) });
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host().nativeElement;
    if (!this.renderer || !width || !height) return;
    const state = this.size().width ? this.cameraState() : null;
    const top = this.host().nativeElement.querySelector<HTMLElement>('.top');
    this.size.set({ width, height, clear: top ? top.offsetTop + top.offsetHeight : 0 });
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.outlines.resize(width, height); // CSS pixels, so the edge keeps its width when the pixel ratio drops
    this.passes?.setSize(width, height, this.renderer.getPixelRatio());
    this.lens.setRadius(Math.round(Math.min(170, Math.max(72, Math.min(width, height) * 0.22))));
    this.layersStale = true;
    this.canvas().nativeElement.style.touchAction = this.pageScrolls() ? 'pan-y' : 'none';
    if (state) this.apply(state);
    this.invalidate();
  }

  /** Moves the parts. The camera keeps its direction and steps back as far as needed. */
  private arrange(): void {
    const state = readCamera(this.camera, this.controls?.target ?? new Vector3(), this.fitted);
    const part = this.focused() ? this.selectedPart() : undefined;
    const before = part?.group.position.clone();
    this.parts.forEach(({ group, explode }) => group.position.copy(explode).multiplyScalar(this.spread.value));
    if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
    if (part && before) {
      state.target.add(part.group.position).sub(before);
      state.zoom *= this.fitted / this.fit(); // the part keeps its size on screen
    }
    this.apply(state);
  }

  private paint(selected: string | null, isolated: boolean, mode: 'material' | 'status' | 'drawing'): void {
    const byMesh = new Map(this.components().map((c) => [c.meshKey, c]));
    const chosen = [...byMesh.values()].some((c) => c.ref === selected);
    this.parts.forEach(({ materials, finishes }, key) => {
      const component = byMesh.get(key);
      const active = !!component && component.ref === selected;
      const ghost = isolated && chosen && !active;
      const status = mode === 'status' && component ? TONE[COMPONENT_STATUS[component.status].tone] : null;
      materials.forEach((m, i) => {
        m.color.set(status ?? finishes[i].color);
        m.metalness = status === null ? finishes[i].metalness : 0.25;
        m.roughness = status === null ? finishes[i].roughness : 0.55;
        // the selection is drawn edges and a faint rim, so the part keeps its own finish or status colour
        m.emissiveIntensity = 0;
        setRim(m, active && !ghost && status === null ? 0.35 : 0);
        if (m.transparent !== ghost) m.needsUpdate = true;
        m.transparent = ghost;
        m.opacity = ghost ? 0.07 : 1;
        m.depthWrite = !ghost;
      });
      const part = this.parts.get(key)!;
      part.group.traverse((o) => (o.castShadow = !ghost));
      this.outlines.show(part.group, active && !ghost);
    });
    if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }

  private simplify(): void {
    this.studio?.simplify();
    this.slowFrames = -Infinity; // once is enough
  }

  private invalidate(): void {
    this.layersStale = true;
    this.requestFrame();
  }

  /** A frame for the lens alone: the scene is unchanged, so the drawing's layers are kept. */
  private requestFrame(): void {
    if (this.frame || !this.renderer) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      // only frames that directly follow each other say something about speed
      const gap = now - this.lastFrame;
      this.slowFrames = gap > SLOW_FRAME_MS && gap < 1500 ? this.slowFrames + 1 : Math.max(this.slowFrames - 1, 0);
      if (this.slowFrames >= 4) this.simplify();
      this.lastFrame = now;
      this.controls?.update();
      this.draw(now);
      // measurable in DevTools and lab runs: when the first frame was submitted
      if (!this.firstFrame) {
        this.firstFrame = true;
        performance.mark(FIRST_FRAME_MARK);
      }
      this.placePins();
      this.placeAxes();
      clearTimeout(this.settle);
      this.settle = setTimeout(() => this.findCovered(), 120);
    });
  }

  private draw(now: number): void {
    const renderer = this.renderer!;
    const passes = this.passes;
    if (this.mode() !== 'drawing' || !passes || !this.drawingReady()) {
      this.lastTick = 0;
      renderer.render(this.scene, this.camera);
      return;
    }
    const { width, height } = this.size();
    const ratio = renderer.getPixelRatio();
    if (this.layersStale) {
      this.layersStale = false;
      passes.layers(renderer, this.scene, this.camera, true, this.studio ? [this.studio.floor] : []);
      // the construction lines measure the assembled model, so they show only while it is assembled
      if (this.spread.value < 0.01) {
        const [color, dim] = INK[this.theme.name()];
        drawConstruction(this.overlayCanvas, this.camera, width, height, ratio, this.parts, {
          font: 'Geist Variable, system-ui, sans-serif',
          color,
          dim,
          labels: {},
          title: ['', '', ''],
        });
      } else this.overlayCanvas.getContext('2d')?.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
      passes.overlayChanged();
    }
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 1 / 60;
    this.lastTick = now;
    const moving = this.lens.tick(dt);
    passes.composite.uniforms['mode'].value = REVEAL_CODE.lens;
    this.lens.apply(passes, renderer, height, ratio, true);
    passes.present(renderer);
    if (moving) this.requestFrame();
    else this.lastTick = 0;
  }

  /** Makes the drawing's passes on first use and compiles their programs before showing them. */
  private async openDrawing(): Promise<void> {
    const renderer = this.renderer;
    if (!renderer) return;
    if (!this.passes) {
      const { width, height } = this.size();
      this.passes = new DrawingPasses(
        this.overlayCanvas,
        isSoftwareRenderer(renderer) ? 0 : 2,
        this.theme.name() === 'dark' ? GRAPHITE : TITANIUM,
      );
      this.passes.setSize(width, height, renderer.getPixelRatio());
      await this.passes.warm(renderer, () => this.frame === -1);
      if (this.frame === -1) return;
      this.drawingReady.set(true);
    }
    this.restLens();
    this.invalidate();
  }

  /** Without a pointer on the stage the lens rests on the selected part, or on the middle of the stage. */
  private restLens(): void {
    if (this.mode() !== 'drawing' || this.pointerInside) return;
    const pin = this.pins().find((p) => p.ref === this.selected() && p.visible);
    const { width, height } = this.size();
    this.lens.point(pin ? pin.x : width * 0.5, pin ? pin.y : height * 0.5);
    this.requestFrame();
  }

  /** Ray casting is comparatively expensive, so it only runs once the view is at rest. */
  private findCovered(): void {
    const caster = new Raycaster();
    const only = this.isolated() && this.selectedPart();
    const groups = this.reachable();
    const covered = new Set<string>();
    this.parts.forEach((part, key) => {
      if (only) {
        if (part !== only) covered.add(key);
        return;
      }
      const target = part.anchor.clone().add(part.group.position);
      const distance = target.distanceTo(this.camera.position);
      caster.set(this.camera.position, target.sub(this.camera.position).normalize());
      const first = caster.intersectObjects(groups, true)[0];
      if (first && first.object.name !== key && first.distance < distance - 0.05) covered.add(key);
    });
    this.covered = covered;
    this.placePins();
  }

  private placePins(): void {
    const { width, height } = this.size();
    const point = new Vector3();
    this.pins.set(
      this.components().flatMap((c) => {
        const part = this.parts.get(c.meshKey);
        if (!part) return [];
        point.copy(part.anchor).add(part.group.position).project(this.camera);
        const { label, tone } = COMPONENT_STATUS[c.status];
        const x = Math.round((point.x * 0.5 + 0.5) * width);
        const y = Math.round((0.5 - point.y * 0.5) * height);
        const visible = point.z < 1 && x > 0 && x < width && y > 0 && y < height;
        return [{ ref: c.ref, name: c.name, label, tone, x, y, visible, hidden: this.covered.has(c.meshKey) }];
      }),
    );
  }

  private placeAxes(): void {
    const axis = (name: string, x: number, y: number, z: number) => {
      const v = new Vector3(x, y, z).transformDirection(this.camera.matrixWorldInverse);
      return { name, x: Math.round(v.x * 20), y: Math.round(-v.y * 20), behind: v.z < -0.05 };
    };
    this.axes.set([axis('Front', -1, 0, 0), axis('Up', 0, 1, 0)]);
  }
}
