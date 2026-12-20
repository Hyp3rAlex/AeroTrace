import { NodeType, TraceEdge, TraceGraph, TraceNode } from '../core/models';

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 46;
const COLUMN_GAP = 120;
const ROW_GAP = 14;
const MARGIN = 56;
export const COLUMN: Record<NodeType, number> = { COMPONENT: 0, REQUIREMENT: 1, INSPECTION: 2, TEST: 2, FINDING: 3 };

export interface PlacedNode extends TraceNode {
  x: number;
  y: number;
}
export interface PlacedEdge extends TraceEdge {
  path: string;
}
export interface Layout {
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  width: number;
  height: number;
}

/** Records reachable from the start in at most `steps` connections, in any direction. */
export function neighbourhood(graph: TraceGraph, start: string, steps: number): Set<string> {
  const found = new Set([start]);
  for (let i = 0; i < steps; i++) {
    const current = new Set(found);
    for (const e of graph.edges) {
      if (current.has(e.source)) found.add(e.target);
      if (current.has(e.target)) found.add(e.source);
    }
  }
  return found;
}

/** Fixed columns from component to finding. Rows are ordered by their neighbours, so that few lines cross. */
export function layout(nodes: TraceNode[], edges: TraceEdge[]): Layout {
  const used = [...new Set(nodes.map((n) => COLUMN[n.type]))].sort((a, b) => a - b);
  const columns = used.map((c) => nodes.filter((n) => COLUMN[n.type] === c).sort((a, b) => a.id.localeCompare(b.id)));
  const links = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    links.get(e.source)?.push(e.target);
    links.get(e.target)?.push(e.source);
  }
  const rank = new Map<string, number>();
  const number = () => columns.forEach((c) => c.forEach((n, i) => rank.set(n.id, (i + 0.5) / c.length)));
  number();
  for (let pass = 0; pass < 6; pass++) {
    for (const column of pass % 2 ? [...columns].reverse() : columns) {
      const own = new Set(column.map((n) => n.id));
      const weight = new Map(
        column.map((n) => {
          const near = (links.get(n.id) ?? []).filter((id) => !own.has(id) && rank.has(id));
          return [n.id, near.length ? near.reduce((sum, id) => sum + rank.get(id)!, 0) / near.length : rank.get(n.id)!];
        }),
      );
      column.sort((a, b) => weight.get(a.id)! - weight.get(b.id)! || a.id.localeCompare(b.id));
      number();
    }
  }
  const step = NODE_HEIGHT + ROW_GAP;
  const tallest = Math.max(1, ...columns.map((c) => c.length));
  const placed = new Map<string, PlacedNode>();
  columns.forEach((column, c) => {
    const top = MARGIN / 2 + ((tallest - column.length) * step) / 2;
    column.forEach((n, i) => placed.set(n.id, { ...n, x: MARGIN + c * (NODE_WIDTH + COLUMN_GAP), y: top + i * step }));
  });
  return {
    nodes: [...placed.values()],
    edges: edges.flatMap((e) => {
      const a = placed.get(e.source);
      const b = placed.get(e.target);
      return a && b ? [{ ...e, path: path(a, b) }] : [];
    }),
    width: MARGIN * 2 + columns.length * NODE_WIDTH + Math.max(0, columns.length - 1) * COLUMN_GAP,
    height: MARGIN + tallest * step,
  };
}

function path(a: PlacedNode, b: PlacedNode): string {
  const ay = a.y + NODE_HEIGHT / 2;
  const by = b.y + NODE_HEIGHT / 2;
  if (a.x === b.x) {
    // both in one column: an arc on the left side
    const bend = Math.min(44, 16 + Math.abs(by - ay) / 14);
    return `M${a.x},${ay} C${a.x - bend},${ay} ${b.x - bend},${by} ${b.x},${by}`;
  }
  const forward = a.x < b.x;
  const x1 = forward ? a.x + NODE_WIDTH : a.x;
  const x2 = forward ? b.x : b.x + NODE_WIDTH;
  const mid = (x1 + x2) / 2;
  return `M${x1},${ay} C${mid},${ay} ${mid},${by} ${x2},${by}`;
}
