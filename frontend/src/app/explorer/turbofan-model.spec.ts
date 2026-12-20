import { Box3, Mesh } from 'three';
import { buildTurbofan, disposeParts } from './turbofan-model';

/** The mesh keys seeded for AT-0042 in backend `R__demo_data.sql`. */
const SEEDED = ['spinner', 'fan-rotor', 'fan-case', 'compressor-drum', 'combustor-casing', 'turbine-rotor', 'exhaust-nozzle', 'main-shaft'];

describe('buildTurbofan', () => {
  it('has exactly one part per seeded component', () => {
    const parts = buildTurbofan();
    expect([...parts.keys()].sort()).toEqual([...SEEDED].sort());
    disposeParts(parts);
  });

  it('names every mesh after its part so that picking finds the record', () => {
    buildTurbofan().forEach((part, key) => {
      expect(part.group.children.length).toBeGreaterThan(0);
      part.group.children.forEach((child) => {
        expect(child).toBeInstanceOf(Mesh);
        expect(child.name).toBe(key);
      });
    });
  });

  it('separates neighbouring rotating parts along the axis when exploded', () => {
    const parts = buildTurbofan();
    const range = (key: string) => {
      const part = parts.get(key)!;
      part.group.position.copy(part.explode);
      part.group.updateMatrixWorld(true);
      return new Box3().setFromObject(part.group);
    };
    const order = ['spinner', 'fan-rotor', 'compressor-drum', 'combustor-casing', 'turbine-rotor', 'exhaust-nozzle'].map(range);
    for (let i = 1; i < order.length; i++) expect(order[i].min.x).toBeGreaterThan(order[i - 1].max.x - 0.1);
  });
});
