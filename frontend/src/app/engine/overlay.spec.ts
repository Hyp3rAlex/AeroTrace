import { PerspectiveCamera, Vector3 } from 'three';
import { vi } from 'vitest';
import { ModelPart } from '../explorer/turbofan-model';
import { drawConstruction } from './overlay';

/** A 2D context stand-in that records the pen of every stroked line. */
function recorder() {
  const strokes: number[] = [];
  const state = {
    lineWidth: 1,
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    lineCap: '',
    lineJoin: '',
  };
  const saved: (typeof state)[] = [];
  const g = {
    ...state,
    save(this: typeof state) {
      saved.push({ ...this });
    },
    restore(this: typeof state) {
      Object.assign(this, saved.pop());
    },
    stroke(this: { lineWidth: number }) {
      strokes.push(this.lineWidth);
    },
    measureText: () => ({ width: 40 }),
  } as Record<string, unknown>;
  for (const name of [
    'setTransform',
    'clearRect',
    'scale',
    'translate',
    'rotate',
    'beginPath',
    'moveTo',
    'lineTo',
    'arc',
    'closePath',
    'fill',
    'fillRect',
    'strokeRect',
    'fillText',
    'strokeText',
    'setLineDash',
  ]) {
    g[name] = vi.fn();
  }
  return { g, strokes };
}

describe('drawConstruction', () => {
  it('draws every leader and dimension with a 1 px pen, also after the labels with their clearance halo', () => {
    const { g, strokes } = recorder();
    const canvas = { width: 0, height: 0, getContext: () => g } as unknown as HTMLCanvasElement;
    const camera = new PerspectiveCamera(30, 800 / 500, 0.1, 100);
    camera.position.set(4, 3, 12);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const part = (x: number) => ({ anchor: new Vector3(x, 0.5, 0) }) as unknown as ModelPart;
    const parts = new Map([
      ['spinner', part(-2.3)],
      ['fan', part(-1.4)],
      ['shaft', part(0.4)],
      ['turbine', part(2.2)],
    ]);
    drawConstruction(canvas, camera, 800, 500, 1, parts, {
      font: 'sans-serif',
      color: '#000',
      dim: '#555',
      labels: { spinner: 'Spinner cone', fan: 'Fan rotor', shaft: 'Main shaft', turbine: 'Turbine rotor' },
      title: ['AT-0042', 'Display assembly', 'Synthetic model'],
    });
    expect(strokes.length).toBeGreaterThan(10);
    expect(Math.max(...strokes)).toBe(1);
  });
});
