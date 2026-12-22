import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { addRim } from './selection';

/**
 * Original, stylised turbofan-like display assembly. It is not based on a real engine and has no engineering meaning.
 * The engine axis is X and points aft. Every part is a group whose name equals `asset_component.mesh_key`.
 */
export interface ModelPart {
  group: Group;
  materials: MeshStandardMaterial[];
  /** original look of each material, to return to from the status view */
  finishes: { color: number; roughness: number; metalness: number }[];
  anchor: Vector3;
  explode: Vector3;
}

interface Finish {
  color: number;
  roughness: number;
  metalness?: number;
}
const FINISH = {
  titanium: { color: 0xb9c0c4, roughness: 0.3 },
  steel: { color: 0x8f989e, roughness: 0.36 },
  dark: { color: 0x2d353b, roughness: 0.42, metalness: 0.8 },
  blade: { color: 0xcdd4d8, roughness: 0.22 },
  bronze: { color: 0xa8835f, roughness: 0.34 },
  casing: { color: 0x9aa7b0, roughness: 0.4 },
  nozzle: { color: 0x7c736d, roughness: 0.38 },
} satisfies Record<string, Finish>;

function material(finish: Finish): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    color: new Color(finish.color),
    roughness: finish.roughness,
    metalness: finish.metalness ?? 1,
    side: DoubleSide,
  });
  addRim(m);
  return m;
}

/** Revolves an (x, radius) profile around the engine axis. */
function revolve(profile: [number, number][], arc = Math.PI * 2, start = 0, segments = 96): BufferGeometry {
  const geometry = new LatheGeometry(
    profile.map(([x, r]) => new Vector2(r, x)),
    segments,
    start,
    arc,
  );
  return geometry.rotateZ(-Math.PI / 2);
}

/** Lofts a thin cambered section from hub to tip. `twist` is in radians; `spans` and `half` set the mesh density. */
function blade(
  hub: number,
  tip: number,
  chord: [number, number],
  twist: [number, number],
  sweep: number,
  thickness = 0.07,
  spans = 14,
  half = 9,
): BufferGeometry {
  const ring = half * 2;
  const positions: number[] = [];
  const index: number[] = [];
  for (let s = 0; s <= spans; s++) {
    const t = s / spans;
    const r = hub + (tip - hub) * t;
    const c = chord[0] + (chord[1] - chord[0]) * t;
    const a = twist[0] + (twist[1] - twist[0]) * t;
    const lean = sweep * Math.sin(t * Math.PI * 0.5) * t;
    for (let i = 0; i < ring; i++) {
      const upper = i < half;
      const u = upper ? i / half : 1 - (i - half) / half;
      const camber = 0.09 * Math.sin(Math.PI * u);
      const y = c * (camber + (upper ? 1 : -1) * thickness * Math.sqrt(u) * (1 - u) * (1.6 - t * 0.7));
      const x = c * (u - 0.5);
      positions.push(x * Math.cos(a) - y * Math.sin(a) + lean, r, x * Math.sin(a) + y * Math.cos(a));
    }
  }
  for (let s = 0; s < spans; s++) {
    for (let i = 0; i < ring; i++) {
      const a = s * ring + i;
      const b = s * ring + ((i + 1) % ring);
      index.push(a, b, a + ring, b, b + ring, a + ring);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Repeats a geometry around the engine axis with a single draw call. */
function around(
  geometry: BufferGeometry,
  mat: MeshStandardMaterial,
  count: number,
  x = 0,
  place?: (o: Object3D) => void,
  arc = Math.PI * 2,
  start = 0,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, mat, count);
  const spin = new Matrix4();
  const local = new Object3D();
  place?.(local);
  local.updateMatrix();
  for (let i = 0; i < count; i++) {
    spin.makeRotationX(start + (i / count) * arc).setPosition(x, 0, 0);
    mesh.setMatrixAt(i, spin.clone().multiply(local.matrix));
  }
  mesh.computeBoundingSphere();
  return mesh;
}

function bolts(mat: MeshStandardMaterial, count: number, x: number, radius: number, arc?: number, start?: number): InstancedMesh {
  const bolt = new CylinderGeometry(0.028, 0.028, 0.09, 6).rotateZ(Math.PI / 2);
  return around(bolt, mat, count, x, (o) => o.position.set(0, radius, 0), arc, start);
}

export function buildTurbofan(): Map<string, ModelPart> {
  const parts = new Map<string, ModelPart>();
  const add = (
    key: string,
    anchor: [number, number, number],
    explodeX: number,
    materials: MeshStandardMaterial[],
    meshes: Mesh[],
    lift = 0,
  ) => {
    const group = new Group();
    group.name = key;
    meshes.forEach((mesh) => {
      mesh.name = key;
      group.add(mesh);
    });
    const finishes = materials.map((m) => ({ color: m.color.getHex(), roughness: m.roughness, metalness: m.metalness }));
    parts.set(key, { group, materials, finishes, anchor: new Vector3(...anchor), explode: new Vector3(explodeX, lift, 0) });
  };

  // Spinner
  {
    const body = material(FINISH.dark);
    const trim = material(FINISH.blade);
    const profile: [number, number][] = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return [-2.62 + t * 0.78, 0.44 * Math.pow(t, 0.62)];
    });
    add(
      'spinner',
      [-2.25, 0.34, 0],
      -2.1,
      [body, trim],
      [
        new Mesh(revolve(profile), body),
        new Mesh(
          revolve([
            [-1.84, 0.44],
            [-1.8, 0.455],
            [-1.76, 0.44],
          ]),
          trim,
        ),
      ],
    );
  }
  // Fan rotor
  {
    const mat = material(FINISH.blade);
    const hub = material(FINISH.steel);
    add(
      'fan-rotor',
      [-1.5, 1.2, 0],
      -1.25,
      [mat, hub],
      [
        new Mesh(
          revolve([
            [-1.76, 0.05],
            [-1.76, 0.44],
            [-1.3, 0.5],
            [-1.25, 0.46],
            [-1.25, 0.05],
          ]),
          hub,
        ),
        around(blade(0.44, 1.69, [0.4, 0.62], [0.45, 1.08], 0.1), mat, 22, -1.52),
      ],
    );
  }
  // Fan case, open towards the viewer so the rotor stays visible
  {
    const shell = material(FINISH.casing);
    const inner = material(FINISH.dark);
    const bolt = material(FINISH.steel);
    const arc = Math.PI * 1.42;
    const start = Math.PI * 0.79;
    add(
      'fan-case',
      [-1.1, 1.93, 0],
      -1.25,
      [shell, inner, bolt],
      [
        new Mesh(
          revolve(
            [
              [-2.2, 1.8],
              [-2.27, 1.86],
              [-2.2, 1.94],
              [-1.9, 1.95],
              [-1.9, 2.02],
              [-1.84, 2.02],
              [-1.84, 1.93],
              [-0.92, 1.9],
              [-0.92, 2.03],
              [-0.84, 2.03],
              [-0.84, 1.78],
            ],
            arc,
            start,
          ),
          shell,
        ),
        new Mesh(
          revolve(
            [
              [-2.2, 1.8],
              [-1.9, 1.745],
              [-1.1, 1.745],
              [-0.84, 1.78],
            ],
            arc,
            start,
          ),
          inner,
        ),
        // a lathe starts at +Z, `around` starts at +Y, hence the quarter turn
        bolts(bolt, 26, -0.88, 1.97, arc, start + Math.PI / 2 + arc / 52),
      ],
      1.25,
    );
  }
  // Compressor drum
  {
    const drum = material(FINISH.steel);
    const mat = material(FINISH.titanium);
    const rows = [0, 1, 2, 3, 4, 5].map((i) => {
      const hub = 0.5 + i * 0.028;
      const tip = 0.98 - i * 0.055;
      return around(blade(hub, tip, [0.15, 0.14], [0.6, 0.95], 0.01, 0.09, 5, 5), mat, 34 + i * 5, -0.86 + i * 0.2);
    });
    add(
      'compressor-drum',
      [-0.45, 0.9, 0],
      -0.35,
      [drum, mat],
      [
        new Mesh(
          revolve([
            [-1.08, 0.12],
            [-1.08, 0.5],
            [-1.02, 0.52],
            [0.2, 0.67],
            [0.26, 0.62],
            [0.26, 0.12],
          ]),
          drum,
        ),
        ...rows,
      ],
    );
  }
  // Combustor casing
  {
    const shell = material(FINISH.casing);
    const pipe = material(FINISH.bronze);
    const bolt = material(FINISH.dark);
    const port = new CylinderGeometry(0.055, 0.07, 0.2, 18);
    add(
      'combustor-casing',
      [0.7, 0.95, 0],
      0.55,
      [shell, pipe, bolt],
      [
        new Mesh(
          revolve([
            [0.3, 0.6],
            [0.3, 0.92],
            [0.38, 0.92],
            [0.38, 0.8],
            [0.52, 0.86],
            [0.92, 0.86],
            [1.06, 0.78],
            [1.06, 0.9],
            [1.14, 0.9],
            [1.14, 0.58],
          ]),
          shell,
        ),
        new Mesh(new TorusGeometry(0.98, 0.026, 14, 96).rotateY(Math.PI / 2).translate(0.72, 0, 0), pipe),
        around(port, pipe, 14, 0.72, (o) => o.position.set(0, 0.92, 0)),
        bolts(bolt, 28, 0.34, 0.87),
        bolts(bolt, 28, 1.1, 0.85),
      ],
    );
  }
  // Turbine rotor
  {
    const disc = material(FINISH.steel);
    const mat = material(FINISH.bronze);
    const discProfile = (x: number, r: number): [number, number][] => [
      [x - 0.09, 0.12],
      [x - 0.04, 0.3],
      [x - 0.08, r],
      [x + 0.08, r],
      [x + 0.04, 0.3],
      [x + 0.09, 0.12],
    ];
    add(
      'turbine-rotor',
      [1.45, 0.9, 0],
      1.45,
      [disc, mat],
      [
        new Mesh(revolve(discProfile(1.32, 0.56)), disc),
        new Mesh(revolve(discProfile(1.62, 0.56)), disc),
        around(blade(0.55, 0.92, [0.19, 0.17], [-0.5, -0.95], 0.01, 0.12, 5, 5), mat, 44, 1.32),
        around(blade(0.55, 1.0, [0.2, 0.18], [-0.5, -0.95], 0.01, 0.12, 5, 5), mat, 40, 1.62),
      ],
    );
  }
  // Exhaust nozzle
  {
    const shell = material(FINISH.nozzle);
    const plug = material(FINISH.dark);
    add(
      'exhaust-nozzle',
      [2.35, 0.9, 0],
      2.35,
      [shell, plug],
      [
        new Mesh(
          revolve([
            [1.82, 1.0],
            [1.82, 1.1],
            [1.89, 1.1],
            [1.89, 1.03],
            [2.2, 1.0],
            [2.85, 0.74],
            [2.84, 0.71],
            [2.2, 0.95],
            [1.82, 1.0],
          ]),
          shell,
        ),
        new Mesh(
          revolve([
            [1.86, 0.0],
            [1.86, 0.5],
            [2.15, 0.48],
            [2.6, 0.3],
            [3.02, 0.02],
          ]),
          plug,
        ),
      ],
    );
  }
  // Main shaft
  {
    const mat = material({ color: 0xdfe5e8, roughness: 0.16 });
    const seat = material(FINISH.steel);
    add(
      'main-shaft',
      [0, 0.14, 0],
      0,
      [mat, seat],
      [
        new Mesh(new CylinderGeometry(0.1, 0.1, 3.7, 48).rotateZ(Math.PI / 2).translate(0.05, 0, 0), mat),
        new Mesh(
          revolve([
            [-0.1, 0.1],
            [-0.1, 0.12],
            [0.1, 0.12],
            [0.1, 0.1],
          ]),
          seat,
        ),
      ],
      -1.5,
    );
  }
  return parts;
}

/** Frees GPU memory of all parts. */
export function disposeParts(parts: Map<string, ModelPart>): void {
  parts.forEach(({ group, materials }) => {
    group.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose();
      if (node instanceof InstancedMesh) node.dispose();
    });
    materials.forEach((m) => m.dispose());
  });
}
