import { isDevMode } from '@angular/core';
import {
  NoToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
  WebGLRendererParameters,
  WebGLRenderTarget,
} from 'three';

/**
 * A renderer for the production pages. Outside development it does not read the shader logs back: each read is a
 * synchronous round trip to the GPU process that waits for its queue, and on the Intel UHD 620 the reads took 0.1 to
 * 0.4 s at the first draw of a page even with the programs already linked in parallel.
 */
export function createRenderer(parameters: WebGLRendererParameters): WebGLRenderer {
  const renderer = new WebGLRenderer(parameters);
  renderer.debug.checkShaderErrors = isDevMode();
  return renderer;
}

/** A renderer lent to one view, drawing into `canvas`, which has taken the place of the view's own canvas. */
export interface Lease {
  readonly renderer: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  release(): void;
}

interface Pooled {
  readonly renderer: WebGLRenderer;
  busy: boolean;
}

const pool = new Map<string, Pooled>();
const pooled = new WeakSet<WebGLRenderer>();

/**
 * Lends the one WebGL context kept for views of this kind, so moving between pages does not create and destroy a
 * context each time: on the Intel UHD 620 a new context alone took 0.2 s, and then every program, the environment map
 * and the extensions were set up again, all while the page transition ran. The pooled canvas takes the place of
 * `placeholder` in the page, with its attributes (so the component's scoped styles still apply), and goes back out
 * on release. A second view of the same kind at the same time, as in the labs, gets a context of its own.
 */
export function lendRenderer(kind: string, placeholder: HTMLCanvasElement, parameters: WebGLRendererParameters): Lease {
  let entry = pool.get(kind);
  if (entry?.busy) {
    const renderer = createRenderer({ ...parameters, canvas: placeholder });
    return {
      renderer,
      canvas: placeholder,
      release: () => {
        renderer.dispose();
        renderer.forceContextLoss();
      },
    };
  }
  if (!entry) {
    const renderer = createRenderer({ ...parameters, canvas: document.createElement('canvas') });
    const created: Pooled = { renderer, busy: false };
    entry = created;
    pool.set(kind, created);
    pooled.add(renderer);
    // a lost context is not lent again: the next view makes a new one
    renderer.domElement.addEventListener('webglcontextlost', () => {
      if (pool.get(kind) === created) pool.delete(kind);
    });
  }
  const lent = entry;
  lent.busy = true;
  const { renderer } = lent;
  const canvas = renderer.domElement;
  // the size stays: touching width or height reallocates the drawing buffer, 76 ms on the UHD 620, and the view
  // sizes the canvas itself right after; style is rewritten by setSize the same way
  const kept = new Set(['width', 'height', 'style']);
  for (const attribute of [...canvas.attributes]) if (!kept.has(attribute.name)) canvas.removeAttribute(attribute.name);
  for (const attribute of [...placeholder.attributes]) if (!kept.has(attribute.name)) canvas.setAttribute(attribute.name, attribute.value);
  placeholder.replaceWith(canvas);
  reset(renderer);
  let released = false;
  return {
    renderer,
    canvas,
    release: () => {
      if (released) return;
      released = true;
      renderer.setAnimationLoop(null);
      // out of the page, and out of the detached view, so the view can be collected
      if (canvas.parentNode) canvas.replaceWith(placeholder);
      lent.busy = false;
    },
  };
}

/** The state each view sets for itself goes back to three's defaults, so no view inherits another's. */
function reset(renderer: WebGLRenderer): void {
  renderer.setRenderTarget(null);
  renderer.resetState();
  renderer.toneMapping = NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.shadowMap.needsUpdate = false;
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(false);
  renderer.localClippingEnabled = false;
  renderer.clippingPlanes = [];
  renderer.info.reset();
}

/** An environment map from `environment`: shown once `ready` resolves; `release` gives it back. */
export interface Environment {
  readonly ready: Promise<void>;
  release(): void;
}

interface Shared {
  texture: Texture;
  ready: Promise<void>;
}

const environments = new WeakMap<WebGLRenderer, Map<string, Shared>>();

/**
 * The PMREM of a studio room. On a pooled renderer it is made once per key and kept, and `release` keeps it; on a
 * renderer of its own `release` frees it. `room` is called only when the map has to be made; its meshes are disposed.
 *
 * Made without blocking the page: PMREM renders through private materials whose programs three links on first use,
 * synchronously, which on a first visit (no GPU program cache) held the page for 0.9 to 1.4 s on the UHD 620. So the
 * room is first "rendered" with `render` standing in as `compile`, which starts every program it needs against the
 * very targets it draws into, in parallel; once they are linked, the real convolution runs in a few milliseconds.
 * `apply` receives a placeholder texture of the same kind straight away, so the scene's own programs can compile
 * for it, and the finished one when it is ready.
 */
export function environment(
  renderer: WebGLRenderer,
  key: string,
  sigma: number,
  room: () => Scene,
  apply: (texture: Texture) => void,
  gone: () => boolean = () => false,
): Environment {
  const shared = pooled.has(renderer);
  const cached = shared ? environments.get(renderer)?.get(key) : undefined;
  if (cached) {
    apply(cached.texture);
    const ready = cached.ready.then(() => {
      if (!gone()) apply(cached.texture);
    });
    return { ready, release: () => undefined };
  }
  const scene = room();
  const pmrem = new PMREMGenerator(renderer);
  const render = renderer.render;
  renderer.render = (target, camera) => void renderer.compile(target, camera);
  let draft: WebGLRenderTarget;
  try {
    draft = pmrem.fromScene(scene, sigma);
  } finally {
    renderer.render = render;
  }
  apply(draft.texture);
  const entry: Shared = { texture: draft.texture, ready: Promise.resolve() };
  let target: WebGLRenderTarget | null = null;
  let released = false;
  const finish = () => {
    pmrem.dispose();
    scene.traverse((o) => {
      const mesh = o as { geometry?: { dispose(): void }; material?: { dispose(): void } };
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    });
  };
  entry.ready = whenLinked(renderer, () => released || gone()).then(() => {
    if (released || renderer.getContext().isContextLost()) return finish();
    target = pmrem.fromScene(scene, sigma);
    entry.texture = target.texture;
    draft.dispose();
    finish();
    if (!gone()) apply(target.texture);
  });
  if (!shared)
    return {
      ready: entry.ready,
      release: () => {
        released = true;
        target?.dispose();
        draft.dispose();
      },
    };
  let byKey = environments.get(renderer);
  if (!byKey) environments.set(renderer, (byKey = new Map()));
  byKey.set(key, entry);
  return { ready: entry.ready, release: () => undefined };
}

/**
 * Resolves once every program the renderer made has finished linking, so the first draw does not wait for one;
 * `compileAsync` waits only for the last program of each material, not for those of earlier variants.
 */
export function whenLinked(renderer: WebGLRenderer, gone: () => boolean = () => false, limit = 6000): Promise<void> {
  const started = performance.now();
  return new Promise((resolve) => {
    const check = () => {
      const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
      if (gone() || performance.now() - started > limit || programs.every((p) => p.isReady())) resolve();
      else setTimeout(check, 16);
    };
    check();
  });
}
