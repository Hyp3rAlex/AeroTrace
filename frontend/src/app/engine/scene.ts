import { Color, Object3D, Raycaster, Scene, Vector2, Vector3 } from 'three';
import { buildTurbofan, disposeParts, ModelPart } from '../explorer/turbofan-model';
import { Hologram } from './hologram';
import { ContactShadow, Look, LOOK_DEFAULT, LookOptions } from './look';
import { ExplodeSequence, EXPLODED_RIG, HERO_RIG, Orbit, placeRig, Rig, toScreen } from './motion';
import { ConstructionOptions, drawConstruction, MODEL_EXTENT } from './overlay';
import { Lens } from './lens';
import { DrawingPasses, Palette, PALETTE_GRAPHITE, REVEAL_CODE, RevealMode } from './passes';
import { Stage, Tier } from './stage';

export interface SceneOptions {
  tier?: Tier | 'auto';
  palette?: Palette;
  look?: LookOptions;
  construction: ConstructionOptions;
  rig?: Rig;
  mode?: RevealMode;
  /** builds the point cloud; it costs about 60 ms once */
  hologram?: boolean;
  /** drag to orbit and wheel to zoom */
  orbit?: boolean;
}

/**
 * The shared 3D stage of the lab and the concepts: the procedural display model, studio light, contact shadow, the
 * drawing passes and the motion controllers. Layers are redrawn only when the camera or the parts moved; the reveal,
 * the lens and the hologram only re-run the composite.
 */
export class TurbofanScene {
  readonly stage: Stage;
  readonly parts: Map<string, ModelPart>;
  readonly passes: DrawingPasses;
  readonly explode: ExplodeSequence;
  readonly rig: Rig;
  /** the page's own view of the assembled model; the exploded view is blended from it */
  private readonly assembled: Rig;
  /** set once the view is gone; a start still compiling shaders then stops */
  private disposed = false;
  hologram: Hologram | null = null;
  private readonly look: Look;
  private readonly shadow = new ContactShadow();
  private readonly overlayCanvas = document.createElement('canvas');
  private readonly pointsScene = new Scene();
  private readonly orbit: Orbit | null = null;
  private mode: RevealMode;
  private dirty = true;
  private shadowDirty = true;
  private drawingWanted = true;
  private readonly lens = new Lens();
  private readonly scan = { x: MODEL_EXTENT.front - 0.6, target: MODEL_EXTENT.front - 0.6 };
  private readonly holo = { progress: 0, target: 0, time: 0, handover: false };
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** called after the layers were redrawn, e.g. to move DOM annotations */
  moved: () => void = () => undefined;
  /** called for every drawn frame in lens mode, with the lens centre and radius in CSS pixels */
  lensMoved: (x: number, y: number, r: number) => void = () => undefined;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly options: SceneOptions,
  ) {
    this.stage = new Stage(canvas, options.tier ?? 'auto');
    this.parts = buildTurbofan();
    this.parts.forEach((p) => this.stage.scene.add(p.group));
    this.look = new Look(this.stage.renderer, this.stage.scene, options.look ?? LOOK_DEFAULT);
    this.stage.scene.add(this.shadow.plane);
    this.passes = new DrawingPasses(this.overlayCanvas, this.stage.samples, options.palette ?? PALETTE_GRAPHITE);
    this.rig = { ...(options.rig ?? HERO_RIG) };
    this.assembled = { ...this.rig };
    this.mode = options.mode ?? 'metal';
    this.explode = new ExplodeSequence(this.parts, EXPLODED_RIG);
    if (options.orbit) this.orbit = new Orbit(this.rig, canvas, () => this.stage.animate((dt) => this.orbitTick(dt)));
    if (options.hologram) {
      this.hologram = new Hologram(this.parts);
      this.pointsScene.add(this.hologram.points);
    }
    this.stage.resized = (w, h, ratio) => {
      this.passes.setSize(w, h, ratio);
      this.dirty = true;
    };
    this.stage.draw = (renderer) => this.render(renderer);
  }

  async start(): Promise<void> {
    placeRig(this.stage.camera, this.rig);
    await this.stage.warm();
    if (this.disposed) return;
    await this.passes.warm(this.stage.renderer, () => this.disposed);
    if (this.disposed) return;
    if (this.hologram) await this.stage.renderer.compileAsync(this.pointsScene, this.stage.camera);
    if (this.disposed) return;
    this.stage.invalidate();
  }

  setSize(width: number, height: number): void {
    this.stage.setSize(width, height);
  }

  setMode(mode: RevealMode): void {
    this.mode = mode;
    this.stage.invalidate();
  }
  get currentMode(): RevealMode {
    return this.mode;
  }

  setPalette(palette: Palette): void {
    this.passes.setPalette(palette);
    this.stage.invalidate();
  }

  /** Colours of the construction overlay (centreline, stations, dimensions), for a change of tone. */
  setInk(color: string, dim: string): void {
    this.options.construction.color = color;
    this.options.construction.dim = dim;
    this.dirty = true;
    this.stage.invalidate();
  }

  /** Moves the camera; the layers are redrawn once. */
  setRig(rig: Partial<Rig>): void {
    Object.assign(this.assembled, rig);
    Object.assign(this.rig, this.explode.value > 0 ? this.explode.rigFrom(this.assembled, this.rig) : rig);
    this.orbit?.follow(this.rig);
    this.dirty = true;
    this.stage.invalidate();
  }

  /**
   * Brings one part forward: its finish keeps full colour with a faint tint, the rest falls back towards the stage.
   * Null restores every finish. The status itself is always shown in text next to the model, never by colour alone.
   */
  focus(key: string | null, tint = 0x6cc4ff): void {
    this.parts.forEach((part, k) =>
      part.materials.forEach((m, i) => {
        m.color.setHex(part.finishes[i].color);
        const on = key !== null && k === key;
        if (key !== null && !on) m.color.lerp(RECEDE, 0.62);
        m.emissive.setHex(on ? tint : 0x000000);
        m.emissiveIntensity = on ? 0.22 : 0;
      }),
    );
    this.dirty = true;
    this.stage.invalidate();
  }

  /** The mesh key under a point in CSS pixels of the canvas, or null. Used for hover and click. */
  pick(x: number, y: number): string | null {
    const el = this.stage.renderer.domElement;
    this.pointer.set((x / el.clientWidth) * 2 - 1, -(y / el.clientHeight) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.stage.camera);
    const groups = [...this.parts.entries()];
    const hit = this.ray.intersectObjects(
      groups.map(([, p]) => p.group),
      true,
    )[0];
    if (!hit) return null;
    let o: Object3D | null = hit.object;
    while (o) {
      const found = groups.find(([, p]) => p.group === o);
      if (found) return found[0];
      o = o.parent;
    }
    return null;
  }

  /** Lens follows the pointer, in CSS pixels of the canvas; null closes it. */
  pointLens(x: number | null, y = 0): void {
    this.lens.point(x, y);
    this.stage.animate((dt) => this.lens.tick(dt));
  }
  /** Opens the lens until it covers the whole stage; resolves when it does. For the hand-over after signing in. */
  revealAll(duration = 420): Promise<void> {
    const { width, height } = this.stage.size;
    return this.lens.revealAll(width, height, duration, (tick) => this.stage.animate(tick));
  }

  setLensRadius(radius: number): void {
    this.lens.setRadius(radius);
    this.stage.animate((dt) => this.lens.tick(dt));
  }
  /** 0 leaves no wake; up to 1 lets the metal linger behind the lens for a moment. */
  setWake(strength: number): void {
    this.lens.wake.strength = strength;
    if (!strength) this.passes.clearTrail();
    this.stage.invalidate();
  }
  /** Lens position and radius right now, in CSS pixels of the canvas, for annotations that follow it. */
  get lensState(): { x: number; y: number; r: number } {
    return { x: this.lens.x, y: this.lens.y, r: this.lens.r };
  }

  setLensInvert(invert: boolean): void {
    this.passes.composite.uniforms['invert'].value = invert ? 1 : 0;
    this.stage.invalidate();
  }

  /** Scan plane position from 0 (in front of the model) to 1 (behind it), smoothed. */
  scanTo(p: number, immediate = false): void {
    const x = MODEL_EXTENT.front - 0.6 + p * (MODEL_EXTENT.rear - MODEL_EXTENT.front + 1.2);
    this.scan.target = x;
    if (immediate) this.scan.x = x;
    this.stage.animate((dt) => this.scanTick(dt));
  }

  playExplode(forward = true): void {
    this.fromHere();
    if (forward) this.explode.play();
    else this.explode.reverse();
    this.stage.animate((dt) => this.explodeTick(dt));
  }
  scrubExplode(p: number): void {
    this.fromHere();
    this.explode.scrubTo(p);
    this.stage.animate((dt) => this.explodeTick(dt));
  }

  /** A sequence that starts from the assembled model starts from where the reader has turned the camera. */
  private fromHere(): void {
    if (this.explode.value === 0 && this.explode.settled) Object.assign(this.assembled, this.rig);
  }

  /** 0: points scattered, 1: assembled; the scan then hands over to the metal. */
  hologramTo(p: number, handover = true): void {
    this.holo.target = p;
    this.holo.handover = handover && p >= 1;
    this.stage.animate((dt) => this.holoTick(dt));
  }

  /** Screen position of a part's anchor, in CSS pixels of the canvas. */
  anchor(key: string): { x: number; y: number } | null {
    const part = this.parts.get(key);
    if (!part) return null;
    const world = part.anchor.clone().add(part.group.position);
    const { width, height } = this.stage.size;
    return toScreen(world, this.stage.camera, width, height);
  }

  /** Two still images from the same camera, for the pre-rendered reveal: the rendering and the drawing. */
  stills(): { metal: string; drawing: string } {
    const r = this.stage.renderer;
    const out = (mode: RevealMode) => {
      this.passes.composite.uniforms['mode'].value = REVEAL_CODE[mode];
      this.passes.present(r);
      return (r.domElement as HTMLCanvasElement).toDataURL('image/webp', 0.9);
    };
    this.render(r);
    const metal = out('metal');
    const drawing = out('drawing');
    this.stage.invalidate();
    return { metal, drawing };
  }

  dispose(): void {
    this.disposed = true;
    this.orbit?.dispose();
    this.explode.dispose();
    this.hologram?.dispose();
    this.passes.dispose();
    this.shadow.dispose();
    this.look.dispose();
    disposeParts(this.parts);
    this.stage.dispose();
  }

  private render(renderer: import('three').WebGLRenderer): void {
    const { camera } = this.stage;
    const { width, height } = this.stage.size;
    const wantsDrawing = this.mode !== 'metal' || !!this.hologram;
    if (this.dirty || wantsDrawing !== this.drawingWanted) {
      this.drawingWanted = wantsDrawing;
      placeRig(camera, this.rig);
      if (this.shadowDirty) {
        this.shadow.update(renderer, this.stage.scene);
        this.shadowDirty = false;
      }
      this.passes.layers(renderer, this.stage.scene, camera, wantsDrawing, [this.shadow.plane]);
      if (wantsDrawing) {
        drawConstruction(this.overlayCanvas, camera, width, height, this.stage.pixelRatio, this.parts, this.options.construction);
        this.passes.overlayChanged();
      }
      this.dirty = false;
      this.moved();
    }
    const u = this.passes.composite.uniforms;
    const ratio = this.stage.pixelRatio;
    u['mode'].value = REVEAL_CODE[this.mode];
    this.passes.setPaperMix(this.hologram ? 0 : 1);
    if (this.mode === 'scan') this.passes.setScan(this.scan.x, camera, width, height);
    this.lens.apply(this.passes, renderer, height, ratio, this.mode === 'lens');
    this.passes.present(renderer);
    if (this.mode === 'lens') this.lensMoved(this.lens.x, this.lens.y, Math.max(0, this.lens.r));
    if (this.hologram && this.holo.progress > 0.001) {
      this.hologram.set(this.holo.progress, this.scan.x, this.holo.time, ratio);
      renderer.autoClear = false;
      renderer.render(this.pointsScene, camera);
      renderer.autoClear = true;
    }
  }

  private scanTick(dt: number): boolean {
    const s = this.scan;
    s.x += (s.target - s.x) * (1 - Math.exp(-dt * 7));
    if (Math.abs(s.target - s.x) < 0.002) {
      s.x = s.target;
      return false;
    }
    return true;
  }

  private explodeTick(dt: number): boolean {
    const moving = this.explode.tick(dt);
    this.explode.rigFrom(this.assembled, this.rig);
    this.dirty = true;
    this.shadowDirty = true;
    if (!moving) this.orbit?.follow(this.rig);
    return moving;
  }

  private orbitTick(dt: number): boolean {
    const moving = this.orbit?.tick(dt) ?? false;
    this.dirty = true;
    return moving;
  }

  private holoTick(dt: number): boolean {
    const h = this.holo;
    h.time += dt;
    const speed = 1 / 2.6;
    if (h.progress < h.target) h.progress = Math.min(h.target, h.progress + dt * speed);
    else h.progress = Math.max(h.target, h.progress - dt * speed * 1.6);
    // the scan starts only once the cloud has formed, whatever the frame rate
    if (h.handover && h.progress >= 1) {
      h.handover = false;
      this.scanTo(1);
    }
    // points keep drifting slightly while the cloud is visible and not yet handed over
    return h.progress !== h.target || (h.progress > 0 && this.scan.x < MODEL_EXTENT.rear + 0.5);
  }
}

export { Vector3 };
const RECEDE = new Color(0x2c3640);
