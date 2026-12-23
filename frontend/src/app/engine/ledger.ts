import { HERO_RIG, Rig } from './motion';
import { Palette } from './passes';

/**
 * Titanium Ledger in the 3D stage: the drawing and the rendering in the tone of the page. Light is titanium sheet with
 * graphite ink; dark is graphite with pale ink. The yellow marker is the lens and the reveal front.
 */
export const TITANIUM: Palette = {
  stageTop: 0xebeef0,
  stageBottom: 0xd2d7db,
  glow: 0xffffff,
  glowStrength: 0.12,
  paper: 0xe9ecee,
  paperEdge: 0xd6dadd,
  grid: 0xc9cfd4,
  line: 0x141c22,
  crease: 0x5a6873,
  accent: 0xd9a91c,
};
export const GRAPHITE: Palette = {
  stageTop: 0x232a2f,
  stageBottom: 0x0b0e10,
  glow: 0x6b7780,
  glowStrength: 0.16,
  paper: 0x13171a,
  paperEdge: 0x0a0d0f,
  grid: 0x283036,
  line: 0xe6eaec,
  crease: 0x96a3ac,
  accent: 0xf2c230,
};
/** Ink of the construction overlay: lines and labels, then dimensions and notes. */
export const INK: Record<'light' | 'dark', [string, string]> = {
  light: ['#141c22', '#5d6a74'],
  dark: ['#e6eaec', '#8e9aa3'],
};
/** Tint of a focused part: the marker, darker on titanium so it reads on light metal. */
export const FOCUS_TINT: Record<'light' | 'dark', number> = { light: 0xb88a00, dark: 0xf2c230 };

/** Short names of the parts in axial order, keyed by mesh key (as in turbofan-model.ts); station numbers follow this order. */
export const STATIONS: Record<string, string> = {
  spinner: 'Spinner cone',
  'fan-rotor': 'Fan rotor',
  'fan-case': 'Fan case',
  'compressor-drum': 'Compressor drum',
  'main-shaft': 'Main shaft',
  'combustor-casing': 'Combustor casing',
  'turbine-rotor': 'Turbine rotor',
  'exhaust-nozzle': 'Exhaust nozzle',
};
export function station(key: string): string {
  const i = Object.keys(STATIONS).indexOf(key);
  return i < 0 ? '' : `Station ${String(i + 1).padStart(2, '0')}`;
}

/** The entrance camera: three-quarter front view, the model left of centre so the sign-in plate has room. */
export const ENTRANCE_RIG: Rig = { ...HERO_RIG, theta: -0.72, distance: 13.6, tx: -1.85, ty: -0.25 };
export const ENTRANCE_RIG_NARROW: Rig = { ...HERO_RIG, theta: -0.62, distance: 14.2, tx: 0.1, ty: 0.05 };
