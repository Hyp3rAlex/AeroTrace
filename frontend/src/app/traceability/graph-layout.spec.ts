import { NodeType, TraceGraph } from '../core/models';
import { NODE_HEIGHT, NODE_WIDTH, layout, neighbourhood } from './graph-layout';

const node = (id: string, type: NodeType) => ({ id, type, label: id, state: null, parent: null, componentRef: null });
const GRAPH: TraceGraph = {
  nodes: [
    node('C1', 'COMPONENT'),
    node('C2', 'COMPONENT'),
    node('R1', 'REQUIREMENT'),
    node('R2', 'REQUIREMENT'),
    node('I1', 'INSPECTION'),
    node('F1', 'FINDING'),
  ],
  edges: [
    { source: 'C1', target: 'R2', type: 'HAS_REQUIREMENT' },
    { source: 'C2', target: 'R1', type: 'HAS_REQUIREMENT' },
    { source: 'R1', target: 'I1', type: 'CHECKED_BY' },
    { source: 'I1', target: 'F1', type: 'RAISED' },
    { source: 'R1', target: 'R2', type: 'REFINES' },
  ],
};

describe('traceability graph layout', () => {
  it('places every record once without overlap, in the order component to finding', () => {
    const l = layout(GRAPH.nodes, GRAPH.edges);
    expect(l.nodes).toHaveLength(6);
    for (const a of l.nodes)
      for (const b of l.nodes) if (a !== b) expect(Math.abs(a.x - b.x) >= NODE_WIDTH || Math.abs(a.y - b.y) >= NODE_HEIGHT).toBe(true);
    const x = (id: string) => l.nodes.find((n) => n.id === id)!.x;
    expect([x('C1') < x('R1'), x('R1') < x('I1'), x('I1') < x('F1')]).toEqual([true, true, true]);
    expect(Math.max(...l.nodes.map((n) => n.x + NODE_WIDTH))).toBeLessThanOrEqual(l.width);
    expect(Math.max(...l.nodes.map((n) => n.y + NODE_HEIGHT))).toBeLessThanOrEqual(l.height);
  });

  it('orders rows so that the straight connections do not cross', () => {
    const l = layout(GRAPH.nodes, GRAPH.edges);
    const y = (id: string) => l.nodes.find((n) => n.id === id)!.y;
    expect(Math.sign(y('C1') - y('C2'))).toBe(Math.sign(y('R2') - y('R1')));
  });

  it('never draws a line to a record that is not shown', () => {
    const l = layout(
      GRAPH.nodes.filter((n) => n.id !== 'I1'),
      GRAPH.edges,
    );
    expect(l.edges.map((e) => e.type)).toEqual(['HAS_REQUIREMENT', 'HAS_REQUIREMENT', 'REFINES']);
  });

  it('follows connections in both directions, step by step', () => {
    expect([...neighbourhood(GRAPH, 'I1', 1)].sort()).toEqual(['F1', 'I1', 'R1']);
    expect([...neighbourhood(GRAPH, 'I1', 2)].sort()).toEqual(['C2', 'F1', 'I1', 'R1', 'R2']);
  });
});
