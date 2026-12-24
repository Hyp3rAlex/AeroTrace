import { vi } from 'vitest';
import { Lens } from './lens';

describe('Lens', () => {
  it('opens from 60 % of its size and settles on the point it follows', () => {
    const lens = new Lens(false);
    lens.setRadius(150);
    lens.point(200, 120);
    expect(lens.r).toBeCloseTo(90);
    let frames = 0;
    while (lens.tick(1 / 60) && frames < 600) frames++;
    expect([lens.x, lens.y, lens.r]).toEqual([200, 120, 150]);
    expect(frames).toBeLessThan(90); // settled within one and a half seconds
  });

  it('stays finite with long frames, as on a software renderer', () => {
    const lens = new Lens(false);
    lens.point(100, 100);
    lens.point(900, 500);
    for (let i = 0; i < 40; i++) lens.tick(0.12);
    expect([lens.x, lens.y, lens.r].every(Number.isFinite)).toBe(true);
    expect(lens.r).toBeCloseTo(170, 0);
  });

  it('closes to exactly zero and does not turn its bezel with reduced motion', () => {
    const lens = new Lens(true);
    lens.point(100, 100);
    lens.point(400, 100);
    for (let i = 0; i < 120; i++) lens.tick(1 / 60);
    expect(lens.spin).toBe(0);
    lens.point(null);
    for (let i = 0; i < 120; i++) lens.tick(1 / 60);
    expect(lens.r).toBe(0);
    expect(lens.open).toBe(false);
  });

  it('trails a pointer moving at constant speed by 20 to 45 ms, from 30 to 144 frames per second', () => {
    for (const fps of [30, 60, 144]) {
      const lens = new Lens(false);
      lens.point(0, 0);
      const speed = 600; // CSS pixels per second
      let x = 0;
      for (let i = 0; i < fps; i++) {
        x += speed / fps;
        lens.point(x, 0);
        lens.tick(1 / fps);
      }
      const trailMs = ((x - lens.x) / speed) * 1000;
      expect(trailMs).toBeGreaterThan(20);
      expect(trailMs).toBeLessThan(45);
    }
  });

  it('covers the stage at once, without waiting for a frame, when the reveal has no time', async () => {
    const lens = new Lens(false);
    const animate = vi.fn();
    await lens.revealAll(800, 600, 0, animate);
    // one frame shows the result; the promise did not wait for it
    expect(animate).toHaveBeenCalledTimes(1);
    expect(lens.r).toBeGreaterThanOrEqual(500);
  });
});
