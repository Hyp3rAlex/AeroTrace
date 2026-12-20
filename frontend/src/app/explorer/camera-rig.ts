import { PerspectiveCamera, Spherical, Vector3 } from 'three';

/** Named viewpoints. The engine axis is X and points aft, so the front is seen from negative X. */
export const VIEWS = {
  iso: { label: 'Isometric', key: '1', theta: Math.atan2(-4.6, 6.4), phi: Math.acos(2.5 / Math.hypot(4.6, 2.5, 6.4)) },
  front: { label: 'Front', key: '2', theta: -Math.PI / 2, phi: 1.5 },
  side: { label: 'Side', key: '3', theta: 0, phi: 1.5 },
  rear: { label: 'Rear', key: '4', theta: Math.PI / 2, phi: 1.5 },
} as const;
export type ViewName = keyof typeof VIEWS;

export interface CameraState {
  theta: number;
  phi: number;
  /** distance as a multiple of the distance that fits the whole assembly */
  zoom: number;
  target: Vector3;
}

/** Distance at which the whole assembly fits. `spread` is 0 for assembled and 1 for fully exploded. */
export function fitDistance(width: number, height: number, spread: number): number {
  const aspect = height ? width / height : 1.5;
  return 8.3 * Math.max(0.9, 1.28 / aspect) * (1 + 0.62 * spread);
}

/** Distance at which a sphere of this radius fills most of the view. */
export function focusDistance(camera: PerspectiveCamera, radius: number): number {
  const half = (camera.fov * Math.PI) / 360;
  return (radius * 1.35) / Math.sin(Math.min(half, Math.atan(Math.tan(half) * camera.aspect)));
}

/** Moves around the object, on the shorter side, instead of straight through it. */
export function between(from: CameraState, to: CameraState, t: number): CameraState {
  const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
  return {
    theta: from.theta + turn * t,
    phi: from.phi + (to.phi - from.phi) * t,
    zoom: from.zoom + (to.zoom - from.zoom) * t,
    target: from.target.clone().lerp(to.target, t),
  };
}

export function readCamera(camera: PerspectiveCamera, target: Vector3, fit: number): CameraState {
  const s = new Spherical().setFromVector3(camera.position.clone().sub(target));
  return { theta: s.theta, phi: s.phi, zoom: s.radius / fit, target: target.clone() };
}

export function placeCamera(camera: PerspectiveCamera, state: CameraState, fit: number): void {
  camera.position.setFromSpherical(new Spherical(state.zoom * fit, state.phi, state.theta)).add(state.target);
  camera.lookAt(state.target);
}
