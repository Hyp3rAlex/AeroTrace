import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { Params, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideMinus, LucidePlus } from '@lucide/angular';
import { EDGE_TYPE, EVIDENCE_CHECK, EVIDENCE_STATUS, FINDING_STATUS, NODE_TYPE, StatusView } from '../core/labels';
import { EvidenceCheck, EvidenceStatus, FindingStatus, TraceGraph, TraceNode } from '../core/models';
import { LoadError } from '../ui/load-error';
import { Status } from '../ui/status';
import { layout, neighbourhood } from './graph-layout';

type Scope = 'ASSET' | 'SOFTWARE' | 'ALL';

/** Stored records and their typed relations. The table shows the same connections for keyboard and screen reader use. */
@Component({
  selector: 'app-traceability-graph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadError, LucideMinus, LucidePlus, RouterLink, RouterLinkActive, Status],
  templateUrl: './graph.html',
  styleUrl: './graph.css',
})
export class TraceabilityGraph {
  readonly focus = input<string>();
  readonly view = input<string>();
  private readonly router = inject(Router);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');

  protected readonly nodeType = NODE_TYPE;
  protected readonly edgeType = EDGE_TYPE;
  protected readonly graph = httpResource<TraceGraph>(() => '/api/traceability/graph');
  protected readonly query = signal('');
  protected readonly zoom = signal(0.9);
  /** A selected record decides the scope until the user chooses another one. */
  protected readonly scope = linkedSignal<Scope>(() => {
    const focused = this.byId().get(this.focus() ?? '');
    if (!focused) return 'ASSET';
    return focused.type === 'TEST' || focused.parent === 'SOFTWARE' ? 'SOFTWARE' : 'ASSET';
  });
  protected readonly connectedOnly = linkedSignal({ source: this.focus, computation: (f) => !!f });

  protected readonly byId = computed(() => new Map(this.graph.hasValue() ? this.graph.value().nodes.map((n) => [n.id, n]) : []));
  protected readonly selected = computed(() => this.byId().get(this.focus() ?? ''));
  protected readonly related = computed(() =>
    this.graph.hasValue() && this.selected() ? neighbourhood(this.graph.value(), this.selected()!.id, 1) : null,
  );

  protected readonly visible = computed(() => {
    if (!this.graph.hasValue()) return { nodes: [], edges: [] };
    const g = this.graph.value();
    const software = (n: TraceNode) => n.type === 'TEST' || (n.type === 'REQUIREMENT' && n.parent === 'SOFTWARE');
    let nodes = g.nodes.filter((n) => this.scope() === 'ALL' || software(n) === (this.scope() === 'SOFTWARE'));
    const selected = this.selected();
    if (this.connectedOnly() && selected) {
      const near = neighbourhood(g, selected.id, 2);
      nodes = nodes.filter((n) => near.has(n.id));
    }
    const ids = new Set(nodes.map((n) => n.id));
    return { nodes, edges: g.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
  });
  protected readonly layout = computed(() => layout(this.visible().nodes, this.visible().edges));
  protected readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q
      ? new Set(
          this.visible()
            .nodes.filter((n) => `${n.id} ${n.label}`.toLowerCase().includes(q))
            .map((n) => n.id),
        )
      : null;
  });
  /** Connections of the selected record, written out. */
  protected readonly connections = computed(() => {
    const id = this.selected()?.id;
    if (!id || !this.graph.hasValue()) return [];
    return this.graph.value().edges.flatMap((e) => {
      if (e.source === id) return [{ text: EDGE_TYPE[e.type].forward, node: this.byId().get(e.target)! }];
      return e.target === id ? [{ text: EDGE_TYPE[e.type].backward, node: this.byId().get(e.source)! }] : [];
    });
  });

  constructor() {
    // a changed set of records starts at a readable size that uses the available width
    afterRenderEffect(() => {
      const width = this.layout().width;
      const box = this.viewport()?.nativeElement;
      if (box) this.zoom.set(Math.min(1.1, Math.max(0.7, (box.clientWidth - 4) / width)));
    });
  }

  protected select(id: string | null): void {
    void this.router.navigate([], { queryParams: { focus: id }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected show(view: 'table' | null): void {
    void this.router.navigate([], { queryParams: { view }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected dimmed(id: string): boolean {
    const matches = this.matches();
    if (matches) return !matches.has(id);
    return !!this.related() && !this.related()!.has(id);
  }
  protected name(n: TraceNode): string {
    return n.type === 'TEST' ? n.label : n.id;
  }
  protected state(n: TraceNode): StatusView | null {
    if (!n.state) return null;
    switch (n.type) {
      case 'REQUIREMENT':
        return EVIDENCE_STATUS[n.state as EvidenceStatus];
      case 'TEST':
        return EVIDENCE_CHECK[n.state as EvidenceCheck];
      case 'FINDING':
        return FINDING_STATUS[n.state as FindingStatus];
      default:
        return n.state === 'PASS' ? EVIDENCE_CHECK.PASSED : EVIDENCE_CHECK.FAILED;
    }
  }
  protected target(n: TraceNode): { path: string[]; params: Params } | null {
    switch (n.type) {
      case 'REQUIREMENT':
        return { path: ['/traceability'], params: { ref: n.id } };
      case 'FINDING':
        return { path: ['/findings', n.id], params: {} };
      case 'TEST':
        return n.parent ? { path: ['/verification', n.parent], params: {} } : null;
      default:
        return { path: ['/assets', n.parent!], params: { component: n.componentRef } };
    }
  }

  protected zoomBy(factor: number): void {
    this.zoom.update((z) => Math.min(1.6, Math.max(0.35, z * factor)));
  }
  protected fit(): void {
    const box = this.viewport()?.nativeElement;
    if (!box) return;
    this.zoom.set(Math.min(1.2, Math.max(0.35, Math.min(box.clientWidth / this.layout().width, box.clientHeight / this.layout().height))));
    box.scrollTo(0, 0);
  }
  protected wheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return; // a plain wheel keeps scrolling
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? 1.1 : 1 / 1.1);
  }
  /** Dragging the background moves the view. */
  protected pan(event: PointerEvent): void {
    const box = this.viewport()!.nativeElement;
    if (event.button !== 0 || event.pointerType === 'touch' || (event.target as Element).closest('button')) return;
    const start = { x: event.clientX + box.scrollLeft, y: event.clientY + box.scrollTop };
    box.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => box.scrollTo(start.x - e.clientX, start.y - e.clientY);
    box.addEventListener('pointermove', move);
    box.addEventListener('lostpointercapture', () => box.removeEventListener('pointermove', move), { once: true });
  }
}
