import { PerspectiveCamera, Vector3 } from 'three';
import { ModelPart } from '../explorer/turbofan-model';

/**
 * The construction layer of the drawing: centre line, stations, two dimensions and a title block, projected from the
 * same camera as the model so every line sits on the geometry. Drawn into a 2D canvas only when the camera changes; the
 * composite shader masks it together with the line drawing.
 *
 * The dimensions are measured on the display model itself, in scene units; they describe this illustration, not any
 * real engine, and the title block says so.
 *
 * The sheet is a mask, not a picture: the bake inks it in the palette's line colour. Its red channel says what each
 * pixel is: 1 (INK) is ink, 0 (CLEAR) is the clearance around text, where the part's own lines give way, so labels
 * never sit on top of an edge. The colour options only tell the ink from the dimmer ink, by its strength.
 */
export interface ConstructionOptions {
  font: string;
  color: string;
  dim: string;
  /** short names of the parts, keyed by mesh key; omitted parts get no station label */
  labels: Record<string, string>;
  title: [string, string, string];
}

/** Ends of the model on its axis and the largest radius, read from the geometry in turbofan-model.ts. */
export const MODEL_EXTENT = { front: -2.62, rear: 3.02, radius: 2.03 };

const INK = '#ffffff';
const CLEAR = '#000000';
/** the dimmer ink of the secondary labels, as a strength */
const DIM = 0.72;

export function drawConstruction(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  ratio: number,
  parts: Map<string, ModelPart>,
  options: ConstructionOptions,
): void {
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.scale(ratio, ratio);
  const at = (x: number, y: number, z: number) => {
    const v = new Vector3(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.fillStyle = INK;

  // centre line, dash and dot
  const a = at(MODEL_EXTENT.front - 0.35, 0, 0);
  const b = at(MODEL_EXTENT.rear + 0.35, 0, 0);
  g.globalAlpha = 0.7;
  g.lineWidth = 1;
  g.setLineDash([22, 5, 3, 5]);
  line(g, a, b);
  g.setLineDash([]);

  // stations: a tick on the axis at each part, and its name on a leader above or below the model
  g.font = `500 11px ${options.font}`;
  let i = 0;
  const stations = [...parts.entries()].filter(([key]) => options.labels[key]).sort((p, q) => p[1].anchor.x - q[1].anchor.x);
  for (const [key, part] of stations) {
    const up = i++ % 2 === 0;
    const axis = at(part.anchor.x, 0, 0);
    const anchor = at(part.anchor.x, part.anchor.y, part.anchor.z);
    // far enough from the axis that the lens, at rest on the model, does not reach the names
    const label = at(part.anchor.x, up ? 2.9 : -2.74, 0);
    g.globalAlpha = 0.85;
    circle(g, axis, 2.2);
    g.globalAlpha = 0.55;
    g.setLineDash([2, 3]);
    line(g, anchor, label);
    g.setLineDash([]);
    g.globalAlpha = 0.9;
    circle(g, anchor, 3, true);
    g.textAlign = 'center';
    g.textBaseline = up ? 'bottom' : 'top';
    text(g, options.labels[key], label.x, label.y + (up ? -4 : 4));
    g.globalAlpha = 0.9 * DIM;
    g.font = `400 10px ${options.font}`;
    text(g, `station ${String(i).padStart(2, '0')}`, label.x, label.y + (up ? -18 : 18));
    g.font = `500 11px ${options.font}`;
  }

  // overall length, on the floor line
  const y0 = -2.32;
  const f0 = at(MODEL_EXTENT.front, y0, 0);
  const r0 = at(MODEL_EXTENT.rear, y0, 0);
  g.globalAlpha = 0.5;
  line(g, at(MODEL_EXTENT.front, -0.4, 0), at(MODEL_EXTENT.front, y0 - 0.12, 0));
  line(g, at(MODEL_EXTENT.rear, -0.05, 0), at(MODEL_EXTENT.rear, y0 - 0.12, 0));
  g.globalAlpha = 0.85;
  dimension(g, f0, r0, `${(MODEL_EXTENT.rear - MODEL_EXTENT.front).toFixed(2)} u overall`, options);

  // fan diameter
  dimension(g, at(-1.4, -MODEL_EXTENT.radius, 0), at(-1.4, MODEL_EXTENT.radius, 0), `Ø ${(MODEL_EXTENT.radius * 2).toFixed(2)} u`, options);

  // title block, unless the page sets its own
  if (!options.title[0]) {
    g.globalAlpha = 1;
    return;
  }
  const bw = 248;
  const bh = 58;
  const bx = 24;
  const by = height - bh - 24;
  g.globalAlpha = 1;
  g.fillStyle = CLEAR;
  g.fillRect(bx, by, bw + 1, bh + 1);
  g.fillStyle = INK;
  g.globalAlpha = 0.75;
  g.lineWidth = 1;
  g.strokeRect(bx + 0.5, by + 0.5, bw, bh);
  line(g, { x: bx, y: by + 22 }, { x: bx + bw, y: by + 22 });
  line(g, { x: bx + 74, y: by }, { x: bx + 74, y: by + 22 });
  g.globalAlpha = 0.95;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `600 11px ${options.font}`;
  g.fillText(options.title[0], bx + 9, by + 11.5);
  g.font = `500 11px ${options.font}`;
  g.fillText(options.title[1], bx + 83, by + 11.5);
  g.globalAlpha = 0.95 * DIM;
  g.font = `400 10px ${options.font}`;
  g.fillText(options.title[2], bx + 9, by + 40);
  g.globalAlpha = 1;
}

type P = { x: number; y: number };
function line(g: CanvasRenderingContext2D, a: P, b: P): void {
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
}
function circle(g: CanvasRenderingContext2D, p: P, r: number, ring = false): void {
  g.beginPath();
  g.arc(p.x, p.y, r, 0, Math.PI * 2);
  if (ring) g.stroke();
  else g.fill();
}
function dimension(g: CanvasRenderingContext2D, a: P, b: P, label: string, options: ConstructionOptions): void {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  line(g, a, b);
  for (const [p, dir] of [
    [a, angle],
    [b, angle + Math.PI],
  ] as const) {
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + Math.cos(dir + 0.32) * 8, p.y + Math.sin(dir + 0.32) * 8);
    g.lineTo(p.x + Math.cos(dir - 0.32) * 8, p.y + Math.sin(dir - 0.32) * 8);
    g.closePath();
    g.fill();
  }
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  g.save();
  g.translate(mid.x, mid.y);
  let r = angle;
  if (r > Math.PI / 2) r -= Math.PI;
  if (r < -Math.PI / 2) r += Math.PI;
  g.rotate(r);
  g.font = `500 11px ${options.font}`;
  const m = g.measureText(label).width;
  // the gap in the dimension line, which also clears the part's edges behind the figure
  const alpha = g.globalAlpha;
  g.globalAlpha = 1;
  g.fillStyle = CLEAR;
  g.fillRect(-m / 2 - 6, -8, m + 12, 16);
  g.fillStyle = INK;
  g.globalAlpha = alpha;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 0, 0.5);
  g.restore();
}

/** Text with a clearance around it, in which the part's own lines give way. */
function text(g: CanvasRenderingContext2D, value: string, x: number, y: number): void {
  // the halo's pen must not outlive the label: the leaders drawn after it would be 6 px wide
  g.save();
  g.globalAlpha = 1;
  g.strokeStyle = CLEAR;
  g.lineWidth = 6;
  g.lineJoin = 'round';
  g.strokeText(value, x, y);
  g.restore();
  g.fillText(value, x, y);
}
