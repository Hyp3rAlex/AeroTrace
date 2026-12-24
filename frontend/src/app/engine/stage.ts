import { isDevMode } from '@angular/core';
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Lease, lendRenderer } from './renderer-pool';

/**
 * Quality tiers. The tier sets the starting resolution and multisampling; adaptive resolution then moves within the
 * tier's range from measured frame times, so a slow graphics processor keeps 60 frames per second at a lower
 * resolution instead of dropping frames at a high one.
 */
export type Tier = 'high' | 'balanced' | 'low';
export const TIERS: Record<Tier, { maxRatio: number; minRatio: number; samples: number }> = {
  high: { maxRatio: 1.5, minRatio: 0.9, samples: 4 },
  balanced: { maxRatio: 1.25, minRatio: 0.75, samples: 2 },
  low: { maxRatio: 1, minRatio: 0.6, samples: 0 },
};

/** Something that moves. Returns false once it has settled, so the loop can stop drawing. */
export type Ticker = (dt: number, now: number) => boolean;

export interface FrameStats {
  /** frame intervals of the last second of continuous drawing, in milliseconds */
  intervals: number[];
  pixelRatio: number;
  tier: Tier;
  drawCalls: number;
  triangles: number;
  renderer: string;
  /** GPU time per drawn frame, from timer queries, when the browser offers them */
  gpu: number[];
  /** processor time per drawn frame, inside draw() */
  cpu: number[];
}

/**
 * One WebGL canvas with a render-on-demand loop. Nothing is drawn unless something asked for it: a ticker that is still
 * moving, a resize or `invalidate()`. The loop pauses when the canvas leaves the screen or the tab is hidden, and it
 * runs outside Angular: no signal or template is touched per frame.
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1.6, 0.1, 100);
  /** Called for every frame that is drawn; the experiment renders its passes here. */
  draw: (renderer: WebGLRenderer) => void = (r) => r.render(this.scene, this.camera);
  /** Called after the drawing size or resolution changed, before the next frame. */
  resized: (width: number, height: number, ratio: number) => void = () => undefined;

  readonly tier: Tier;
  /** off for measurements at a fixed resolution */
  adaptive = true;
  private readonly tickers = new Set<Ticker>();
  private width = 1;
  private height = 1;
  private ratio: number;
  private frame = 0;
  private last = 0;
  private dirty = true;
  private onScreen = true;
  private shown = !document.hidden;
  private readonly intervals: number[] = [];
  private readonly gpu: number[] = [];
  private readonly cpu: number[] = [];
  private readonly timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private readonly queries: WebGLQuery[] = [];
  private slow = 0;
  private fast = 0;
  private lowered = false;
  private readonly observer: IntersectionObserver;
  private readonly onVisibility = () => {
    this.shown = !document.hidden;
    this.last = 0;
    this.kick();
  };

  /** the canvas drawn into: the pooled one, which has taken the place of the view's own */
  readonly canvas: HTMLCanvasElement;
  private readonly lease: Lease;
  /** nothing is drawn before `begin()`: a frame drawn while the programs still link would wait for them */
  private live = false;

  constructor(placeholder: HTMLCanvasElement, tier: Tier | 'auto' = 'auto') {
    this.lease = lendRenderer('stage', placeholder, { antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false });
    this.renderer = this.lease.renderer;
    this.canvas = this.lease.canvas;
    const canvas = this.canvas;
    this.tier = tier === 'auto' ? guessTier(this.renderer) : tier;
    this.ratio = Math.min(devicePixelRatio, TIERS[this.tier].maxRatio);
    this.renderer.setPixelRatio(this.ratio);
    // GPU times are for the lab's measurements; the pages do not pay for the queries
    this.timer =
      isDevMode() || location.pathname.startsWith('/lab')
        ? this.renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2')
        : null;
    this.observer = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.last = 0;
      this.kick();
    });
    this.observer.observe(canvas);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  get samples(): number {
    return TIERS[this.tier].samples;
  }
  get pixelRatio(): number {
    return this.ratio;
  }
  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    // setting a canvas's size, even to the same value, resets its drawing buffer: a resize callback that changes
    // nothing would cost a reallocation of the canvas and of every pass
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.resized(this.width, this.height, this.ratio);
    this.invalidate();
  }

  /** Draw once more, at the next frame. */
  invalidate(): void {
    this.dirty = true;
    this.kick();
  }

  /** Keeps drawing while the ticker returns true. */
  animate(ticker: Ticker): () => void {
    this.tickers.add(ticker);
    this.kick();
    return () => this.tickers.delete(ticker);
  }

  /**
   * Compiles every shader the scene needs before the first interaction, so the first explode or reveal does not stall
   * on compilation. Uses the parallel compile extension where the browser has it.
   */
  async warm(): Promise<void> {
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  stats(): FrameStats {
    const info = this.renderer.info.render;
    return {
      intervals: [...this.intervals],
      gpu: [...this.gpu],
      cpu: [...this.cpu],
      pixelRatio: this.ratio,
      tier: this.tier,
      drawCalls: info.calls,
      triangles: info.triangles,
      renderer: rendererName(this.renderer),
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.tickers.clear();
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.queries.splice(0).forEach((q) => gl.deleteQuery(q));
    this.lease.release();
  }

  /** whether frames are being drawn now: an animation booked while not drawing waits until the stage draws again */
  get drawing(): boolean {
    return this.live && this.onScreen && this.shown;
  }

  /** Starts drawing, once the programs are linked. */
  begin(): void {
    this.live = true;
    this.dirty = true;
    this.kick();
  }

  private kick(): void {
    if (this.frame || !this.live || !this.onScreen || !this.shown) return;
    this.frame = requestAnimationFrame((now) => this.loop(now));
  }

  private loop(now: number): void {
    this.frame = 0;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    const moving = this.tickers.size > 0;
    if (moving && this.last) this.adapt(now - this.last);
    this.last = moving ? now : 0;
    for (const tick of [...this.tickers]) if (!tick(dt, now)) this.tickers.delete(tick);
    if (moving || this.dirty) {
      this.dirty = false;
      this.renderer.info.reset();
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const query = this.timer && this.queries.length < 4 ? gl.createQuery() : null;
      if (query) gl.beginQuery(this.timer!.TIME_ELAPSED_EXT, query);
      const start = performance.now();
      this.draw(this.renderer);
      this.record(this.cpu, performance.now() - start);
      if (query) {
        gl.endQuery(this.timer!.TIME_ELAPSED_EXT);
        this.queries.push(query);
      }
    }
    this.collect();
    if (this.tickers.size) this.kick();
  }

  private record(list: number[], value: number): void {
    list.push(value);
    if (list.length > 120) list.shift();
  }

  /** Reads finished GPU timer queries without waiting for them. */
  private collect(): void {
    if (!this.timer || !this.queries.length) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const disjoint = gl.getParameter(this.timer.GPU_DISJOINT_EXT);
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.queries.shift()!;
      if (!disjoint) this.record(this.gpu, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    if (this.queries.length && !this.frame) this.kick();
  }

  /** Clears the counters, for a measurement that starts now. */
  resetStats(): void {
    this.intervals.length = 0;
    this.gpu.length = 0;
    this.cpu.length = 0;
  }

  /**
   * Lowers the resolution after a run of slow frames and raises it again, once, after a long run of fast ones. A second
   * lowering is final, so the picture never pumps between two sizes.
   */
  private adapt(interval: number): void {
    this.intervals.push(interval);
    if (this.intervals.length > 60) this.intervals.shift();
    if (!this.adaptive) return;
    const { minRatio, maxRatio } = TIERS[this.tier];
    const target = Math.min(devicePixelRatio, maxRatio);
    if (interval > 21) {
      this.slow++;
      this.fast = 0;
    } else {
      this.fast++;
      if (interval < 18) this.slow = Math.max(0, this.slow - 1);
    }
    if (this.slow >= 12 && this.ratio > minRatio) {
      this.setRatio(Math.max(minRatio, +(this.ratio - 0.15).toFixed(2)));
      this.lowered = this.ratio < target;
      this.slow = 0;
    } else if (this.fast >= 240 && this.ratio < target && !this.lowered) {
      this.setRatio(Math.min(target, +(this.ratio + 0.1).toFixed(2)));
      this.fast = 0;
    }
  }

  setRatio(ratio: number): void {
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.resized(this.width, this.height, ratio);
  }
}

const names = new WeakMap<WebGLRenderer, string>();

/**
 * The GPU's name, asked once per context: the query is a synchronous round trip to the GPU process, which took 0.1 s
 * on the UHD 620 while the previous page's last frames were still queued.
 */
export function rendererName(renderer: WebGLRenderer): string {
  let name = names.get(renderer);
  if (name === undefined) {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    names.set(renderer, name);
  }
  return name;
}

/** A first guess from the renderer name; adaptive resolution corrects it from measured frames. */
export function guessTier(renderer: WebGLRenderer): Tier {
  const name = rendererName(renderer);
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
  if (/intel|uhd|iris|mali|adreno|powervr|apple gpu/i.test(name) || matchMedia('(pointer: coarse)').matches) return 'balanced';
  return 'high';
}
