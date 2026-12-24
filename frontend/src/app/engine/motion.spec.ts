import { EXPLODED_RIG, ExplodeSequence, HERO_RIG, Rig } from './motion';

describe('ExplodeSequence camera', () => {
  const page: Rig = { theta: -0.72, phi: 1.2, distance: 15.4, tx: -1.2, ty: 0.15, tz: 0 };

  it('keeps the page camera while the model is assembled', () => {
    const seq = new ExplodeSequence(new Map());
    seq.jump(0);
    expect(seq.rigFrom(page, { ...HERO_RIG })).toEqual(page);
  });

  it('ends on the exploded camera and passes between the two', () => {
    const seq = new ExplodeSequence(new Map());
    seq.jump(1);
    const out = seq.rigFrom(page, { ...HERO_RIG });
    for (const key of Object.keys(EXPLODED_RIG) as (keyof Rig)[]) expect(out[key]).toBeCloseTo(EXPLODED_RIG[key], 6);
    seq.jump(0.5);
    const mid = seq.rigFrom(page, { ...HERO_RIG });
    expect(mid.distance).toBeGreaterThan(page.distance);
    expect(mid.distance).toBeLessThan(EXPLODED_RIG.distance);
  });
});
