import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, signal, viewChild } from '@angular/core';

/** One measured case: a page in the frame, prepared, then an interaction. */
interface Case {
  name: string;
  src: string;
  /** runs inside the frame's window; resolves when the interaction is over */
  run: (w: Window & { __lab?: { bench: () => Promise<void>; stats: () => unknown } }) => Promise<void>;
  ready: (w: Window & { __lab?: { ready: boolean } }) => boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const studioReady = (w: Window) => w.performance.getEntriesByName('aerotrace:studio-first-frame').length > 0;
const labReady = (w: Window & { __lab?: { ready: boolean } }) => w.__lab?.ready === true;

async function scrollThrough(w: Window, id: string, steps = 30): Promise<void> {
  w.document.getElementById(id)?.scrollIntoView({ block: 'start' });
  w.scrollBy(0, -w.innerHeight * 0.5);
  await wait(900);
  for (let i = 0; i < steps; i++) {
    w.dispatchEvent(new (w as unknown as typeof globalThis).WheelEvent('wheel', { deltaY: 100 }));
    w.scrollBy(0, 100);
    await wait(50);
  }
}

const CASES: Case[] = [
  { name: 'v0.4.0 studio: scroll reveal', src: '/studio', ready: studioReady, run: (w) => scrollThrough(w, 'drawing') },
  {
    name: 'v0.4.0 studio: pointer lean',
    src: '/studio',
    ready: studioReady,
    run: async (w) => {
      const stage = w.document.querySelector('canvas')!.parentElement!;
      const box = stage.getBoundingClientRect();
      const t0 = performance.now();
      while (performance.now() - t0 < 4000) {
        const a = ((performance.now() - t0) / 1000) * Math.PI * 1.2;
        stage.dispatchEvent(
          new (w as unknown as typeof globalThis).PointerEvent('pointermove', {
            bubbles: true,
            pointerType: 'mouse',
            clientX: box.left + box.width * (0.5 + 0.35 * Math.cos(a)),
            clientY: box.top + box.height * (0.5 + 0.35 * Math.sin(a)),
          }),
        );
        await wait(16);
      }
    },
  },
  { name: 'v0.4.0 studio: scroll explode', src: '/studio', ready: studioReady, run: (w) => scrollThrough(w, 'explorer') },
  ...['reveal-cursor', 'reveal-scan', 'reveal-layers', 'explode', 'hologram'].map((id) => ({
    name: `lab: ${id}`,
    src: `/lab/motion?experiment=${id}`,
    ready: labReady,
    run: (w: Window & { __lab?: { bench: () => Promise<void> } }) => w.__lab!.bench(),
  })),
];

/**
 * Runs every case in a same-origin frame with the browser's own frame clock, without any automation tool, so it can run
 * in a normal Windows browser on the real graphics processor. Results go to `?report=<url>` as JSON, and stay on screen.
 */
@Component({
  selector: 'app-bench',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<iframe #frame title="Measured page"></iframe>
    <pre class="log">{{ log() }}</pre>`,
  styles: `
    :host {
      display: block;
      height: 100dvh;
      background: #0b0f13;
      color: #cfe3f2;
    }
    iframe {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
    }
    .log {
      position: fixed;
      left: 8px;
      bottom: 8px;
      margin: 0;
      font: 11px/1.4 monospace;
      background: rgb(0 0 0 / 0.6);
      padding: 6px 8px;
      pointer-events: none;
      max-width: 60vw;
      white-space: pre-wrap;
    }
  `,
})
export class Bench {
  private readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  protected readonly log = signal('starting');

  constructor() {
    afterNextRender(() => void this.runAll());
  }

  private async runAll(): Promise<void> {
    const params = new URLSearchParams(location.search);
    const report = params.get('report');
    const only = params.get('only');
    const repeat = Number(params.get('runs') ?? 3);
    const results: Record<string, unknown> = {
      userAgent: navigator.userAgent,
      devicePixelRatio,
      viewport: [innerWidth, innerHeight],
      screen: [screen.width, screen.height],
      renderer: rendererName(),
      cases: {},
    };
    for (const c of CASES.filter((c) => !only || c.name.includes(only))) {
      const runs = [];
      for (let r = 0; r < repeat; r++) {
        this.log.set(`${c.name}  run ${r + 1}/${repeat}`);
        if (report)
          void fetch(`${report}-progress?case=${encodeURIComponent(c.name)}&run=${r + 1}`, { method: 'POST' }).catch(() => undefined);
        runs.push(await this.measure(c));
      }
      (results['cases'] as Record<string, unknown>)[c.name] = summarise(runs);
      this.log.set(JSON.stringify(results['cases'], null, 1));
    }
    this.frame().nativeElement.src = 'about:blank';
    if (report)
      await fetch(report, { method: 'POST', body: JSON.stringify(results), headers: { 'content-type': 'text/plain' } }).catch(
        () => undefined,
      );
    this.log.set('done\n' + JSON.stringify(results, null, 1));
  }

  private async measure(c: Case): Promise<{ gaps: number[]; gpu: number[]; cpu: number[]; ratio?: number }> {
    const frame = this.frame().nativeElement;
    await new Promise<void>((loaded) => {
      frame.onload = () => loaded();
      frame.src = c.src;
    });
    const w = frame.contentWindow as Window & { __lab?: { ready: boolean; bench: () => Promise<void>; stats: () => unknown } };
    const t0 = performance.now();
    while (!c.ready(w) && performance.now() - t0 < 30000) await wait(100);
    await wait(1500);
    const gaps: number[] = [];
    let last = 0;
    let on = true;
    const tick = (t: number) => {
      if (last) gaps.push(t - last);
      last = t;
      if (on) w.requestAnimationFrame(tick);
    };
    w.requestAnimationFrame(tick);
    await c.run(w as never);
    on = false;
    const stats = w.__lab?.stats?.() as { gpu?: number[]; cpu?: number[]; pixelRatio?: number } | undefined;
    return { gaps, gpu: stats?.gpu ?? [], cpu: stats?.cpu ?? [], ratio: stats?.pixelRatio };
  }
}

function summarise(runs: { gaps: number[]; gpu: number[]; cpu: number[]; ratio?: number }[]) {
  const gaps = runs.flatMap((r) => r.gaps).sort((a, b) => a - b);
  const gpu = runs.flatMap((r) => r.gpu).sort((a, b) => a - b);
  const cpu = runs.flatMap((r) => r.cpu).sort((a, b) => a - b);
  const q = (list: number[], p: number) => +(list[Math.min(list.length - 1, Math.floor(p * list.length))] ?? 0).toFixed(1);
  const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
  return {
    frames: gaps.length,
    fps: +(1000 / mean).toFixed(1),
    p50: q(gaps, 0.5),
    p95: q(gaps, 0.95),
    p99: q(gaps, 0.99),
    max: q(gaps, 1),
    droppedPct: +((gaps.filter((g) => g > 25).length / Math.max(1, gaps.length)) * 100).toFixed(1),
    gpuMedianMs: gpu.length ? q(gpu, 0.5) : null,
    gpuP95Ms: gpu.length ? q(gpu, 0.95) : null,
    cpuMedianMs: cpu.length ? q(cpu, 0.5) : null,
    pixelRatio: runs.map((r) => r.ratio ?? null),
  };
}

function rendererName(): string {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const timer = !!gl?.getExtension('EXT_disjoint_timer_query_webgl2');
  return (info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown') + (timer ? ' (timer queries)' : ' (no timer queries)');
}
