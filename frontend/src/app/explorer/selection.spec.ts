import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { Outlines, addRim, setRim } from './selection';

function part(): Group {
  const group = new Group();
  group.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
  return group;
}
const lines = (group: Group) => {
  const found: LineSegments2[] = [];
  group.traverse((o) => o instanceof LineSegments2 && found.push(o));
  return found;
};

describe('selection outline', () => {
  it('builds the edges of a part once, on its first selection, and then only shows or hides them', () => {
    const outlines = new Outlines();
    const box = part();
    outlines.show(box, false);
    expect(lines(box)).toHaveLength(0); // nothing is built for a part that was never selected

    outlines.show(box, true);
    const built = lines(box);
    expect(built).toHaveLength(1);
    expect(built[0].visible).toBe(true);

    outlines.show(box, false);
    outlines.show(box, true);
    expect(lines(box)).toEqual(built);
    expect(outlines.count).toBe(1);
  });

  it('never takes part in picking and is removed on dispose', () => {
    const outlines = new Outlines();
    const box = part();
    outlines.show(box, true);
    const hits: unknown[] = [];
    lines(box)[0].raycast({} as never, hits as never);
    expect(hits).toHaveLength(0);
    outlines.dispose();
    expect(lines(box)).toHaveLength(0);
    expect(outlines.count).toBe(0);
  });

  it('keeps one shader program for every part and changes only a uniform when the selection moves', () => {
    const a = new MeshStandardMaterial();
    const b = new MeshStandardMaterial();
    addRim(a);
    addRim(b);
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    setRim(a, 0.35);
    expect((a.userData['rim'] as { value: number }).value).toBe(0.35);
    expect((b.userData['rim'] as { value: number }).value).toBe(0);
    setRim(new MeshStandardMaterial(), 1); // a material without a rim is left alone
  });
});
