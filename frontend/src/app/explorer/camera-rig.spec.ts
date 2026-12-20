import { PerspectiveCamera, Vector3 } from 'three';
import { CameraState, VIEWS, between, fitDistance, placeCamera, readCamera } from './camera-rig';

const at = (view: { theta: number; phi: number }): CameraState => ({ theta: view.theta, phi: view.phi, zoom: 1, target: new Vector3() });

describe('camera rig', () => {
  it('shows the front from the intake side and the rear from the nozzle side', () => {
    const camera = new PerspectiveCamera();
    placeCamera(camera, at(VIEWS.front), 8);
    expect(camera.position.x).toBeLessThan(-7.9);
    placeCamera(camera, at(VIEWS.rear), 8);
    expect(camera.position.x).toBeGreaterThan(7.9);
  });

  it('reads back exactly what it placed, so a state can be restored', () => {
    const camera = new PerspectiveCamera();
    const state: CameraState = { theta: 0.7, phi: 1.1, zoom: 0.5, target: new Vector3(1, 2, 3) };
    placeCamera(camera, state, 9);
    const read = readCamera(camera, state.target, 9);
    expect([read.theta, read.phi, read.zoom].map((n) => +n.toFixed(6))).toEqual([0.7, 1.1, 0.5]);
  });

  it('goes around the model, never through it, and takes the shorter way', () => {
    const camera = new PerspectiveCamera();
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      placeCamera(camera, between(at(VIEWS.front), at(VIEWS.rear), t), 8);
      expect(camera.position.length()).toBeCloseTo(8, 5);
    }
    const across = between({ ...at(VIEWS.side), theta: 3 }, { ...at(VIEWS.side), theta: -3 }, 0.5);
    expect(Math.abs(across.theta)).toBeGreaterThan(3);
  });

  it('moves further away for narrow screens and exploded parts', () => {
    expect(fitDistance(400, 400, 0)).toBeGreaterThan(fitDistance(1600, 900, 0));
    expect(fitDistance(800, 600, 1)).toBeCloseTo(fitDistance(800, 600, 0) * 1.62, 6);
  });
});
