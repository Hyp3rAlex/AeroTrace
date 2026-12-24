import { Vector2, WebGLRenderer } from 'three';
import { DrawingPasses } from './passes';

/**
 * The lens instrument on its own, so the entrance, the overview and the asset workspace move it the same way: where
 * it is, how it springs open and closed, how its bezel turns and the wake it leaves. Positions are CSS pixels of the
 * canvas; the passes get device pixels.
 */
export class Lens {
  x = -9999;
  y = -9999;
  tx = -9999;
  ty = -9999;
  vx = 0;
  vy = 0;
  r = 0;
  vr = 0;
  tr = 0;
  /** open radius */
  radius = 170;
  /** bezel turn, in revolutions */
  spin = 0;
  /** the wake behind the lens: 0 turns it off; fade time constant in seconds */
  readonly wake = {
    strength: 0.9,
    tau: 0.26,
    alive: false,
    last: 0,
    energy: 0,
    radius: 0,
    from: new Vector2(-1e4, -1e4),
    to: new Vector2(),
  };
  private readonly centre = new Vector2();

  constructor(private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches) {}

  /** Follow a point; null closes the lens. */
  point(x: number | null, y = 0): void {
    if (x === null) {
      this.tr = 0;
      return;
    }
    if (this.r < 1) {
      this.x = x;
      this.y = y;
      // opens from 60 % of its size, so the first frame already reads as an instrument and not a dot
      this.r = this.radius * 0.6;
      this.vr = 0;
    }
    this.tx = x;
    this.ty = y;
    this.tr = this.radius;
  }

  setRadius(radius: number): void {
    this.radius = radius;
    if (this.tr) this.tr = radius;
  }

  get open(): boolean {
    return this.r > 0.5 || this.tr > 0;
  }

  /**
   * One frame of the springs. The centre follows on a critically damped spring: it never overshoots, and behind a
   * pointer moving at constant speed it trails by at most 2 / w, about 42 ms (less at low frame rates, where the
   * target moves once a frame), so it reads as an instrument with a little mass without feeling late. The radius opens on a slightly underdamped spring and closes on a stiffer critical one. The bezel turns
   * with horizontal travel, as if it rolled on the drawing. Returns whether another frame is needed.
   */
  tick(frameDt: number): boolean {
    // stiff springs integrated in fixed sub-steps: stable and identical at 30, 60 or 144 frames per second
    const steps = Math.max(1, Math.ceil(frameDt * 240));
    const dt = frameDt / steps;
    const w = 48;
    for (let i = 0; i < steps; i++) {
      this.vx += (w * w * (this.tx - this.x) - 2 * w * this.vx) * dt;
      this.x += this.vx * dt;
      this.vy += (w * w * (this.ty - this.y) - 2 * w * this.vy) * dt;
      this.y += this.vy * dt;
      const opening = this.tr > this.r;
      const wr = opening ? 17 : 24;
      const zeta = opening ? 0.74 : 1;
      this.vr += (wr * wr * (this.tr - this.r) - 2 * zeta * wr * this.vr) * dt;
      this.r += this.vr * dt;
      if (this.tr === 0 && this.r < 0) {
        this.r = 0;
        this.vr = 0;
      }
      if (!this.reducedMotion) this.spin += ((this.vx * dt) / (2 * Math.PI * Math.max(this.r, 60))) * 0.5;
    }
    const moving =
      Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > 0.2 ||
      Math.abs(this.vx) + Math.abs(this.vy) > 1 ||
      Math.abs(this.tr - this.r) > 0.3 ||
      Math.abs(this.vr) > 1;
    if (!moving) {
      this.x = this.tx;
      this.y = this.ty;
      this.r = this.tr;
      this.vr = 0;
    }
    // keep drawing until the wake has faded
    return moving || this.wake.alive;
  }

  /** Grows the lens over the whole stage with an ease-in; `animate` runs a ticker until it returns false. */
  revealAll(width: number, height: number, duration: number, animate: (tick: (dt: number) => boolean) => void): Promise<void> {
    const from = Math.max(this.r, 1);
    const to = Math.hypot(Math.max(this.x, width - this.x), Math.max(this.y, height - this.y)) + 24;
    if (this.r < 1) {
      this.x = this.tx = width / 2;
      this.y = this.ty = height / 2;
    }
    if (this.reducedMotion || duration <= 0) {
      this.r = this.tr = to;
      animate(() => false);
      return Promise.resolve();
    }
    return new Promise((done) => {
      let t = 0;
      animate((dt) => {
        t = Math.min(1, t + dt / (duration / 1000));
        const e = t * t * t;
        this.r = this.tr = from + (to - from) * e;
        this.vr = 0;
        if (t >= 1) done();
        return t < 1;
      });
    });
  }

  /**
   * Writes the lens into the composite and paints the wake, for one drawn frame. `active` is false outside lens
   * mode: the wake is then cleared. The wake is painted from where the lens was at the last drawn frame to where it is
   * now, and faded with real time, so it looks the same at 40 and at 60 frames per second.
   */
  apply(passes: DrawingPasses, renderer: WebGLRenderer, height: number, ratio: number, active: boolean): void {
    const u = passes.composite.uniforms;
    this.centre.set(this.x * ratio, (height - this.y) * ratio);
    (u['lens'].value as Vector2).copy(this.centre);
    const radius = Math.max(0, this.r) * ratio;
    u['radius'].value = radius;
    u['spin'].value = this.spin;
    const w = this.wake;
    if (!active || !w.strength || this.reducedMotion) {
      if (w.alive) passes.clearTrail();
      w.alive = false;
      w.last = 0;
      return;
    }
    const now = performance.now();
    // real elapsed time, so a slow device fades the wake as fast as a quick one; capped for a page that was hidden
    const dt = w.last ? Math.min(1, (now - w.last) / 1000) : 0;
    w.last = now;
    if (!w.alive) w.from.copy(this.centre);
    w.to.copy(this.centre);
    const fade = Math.exp(-dt / w.tau);
    passes.paintTrail(renderer, w.from, w.to, radius, fade, w.strength);
    // how much wake can still be on screen: full after any movement, then fading as the mask does
    const moved = w.from.distanceTo(w.to) > 0.5 || Math.abs(radius - w.radius) > 0.5;
    w.energy = moved ? 1 : w.energy * fade;
    w.radius = radius;
    w.from.copy(this.centre);
    w.alive = w.energy > 0.04;
    if (!w.alive) {
      // spent: take the wake out of this last frame, so nothing of it can stay on a picture that no longer redraws
      passes.clearTrail();
      w.last = 0;
    }
  }
}
