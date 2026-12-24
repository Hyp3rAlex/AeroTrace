import { whenLinked } from './renderer-pool';
export { whenLinked };
import {
  BackSide,
  CanvasTexture,
  Color,
  DepthTexture,
  DoubleSide,
  FrontSide,
  HalfFloatType,
  Camera,
  LinearFilter,
  Material,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshNormalMaterial,
  NoBlending,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Side,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';

/**
 * Starts compiling the programs of the shadow map's depth pass. It draws every caster with one shared
 * `MeshDepthMaterial`, its side flipped, and links that program on its first shadow frame: on a first visit to the
 * workspace that held one frame for 45 to 95 ms. Programs are shared by their parameters, so equal materials compiled
 * here are found there. They must outlive that first frame (the last material using a program deletes it), so the
 * caller disposes them with the view.
 */
export function warmShadowDepth(renderer: WebGLRenderer, scene: Scene, camera: Camera): { done: Promise<unknown>; dispose(): void } {
  const bySide = new Map<Side, MeshDepthMaterial>();
  if (!renderer.shadowMap.enabled) return { done: Promise.resolve(), dispose: () => undefined };
  const flip = (side: Side): Side => (side === FrontSide ? BackSide : side === BackSide ? FrontSide : DoubleSide);
  const depth = (mesh: Mesh): Material => {
    const own = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material;
    const side = own.shadowSide ?? flip(own.side);
    let m = bySide.get(side);
    if (!m) bySide.set(side, (m = new MeshDepthMaterial({ side })));
    return m;
  };
  // any render target gives the depth pass's tone mapping and colour space
  const target = new WebGLRenderTarget(1, 1);
  const done = compileFor(renderer, scene, camera, target, depth).finally(() => target.dispose());
  return { done, dispose: () => bySide.forEach((m) => m.dispose()) };
}

/**
 * Starts compiling the programs that drawing `scene` into `target` will need, optionally with every visible mesh
 * wearing `material`, as an override pass does. three.js keys a program on the target it draws into (tone mapping
 * and colour space differ between the canvas and a render target) and compiles nothing for an override material, so
 * a plain `compileAsync` of the scene would leave these to be linked on the first frame, where they stall the page.
 */
export function compileFor(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  target: WebGLRenderTarget | null,
  material?: Material | ((mesh: Mesh) => Material),
  hidden: Object3D[] = [],
): Promise<unknown> {
  const before = renderer.getRenderTarget();
  const worn: [Mesh, Material | Material[]][] = [];
  hidden.forEach((o) => (o.visible = false));
  if (material)
    scene.traverseVisible((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        worn.push([mesh, mesh.material]);
        mesh.material = typeof material === 'function' ? material(mesh) : material;
      }
    });
  renderer.setRenderTarget(target);
  // compile() runs synchronously inside compileAsync, so the target and the materials need to hold only for this call
  const done = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(before);
  worn.forEach(([mesh, m]) => (mesh.material = m));
  hidden.forEach((o) => (o.visible = true));
  return done;
}

/** Colours of one art direction, in sRGB hex. The drawing and the rendering share the same frame and camera. */
export interface Palette {
  /** stage background behind the rendering, top and bottom of a soft vertical gradient */
  stageTop: number;
  stageBottom: number;
  /** atmospheric glow behind the model */
  glow: number;
  glowStrength: number;
  /** drawing paper, centre and edge */
  paper: number;
  paperEdge: number;
  grid: number;
  /** silhouette and crease lines of the drawing */
  line: number;
  crease: number;
  /** the reveal front: lens ring and scan contour */
  accent: number;
}

export const PALETTE_GRAPHITE: Palette = {
  stageTop: 0x1a2128,
  stageBottom: 0x0b0f13,
  glow: 0x2f6c9a,
  glowStrength: 0.22,
  paper: 0x0e1a2a,
  paperEdge: 0x08101b,
  grid: 0x2a4766,
  line: 0xd4ecff,
  crease: 0x7fb4e0,
  accent: 0x6cc4ff,
};

export type RevealMode = 'metal' | 'drawing' | 'lens' | 'scan';

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Lines from a normal and depth image: depth steps make silhouettes, normal turns make creases. */
const LINES_FRAGMENT = /* glsl */ `
#include <packing>
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 texel;
uniform float near;
uniform float far;
uniform float width;
varying vec2 vUv;
float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }
void main() {
  vec2 o = texel * width;
  float z = viewZ(vUv);
  float zl = viewZ(vUv - vec2(o.x, 0.0)), zr = viewZ(vUv + vec2(o.x, 0.0));
  float zd = viewZ(vUv - vec2(0.0, o.y)), zu = viewZ(vUv + vec2(0.0, o.y));
  float covered = texture2D(tNormal, vUv).a;
  float near4 = min(min(zl, zr), min(zd, zu));
  // second difference: zero on flat and slanted faces, large where the surface steps
  float lap = (abs(zl + zr - 2.0 * z) + abs(zd + zu - 2.0 * z)) / max(near4, 0.001);
  float silhouette = smoothstep(0.012, 0.03, lap);
  // the outline against the paper
  float cl = texture2D(tNormal, vUv - vec2(o.x, 0.0)).a, cr = texture2D(tNormal, vUv + vec2(o.x, 0.0)).a;
  float cd = texture2D(tNormal, vUv - vec2(0.0, o.y)).a, cu = texture2D(tNormal, vUv + vec2(0.0, o.y)).a;
  float outline = clamp(abs(cl - cr) + abs(cd - cu) + (4.0 * covered - cl - cr - cd - cu), 0.0, 1.0);
  vec3 n = normalAt(vUv);
  float turn = 1.0 - min(min(dot(n, normalAt(vUv - vec2(o.x, 0.0))), dot(n, normalAt(vUv + vec2(o.x, 0.0)))),
                         min(dot(n, normalAt(vUv - vec2(0.0, o.y))), dot(n, normalAt(vUv + vec2(0.0, o.y)))));
  float crease = smoothstep(0.18, 0.42, turn) * covered;
  float shade = covered * clamp(n.z, 0.0, 1.0);
  gl_FragColor = vec4(max(silhouette * covered, outline), crease, shade, covered);
}`;

/**
 * Bakes one of the two pictures the reveal moves between, into an sRGB 8-bit target: layer 0 the rendering on its stage,
 * layer 1 the drawing on its paper. Runs only when the layers, the overlay or the palette changed.
 */
const BAKE_FRAGMENT = /* glsl */ `
// the renderer's exposure as our own uniform: three uploads toneMappingExposure only to tone-mapped programs
#define toneMappingExposure exposure
#include <tonemapping_pars_fragment>
uniform sampler2D tMetal;
uniform sampler2D tLines;
uniform sampler2D tOverlay;
uniform vec2 resolution;
uniform float ratio;
uniform int layer;
uniform vec3 stageTop, stageBottom, glowColor, paper, paperEdge, gridColor, lineColor, creaseColor;
uniform float glowStrength;
uniform float paperMix;
varying vec2 vUv;

vec3 stage(vec2 px) {
  vec3 c = mix(stageBottom, stageTop, smoothstep(0.0, 1.0, vUv.y));
  float d = length((px - resolution * vec2(0.56, 0.52)) / resolution.y);
  return c + glowColor * glowStrength * exp(-d * d * 3.2);
}

vec3 drawing(vec2 px, vec4 l) {
  float d = length((px - resolution * 0.5) / resolution.y);
  vec3 c = mix(paper, paperEdge, smoothstep(0.2, 1.1, d));
  // a fine grid every 24 css pixels and a heavier one every 120
  vec2 g = px / ratio;
  vec2 minor = abs(fract(g / 24.0 - 0.5) - 0.5) * 24.0;
  vec2 major = abs(fract(g / 120.0 - 0.5) - 0.5) * 120.0;
  float grid = max(1.0 - smoothstep(0.0, 0.9, min(minor.x, minor.y)), 0.0) * 0.18
             + max(1.0 - smoothstep(0.0, 1.1, min(major.x, major.y)), 0.0) * 0.35;
  c = mix(c, gridColor, grid * (1.0 - l.a * 0.85));
  // faces get a pale wash so the drawing has depth without becoming a rendering
  c = mix(c, mix(paper, creaseColor, 0.22), l.a * (0.35 + 0.4 * l.b));
  vec3 sheet = c;
  c = mix(c, creaseColor, l.g * 0.75);
  c = mix(c, lineColor, l.r);
  // the construction sheet: red 1 is ink, red 0 the clearance around its text, where the part's own lines give way as
  // on a drawing (see overlay.ts)
  vec4 o = texture2D(tOverlay, vUv);
  c = mix(c, sheet, o.a * (1.0 - o.r));
  return mix(c, lineColor, o.a * o.r * 0.9);
}

void main() {
  vec2 px = vUv * resolution;
  vec3 color;
  float coverage = 1.0;
  if (layer == 0) {
    vec4 m = texture2D(tMetal, vUv);
    color = mix(stage(px), AgXToneMapping(m.rgb), m.a);
    // where the parts (and their soft shadow) are: the wake lingers there and never on the bare stage
    coverage = m.a;
  } else {
    color = mix(stage(px), drawing(px, texture2D(tLines, vUv)), paperMix);
  }
  gl_FragColor = vec4(color, coverage);
}`;

/**
 * The only pass that runs while the lens or the scan moves: two 8-bit reads, plus three more inside the lens rim.
 * All lens geometry is in device pixels from gl_FragCoord, so the edge is one pixel wide at every pixel ratio and the
 * two pictures stay registered: they come from the same camera, at the same size.
 */
const PRESENT_FRAGMENT = /* glsl */ `
uniform sampler2D tRendered;
uniform sampler2D tDrawn;
uniform sampler2D tDepth;
uniform sampler2D tTrail;
uniform float trail;
// the canvas in device pixels; the layers may be drawn smaller while the view moves, so lookups go through it
uniform vec2 screen;
uniform float ratio;
uniform int mode;
uniform vec2 lens;
uniform float radius;
uniform float invert;
uniform float spin;
uniform vec2 keyDir;
uniform float scan;
uniform float band;
uniform vec2 scanPoint;
uniform vec2 scanDir;
uniform float scanScale;
uniform mat4 inverseProjection;
uniform mat4 cameraWorld;
uniform vec3 accent, lineColor;
uniform float paperMix;
uniform float reticle;
varying vec2 vUv;

// sin-free hash, stable on Intel and ANGLE
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 worldAt(vec2 uv, float depth) {
  vec4 view = inverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return (cameraWorld * vec4(view.xyz / view.w, 1.0)).xyz;
}

vec3 rendered(vec2 px) { return texture2D(tRendered, px / screen).rgb; }

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / screen;
  vec3 drawn = texture2D(tDrawn, uv).rgb;
  vec3 color;
  if (mode == 0) {
    color = rendered(px);
  } else if (mode == 1) {
    color = drawn;
  } else if (mode == 2) {
    color = drawn;
    if (trail > 0.0) {
      // the wake: metal that fades back into the drawing behind the lens
      vec4 metal = texture2D(tRendered, uv);
      float w = smoothstep(0.08, 0.9, texture2D(tTrail, uv).r) * trail * metal.a;
      color = mix(drawn, metal.rgb, w);
    }
    float R = radius;
    vec2 dv = px - lens;
    float d = length(dv);
    float reach = R + 15.0 * ratio;
    if (R > 0.5 && d < reach) {
      vec2 n = dv / max(d, 0.001);
      // coverage of this pixel by the disc: an exact one-pixel edge at any ratio
      float inside = clamp((R - d) / ratio + 0.5, 0.0, 1.0);
      // 0 in the centre, 1 at the rim: a thin glass lip that bends and darkens slightly; the centre is never displaced
      float lip = smoothstep(R - 22.0 * ratio, R, d);
      float lip2 = lip * lip;
      vec2 at = px - n * lip2 * 5.0 * ratio;
      vec4 lensed = texture2D(tRendered, at / screen);
      vec3 metal = lensed.rgb;
      if (lip > 0.02) {
        float c = lip2 * 1.25 * ratio;
        metal.r = rendered(at + n * c).r;
        metal.b = rendered(at - n * c).b;
      }
      // The disc shows the parts as metal and leaves the bare sheet a sheet, seen through the same glass: the
      // rendering's studio backdrop is lighter than the dark paper and would read as a grey patch. Partial cover
      // (the contact shadow, soft edges) darkens the paper instead. Showing the whole rendering keeps its backdrop.
      float solid = mix(smoothstep(0.55, 0.95, lensed.a), 1.0, invert);
      vec3 paper = texture2D(tDrawn, at / screen).rgb * (1.0 - 0.35 * smoothstep(0.0, 0.55, lensed.a) * (1.0 - solid));
      metal = mix(paper, metal, solid);
      metal *= 1.0 - 0.16 * lip2 * lip;
      // a highlight on the inner edge facing the key light
      float crescent = exp(-abs(d - (R - 1.6 * ratio)) / (1.1 * ratio)) * pow(max(dot(n, keyDir), 0.0), 3.0);
      metal += vec3(0.55) * crescent * inside;
      float reveal = mix(inside, 1.0 - inside, invert);
      // the instrument casts a faint shadow on the paper around it
      float shade = (1.0 - inside) * exp(-max(d - R, 0.0) / (7.0 * ratio)) * 0.12;
      color = mix(color * (1.0 - shade), metal, reveal);
      // rim hairline
      float rim = exp(-pow((d - R) / (0.85 * ratio), 2.0));
      // a bezel of 72 ticks, every sixth longer, turned by the lens's own travel
      float cell = (atan(dv.y, dv.x) / 6.2831853 + 0.5 + spin) * 72.0;
      float arc = abs(fract(cell) - 0.5) * 6.2831853 * d / 72.0;
      float major = step(mod(floor(cell), 6.0), 0.5);
      float outer = R + mix(8.0, 13.0, major) * ratio;
      float tick = (1.0 - smoothstep(0.35 * ratio, 0.9 * ratio, arc))
                 * smoothstep(R + 3.5 * ratio, R + 4.5 * ratio, d) * (1.0 - smoothstep(outer - 0.5 * ratio, outer + 0.5 * ratio, d));
      color = mix(color, accent, clamp(rim * 0.95 + tick * mix(0.5, 0.85, major), 0.0, 1.0));
      // a small centre reticle with a gap, in drawing ink: where the instrument is aimed
      vec2 q = abs(dv);
      float hair = 0.45 * ratio;
      float arms = (1.0 - smoothstep(hair, hair + ratio, q.y)) * step(3.0 * ratio, q.x) * step(q.x, 9.0 * ratio)
                 + (1.0 - smoothstep(hair, hair + ratio, q.x)) * step(3.0 * ratio, q.y) * step(q.y, 9.0 * ratio);
      color = mix(color, lineColor, clamp(arms, 0.0, 1.0) * 0.6 * reticle * inside);
    }
  } else {
    float depth = texture2D(tDepth, uv).x;
    float along;
    if (depth < 1.0) {
      along = worldAt(uv, depth).x;
    } else {
      // off the model the front is a straight line across the screen, through the scan plane on the engine axis
      along = scan + dot(px - scanPoint, scanDir) / scanScale;
    }
    float reveal = 1.0 - smoothstep(scan - band, scan + band, along);
    float contour = exp(-pow((along - scan) / (band * 0.35), 2.0));
    color = mix(drawn, rendered(px), reveal) + accent * contour * (depth < 1.0 ? 1.4 : 0.08 * paperMix);
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  // triangular dither after the sRGB encode hides banding in the soft gradients
  gl_FragColor.rgb += (hash(px) + hash(px + 17.13) - 1.0) / 255.0;
}`;

/**
 * The wake: a quarter-resolution mask that the lens paints as it travels and that fades with real time, so the metal
 * lingers for a moment behind the instrument, as polish does on a surface. Ping-pong between two targets.
 */
const TRAIL_FRAGMENT = /* glsl */ `
uniform sampler2D tPrev;
uniform vec2 resolution;
uniform vec2 from;
uniform vec2 to;
uniform float radius;
uniform float fade;
varying vec2 vUv;
float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
void main() {
  vec2 px = vUv * resolution;
  float prev = texture2D(tPrev, vUv).r * fade;
  float brush = radius > 0.5 ? 1.0 - smoothstep(-radius * 0.35, 0.0, capsule(px, from, to, radius)) : 0.0;
  gl_FragColor = vec4(max(prev, brush), 0.0, 0.0, 1.0);
}`;

/**
 * Three layers drawn only when the camera or the parts change: the physically based rendering, a normal and depth
 * image, and the line drawing made from it. They are then baked into two 8-bit pictures, the rendering and the
 * drawing, from the same camera at the same size. Every frame in between only presents them under the lens or scan
 * mask, so moving the reveal never redraws the model.
 */
export class DrawingPasses {
  readonly metal: WebGLRenderTarget;
  readonly normals: WebGLRenderTarget;
  readonly lines: WebGLRenderTarget;
  readonly rendered: WebGLRenderTarget;
  readonly drawn: WebGLRenderTarget;
  readonly overlay: CanvasTexture;
  /** the per-frame pass: mode, lens and scan uniforms live here */
  /** the canvas in device pixels, which the composite samples every layer through */
  private readonly screen = new Vector2(1, 1);
  readonly composite: ShaderMaterial;
  readonly bake: ShaderMaterial;
  private readonly trailMaterial: ShaderMaterial;
  private trailA: WebGLRenderTarget;
  private trailB: WebGLRenderTarget;
  private readonly linesMaterial: ShaderMaterial;
  private readonly normalMaterial = new MeshNormalMaterial({ side: DoubleSide });
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private ratio = 1;
  private stale = true;
  private trailLive = false;

  constructor(
    readonly overlayCanvas: HTMLCanvasElement,
    samples: number,
    palette: Palette = PALETTE_GRAPHITE,
  ) {
    this.metal = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
    this.normals = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
    this.lines = new WebGLRenderTarget(1, 1, { magFilter: LinearFilter, minFilter: LinearFilter });
    const baked = () =>
      new WebGLRenderTarget(1, 1, { colorSpace: SRGBColorSpace, depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter });
    this.rendered = baked();
    this.drawn = baked();
    const trail = () => new WebGLRenderTarget(1, 1, { depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter });
    this.trailA = trail();
    this.trailB = trail();
    // plain RGBA8: the bake reads only the sheet's alpha, and an sRGB texture made Chrome copy the canvas through the
    // processor, 24 ms of GPU time per upload on the UHD 620 against under 1 ms for this one
    this.overlay = new CanvasTexture(overlayCanvas);
    const quadMaterial = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
      new ShaderMaterial({
        vertexShader: QUAD_VERTEX,
        fragmentShader,
        uniforms,
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    this.linesMaterial = quadMaterial(LINES_FRAGMENT, {
      tNormal: { value: this.normals.texture },
      tDepth: { value: this.normals.depthTexture },
      texel: { value: new Vector2(1, 1) },
      near: { value: 0.1 },
      far: { value: 100 },
      width: { value: 1 },
    });
    const color = (hex: number) => new Color(hex);
    this.bake = quadMaterial(BAKE_FRAGMENT, {
      tMetal: { value: this.metal.texture },
      tLines: { value: this.lines.texture },
      tOverlay: { value: this.overlay },
      resolution: { value: new Vector2(1, 1) },
      ratio: { value: 1 },
      layer: { value: 0 },
      exposure: { value: 1 },
      stageTop: { value: color(palette.stageTop) },
      stageBottom: { value: color(palette.stageBottom) },
      glowColor: { value: color(palette.glow) },
      glowStrength: { value: palette.glowStrength },
      paperMix: { value: 1 },
      paper: { value: color(palette.paper) },
      paperEdge: { value: color(palette.paperEdge) },
      gridColor: { value: color(palette.grid) },
      lineColor: { value: color(palette.line) },
      creaseColor: { value: color(palette.crease) },
    });
    this.trailMaterial = quadMaterial(TRAIL_FRAGMENT, {
      tPrev: { value: this.trailB.texture },
      resolution: { value: new Vector2(1, 1) },
      from: { value: new Vector2(-1e4, -1e4) },
      to: { value: new Vector2(-1e4, -1e4) },
      radius: { value: 0 },
      fade: { value: 0 },
    });
    this.composite = quadMaterial(PRESENT_FRAGMENT, {
      tRendered: { value: this.rendered.texture },
      tDrawn: { value: this.drawn.texture },
      tDepth: { value: this.normals.depthTexture },
      tTrail: { value: this.trailA.texture },
      trail: { value: 0 },
      screen: { value: this.screen },
      ratio: { value: 1 },
      mode: { value: 0 },
      lens: { value: new Vector2(-1000, -1000) },
      radius: { value: 0 },
      invert: { value: 0 },
      spin: { value: 0 },
      keyDir: { value: new Vector2(-0.55, 0.83) },
      scan: { value: -4 },
      band: { value: 0.08 },
      scanPoint: { value: new Vector2() },
      scanDir: { value: new Vector2(1, 0) },
      scanScale: { value: 100 },
      inverseProjection: { value: new Matrix4() },
      cameraWorld: { value: new Matrix4() },
      accent: { value: color(palette.accent) },
      lineColor: { value: color(palette.line) },
      paperMix: { value: 1 },
      reticle: { value: 1 },
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.composite);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  setPalette(palette: Palette): void {
    const u = this.bake.uniforms;
    u['stageTop'].value.set(palette.stageTop);
    u['stageBottom'].value.set(palette.stageBottom);
    u['glowColor'].value.set(palette.glow);
    u['glowStrength'].value = palette.glowStrength;
    u['paper'].value.set(palette.paper);
    u['paperEdge'].value.set(palette.paperEdge);
    u['gridColor'].value.set(palette.grid);
    u['lineColor'].value.set(palette.line);
    u['creaseColor'].value.set(palette.crease);
    this.composite.uniforms['accent'].value.set(palette.accent);
    this.composite.uniforms['lineColor'].value.set(palette.line);
    this.stale = true;
  }

  /** 1 shows the drawing on its paper; 0 leaves only the stage, for the point cloud. */
  setPaperMix(mix: number): void {
    if (this.bake.uniforms['paperMix'].value === mix) return;
    this.bake.uniforms['paperMix'].value = mix;
    this.composite.uniforms['paperMix'].value = mix;
    this.stale = true;
  }

  /** The overlay canvas was redrawn. */
  overlayChanged(): void {
    this.overlay.needsUpdate = true;
    this.stale = true;
  }

  setSize(width: number, height: number, ratio: number): void {
    this.ratio = ratio;
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    for (const t of [this.metal, this.normals, this.lines, this.rendered, this.drawn]) t.setSize(w, h);
    const tw = Math.max(1, Math.round(w / 4));
    const th = Math.max(1, Math.round(h / 4));
    this.trailA.setSize(tw, th);
    this.trailB.setSize(tw, th);
    this.trailMaterial.uniforms['resolution'].value.set(tw, th);
    this.trailLive = false;
    // WebGL2 textures have immutable storage: a canvas that changed size needs a new texture, or the old picture
    // stays in the part the new one does not cover
    this.overlay.dispose();
    this.linesMaterial.uniforms['texel'].value.set(1 / w, 1 / h);
    this.linesMaterial.uniforms['width'].value = Math.max(1, ratio * 0.9);
    this.bake.uniforms['resolution'].value.set(w, h);
    this.bake.uniforms['ratio'].value = ratio;
    this.screen.set(w, h);
    this.composite.uniforms['ratio'].value = ratio;
    this.stale = true;
  }

  /**
   * The canvas the composite draws to, when the layers are drawn at another pixel ratio than the canvas: the lens
   * geometry stays in the canvas's device pixels and every layer is sampled through it. Call after `setSize`.
   */
  setScreen(width: number, height: number, ratio: number): void {
    this.screen.set(Math.round(width * ratio), Math.round(height * ratio));
    this.composite.uniforms['ratio'].value = ratio;
  }

  /** Redraws the three layers; call after the camera or a part moved. */
  layers(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, drawing = true, hidden: Object3D[] = []): void {
    const background = scene.background;
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.metal);
    renderer.clear();
    renderer.render(scene, camera);
    if (drawing) {
      const override = scene.overrideMaterial;
      scene.overrideMaterial = this.normalMaterial;
      hidden.forEach((o) => (o.visible = false));
      renderer.setRenderTarget(this.normals);
      renderer.clear();
      renderer.render(scene, camera);
      hidden.forEach((o) => (o.visible = true));
      scene.overrideMaterial = override;
      this.linesMaterial.uniforms['near'].value = camera.near;
      this.linesMaterial.uniforms['far'].value = camera.far;
      this.pass(renderer, this.linesMaterial, this.lines);
    }
    scene.background = background;
    renderer.setRenderTarget(null);
    const u = this.composite.uniforms;
    (u['inverseProjection'].value as Matrix4).copy(camera.projectionMatrixInverse);
    (u['cameraWorld'].value as Matrix4).copy(camera.matrixWorld);
    this.stale = true;
    // the old wake belongs to the old picture
    this.trailLive = false;
  }

  /**
   * Compiles every program the passes use ahead of the first frame, each for the target it draws into, so no reveal
   * and no switch of mode stalls on a shader link. Given the scene, also its own programs for the metal pass and the
   * normals override. All compiles start at once: with KHR_parallel_shader_compile the driver links them side by side
   * off the main thread.
   */
  async warm(
    renderer: WebGLRenderer,
    gone: () => boolean = () => false,
    scene?: Scene,
    camera?: Camera,
    hidden: Object3D[] = [],
  ): Promise<void> {
    if (gone()) return;
    const background = scene?.background ?? null;
    if (scene) scene.background = null;
    const jobs: Promise<unknown>[] = [];
    if (scene && camera) {
      jobs.push(compileFor(renderer, scene, camera, this.metal));
      jobs.push(compileFor(renderer, scene, camera, this.normals, this.normalMaterial, hidden));
    }
    if (scene) scene.background = background;
    const quad = (m: ShaderMaterial, target: WebGLRenderTarget | null) => {
      this.quad.material = m;
      jobs.push(compileFor(renderer, this.quadScene, this.quadCamera, target));
    };
    quad(this.linesMaterial, this.lines);
    quad(this.bake, this.rendered);
    quad(this.trailMaterial, this.trailA);
    quad(this.composite, null);
    await Promise.all(jobs);
    await whenLinked(renderer, gone);
  }

  /** One pass on its own, for profiling. */
  profile(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, which: 'metal' | 'normals' | 'lines' | 'bake'): void {
    renderer.setClearColor(0x000000, 0);
    if (which === 'metal') {
      renderer.setRenderTarget(this.metal);
      renderer.clear();
      renderer.render(scene, camera);
    } else if (which === 'normals') {
      const override = scene.overrideMaterial;
      scene.overrideMaterial = this.normalMaterial;
      renderer.setRenderTarget(this.normals);
      renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = override;
    } else if (which === 'lines') {
      this.pass(renderer, this.linesMaterial, this.lines);
    } else {
      this.bakeNow(renderer);
    }
    renderer.setRenderTarget(null);
  }

  /** Puts the scan plane at `x` on the engine axis; the screen-space line off the model follows the camera. */
  setScan(x: number, camera: PerspectiveCamera, width: number, height: number): void {
    const u = this.composite.uniforms;
    u['scan'].value = x;
    const a = SCAN_A.set(x, 0, 0).project(camera);
    const b = SCAN_B.set(x + 1, 0, 0).project(camera);
    const ax = ((a.x + 1) / 2) * width * this.ratio;
    const ay = ((a.y + 1) / 2) * height * this.ratio;
    const dx = ((b.x + 1) / 2) * width * this.ratio - ax;
    const dy = ((b.y + 1) / 2) * height * this.ratio - ay;
    const len = Math.hypot(dx, dy) || 1;
    u['scanPoint'].value.set(ax, ay);
    u['scanScale'].value = Math.max(1, len);
    u['scanDir'].value.set(dx / len, dy / len);
  }

  /**
   * Paints the lens wake from the previous to the current lens centre (device pixels, origin bottom left) and fades
   * what was there by `fade`. Returns whether any wake is still visible.
   */
  paintTrail(renderer: WebGLRenderer, from: Vector2, to: Vector2, radius: number, fade: number, strength: number): boolean {
    const u = this.trailMaterial.uniforms;
    if (!this.trailLive) fade = 0;
    u['tPrev'].value = this.trailB.texture;
    // the lens is in the canvas's device pixels, the trail is a quarter of the layers' size
    const k = this.trailA.width / this.screen.x;
    u['from'].value.set(from.x * k, from.y * k);
    u['to'].value.set(to.x * k, to.y * k);
    u['radius'].value = radius * k * 0.82;
    u['fade'].value = fade;
    this.pass(renderer, this.trailMaterial, this.trailA);
    [this.trailA, this.trailB] = [this.trailB, this.trailA];
    this.composite.uniforms['tTrail'].value = this.trailB.texture;
    this.composite.uniforms['trail'].value = strength;
    this.trailLive = true;
    return radius > 0.5 || fade > 0.02;
  }

  clearTrail(): void {
    this.composite.uniforms['trail'].value = 0;
    this.trailLive = false;
  }

  /** The reveal, drawn to the screen; bakes first if the layers or the palette changed since. */
  present(renderer: WebGLRenderer): void {
    if (this.stale) this.bakeNow(renderer);
    renderer.setRenderTarget(null);
    this.quad.material = this.composite;
    renderer.render(this.quadScene, this.quadCamera);
  }

  dispose(): void {
    for (const t of [this.metal, this.lines, this.rendered, this.drawn, this.trailA, this.trailB]) t.dispose();
    this.normals.depthTexture?.dispose();
    this.normals.dispose();
    this.overlay.dispose();
    for (const m of [this.composite, this.bake, this.trailMaterial, this.linesMaterial, this.normalMaterial]) m.dispose();
    this.quad.geometry.dispose();
  }

  private bakeNow(renderer: WebGLRenderer): void {
    this.bake.uniforms['exposure'].value = renderer.toneMappingExposure;
    this.bake.uniforms['layer'].value = 0;
    this.pass(renderer, this.bake, this.rendered);
    this.bake.uniforms['layer'].value = 1;
    this.pass(renderer, this.bake, this.drawn);
    this.stale = false;
  }

  private pass(renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.quadScene, this.quadCamera);
    this.quad.material = this.composite;
  }
}

const SCAN_A = new Vector3();
const SCAN_B = new Vector3();

export const REVEAL_CODE: Record<RevealMode, number> = { metal: 0, drawing: 1, lens: 2, scan: 3 };
