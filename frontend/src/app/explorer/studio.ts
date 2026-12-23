import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PCFSoftShadowMap,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  WebGLRenderer,
} from 'three';

/** Softboxes as [x, y, z, width, height, depth, brightness]. Long strips give metal its clean highlights. */
const SOFTBOXES = [
  [0, 9, 1, 14, 0.2, 2.2, 15],
  [-8, 3, 6, 0.2, 7, 1.6, 13],
  [8, 2, 5, 0.2, 6, 1, 8],
  [0, 2, -9, 12, 1.2, 0.2, 7],
  [2, -7, 3, 10, 0.2, 3, 1.6],
] as const;

export interface Studio {
  /** the shadow catcher, which the line drawing leaves out */
  readonly floor: Object3D;
  /** Cheaper drawing for computers without a fast graphics processor. */
  simplify(): void;
  dispose(): void;
}

/** Lights the scene like a photo studio. Everything is generated here, no image files are loaded. */
export function buildStudio(renderer: WebGLRenderer, scene: Scene): Studio {
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // only moved parts change the shadow
  renderer.shadowMap.needsUpdate = true;

  const room = new Scene();
  const wall = new Mesh(new SphereGeometry(16, 24, 16), new MeshBasicMaterial({ color: 0x3a434a, side: BackSide }));
  room.add(wall);
  for (const [x, y, z, w, h, d, brightness] of SOFTBOXES) {
    const box = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(0xffffff).multiplyScalar(brightness) }));
    box.position.set(x, y, z);
    room.add(box);
  }
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;

  const key = new DirectionalLight(0xffffff, 2.1);
  key.position.set(-4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 24 });
  const rim = new DirectionalLight(0x9bb9ff, 1.4);
  rim.position.set(5, 2, -6);

  const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.38 }));
  floor.position.y = -2.5;
  floor.receiveShadow = true;
  scene.add(key, rim, floor);

  return {
    floor,
    simplify: () => {
      renderer.setPixelRatio(1);
      key.castShadow = false;
      floor.visible = false;
    },
    dispose: () => {
      environment.dispose();
      key.dispose();
      rim.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
    },
  };
}

/** True when the browser draws WebGL on the processor instead of a graphics card. */
export function isSoftwareRenderer(renderer: WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return !!info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}
