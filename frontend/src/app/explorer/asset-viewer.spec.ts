import { TestBed } from '@angular/core/testing';
import { AssetViewer } from './asset-viewer';

describe('AssetViewer without WebGL', () => {
  it('explains the problem and points to the list instead of showing an empty stage', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(AssetViewer);
    fixture.componentRef.setInput('components', []);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    // the view is made after the first painted frame, so the message follows shortly after
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(element.querySelector('[role=status]')?.textContent).toContain('Use the component list instead');
    });
    expect(element.querySelector('[role=toolbar]')).toBeNull();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
