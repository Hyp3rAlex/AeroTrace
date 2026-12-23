import {
  AgXToneMapping,
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  OrthographicCamera,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

/**
 * Light and atmosphere of the stage, for one art direction. Everything is generated in code; no image is loaded.
 * `accent` tints the long strip light that draws the cerulean edge on titanium.
 */
export interface LookOptions {
  wall: number;
  accent: number;
  accentStrength: number;
  exposure: number;
  environment: number;
}
export const LOOK_DEFAULT: LookOptions = { wall: 0x262d33, accent: 0x6cc4ff, accentStrength: 9, exposure: 1.05, environment: 1 };

/** [x, y, z, width, height, depth, brightness, tinted] */
const SOFTBOXES: [number, number, number, number, number, number, number, boolean][] = [
  [0, 9, 1.5, 15, 0.25, 2.6, 14, false], // overhead strip: the long highlight along the casing
  [-9, 2.5, 5, 0.25, 8, 2, 11, false], // key from the front left
  [9, 1.5, 4, 0.25, 6, 1.2, 1, true], // cerulean edge from the right
  [1, 1.5, -10, 14, 1.6, 0.25, 6, false], // back light for the silhouette
  [2, -7, 3, 10, 0.25, 3, 1.2, false], // a little bounce from the floor
];

export class Look {
  readonly root = new Group();
  private readonly environment: Texture;
  private readonly lights: DirectionalLight[];

  constructor(renderer: WebGLRenderer, scene: Scene, options: LookOptions = LOOK_DEFAULT) {
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = options.exposure;

    const room = new Scene();
    room.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: options.wall, side: BackSide })));
    for (const [x, y, z, w, h, d, b, tinted] of SOFTBOXES) {
      const color = new Color(tinted ? options.accent : 0xffffff).multiplyScalar(tinted ? options.accentStrength : b);
      const box = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color }));
      box.position.set(x, y, z);
      room.add(box);
    }
    const pmrem = new PMREMGenerator(renderer);
    this.environment = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
    room.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as MeshBasicMaterial).dispose();
      }
    });
    scene.environment = this.environment;
    scene.environmentIntensity = options.environment;

    const key = new DirectionalLight(0xffffff, 1.6);
    key.position.set(-5, 8, 7);
    const rim = new DirectionalLight(options.accent, 1.1);
    rim.position.set(6, 1.5, -6);
    this.lights = [key, rim];
    this.root.add(key, rim);
    scene.add(this.root);
  }

  dispose(): void {
    this.environment.dispose();
    this.lights.forEach((l) => l.dispose());
    this.root.removeFromParent();
  }
}

/**
 * A soft contact shadow under the model, after the technique of the three.js contact-shadow example: the model's depth
 * is drawn from below into a small texture and blurred. It costs one small render and four blur passes, and it is
 * redrawn only while parts move, instead of a shadow map that is redrawn every frame.
 */
export class ContactShadow {
  readonly plane: Mesh;
  private readonly target: WebGLRenderTarget;
  private readonly blurTarget: WebGLRenderTarget;
  private readonly camera: OrthographicCamera;
  private readonly depth: MeshDepthMaterial;
  private readonly blurH = new ShaderMaterial(HorizontalBlurShader);
  private readonly blurV = new ShaderMaterial(VerticalBlurShader);
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(
    private readonly width = 9,
    private readonly depthRange = 12,
    floor = -2.35,
    darkness = 1.4,
    private readonly blur = 3.2,
    size = 384,
  ) {
    this.target = new WebGLRenderTarget(size, size);
    this.blurTarget = new WebGLRenderTarget(size, size);
    this.target.texture.generateMipmaps = this.blurTarget.texture.generateMipmaps = false;
    this.plane = new Mesh(
      new PlaneGeometry(width, depthRange).rotateX(Math.PI / 2),
      new MeshBasicMaterial({ map: this.target.texture, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.plane.position.y = floor;
    this.plane.scale.y = -1; // the texture is drawn looking up
    this.plane.renderOrder = -1;
    this.camera = new OrthographicCamera(-width / 2, width / 2, depthRange / 2, -depthRange / 2, 0, 4.2);
    this.camera.position.y = floor;
    this.camera.rotation.x = Math.PI / 2;
    this.depth = new MeshDepthMaterial();
    this.depth.userData['darkness'] = { value: darkness };
    this.depth.onBeforeCompile = (shader) => {
      shader.uniforms['darkness'] = this.depth.userData['darkness'];
      shader.fragmentShader =
        'uniform float darkness;\n' +
        shader.fragmentShader.replace(
          'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
          'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
        );
    };
    this.depth.depthTest = this.depth.depthWrite = false;
    this.quad = new Mesh(new PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.quadCamera.position.z = 0.5;
  }

  /** Redraws the shadow of everything in `scene` except the plane itself. */
  update(renderer: WebGLRenderer, scene: Scene): void {
    const background = scene.background;
    const override = scene.overrideMaterial;
    const clear = renderer.getClearAlpha();
    const target = renderer.getRenderTarget();
    this.plane.visible = false;
    scene.background = null;
    scene.overrideMaterial = this.depth;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, this.camera);
    scene.overrideMaterial = override;
    scene.background = background;
    this.pass(renderer, this.blur);
    this.pass(renderer, this.blur * 0.4);
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(clear);
    this.plane.visible = true;
  }

  dispose(): void {
    this.target.dispose();
    this.blurTarget.dispose();
    this.blurH.dispose();
    this.blurV.dispose();
    this.depth.dispose();
    this.plane.geometry.dispose();
    (this.plane.material as MeshBasicMaterial).dispose();
    this.quad.geometry.dispose();
  }

  private pass(renderer: WebGLRenderer, amount: number): void {
    const camera = this.quadCamera;
    this.quad.material = this.blurH;
    this.blurH.uniforms['tDiffuse'].value = this.target.texture;
    this.blurH.uniforms['h'].value = amount / 256;
    renderer.setRenderTarget(this.blurTarget);
    renderer.render(this.quadScene, camera);
    this.quad.material = this.blurV;
    this.blurV.uniforms['tDiffuse'].value = this.blurTarget.texture;
    this.blurV.uniforms['v'].value = amount / 256;
    renderer.setRenderTarget(this.target);
    renderer.render(this.quadScene, camera);
  }
}
