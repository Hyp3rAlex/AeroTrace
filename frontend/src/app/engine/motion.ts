import gsap from 'gsap';
import { PerspectiveCamera, Vector3 } from 'three';
import { ModelPart } from '../explorer/turbofan-model';

/** Spherical camera position around a target. `distance` is in scene units. */
export interface Rig {
  theta: number;
  phi: number;
  distance: number;
  tx: number;
  ty: number;
  tz: number;
}

export function placeRig(camera: PerspectiveCamera, rig: Rig): void {
  const s = Math.sin(rig.phi);
  camera.position.set(
    rig.tx + rig.distance * s * Math.sin(rig.theta),
    rig.ty + rig.distance * Math.cos(rig.phi),
    rig.tz + rig.distance * s * Math.cos(rig.theta),
  );
  camera.lookAt(rig.tx, rig.ty, rig.tz);
  camera.updateMatrixWorld();
}

/** The assembled hero framing: three-quarter front view, slightly from above. */
export const HERO_RIG: Rig = { theta: -0.62, phi: 1.2, distance: 14.5, tx: 0.2, ty: -0.1, tz: 0 };
/** Square to the engine axis, for the drawing: the classic side elevation. */
export const ELEVATION_RIG: Rig = { theta: 0, phi: Math.PI / 2 - 0.02, distance: 14, tx: 0.2, ty: 0, tz: 0 };
/** The exploded arrangement needs a wider, lower and longer view. */
export const EXPLODED_RIG: Rig = { theta: -0.38, phi: 1.28, distance: 21.5, tx: 0.1, ty: 0.05, tz: 0 };

/**
 * A composed exploded arrangement: the fan case lifts clear so the rotor shows, the shaft drops below the line of
 * modules, every module keeps its place along the axis. Rotors turn a little as they leave, the way a part comes off a
 * shaft. `at` is when the part starts, in seconds: outside parts leave first, the shaft last.
 */
interface Move {
  offset: [number, number, number];
  turn: number;
  at: number;
}
export const ARRANGEMENT: Record<string, Move> = {
  'fan-case': { offset: [-0.85, 2.35, -0.55], turn: 0, at: 0 },
  spinner: { offset: [-2.75, 0, 0], turn: 0.35, at: 0.08 },
  'exhaust-nozzle': { offset: [2.55, 0, 0], turn: 0, at: 0.12 },
  'fan-rotor': { offset: [-1.85, 0, 0], turn: 0.55, at: 0.22 },
  'turbine-rotor': { offset: [1.7, 0, 0], turn: -0.45, at: 0.28 },
  'combustor-casing': { offset: [0.75, 0, 0], turn: 0, at: 0.34 },
  'compressor-drum': { offset: [-0.62, 0, 0], turn: 0.3, at: 0.4 },
  'main-shaft': { offset: [0.1, -2.25, 0], turn: 0, at: 0.62 },
};
const MOVE_SECONDS = 1.35;

/**
 * The exploded view as one paused GSAP timeline that the stage loop advances, so parts, camera and annotations move
 * in the same frame and the sequence can be played, reversed, interrupted or scrubbed from any point.
 */
export class ExplodeSequence {
  /** 0 to 1: how far the camera has moved from the assembled view towards the exploded one */
  readonly camera = { t: 0 };
  /** 0 to 1 per part: how far it has travelled, for the annotations */
  readonly travel = new Map<string, number>();
  private readonly timeline: gsap.core.Timeline;
  private direction = 0;
  private target: number | null = null;
  private progress = 0;

  constructor(
    private readonly parts: Map<string, ModelPart>,
    private readonly to: Rig = EXPLODED_RIG,
  ) {
    this.timeline = gsap.timeline({ paused: true });
    parts.forEach((part, key) => {
      const move = ARRANGEMENT[key];
      if (!move) return;
      const state = { t: 0 };
      this.travel.set(key, 0);
      this.timeline.to(
        state,
        {
          t: 1,
          duration: MOVE_SECONDS,
          ease: 'expo.inOut',
          onUpdate: () => {
            part.group.position.set(move.offset[0] * state.t, move.offset[1] * state.t, move.offset[2] * state.t);
            part.group.rotation.x = move.turn * state.t;
            this.travel.set(key, state.t);
          },
        },
        move.at,
      );
    });
    // the camera eases out over the whole sequence, a little behind the parts, so the arrangement settles into frame
    this.timeline.to(this.camera, { t: 1, duration: MOVE_SECONDS + 0.8, ease: 'power2.inOut' }, 0.02);
  }

  /**
   * The camera for the current progress, between the page's own assembled view and the exploded view. The assembled
   * view is passed in, not kept, so a page that sets its own camera keeps it.
   */
  rigFrom(assembled: Rig, out: Rig): Rig {
    const t = this.camera.t;
    for (const key of ['theta', 'phi', 'distance', 'tx', 'ty', 'tz'] as const)
      out[key] = assembled[key] + (this.to[key] - assembled[key]) * t;
    return out;
  }

  get duration(): number {
    return this.timeline.duration();
  }
  get value(): number {
    return this.progress;
  }
  get settled(): boolean {
    return this.direction === 0 && this.target === null;
  }

  play(): void {
    this.target = null;
    this.direction = 1;
  }
  reverse(): void {
    this.target = null;
    this.direction = -1;
  }
  toggle(): void {
    if (this.direction === 1 || (this.direction === 0 && this.progress > 0.5)) this.reverse();
    else this.play();
  }
  /** Follow a progress from a slider or the scroll, smoothed. */
  scrubTo(p: number): void {
    this.direction = 0;
    this.target = Math.max(0, Math.min(1, p));
  }
  jump(p: number): void {
    this.direction = 0;
    this.target = null;
    this.set(p);
  }

  /** Advances the sequence by one frame; false when nothing moved. */
  tick(dt: number): boolean {
    if (this.target !== null) {
      const next = this.progress + (this.target - this.progress) * (1 - Math.exp(-dt * 9));
      if (Math.abs(this.target - next) < 0.0005) {
        this.set(this.target);
        this.target = null;
        return true;
      }
      this.set(next);
      return true;
    }
    if (!this.direction) return false;
    const next = this.progress + (this.direction * dt) / this.duration;
    if (next >= 1 || next <= 0) {
      this.set(next >= 1 ? 1 : 0);
      this.direction = 0;
      return true;
    }
    this.set(next);
    return true;
  }

  dispose(): void {
    this.timeline.kill();
  }

  private set(p: number): void {
    this.progress = p;
    this.timeline.progress(p);
  }
}

/**
 * Orbit by dragging, zoom by wheel, with critically damped easing towards the pointer's target. Limits keep the model
 * in a readable range: never under the floor, never so close the parts leave the frame.
 */
export class Orbit {
  private readonly goal: Rig;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor(
    readonly rig: Rig,
    private readonly element: HTMLElement,
    private readonly wake: () => void,
    private readonly limits = { minPhi: 0.55, maxPhi: 1.62, minDistance: 7, maxDistance: 30 },
  ) {
    this.goal = { ...rig };
    element.addEventListener('pointerdown', this.down);
    element.addEventListener('wheel', this.wheel, { passive: false });
  }

  /** Sets a new goal, e.g. after a sequence moved the camera. */
  follow(rig: Rig): void {
    Object.assign(this.goal, rig);
    Object.assign(this.rig, rig);
  }
  aim(partial: Partial<Rig>): void {
    Object.assign(this.goal, partial);
    this.wake();
  }

  tick(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 10);
    let moving = false;
    for (const key of ['theta', 'phi', 'distance', 'tx', 'ty', 'tz'] as const) {
      const d = this.goal[key] - this.rig[key];
      if (Math.abs(d) > 1e-4) {
        this.rig[key] += d * k;
        moving = true;
      } else this.rig[key] = this.goal[key];
    }
    return moving || this.dragging;
  }

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.down);
    this.element.removeEventListener('wheel', this.wheel);
    removeEventListener('pointermove', this.move);
    removeEventListener('pointerup', this.up);
  }

  private readonly down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    addEventListener('pointermove', this.move);
    addEventListener('pointerup', this.up);
    this.wake();
  };
  private readonly move = (e: PointerEvent) => {
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.goal.theta -= dx * 0.0062;
    this.goal.phi = Math.max(this.limits.minPhi, Math.min(this.limits.maxPhi, this.goal.phi - dy * 0.0048));
    this.wake();
  };
  private readonly up = () => {
    this.dragging = false;
    removeEventListener('pointermove', this.move);
    removeEventListener('pointerup', this.up);
  };
  private readonly wheel = (e: WheelEvent) => {
    e.preventDefault();
    const { minDistance, maxDistance } = this.limits;
    this.goal.distance = Math.max(minDistance, Math.min(maxDistance, this.goal.distance * Math.exp(e.deltaY * 0.0011)));
    this.wake();
  };
}

/** Screen position of a world point, in CSS pixels of the drawing area. */
export function toScreen(v: Vector3, camera: PerspectiveCamera, width: number, height: number): { x: number; y: number; behind: boolean } {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, behind: p.z > 1 };
}
