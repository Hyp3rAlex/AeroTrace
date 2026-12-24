import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { Theme } from '../core/theme';
import { INK } from '../engine/ledger';
import { AssemblyDrawing } from '../ui/assembly-drawing';
import { ToleranceGauge } from '../ui/tolerance-gauge';
import { Wordmark } from '../ui/wordmark';
import { SEED_CHAIN } from './facts';
// the scene and its libraries (Three.js, GSAP) load on demand, so the page's text paints without waiting for them
import type { Framing, PresentationScene } from './scene';
import { StudioArchitecture } from './studio-architecture';
import { StudioEvidence } from './studio-evidence';
import { StudioWorkflow } from './studio-workflow';

type Chapter = 'overview' | 'drawing' | 'explorer';
const FRAMING: Record<Chapter, Framing> = { overview: 'hero', drawing: 'drawing', explorer: 'assembly' };

/** Share of a chapter that has passed the middle of the window, 0 to 1. */
export function chapterProgress(top: number, height: number, viewport: number): number {
  return Math.max(0, Math.min(1, (viewport * 0.7 - top) / Math.max(1, height * 0.75)));
}

/**
 * Aerospace Studio: the product told as one story, from a part's requirement to the software evidence. It calls no
 * API; every figure comes from facts.ts. The 3D model is an enhancement: without WebGL, with reduced motion or on a
 * small screen the page is complete with its drawings and text.
 */
@Component({
  selector: 'app-studio-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AssemblyDrawing,
    LucideMoon,
    LucideSun,
    RouterLink,
    StudioArchitecture,
    StudioEvidence,
    StudioWorkflow,
    ToleranceGauge,
    Wordmark,
  ],
  templateUrl: './studio-page.html',
  host: { '(click)': 'jump($event)' },
  styleUrl: './studio-page.css',
})
export class StudioPage {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly chain = SEED_CHAIN;
  protected readonly theme = inject(Theme);

  /** off: drawing only; on: the model is shown; failed: the browser could not draw it */
  protected readonly model = signal<'off' | 'loading' | 'on' | 'failed'>('off');
  protected readonly wide = signal(false);
  protected readonly still = signal(false);
  protected readonly chapter = signal<Chapter>('overview');
  private readonly scrolled = signal({ drawing: 0, explorer: 0 });
  /** Set by the sliders; null follows the scroll. */
  protected readonly manualSweep = signal<number | null>(null);
  protected readonly manualSpread = signal<number | null>(null);
  protected readonly selected = signal<string | null>(null);

  /** With motion, the chapters follow the scroll on wide screens; otherwise the sliders decide, from a still start. */
  private readonly follows = computed(() => this.wide() && !this.still());
  protected readonly sweep = computed(() => {
    if (this.chapter() !== 'drawing') return 1;
    return this.manualSweep() ?? (this.follows() ? this.scrolled().drawing : 0.5);
  });
  protected readonly spread = computed(() => {
    if (this.chapter() === 'drawing') return 0;
    if (this.chapter() === 'overview' && this.wide()) return 0;
    return this.manualSpread() ?? (this.follows() ? this.scrolled().explorer : 0);
  });

  private scene: PresentationScene | null = null;
  private loading = false;
  private destroyed = false;

  constructor() {
    const destroy = inject(DestroyRef);
    effect(() => {
      const scene = this.scene;
      if (this.model() === 'on' && scene) scene.setInk(INK[this.theme.name()][0]);
    });
    effect(() => {
      const scene = this.scene;
      if (this.model() !== 'on' || !scene) return;
      scene.update({
        framing: FRAMING[this.wide() ? this.chapter() : 'explorer'],
        sweep: this.wide() ? this.sweep() : 1,
        spread: this.spread(),
        selected: this.selected(),
      });
    });
    afterNextRender(() => {
      const wide = matchMedia('(min-width: 960px)');
      const still = matchMedia('(prefers-reduced-motion: reduce)');
      const read = () => {
        this.wide.set(wide.matches);
        this.still.set(still.matches);
      };
      read();
      wide.addEventListener('change', read);
      still.addEventListener('change', read);

      let pending = 0;
      const onScroll = () => {
        if (pending) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          this.measure();
        });
      };
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', onScroll, { passive: true });
      this.measure();

      const seen = new IntersectionObserver(([entry]) => this.scene?.setVisible(entry.isIntersecting));
      seen.observe(this.stage().nativeElement);
      const sized = new ResizeObserver(() => this.fit());
      sized.observe(this.stage().nativeElement);

      // a wide screen starts the model at once; a small one waits to be asked
      if (wide.matches) void this.showModel();

      destroy.onDestroy(() => {
        wide.removeEventListener('change', read);
        still.removeEventListener('change', read);
        removeEventListener('scroll', onScroll);
        removeEventListener('resize', onScroll);
        cancelAnimationFrame(pending);
        seen.disconnect();
        sized.disconnect();
        this.destroyed = true;
        this.scene?.dispose();
        this.scene = null;
      });
    });
  }

  protected async showModel(): Promise<void> {
    if (this.scene || this.loading) return;
    this.loading = true;
    this.model.set('loading');
    try {
      const { PresentationScene } = await import('./scene');
      if (this.destroyed) return;
      this.scene = new PresentationScene(this.canvas().nativeElement, this.still());
    } catch {
      this.model.set('failed');
      return;
    } finally {
      this.loading = false;
    }
    this.model.set('on');
    this.fit();
  }

  /**
   * In-page links carry the full path, so they also work when opened in a new tab; a plain click scrolls here and moves
   * focus to the chapter instead of letting the router treat the fragment as a navigation.
   */
  protected jump(event: MouseEvent): void {
    const link = (event.target as Element | null)?.closest('a[href^="/studio#"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.getAttribute('href')!.slice('/studio#'.length));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: this.still() ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
  }

  protected lean(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    const box = this.stage().nativeElement.getBoundingClientRect();
    this.scene?.lean(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1);
  }

  protected setSweep(value: string): void {
    this.manualSweep.set(Number(value) / 100);
  }
  protected setSpread(value: string): void {
    this.manualSpread.set(Number(value) / 100);
  }
  protected toggle(key: string): void {
    this.selected.update((now) => (now === key ? null : key));
  }

  private fit(): void {
    const box = this.stage().nativeElement.getBoundingClientRect();
    this.scene?.resize(box.width, box.height);
  }

  /** Which chapter holds the middle of the window, and how far the two model chapters have been read. */
  private measure(): void {
    const root = this.host.nativeElement as HTMLElement;
    const height = innerHeight;
    let active: Chapter = 'overview';
    const progress = { drawing: 0, explorer: 0 };
    for (const id of ['overview', 'drawing', 'explorer'] as const) {
      const box = root.querySelector(`#${id}`)?.getBoundingClientRect();
      if (!box) continue;
      if (box.top <= height * 0.5) active = id;
      if (id !== 'overview') progress[id] = chapterProgress(box.top, box.height, height);
    }
    if (active !== this.chapter()) {
      // leaving a chapter hands it back to the scroll
      this.manualSweep.set(null);
      this.manualSpread.set(null);
      this.chapter.set(active);
    }
    this.scrolled.set(progress);
  }
}
