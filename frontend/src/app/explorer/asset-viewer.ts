import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  isDevMode,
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
import { DrawingPasses, REVEAL_CODE, warmShadowDepth, whenLinked } from '../engine/passes';
import { afterPaint } from '../engine/frames';
import { Lease, lendRenderer } from '../engine/renderer-pool';
import { guessTier, TIERS } from '../engine/stage';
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
/** the bezel's ticks outside the open radius, and the tool bar's band at the foot of the stage, in CSS px */
const REST_BEZEL = 16;
const REST_TOOLS = 64;

/** the tool bar and its margin at the foot of the stage, kept free of the assembly */
const FRAME_BOTTOM = 64;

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
  /** a title laid over the top of the view by the page: the assembly is framed below it */
  readonly clearOf = input<HTMLElement | null>(null);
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
  /** the pooled renderer and its canvas, which has taken the place of the template's */
  private lease?: Lease;
  private firstFrame = false;
  /** the material programs are compiled; until then no frame is drawn, so the first one does not stall the page */
  private compiled = false;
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
  /** 1 while a frame is booked on GSAP's ticker, -1 once torn down */
  private frame = 0;
  private drewOn = -1;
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
  /** when the drawing's layers were last drawn, to tell a moving view from a single change */
  private layersAt = 0;
  /** a motion the view started itself (an explosion, a camera move, a drag) counts as one from its first frame */
  private motionUntil = 0;
  /** the pixel ratio the drawing's layers are drawn at now; 0 before the first frame */
  private layersRatio = 0;
  /** the construction overlay is cleared and uploaded, so a moving view does not clear it again */
  private overlayBlank = false;
  private rested?: ReturnType<typeof setTimeout>;
  private lastTick = 0;
  private pointerInside = false;
  private readonly overlayCanvas = document.createElement('canvas');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const run = { gone: false, stop: () => undefined as void };
      destroyRef.onDestroy(() => {
        run.gone = true;
        run.stop();
      });
      void this.start(run).catch(() => {
        run.stop();
        if (!run.gone) this.failure.set('This browser cannot show 3D graphics.');
      });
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
    // parts return home faster than they come apart, as an assembly snaps together
    const closing = percent < this.explosion();
    this.explosion.set(percent);
    this.moveSoon();
    gsap.to(this.spread, {
      value: percent / 100,
      duration: this.reducedMotion ? 0 : closing ? duration * 0.7 : duration,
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

  /**
   * Makes the view in steps, each after a painted frame, so the workspace shows and its first frames keep moving: in
   * one task this was 130 to 155 ms on the UHD 620. `run.stop` releases whatever was made so far, once.
   */
  private async start(run: { gone: boolean; stop: () => void }): Promise<void> {
    let lease: Lease | undefined;
    let observer: ResizeObserver | undefined;
    let controls: OrbitControls | undefined;
    let shadows: { dispose(): void } | undefined;
    const listeners = new AbortController();
    let stopped = false;
    run.stop = () => {
      if (stopped) return;
      stopped = true;
      listeners.abort();
      gsap.ticker.remove(this.onFrame);
      shadows?.dispose();
      clearTimeout(this.settle);
      clearTimeout(this.rested);
      this.frame = -1;
      gsap.killTweensOf([this.spread, this.move]);
      observer?.disconnect();
      controls?.dispose();
      this.outlines.dispose();
      this.passes?.dispose();
      disposeParts(this.parts);
      this.studio?.dispose();
      // the pooled context goes back for the next visit; a context of its own is released now instead of waiting for
      // garbage collection. The listeners are already aborted, so neither reports a driver failure.
      lease?.release();
    };

    await afterPaint();
    if (run.gone) return;
    lease = lendRenderer('viewer', this.canvas().nativeElement, {
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.lease = lease;
    // development only: a handle for profiling the passes on a real GPU
    if (isDevMode()) (window as unknown as { __viewer?: unknown }).__viewer = this;
    const { renderer, canvas } = lease;
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // sized by the observer after layout, in a callback of its own
    observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host().nativeElement);
    const head = this.clearOf();
    if (head) observer.observe(head);

    await afterPaint();
    if (run.gone) return;
    this.studio = buildStudio(renderer, this.scene);
    if (isSoftwareRenderer(renderer)) this.simplify();
    this.parts = buildTurbofan();
    const assembly = new Group();
    this.parts.forEach((part) => assembly.add(part.group));
    assembly.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.scene.add(assembly);

    controls = new OrbitControls(this.camera, canvas);
    this.controls = controls;
    controls.enableDamping = !this.reducedMotion;
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 40;
    controls.addEventListener('change', () => this.invalidate());
    // the person's own movement always wins over a running camera animation
    controls.addEventListener('start', () => {
      this.moveSoon();
      gsap.killTweensOf(this.move);
      this.view.set(null);
    });
    this.apply({ ...VIEWS.iso, zoom: 1, target: new Vector3() });
    this.listen(canvas, listeners.signal);
    this.paint(this.selected(), this.isolated(), this.mode());

    await afterPaint();
    if (run.gone) return;
    // with KHR_parallel_shader_compile the driver links these off the main thread while the page settles
    const depth = warmShadowDepth(renderer, this.scene, this.camera);
    shadows = depth;
    await Promise.all([renderer.compileAsync(this.scene, this.camera), depth.done, this.studio.ready]);
    await whenLinked(renderer, () => this.frame === -1);
    if (this.frame === -1) return;
    this.compiled = true;
    this.invalidate();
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
    const box = (this.lease?.canvas ?? this.canvas().nativeElement).getBoundingClientRect();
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
    this.followBar();
  }

  /**
   * The view bar is placed by a container query, which Chrome applies a frame or two after leaving full screen, with no
   * size change to report it. For a few frames, measure again whenever the bar has moved.
   */
  private followBar(frames = 12, last = this.barTop()): void {
    requestAnimationFrame(() => {
      const at = this.barTop();
      if (at !== last) this.resize();
      if (frames > 1) this.followBar(frames - 1, at);
    });
  }
  private barTop(): number {
    return this.host().nativeElement.querySelector<HTMLElement>('.top')?.offsetTop ?? 0;
  }

  private pageScrolls(): boolean {
    const main = this.host().nativeElement.closest('main');
    return !this.fullscreen() && !!main && main.scrollHeight > main.clientHeight + 1;
  }
  private selectedPart(): ModelPart | undefined {
    return this.parts.get(this.components().find((c) => c.ref === this.selected())?.meshKey ?? '');
  }
  /**
   * The assembly is framed in the stage below the title block and above the tool bar, so neither its edges nor the
   * drawing's construction lines run through the title: the distance fits it to that band, and `centreInBand` moves the
   * picture's centre down to the band's.
   */
  private fit(): number {
    const { width, height } = this.size();
    const band = this.band();
    return fitDistance(width, band, this.spread.value) * (height / band);
  }

  /** the height of the stage that is free for the assembly */
  private band(): number {
    const { height, clear } = this.size();
    return Math.max(height * 0.62, height - clear - FRAME_BOTTOM);
  }

  /** Centres the picture in the free band; the orbit still turns about the assembly's own centre. */
  private centreInBand(): void {
    const { width, height } = this.size();
    if (!width || !height) return;
    // the band's centre less the stage's: (clear - bottom) / 2 while the band is not at its minimum
    const shift = Math.max(0, height / 2 - this.band() / 2 - FRAME_BOTTOM);
    this.camera.setViewOffset(width, height, 0, -Math.round(shift), width, height);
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
    if (duration > 0) this.moveSoon();
    gsap.to(this.move, { t: 1, duration, ease: 'power3.inOut', onUpdate: () => this.apply(between(from, to, this.move.t)) });
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host().nativeElement;
    if (!this.renderer || !width || !height) return;
    const before = this.size();
    const state = before.width ? this.cameraState() : null;
    const host = this.host().nativeElement;
    const top = host.querySelector<HTMLElement>('.top');
    const head = this.clearOf();
    // read inside the observer's callback, after layout, so neither forces one
    const below = Math.round(head ? head.getBoundingClientRect().bottom - host.getBoundingClientRect().top : 0);
    // on a narrow stage the view buttons sit under the title, however many lines it takes (the style reads this)
    const mark = `${below}px`;
    if (host.style.getPropertyValue('--head-bottom') !== mark) {
      host.style.setProperty('--head-bottom', mark);
      this.followBar();
    }
    this.size.set({ width, height, clear: Math.round(Math.max(top ? top.offsetTop + top.offsetHeight : 0, below)) });
    // setting a canvas's size, even to the same value, resets its drawing buffer: only a real change reallocates
    if (before.width !== width || before.height !== height) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
      this.outlines.resize(width, height); // CSS pixels, so the edge keeps its width when the pixel ratio drops
      // the layers are sized again on the next frame, at the ratio it needs
      this.layersRatio = 0;
      this.lens.setRadius(Math.round(Math.min(170, Math.max(72, Math.min(width, height) * 0.22))));
      this.layersStale = true;
    }
    (this.lease?.canvas ?? this.canvas().nativeElement).style.touchAction = this.pageScrolls() ? 'pan-y' : 'none';
    // also when only the title block's height changed
    this.centreInBand();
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
    // the canvas's pixel ratio changed: the layers and the composite are sized again on the next frame
    this.layersRatio = 0;
    this.slowFrames = -Infinity; // once is enough
  }

  /** Pixel ratios for the drawing's layers on this GPU: at rest, and while the view moves. */
  private drawingRatios(): { rest: number; motion: number } {
    const renderer = this.renderer!;
    const tier = TIERS[guessTier(renderer)];
    const rest = Math.min(renderer.getPixelRatio(), tier.maxRatio);
    return { rest, motion: Math.min(rest, Math.max(tier.minRatio, +(rest * 0.8).toFixed(2))) };
  }

  /** Sizes the drawing's layers at `ratio`; the composite keeps the canvas's own size. */
  private sizePasses(ratio: number): void {
    const passes = this.passes;
    if (!passes || !this.renderer || ratio === this.layersRatio) return;
    const { width, height } = this.size();
    this.layersRatio = ratio;
    passes.setSize(width, height, ratio);
    passes.setScreen(width, height, this.renderer.getPixelRatio());
    // a resized sheet gets a new texture, which the next frame fills or clears
    this.overlayBlank = false;
  }

  /** The next frames belong to a motion: the layers are drawn at the moving ratio from the first one. */
  private moveSoon(ms = 150): void {
    this.motionUntil = performance.now() + ms;
  }

  private invalidate(): void {
    this.layersStale = true;
    this.requestFrame();
  }

  /** A frame for the lens alone: the scene is unchanged, so the drawing's layers are kept. */
  private requestFrame(): void {
    if (this.frame || !this.renderer) return;
    // On GSAP's ticker, after its tweens: an explosion or a camera move updates the scene in GSAP's own animation frame
    // callback, and a frame booked with requestAnimationFrame from there runs one display frame later, so the view
    // drew every second frame, at 30 per second, while the tweens ran at 60. `add` moves the listener behind GSAP's.
    this.frame = 1;
    gsap.ticker.add(this.onFrame);
  }

  /** draws at most once per tick; a frame asked for while drawing (damped controls) waits for the next tick */
  private readonly onFrame = (_time: number, _delta: number, tick: number): void => {
    if (this.frame !== 1) {
      gsap.ticker.remove(this.onFrame);
      return;
    }
    if (tick === this.drewOn) return;
    this.drewOn = tick;
    const now = performance.now();
    this.frame = 0;
    // only frames that directly follow each other say something about speed
    const gap = now - this.lastFrame;
    this.slowFrames = gap > SLOW_FRAME_MS && gap < 1500 ? this.slowFrames + 1 : Math.max(this.slowFrames - 1, 0);
    if (this.slowFrames >= 4) this.simplify();
    this.lastFrame = now;
    this.controls?.update();
    if (!this.compiled) {
      if (this.frame !== 1) gsap.ticker.remove(this.onFrame);
      return;
    }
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
    if (this.frame !== 1) gsap.ticker.remove(this.onFrame);
  };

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
      // While the view moves (an explosion, a camera move, a drag) the layers are redrawn every frame, which at the
      // full pixel ratio took 15 to 17 ms of GPU time on the UHD 620 before the composite: then they are drawn at a
      // lower ratio, and once more at the full one when the view has come to rest.
      const t = performance.now();
      const moving = t - this.layersAt < 90 || t < this.motionUntil;
      this.layersAt = t;
      const { rest, motion } = this.drawingRatios();
      this.sizePasses(moving ? motion : rest);
      passes.layers(renderer, this.scene, this.camera, true, this.studio ? [this.studio.floor] : []);
      // The construction lines measure the assembled model, so they show only while it is assembled, and only at
      // rest: drawing them is 15 ms or more of canvas work per frame, and the blank sheet is cleared and uploaded once.
      if (!moving && this.spread.value < 0.01) {
        const [color, dim] = INK[this.theme.name()];
        drawConstruction(this.overlayCanvas, this.camera, width, height, this.layersRatio, this.parts, {
          font: 'Geist Variable, system-ui, sans-serif',
          color,
          dim,
          labels: {},
          title: ['', '', ''],
        });
        this.overlayBlank = false;
        passes.overlayChanged();
      } else if (!this.overlayBlank) {
        this.overlayCanvas.getContext('2d')?.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
        this.overlayBlank = true;
        passes.overlayChanged();
      }
      if (moving) {
        clearTimeout(this.rested);
        this.rested = setTimeout(() => this.frame !== -1 && this.invalidate(), 160);
      }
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
      this.passes = new DrawingPasses(
        this.overlayCanvas,
        isSoftwareRenderer(renderer) ? 0 : 2,
        this.theme.name() === 'dark' ? GRAPHITE : TITANIUM,
      );
      this.layersRatio = 0;
      this.sizePasses(this.drawingRatios().rest);
      await this.passes.warm(renderer, () => this.frame === -1, this.scene, this.camera, this.studio ? [this.studio.floor] : []);
      if (this.frame === -1) return;
      this.drawingReady.set(true);
    }
    this.restLens();
    this.invalidate();
  }

  /**
   * Without a pointer on the stage the lens rests on the selected part, or on the middle of the stage. At rest its bezel
   * stays below the title block and the view buttons and above the tool bar, so it never crosses text.
   */
  private restLens(): void {
    if (this.mode() !== 'drawing' || this.pointerInside) return;
    const pin = this.pins().find((p) => p.ref === this.selected() && p.visible);
    const { width, height, clear } = this.size();
    const y = pin ? pin.y : height * 0.5;
    const reach = this.lens.radius + REST_BEZEL;
    const [low, high] = [clear + reach, height - REST_TOOLS - reach];
    this.lens.point(pin ? pin.x : width * 0.5, low <= high ? Math.min(Math.max(y, low), high) : y);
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
