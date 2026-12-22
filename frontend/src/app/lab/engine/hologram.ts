import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { ModelPart } from '../../explorer/turbofan-model';

const VERTEX = /* glsl */ `
attribute vec3 scatter;
attribute float seed;
uniform float progress;
uniform float scan;
uniform float time;
uniform float size;
uniform float ratio;
varying float vAlpha;
varying float vHot;
// smooth, cheap swirl: no texture lookups, a few sines per point
vec3 drift(vec3 p, float t) {
  return vec3(sin(p.y * 1.7 + t * 0.9 + seed * 6.0), sin(p.z * 1.3 + t * 0.7), cos(p.x * 1.1 + t * 0.8 + seed * 4.0));
}
void main() {
  // the model is built like its geometry: every point starts on the side profile and is revolved into place,
  // front modules first; both halves sweep down from the top and meet underneath
  float station = clamp((position.x + 2.7) / 5.8, 0.0, 1.0);
  float t = clamp(progress * 1.5 - station * 0.38 - seed * 0.12, 0.0, 1.0);
  float e = t * t * (3.0 - 2.0 * t);
  float angle = scatter.z * e;
  vec3 p = vec3(position.x, scatter.y * cos(angle), scatter.y * sin(angle));
  p += drift(position, time) * (1.0 - e) * 0.025;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  // behind the scan plane the metal takes over and the points go out
  float behind = smoothstep(scan - 0.05, scan + 0.25, position.x);
  float sweeping = e * (1.0 - e) * 4.0;
  vHot = max(exp(-pow((position.x - scan) / 0.12, 2.0)) * e, sweeping * 0.55);
  vAlpha = mix(0.08, 0.85, e) * behind;
  gl_PointSize = size * ratio * (9.0 / -view.z) * (1.0 + vHot * 0.6);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform vec3 hot;
varying float vAlpha;
varying float vHot;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float soft = 1.0 - smoothstep(0.05, 0.25, d);
  gl_FragColor = vec4(mix(color, hot, clamp(vHot, 0.0, 1.0)) * soft, vAlpha * soft);
}`;

/**
 * The model as a cloud of points sampled from its own surfaces. Each point starts on a loose shell around the model and
 * flies to its place; a scan plane then hands the surface to the metal rendering. One draw call, all motion in the
 * vertex shader, so the processor only updates three numbers per frame.
 */
export class Hologram {
  readonly points: Points;
  readonly material: ShaderMaterial;

  constructor(parts: Map<string, ModelPart>, count = 60000, color = 0x7fd0ff) {
    const meshes: { mesh: Mesh; matrices: Matrix4[]; area: number }[] = [];
    parts.forEach(({ group }) => {
      group.updateMatrixWorld(true);
      group.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const matrices =
          node instanceof InstancedMesh
            ? Array.from({ length: node.count }, (_, i) => {
                const m = new Matrix4();
                node.getMatrixAt(i, m);
                return node.matrixWorld.clone().multiply(m);
              })
            : [node.matrixWorld.clone()];
        meshes.push({ mesh: node, matrices, area: surfaceArea(node.geometry) * matrices.length });
      });
    });
    const total = meshes.reduce((sum, m) => sum + m.area, 0);
    const positions = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const v = new Vector3();
    let n = 0;
    for (const { mesh, matrices, area } of meshes) {
      const share = Math.round((area / total) * count);
      if (!share) continue;
      const sampler = new MeshSurfaceSampler(mesh).build();
      for (let i = 0; i < share && n < count; i++, n++) {
        sampler.sample(v);
        v.applyMatrix4(matrices[i % matrices.length]);
        positions.set([v.x, v.y, v.z], n * 3);
        // polar form around the engine axis: (unused, radius, angle from the top)
        scatter.set([0, Math.hypot(v.y, v.z), Math.atan2(v.z, v.y)], n * 3);
        seeds[n] = Math.random();
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions.subarray(0, n * 3), 3));
    geometry.setAttribute('scatter', new BufferAttribute(scatter.subarray(0, n * 3), 3));
    geometry.setAttribute('seed', new BufferAttribute(seeds.subarray(0, n), 1));
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        progress: { value: 0 },
        scan: { value: -4 },
        time: { value: 0 },
        size: { value: 2.4 },
        ratio: { value: 1 },
        color: { value: new Color(color) },
        hot: { value: new Color(0xffffff) },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(geometry, this.material);
    this.points.frustumCulled = false;
  }

  get count(): number {
    return this.points.geometry.getAttribute('position').count;
  }

  set(progress: number, scan: number, time: number, ratio: number): void {
    const u = this.material.uniforms;
    u['progress'].value = progress;
    u['scan'].value = scan;
    u['time'].value = time;
    u['ratio'].value = ratio;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}

function surfaceArea(geometry: BufferGeometry): number {
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  let sum = 0;
  const tri = (i: number, j: number, k: number) => {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, j);
    c.fromBufferAttribute(pos, k);
    sum += b.sub(a).cross(c.sub(a)).length() / 2;
  };
  if (index) for (let i = 0; i < index.count; i += 3) tri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  else for (let i = 0; i < pos.count; i += 3) tri(i, i + 1, i + 2);
  return sum;
}
