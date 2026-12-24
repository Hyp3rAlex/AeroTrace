import gsap from 'gsap';
import { Color, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, ShadowMaterial, Vector3, WebGLRenderer } from 'three';
import { CameraState, VIEWS, fitDistance, placeCamera } from '../explorer/camera-rig';
import { Outlines, setRim } from '../explorer/selection';
import { Studio, buildStudio, isSoftwareRenderer } from '../explorer/studio';
import { ModelPart, buildTurbofan, disposeParts } from '../explorer/turbofan-model';
import { warmShadowDepth } from '../engine/passes';
import { INK } from '../engine/ledger';
import { createRenderer, whenLinked } from '../engine/renderer-pool';

/** The drawing's ink until the page sets the theme's; the ground is the page's own graph paper in both passes. */
const DRAWING_INK = new Color(INK.dark[0]);
const MAX_PIXEL_RATIO = 1.75;
/** Largest pointer response, in radians. */
const POINTER_REACH = 0.05;

/** Performance mark set once, when the scene's first frame is submitted. */
export const FIRST_FRAME_MARK = 'aerotrace:studio-first-frame';

export type Framing = 'hero' | 'drawing' | 'assembly';

/** What the page asks the scene to show. Every value is a target; the scene draws only when one changes. */
export interface SceneState {
  framing: Framing;
  /** 0 assembled, 1 fully exploded */
  spread: number;
  /** share of the width, from the left, drawn as a rendering; the rest is drawn as lines */
  sweep: number;
  selected: string | null;
}

const VIEW: Record<Framing, { theta: number; phi: number; zoom: number }> = {
  hero: { theta: VIEWS.iso.theta, phi: VIEWS.iso.phi, zoom: 0.98 },
  drawing: { theta: VIEWS.side.theta, phi: 1.52, zoom: 0.9 },
  assembly: { theta: VIEWS.iso.theta + 0.25, phi: VIEWS.iso.phi, zoom: 1 },
};

/**
 * The single 3D canvas of the presentation page. It reuses the application's procedural model and studio light, renders
 * on demand, stops when hidden and releases everything on dispose. It never reads or writes application data.
 */
export class PresentationScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1.5, 0.1, 100);
  private readonly root = new Group();
  private readonly parts: Map<string, ModelPart>;
  private readonly studio: Studio;
  private readonly drawing = new Outlines(DRAWING_INK, 1.2, 0.85);
  private readonly selection = new Outlines();
  private readonly materials: MeshStandardMaterial[];
  private readonly floor: Mesh[] = [];
  private readonly view = { theta: VIEW.hero.theta, phi: VIEW.hero.phi, zoom: VIEW.hero.zoom };
  private readonly pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private state: SceneState = { framing: 'hero', spread: 0, sweep: 1, selected: null };
  private size = { width: 1, height: 1 };
  /** 1 while a frame is booked on GSAP's ticker */
  private frame = 0;
  private drewOn = -1;
  /** the environment map is made */
  private lit = false;
  private shadows?: { done: Promise<unknown>; dispose(): void };
  private visible = true;
  private drawingBuilt = false;
  private disposed = false;
  private firstFrame = false;

  /** Throws when the browser cannot create a WebGL context; the page then keeps its drawing. */
  constructor(
    canvas: HTMLCanvasElement,
    private readonly still: boolean,
  ) {
    this.renderer = createRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.studio = buildStudio(this.renderer, this.scene);
    if (isSoftwareRenderer(this.renderer)) this.studio.simplify();
    this.scene.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof ShadowMaterial) this.floor.push(o);
    });
    this.parts = buildTurbofan();
    this.parts.forEach((p) => {
      p.group.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = true;
      });
      this.root.add(p.group);
    });
    this.materials = [...this.parts.values()].flatMap((p) => p.materials);
    this.scene.add(this.root);
    // drawn once every program is linked, so the first frames do not wait for one
    const shadows = (this.shadows = warmShadowDepth(this.renderer, this.scene, this.camera));
    void Promise.all([this.renderer.compileAsync(this.scene, this.camera), shadows.done, this.studio.ready])
      .then(() => whenLinked(this.renderer, () => this.frame === -1))
      .then(() => {
        if (this.frame === -1) return;
        this.lit = true;
        this.request();
      });
  }

  resize(width: number, height: number): void {
    this.size = { width: Math.max(1, width), height: Math.max(1, height) };
    this.renderer.setSize(this.size.width, this.size.height, false);
    this.camera.aspect = this.size.width / this.size.height;
    this.camera.updateProjectionMatrix();
    this.drawing.resize(this.size.width, this.size.height);
    this.selection.resize(this.size.width, this.size.height);
    this.request();
  }

  /** Off screen nothing is drawn; coming back draws the current state once. */
  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) this.request();
  }

  update(next: Partial<SceneState>): void {
    const before = this.state;
    this.state = { ...before, ...next };
    if (next.framing && next.framing !== before.framing) this.frameFor(next.framing);
    if (this.state.spread !== before.spread) {
      this.parts.forEach(({ group, explode }) => group.position.copy(explode).multiplyScalar(this.state.spread));
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.state.selected !== before.selected) {
      this.parts.forEach((part, key) => {
        const on = key === this.state.selected;
        part.materials.forEach((m) => setRim(m, on ? 0.35 : 0));
        this.selection.show(part.group, on);
      });
    }
    if (this.state.sweep < 1 && !this.drawingBuilt) {
      this.parts.forEach((p) => this.drawing.show(p.group, true));
      this.drawingBuilt = true;
    }
    this.request();
  }

  /** The drawing's lines in the theme's ink. */
  setInk(color: string): void {
    this.drawing.setColor(color);
    this.request();
  }

  /** A small, bounded turn towards the pointer; -1 to 1 on both axes. Ignored for reduced motion. */
  lean(x: number, y: number): void {
    if (this.still) return;
    this.pointer.tx = Math.max(-1, Math.min(1, x)) * POINTER_REACH;
    this.pointer.ty = Math.max(-1, Math.min(1, y)) * POINTER_REACH * 0.6;
    this.request();
  }

  dispose(): void {
    this.disposed = true;
    gsap.ticker.remove(this.onFrame);
    this.frame = -1;
    this.shadows?.dispose();
    gsap.killTweensOf(this.view);
    this.drawing.dispose();
    this.selection.dispose();
    disposeParts(this.parts);
    this.studio.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private frameFor(framing: Framing): void {
    const to = VIEW[framing];
    gsap.killTweensOf(this.view);
    if (this.still) {
      Object.assign(this.view, { theta: to.theta, phi: to.phi, zoom: to.zoom });
      return;
    }
    const turn = Math.atan2(Math.sin(to.theta - this.view.theta), Math.cos(to.theta - this.view.theta));
    gsap.to(this.view, {
      theta: this.view.theta + turn,
      phi: to.phi,
      zoom: to.zoom,
      duration: 1.1,
      ease: 'power3.inOut',
      onUpdate: () => this.request(),
    });
  }

  private request(): void {
    if (this.frame || !this.visible || !this.lit) return;
    // on GSAP's ticker, after its tweens, so a camera move draws every display frame (see the asset viewer)
    this.frame = 1;
    gsap.ticker.add(this.onFrame);
  }

  private readonly onFrame = (_time: number, _delta: number, tick: number): void => {
    if (this.frame !== 1) {
      gsap.ticker.remove(this.onFrame);
      return;
    }
    if (tick === this.drewOn) return; // asked for while drawing: the next tick
    this.drewOn = tick;
    this.frame = 0;
    this.draw();
    if (this.frame !== 1) gsap.ticker.remove(this.onFrame);
  };

  private draw(): void {
    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.12;
    p.y += (p.ty - p.y) * 0.12;
    const camera: CameraState = {
      theta: this.view.theta + p.x,
      phi: this.view.phi - p.y,
      zoom: this.view.zoom,
      target: new Vector3(0, -0.15, 0),
    };
    placeCamera(this.camera, camera, fitDistance(this.size.width, this.size.height, this.state.spread));

    const { width, height } = this.size;
    const split = Math.round(width * Math.max(0, Math.min(1, this.state.sweep)));
    const r = this.renderer;
    r.setScissorTest(true);
    if (split > 0) {
      r.setScissor(0, 0, split, height);
      this.pass(false);
    }
    if (split < width) {
      r.setScissor(split, 0, width - split, height);
      this.pass(true);
    }
    r.setScissorTest(false);
    if (!this.firstFrame) {
      this.firstFrame = true;
      this.prepareDrawing();
      performance.mark(FIRST_FRAME_MARK);
    }
    // keep easing towards the pointer until it is reached
    if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.0005) this.request();
  }

  /**
   * Builds the drawing's edges one part per idle moment after the first frame, so that scrolling into the drawing
   * chapter only shows them. Building all eight at once there took 58 to 75 ms on the owner's laptop (native Edge).
   */
  private prepareDrawing(): void {
    const queue = [...this.parts.values()];
    const later = (next: () => void) =>
      typeof requestIdleCallback === 'function' ? requestIdleCallback(next, { timeout: 1500 }) : setTimeout(next, 60);
    const step = () => {
      if (this.disposed || this.drawingBuilt) return;
      const part = queue.shift();
      if (!part) {
        this.drawingBuilt = true;
        return;
      }
      this.drawing.show(part.group, true);
      this.drawing.show(part.group, false);
      later(step);
    };
    later(step);
  }

  /** The line pass keeps depth so hidden edges stay hidden, but writes no colour: a drawing over the page's grid. */
  private pass(lines: boolean): void {
    this.renderer.setClearColor(0x000000, 0);
    this.materials.forEach((m) => (m.colorWrite = !lines));
    this.floor.forEach((f) => (f.visible = !lines));
    this.parts.forEach((part, key) => {
      if (this.drawingBuilt) this.drawing.show(part.group, lines);
      this.selection.show(part.group, !lines && key === this.state.selected);
    });
    this.renderer.render(this.scene, this.camera);
  }
}
