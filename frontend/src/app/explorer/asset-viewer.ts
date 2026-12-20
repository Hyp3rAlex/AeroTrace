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
import { LucideExpand, LucideFocus, LucideRotateCcw, LucideShrink } from '@lucide/angular';
import gsap from 'gsap';
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COMPONENT_STATUS } from '../core/labels';
import { ComponentSummary } from '../core/models';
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

const HOME = new Vector3(-4.6, 2.5, 6.4);
const SELECT_GLOW = new Color(0x1668c8);

/**
 * Interactive 3D stage. It never invents state: parts, names and statuses come from the API through `components`.
 * Frames are drawn on demand only.
 */
@Component({
  selector: 'app-asset-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideExpand, LucideFocus, LucideRotateCcw, LucideShrink],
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
  protected readonly exploded = signal(false);
  protected readonly isolated = signal(false);
  protected readonly pins = signal<Pin[]>([]);
  protected readonly size = signal({ width: 0, height: 0 });
  protected readonly callout = computed(() => {
    const pin = this.pins().find((p) => p.ref === this.selected());
    if (!pin) return null;
    const { width, height } = this.size();
    const right = pin.x < width * 0.55;
    const endX = Math.min(Math.max(pin.x + (right ? 90 : -90), 150), Math.max(width - 150, 150));
    const endY = Math.max(Math.min(pin.y, height) * 0.45, 64);
    return { pin, right, endX, endY, points: `${pin.x},${pin.y} ${endX},${endY} ${endX + (right ? 26 : -26)},${endY}` };
  });

  private renderer?: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 80);
  private controls?: OrbitControls;
  private parts = new Map<string, ModelPart>();
  private readonly spread = { value: 0 };
  private frame = 0;
  private settle?: ReturnType<typeof setTimeout>;
  /** Parts whose anchor is behind another part. Their pins are drawn hollow. */
  private covered = new Set<string>();
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      try {
        const cleanup = this.start();
        destroyRef.onDestroy(cleanup);
      } catch {
        this.failure.set('This browser cannot show 3D graphics.');
      }
    });
    effect(() => {
      const selected = this.selected();
      const isolated = this.isolated();
      this.components();
      untracked(() => this.paint(selected, isolated));
    });
  }

  protected toggleExploded(): void {
    this.exploded.update((v) => !v);
    const open = this.exploded();
    const duration = this.reducedMotion ? 0 : 0.9;
    gsap.to(this.spread, { value: open ? 1 : 0, duration, ease: 'power3.inOut', overwrite: true, onUpdate: () => this.arrange() });
    this.moveCamera(this.home(open ? 1.62 : 1), duration);
  }

  protected toggleIsolated(): void {
    this.isolated.update((v) => !v);
  }

  protected reset(): void {
    this.isolated.set(false);
    if (this.exploded()) this.toggleExploded();
    else this.moveCamera(this.home(1), this.reducedMotion ? 0 : 0.6);
  }

  private start(): () => void {
    const renderer = new WebGLRenderer({
      canvas: this.canvas().nativeElement,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.03);
    this.scene.environment = environment.texture;
    this.scene.environmentIntensity = 0.75;
    room.dispose();
    pmrem.dispose();
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(-4, 6, 5);
    const rim = new DirectionalLight(0x8fb4ff, 1.6);
    rim.position.set(5, 2, -6);
    this.scene.add(key, rim);

    this.parts = buildTurbofan();
    const assembly = new Group();
    this.parts.forEach((part) => assembly.add(part.group));
    this.scene.add(assembly);

    const controls = new OrbitControls(this.camera, this.canvas().nativeElement);
    this.controls = controls;
    controls.enableDamping = !this.reducedMotion;
    controls.enablePan = false;
    controls.minDistance = 3.5;
    controls.maxDistance = 22;
    controls.addEventListener('change', () => this.invalidate());

    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host().nativeElement);
    this.camera.position.copy(this.home(1));
    this.resize();
    this.camera.position.copy(this.home(1));
    controls.update();

    const canvas = this.canvas().nativeElement;
    const stopPicking = this.enablePicking(canvas);
    const lost = (event: Event) => {
      event.preventDefault();
      this.failure.set('The 3D view was stopped by the graphics driver. Reload the page to restore it.');
    };
    canvas.addEventListener('webglcontextlost', lost);
    this.paint(this.selected(), this.isolated());

    return () => {
      cancelAnimationFrame(this.frame);
      clearTimeout(this.settle);
      this.frame = -1;
      gsap.killTweensOf([this.spread, this.camera.position]);
      observer.disconnect();
      stopPicking();
      canvas.removeEventListener('webglcontextlost', lost);
      controls.dispose();
      disposeParts(this.parts);
      environment.dispose();
      renderer.dispose();
    };
  }

  /** A click selects; a drag only orbits. */
  private enablePicking(canvas: HTMLCanvasElement): () => void {
    const raycaster = new Raycaster();
    let down = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const box = canvas.getBoundingClientRect();
      const point = new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
      raycaster.setFromCamera(point, this.camera);
      const hit = raycaster
        .intersectObjects(
          [...this.parts.values()].map((p) => p.group),
          true,
        )
        .find((h) => h.object instanceof Mesh);
      const component = hit && this.components().find((c) => c.meshKey === hit.object.name);
      if (component) this.picked.emit(component.ref);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
    };
  }

  /** Camera position that keeps the whole assembly in view for the current aspect ratio. */
  private home(scale: number): Vector3 {
    const { width, height } = this.size();
    const aspect = height ? width / height : 1.5;
    return HOME.clone().multiplyScalar(scale * Math.max(0.9, 1.28 / aspect));
  }

  private moveCamera(target: Vector3, duration: number): void {
    gsap.to(this.camera.position, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration,
      ease: 'power3.inOut',
      overwrite: true,
      onUpdate: () => this.controls?.update(),
    });
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host().nativeElement;
    if (!this.renderer || !width || !height) return;
    const first = this.size().width === 0;
    this.size.set({ width, height });
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (!first) this.camera.position.setLength(this.home(this.exploded() ? 1.62 : 1).length());
    this.invalidate();
  }

  private arrange(): void {
    this.parts.forEach(({ group, explode }) => group.position.copy(explode).multiplyScalar(this.spread.value));
    this.invalidate();
  }

  private paint(selected: string | null, isolated: boolean): void {
    const meshKey = this.components().find((c) => c.ref === selected)?.meshKey;
    this.parts.forEach(({ materials }, key) => {
      const active = key === meshKey;
      const ghost = isolated && !!meshKey && !active;
      materials.forEach((m) => {
        m.emissive.copy(SELECT_GLOW);
        m.emissiveIntensity = active ? 0.24 : 0;
        if (m.transparent !== ghost) m.needsUpdate = true;
        m.transparent = ghost;
        m.opacity = ghost ? 0.07 : 1;
        m.depthWrite = !ghost;
      });
    });
    this.invalidate();
  }

  private invalidate(): void {
    if (this.frame || !this.renderer) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.controls?.update();
      this.renderer?.render(this.scene, this.camera);
      this.placePins();
      clearTimeout(this.settle);
      this.settle = setTimeout(() => this.findCovered(), 120);
    });
  }

  /** Ray casting is comparatively expensive, so it only runs once the view is at rest. */
  private findCovered(): void {
    const caster = new Raycaster();
    const groups = [...this.parts.values()].map((p) => p.group);
    const covered = new Set<string>();
    if (!this.isolated()) {
      this.parts.forEach((part, key) => {
        const target = part.anchor.clone().add(part.group.position);
        const distance = target.distanceTo(this.camera.position);
        caster.set(this.camera.position, target.sub(this.camera.position).normalize());
        const first = caster.intersectObjects(groups, true)[0];
        if (first && first.object.name !== key && first.distance < distance - 0.05) covered.add(key);
      });
    }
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
        return [
          {
            ref: c.ref,
            name: c.name,
            label,
            tone,
            x: Math.round((point.x * 0.5 + 0.5) * width),
            y: Math.round((0.5 - point.y * 0.5) * height),
            visible: point.z < 1,
            hidden: this.covered.has(c.meshKey),
          },
        ];
      }),
    );
  }
}
