import { gaugeGeometry } from './tolerance-gauge';

describe('gaugeGeometry', () => {
  it('treats both limits as inside, like the server does', () => {
    expect(gaugeGeometry(1.2, 1.2, 1.8).inside).toBe(true);
    expect(gaugeGeometry(1.8, 1.2, 1.8).inside).toBe(true);
    expect(gaugeGeometry(1.8001, 1.2, 1.8).inside).toBe(false);
  });

  it('places a value above the limit to the right of the band', () => {
    const g = gaugeGeometry(1.94, 1.2, 1.8);
    expect(g.bandStart).toBeGreaterThan(0);
    expect(g.marker).toBeGreaterThan(g.bandEnd);
    expect(g.marker).toBeLessThanOrEqual(100);
  });

  it('starts at zero when there is only an upper limit', () => {
    const g = gaugeGeometry(0.025, null, 0.05);
    expect(g.bandStart).toBe(0);
    expect(g.marker).toBeCloseTo(g.bandEnd / 2);
  });

  it.each([
    [0, null, 0.05],
    [500, 1.2, 1.8],
    [0, 79.98, 80.02],
    [5, 5, 5],
  ])('keeps every mark on the scale for %s in [%s, %s]', (value, min, max) => {
    const g = gaugeGeometry(value, min, max);
    for (const position of [g.bandStart, g.bandEnd, g.marker]) {
      expect(position).toBeGreaterThanOrEqual(0);
      expect(position).toBeLessThanOrEqual(100);
    }
  });
});
