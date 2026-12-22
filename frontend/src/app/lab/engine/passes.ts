import {
  CanvasTexture,
  Color,
  DepthTexture,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshNormalMaterial,
  NoBlending,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';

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

const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D tMetal;
uniform sampler2D tLines;
uniform sampler2D tDepth;
uniform sampler2D tOverlay;
uniform vec2 resolution;
uniform float ratio;
uniform int mode;
uniform vec2 lens;
uniform float radius;
uniform float feather;
uniform float invert;
uniform float scan;
uniform float band;
uniform vec2 scanPoint;
uniform vec2 scanDir;
uniform float scanScale;
uniform mat4 inverseProjection;
uniform mat4 cameraWorld;
uniform vec3 stageTop, stageBottom, glowColor, paper, paperEdge, gridColor, lineColor, creaseColor, accent;
uniform float glowStrength;
uniform float paperMix;
uniform float time;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec3 worldAt(vec2 uv, float depth) {
  vec4 view = inverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return (cameraWorld * vec4(view.xyz / view.w, 1.0)).xyz;
}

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
  c = mix(c, creaseColor, l.g * 0.75);
  c = mix(c, lineColor, l.r);
  vec4 o = texture2D(tOverlay, vUv);
  return mix(c, lineColor, o.a * 0.9);
}

void main() {
  vec2 px = vUv * resolution;
  vec4 m = texture2D(tMetal, vUv);
  vec3 metal = toneMapping(m.rgb);
  vec3 rendered = mix(stage(px), metal, m.a);
  vec4 l = texture2D(tLines, vUv);
  vec3 drawn = mix(stage(px), drawing(px, l), paperMix);

  float reveal = 1.0;
  vec3 front = vec3(0.0);
  if (mode == 1) {
    reveal = 0.0;
  } else if (mode == 2) {
    float d = length(px - lens);
    reveal = 1.0 - smoothstep(radius - feather, radius, d);
    reveal = mix(reveal, 1.0 - reveal, invert);
    // the lens rim: a hairline, and a measuring scale of 72 ticks just outside it
    float rim = exp(-pow((d - radius) / (1.2 * ratio), 2.0));
    float a = atan(px.y - lens.y, px.x - lens.x) / 6.2831853 + 0.5;
    float ticks = step(0.82, fract(a * 72.0)) * step(radius + 3.0 * ratio, d) * step(d, radius + (fract(a * 8.0) < 0.07 ? 13.0 : 8.0) * ratio);
    front = accent * (rim * 0.9 + ticks * 0.6) * step(1.0, radius);
  } else if (mode == 3) {
    float depth = texture2D(tDepth, vUv).x;
    float along;
    if (depth < 1.0) {
      along = worldAt(vUv, depth).x;
    } else {
      // off the model the front is a straight line across the screen, through the scan plane on the engine axis
      along = scan + dot(px - scanPoint, scanDir) / scanScale;
    }
    reveal = 1.0 - smoothstep(scan - band, scan + band, along);
    float contour = exp(-pow((along - scan) / (band * 0.35), 2.0));
    front = accent * contour * (depth < 1.0 ? 1.4 : 0.08 * paperMix);
  }
  vec3 color = mix(drawn, rendered, reveal) + front;
  color += (hash(px + fract(time)) - 0.5) / 255.0;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Three layers drawn only when the camera or the parts change: the physically based rendering, a normal and depth
 * image, and the line drawing made from it. Every frame in between only composites them under a mask, which costs one
 * full-screen pass, so moving the reveal never redraws the model.
 */
export class DrawingPasses {
  readonly metal: WebGLRenderTarget;
  readonly normals: WebGLRenderTarget;
  readonly lines: WebGLRenderTarget;
  readonly overlay: CanvasTexture;
  readonly composite: ShaderMaterial;
  private readonly linesMaterial: ShaderMaterial;
  private readonly normalMaterial = new MeshNormalMaterial({ side: DoubleSide });
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private ratio = 1;

  constructor(
    readonly overlayCanvas: HTMLCanvasElement,
    samples: number,
    palette: Palette = PALETTE_GRAPHITE,
  ) {
    this.metal = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
    this.normals = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
    this.lines = new WebGLRenderTarget(1, 1, { magFilter: LinearFilter, minFilter: LinearFilter });
    this.overlay = new CanvasTexture(overlayCanvas);
    this.overlay.colorSpace = SRGBColorSpace;
    this.linesMaterial = new ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: LINES_FRAGMENT,
      uniforms: {
        tNormal: { value: this.normals.texture },
        tDepth: { value: this.normals.depthTexture },
        texel: { value: new Vector2(1, 1) },
        near: { value: 0.1 },
        far: { value: 100 },
        width: { value: 1 },
      },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    const color = (hex: number) => new Color(hex);
    this.composite = new ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: COMPOSITE_FRAGMENT,
      uniforms: {
        tMetal: { value: this.metal.texture },
        tLines: { value: this.lines.texture },
        tDepth: { value: this.normals.depthTexture },
        tOverlay: { value: this.overlay },
        resolution: { value: new Vector2(1, 1) },
        ratio: { value: 1 },
        mode: { value: 0 },
        lens: { value: new Vector2(-1000, -1000) },
        radius: { value: 0 },
        feather: { value: 2 },
        invert: { value: 0 },
        scan: { value: -4 },
        band: { value: 0.08 },
        scanPoint: { value: new Vector2() },
        scanDir: { value: new Vector2(1, 0) },
        scanScale: { value: 100 },
        inverseProjection: { value: new Matrix4() },
        cameraWorld: { value: new Matrix4() },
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
        accent: { value: color(palette.accent) },
        time: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.composite);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  setPalette(palette: Palette): void {
    const u = this.composite.uniforms;
    u['stageTop'].value.set(palette.stageTop);
    u['stageBottom'].value.set(palette.stageBottom);
    u['glowColor'].value.set(palette.glow);
    u['glowStrength'].value = palette.glowStrength;
    u['paper'].value.set(palette.paper);
    u['paperEdge'].value.set(palette.paperEdge);
    u['gridColor'].value.set(palette.grid);
    u['lineColor'].value.set(palette.line);
    u['creaseColor'].value.set(palette.crease);
    u['accent'].value.set(palette.accent);
  }

  setSize(width: number, height: number, ratio: number): void {
    this.ratio = ratio;
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    this.metal.setSize(w, h);
    this.normals.setSize(w, h);
    this.lines.setSize(w, h);
    this.linesMaterial.uniforms['texel'].value.set(1 / w, 1 / h);
    this.linesMaterial.uniforms['width'].value = Math.max(1, ratio * 0.9);
    this.composite.uniforms['resolution'].value.set(w, h);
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
      this.quad.material = this.linesMaterial;
      renderer.setRenderTarget(this.lines);
      renderer.render(this.quadScene, this.quadCamera);
      this.quad.material = this.composite;
    }
    scene.background = background;
    renderer.setRenderTarget(null);
    const u = this.composite.uniforms;
    (u['inverseProjection'].value as Matrix4).copy(camera.projectionMatrixInverse);
    (u['cameraWorld'].value as Matrix4).copy(camera.matrixWorld);
  }

  /** One pass on its own, for profiling. */
  profile(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, which: 'metal' | 'normals' | 'lines'): void {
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
    } else {
      this.quad.material = this.linesMaterial;
      renderer.setRenderTarget(this.lines);
      renderer.render(this.quadScene, this.quadCamera);
      this.quad.material = this.composite;
    }
    renderer.setRenderTarget(null);
  }

  /** Puts the scan plane at `x` on the engine axis; the screen-space line off the model follows the camera. */
  setScan(x: number, camera: PerspectiveCamera, width: number, height: number): void {
    const u = this.composite.uniforms;
    u['scan'].value = x;
    const a = new Vector3(x, 0, 0).project(camera);
    const b = new Vector3(x + 1, 0, 0).project(camera);
    const toPx = (v: Vector3) => new Vector2(((v.x + 1) / 2) * width * this.ratio, ((v.y + 1) / 2) * height * this.ratio);
    const pa = toPx(a);
    const along = toPx(b).sub(pa);
    u['scanPoint'].value.copy(pa);
    u['scanScale'].value = Math.max(1, along.length());
    u['scanDir'].value.copy(along.normalize());
  }

  /** The composite, drawn to the screen. */
  present(renderer: WebGLRenderer, time: number): void {
    this.composite.uniforms['time'].value = time;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }

  dispose(): void {
    this.metal.dispose();
    this.normals.depthTexture?.dispose();
    this.normals.dispose();
    this.lines.dispose();
    this.overlay.dispose();
    this.composite.dispose();
    this.linesMaterial.dispose();
    this.normalMaterial.dispose();
    this.quad.geometry.dispose();
  }
}

export const REVEAL_CODE: Record<RevealMode, number> = { metal: 0, drawing: 1, lens: 2, scan: 3 };
