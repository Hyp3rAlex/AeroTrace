/**
 * Resolves just after the browser has painted a frame: work started from here runs in a task of its own, so a page
 * that was just rendered shows (and its CSS intro starts) before it, and one long step does not hold the next frame.
 */
export function afterPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') return void setTimeout(resolve, 0);
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}
