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
});
