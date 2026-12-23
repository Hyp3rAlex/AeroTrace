import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ELEVATION_RIG, HERO_RIG } from '../engine/motion';
import { TurbofanScene } from '../engine/scene';

type Experiment = 'reveal-cursor' | 'reveal-scan' | 'reveal-layers' | 'explode' | 'hologram';

interface ExperimentInfo {
  id: Experiment;
  name: string;
  technique: string;
  cost: string;
}

export const EXPERIMENTS: ExperimentInfo[] = [
  {
    id: 'reveal-cursor',
    name: 'Measuring lens',
    technique: 'Cursor-driven radial mask in the composite shader, with a sprung lens and a 72-tick scale on its rim.',
    cost: 'Moving the lens redraws one full-screen pass; the model is never rendered again while the camera stands.',
  },
  {
    id: 'reveal-scan',
    name: 'Scan plane',
    technique:
      'A plane perpendicular to the engine axis, found per pixel from the depth image; it wraps over the real surfaces. Wheel over the stage to scrub.',
    cost: 'Same as the lens: one composite pass per frame, smoothed towards the wheel or slider.',
  },
  {
    id: 'reveal-layers',
    name: 'Pre-rendered layers',
    technique: 'Two stills rendered offline by the same engine and camera, revealed by a CSS radial mask. No WebGL at run time.',
    cost: 'Image decode once; every frame repaints one masked layer. The fallback for phones and machines without WebGL.',
  },
  {
    id: 'explode',
    name: 'Exploded assembly',
    technique:
      'One paused GSAP timeline advanced by the stage loop: staggered parts, turning rotors, camera dolly, annotations that follow the parts. Drag to orbit afterwards.',
    cost: 'Every frame renders the model once into a multisampled target plus a 384 px contact shadow; no shadow map.',
  },
  {
    id: 'hologram',
    name: 'Point-cloud assembly',
    technique:
      '60 000 points sampled from the model surfaces fly into place in the vertex shader; a scan plane then hands each surface to the metal.',
    cost: 'One draw call; the processor sets three uniforms per frame. The metal layer is rendered once.',
  },
];

const LABELS: Record<string, string> = {
  spinner: 'Spinner cone',
  'fan-rotor': 'Fan rotor',
  'fan-case': 'Fan case',
  'compressor-drum': 'Compressor drum',
  'combustor-casing': 'Combustor casing',
  'turbine-rotor': 'Turbine rotor',
  'exhaust-nozzle': 'Exhaust nozzle',
  'main-shaft': 'Main shaft',
};
/** where each exploded label sits relative to its part, in CSS pixels */
const LABEL_OFFSET: Record<string, [number, number]> = {
  'fan-case': [0, -70],
  spinner: [-20, -80],
  'fan-rotor': [-30, 120],
  'compressor-drum': [0, -110],
  'combustor-casing': [10, 120],
  'turbine-rotor': [0, -110],
  'exhaust-nozzle': [20, 90],
  'main-shaft': [0, 70],
};

declare global {
  interface Window {
    __lab?: {
      ready: boolean;
      bench: () => Promise<void>;
      stills?: () => { metal: string; drawing: string };
      stats: () => unknown;
      scene?: unknown;
    };
  }
}

@Component({
  selector: 'app-motion-lab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './motion-lab.html',
  styleUrl: './motion-lab.css',
})
export class MotionLab {
  /** from the query string */
  readonly experiment = input<string>('reveal-cursor');
  protected readonly experiments = EXPERIMENTS;
  protected readonly labels = Object.entries(LABELS).map(([key, name]) => ({ key, name }));
  protected readonly current = computed(() => EXPERIMENTS.find((e) => e.id === this.experiment()) ?? EXPERIMENTS[0]);
  protected readonly exploded = signal(false);
  protected readonly invert = signal(false);
  protected readonly failed = signal(false);

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stageEl = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly hud = viewChild.required<ElementRef<HTMLElement>>('hud');
  private readonly router = inject(Router);
  private scene: TurbofanScene | null = null;
  private readonly cleanups: (() => void)[] = [];

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => void this.start());
    destroy.onDestroy(() => this.stop());
  }

  protected choose(id: Experiment): void {
    void this.router.navigate([], { queryParams: { experiment: id } }).then(() => {
      this.stop();
      this.exploded.set(false);
      this.invert.set(false);
      requestAnimationFrame(() => void this.start());
    });
  }

  protected toggleExplode(): void {
    const next = !this.exploded();
    this.exploded.set(next);
    this.scene?.playExplode(next);
  }
  protected scrubExplode(value: string): void {
    const p = Number(value) / 100;
    this.exploded.set(p > 0.5);
    this.scene?.scrubExplode(p);
  }
  protected scrubScan(value: string): void {
    this.scene?.scanTo(Number(value) / 100);
  }
  protected setRadius(value: string): void {
    const r = Number(value);
    this.scene?.setLensRadius(r);
    this.stageEl().nativeElement.style.setProperty('--r', `${r}px`);
  }
  protected toggleInvert(): void {
    this.invert.update((v) => !v);
    this.scene?.setLensInvert(this.invert());
  }
  protected view(name: 'hero' | 'elevation'): void {
    this.scene?.setRig(name === 'hero' ? HERO_RIG : ELEVATION_RIG);
  }
  protected replay(): void {
    const scene = this.scene;
    if (!scene) return;
    scene.scanTo(0, true);
    scene.hologramTo(0);
    setTimeout(() => this.runHologram(), 450);
  }

  private async start(): Promise<void> {
    const id = this.current().id;
    const host = this.stageEl().nativeElement;
    if (id === 'reveal-layers') {
      this.startLayers(host);
      return;
    }
    const canvas = this.canvas()?.nativeElement;
    if (!canvas) return;
    let scene: TurbofanScene;
    try {
      scene = new TurbofanScene(canvas, {
        construction: {
          font: 'Geist Variable, system-ui, sans-serif',
          color: '#cfe8ff',
          dim: '#7f9fbd',
          labels: id === 'explode' ? {} : LABELS,
          title: ['AT-0042', 'Turbofan display assembly', 'Illustrative synthetic model in scene units, not to scale'],
        },
        mode: id === 'reveal-cursor' ? 'lens' : id === 'reveal-scan' || id === 'hologram' ? 'scan' : 'metal',
        rig: id === 'reveal-scan' ? ELEVATION_RIG : HERO_RIG,
        hologram: id === 'hologram',
        orbit: id === 'explode',
      });
    } catch {
      this.failed.set(true);
      return;
    }
    this.scene = scene;
    const fit = () => {
      const box = host.getBoundingClientRect();
      scene.setSize(box.width, box.height);
    };
    const sized = new ResizeObserver(fit);
    sized.observe(host);
    this.cleanups.push(() => sized.disconnect());
    fit();
    await scene.start();

    if (id === 'reveal-cursor') {
      const move = (e: PointerEvent) => {
        const box = host.getBoundingClientRect();
        scene.pointLens(e.clientX - box.left, e.clientY - box.top);
      };
      const leave = () => scene.pointLens(null);
      host.addEventListener('pointermove', move);
      host.addEventListener('pointerleave', leave);
      this.cleanups.push(() => {
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerleave', leave);
      });
    }
    if (id === 'reveal-scan') {
      let p = 0.35;
      scene.scanTo(p, true);
      const wheel = (e: WheelEvent) => {
        e.preventDefault();
        p = Math.max(0, Math.min(1, p + e.deltaY / 1600));
        scene.scanTo(p);
      };
      host.addEventListener('wheel', wheel, { passive: false });
      this.cleanups.push(() => host.removeEventListener('wheel', wheel));
    }
    if (id === 'explode') this.annotate(scene, host);
    if (id === 'hologram') {
      scene.scanTo(0, true);
      setTimeout(() => this.runHologram(), 300);
    }

    window.__lab = {
      ready: true,
      bench: () => this.bench(id),
      stills: () => scene.stills(),
      stats: () => scene.stage.stats(),
      scene,
    };
    this.watch(scene);
  }

  private runHologram(): void {
    const scene = this.scene;
    if (!scene) return;
    scene.hologramTo(1);
  }

  /** Scripted interactions for scripts/motion_bench.mjs. Pointer-driven experiments are moved by the script itself. */
  private async bench(id: Experiment): Promise<void> {
    const scene = this.scene;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    if (!scene) return;
    if (id === 'reveal-cursor') {
      const box = this.stageEl().nativeElement.getBoundingClientRect();
      const t0 = performance.now();
      await new Promise<void>((done) => {
        const step = (t: number) => {
          const a = ((t - t0) / 1000) * Math.PI * 1.2;
          scene.pointLens(box.width * (0.5 + 0.3 * Math.cos(a)), box.height * (0.5 + 0.3 * Math.sin(a)));
          if (t - t0 < 4000) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    } else if (id === 'reveal-scan') {
      for (let i = 0; i <= 60; i++) {
        scene.scanTo(0.5 + 0.5 * Math.sin(i / 9.5));
        await wait(50);
      }
    } else if (id === 'explode') {
      scene.playExplode(true);
      await wait(2600);
      scene.setRig({ theta: scene.rig.theta + 0.9 });
      await wait(1400);
      scene.playExplode(false);
      await wait(2600);
    } else if (id === 'hologram') {
      this.replay();
      await wait(5200);
    }
  }

  private annotate(scene: TurbofanScene, host: HTMLElement): void {
    const tags = new Map<string, HTMLElement>();
    host.querySelectorAll<HTMLElement>('[data-part]').forEach((el) => tags.set(el.dataset['part']!, el));
    const svg = host.querySelector<SVGSVGElement>('svg.leaders');
    const lines = new Map<string, SVGLineElement>();
    svg?.querySelectorAll<SVGLineElement>('line[data-part]').forEach((l) => lines.set(l.dataset['part']!, l));
    scene.moved = () => {
      tags.forEach((tag, key) => {
        const a = scene.anchor(key);
        const t = scene.explode.travel.get(key) ?? 0;
        const show = Math.max(0, Math.min(1, (t - 0.55) / 0.4));
        const [dx, dy] = LABEL_OFFSET[key] ?? [0, -80];
        if (!a) return;
        tag.style.transform = `translate(${a.x + dx}px, ${a.y + dy}px)`;
        tag.style.opacity = String(show);
        const line = lines.get(key);
        if (line) {
          line.setAttribute('x1', String(a.x));
          line.setAttribute('y1', String(a.y));
          line.setAttribute('x2', String(a.x + dx));
          line.setAttribute('y2', String(a.y + dy + (dy < 0 ? 12 : -12)));
          line.style.opacity = String(show * 0.8);
        }
      });
    };
  }

  private startLayers(host: HTMLElement): void {
    let x = host.clientWidth / 2;
    let y = host.clientHeight / 2;
    let tx = x;
    let ty = y;
    let r = 0;
    let tr = 0;
    let frame = 0;
    const radius = () => Number(getComputedStyle(host).getPropertyValue('--r').replace('px', '')) || 170;
    const tick = () => {
      frame = 0;
      x += (tx - x) * 0.28;
      y += (ty - y) * 0.28;
      r += (tr - r) * 0.22;
      host.style.setProperty('--x', `${x.toFixed(1)}px`);
      host.style.setProperty('--y', `${y.toFixed(1)}px`);
      host.style.setProperty('--lens', `${r.toFixed(1)}px`);
      if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tr - r) > 0.3) frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      tx = e.clientX - box.left;
      ty = e.clientY - box.top;
      if (r < 1) {
        x = tx;
        y = ty;
      }
      tr = radius();
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const leave = () => {
      tr = 0;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    this.cleanups.push(() => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    });
    const bench = () =>
      new Promise<void>((done) => {
        const t0 = performance.now();
        const step = (t: number) => {
          const a = ((t - t0) / 1000) * Math.PI * 1.2;
          const box = host.getBoundingClientRect();
          move(
            new PointerEvent('pointermove', {
              clientX: box.left + box.width * (0.5 + 0.3 * Math.cos(a)),
              clientY: box.top + box.height * (0.5 + 0.3 * Math.sin(a)),
            }),
          );
          if (t - t0 < 4000) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    window.__lab = { ready: true, bench, stats: () => ({ renderer: 'none: CSS layers' }) };
  }

  /** Frame counter in the corner, written straight to the DOM twice a second. */
  private watch(scene: TurbofanScene): void {
    const el = this.hud().nativeElement;
    const timer = setInterval(() => {
      const s = scene.stage.stats();
      const gaps = s.intervals;
      const sorted = [...gaps].sort((a, b) => a - b);
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
      const fps = gaps.length ? 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length) : 0;
      const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
      el.textContent =
        `${gaps.length ? fps.toFixed(0) : 'idle'} fps   p95 ${p95.toFixed(1)} ms   gpu ${median(s.gpu).toFixed(1)} ms   cpu ${median(s.cpu).toFixed(1)} ms\n` +
        `×${s.pixelRatio} ${s.tier}   ${s.drawCalls} draws   ${s.renderer.replace(/^ANGLE \(|\)$/g, '')}`;
    }, 500);
    this.cleanups.push(() => clearInterval(timer));
  }

  private stop(): void {
    this.cleanups.splice(0).forEach((c) => c());
    this.scene?.dispose();
    this.scene = null;
    delete window.__lab;
  }
}
