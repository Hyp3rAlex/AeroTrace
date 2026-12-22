import { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { buildTurbofan, disposeParts } from '../explorer/turbofan-model';
import { EXPERIMENT, RELEASE_RUN, SEED_CHAIN } from './facts';
import { StudioPage, chapterProgress } from './studio-page';

/** Media queries answered as asked; listeners are kept so nothing throws. */
function media(wide: boolean, still = false) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') ? wide : still,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Observer);
  vi.stubGlobal('ResizeObserver', Observer);
}

describe('presentation facts', () => {
  it('adds up the release run as its evidence file records it', () => {
    expect(RELEASE_RUN.tests.reduce((sum, t) => sum + t.passed, 0)).toBe(177);
    expect(RELEASE_RUN.coverage.every((c) => c.covered / c.total >= c.gate)).toBe(true);
  });

  it('keeps the experiment as recorded: one failure, the later stages skipped or not run', () => {
    expect(EXPERIMENT.failed.failures).toBe(1);
    expect(EXPERIMENT.fixed.failures).toBe(0);
    expect([...EXPERIMENT.failed.skipped, ...EXPERIMENT.failed.notRun]).not.toContain('Build');
  });

  it('shows a seed inspection that fails its limits, on a part the model has', () => {
    const { measured } = SEED_CHAIN.inspection;
    expect(measured > SEED_CHAIN.requirement.max || measured < SEED_CHAIN.requirement.min).toBe(true);
    const parts = buildTurbofan();
    expect(parts.has(SEED_CHAIN.component.meshKey)).toBe(true);
    disposeParts(parts);
  });
});

describe('chapter progress', () => {
  it('runs from 0 before the chapter reaches the reading line to 1 after most of it has passed', () => {
    expect(chapterProgress(900, 1000, 900)).toBe(0);
    expect(chapterProgress(-1000, 1000, 900)).toBe(1);
    const half = chapterProgress(630 - 375, 1000, 900);
    expect(half).toBeCloseTo(0.5, 5);
  });
});

describe('StudioPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(StudioPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('on a small screen shows the drawing and waits to be asked for the model', async () => {
    media(false);
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    const page = await render();
    expect(page.querySelector('h1')?.textContent).toContain('Trace every requirement');
    expect(page.querySelector('.poster button')?.textContent).toContain('Show the 3D model');
    expect(getContext).not.toHaveBeenCalled();
  });

  it('without WebGL says so and keeps the drawing', async () => {
    media(true);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const page = await render();
    // the scene loads on demand, so the message follows once its module has arrived
    await vi.waitFor(() => expect(page.querySelector('.poster p')?.textContent).toContain('cannot draw the 3D model'));
    expect(page.querySelector('.poster app-assembly-drawing')).not.toBeNull();
    expect(page.querySelector('.controls')).toBeNull();
  });

  it('while the model loads keeps the drawing and offers no button', async () => {
    media(false);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(StudioPage);
    await fixture.whenStable();
    (fixture.componentInstance as unknown as { model: WritableSignal<string> }).model.set('loading');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.poster app-assembly-drawing')).not.toBeNull();
    expect(page.querySelector('.poster button')).toBeNull();
    expect(page.querySelector('.poster p')).toBeNull();
  });

  it('labels the demo data and the private repository', async () => {
    media(false);
    const page = await render();
    const text = page.textContent ?? '';
    expect(text).toContain('Synthetic inspection data, not for operational use.');
    expect(text).toContain('The repository is private.');
    expect(text).toContain('177 tests, 0 failed');
  });
});
