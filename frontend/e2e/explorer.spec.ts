import { Locator, Page, expect, test } from '@playwright/test';
import { signIn, watchConsole } from './support';

const stage = (page: Page) => page.getByRole('group', { name: /^3D view/ });
const pin = (page: Page, name: RegExp) => page.getByRole('group', { name: 'Parts in the 3D view' }).getByRole('button', { name });
const at = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: Math.round(box.x), y: Math.round(box.y) };
};
/** Waits until a pin stops moving, which means that the running movement has ended. */
async function atRest(locator: Locator): Promise<{ x: number; y: number }> {
  let last = { x: -1, y: -1 };
  await expect
    .poll(
      async () => {
        const now = await at(locator);
        const still = now.x === last.x && now.y === last.y;
        last = now;
        return still;
      },
      { intervals: [500] },
    )
    .toBe(true);
  return last;
}

test('slider, viewpoints and reset move the model and keep the selection', async ({ page }) => {
  await signIn(page, 'engineer', '/assets/AT-0042?component=CMP-0007');
  const nozzle = pin(page, /Exhaust nozzle/);
  const spinner = pin(page, /Spinner cone/);
  await expect(nozzle).toHaveAttribute('aria-pressed', 'true');
  const home = await atRest(nozzle);

  // from the side the front is left of the rear, from the rear both lie on the axis
  await page.getByRole('button', { name: 'Side', exact: true }).click();
  const width = async () => (await at(nozzle)).x - (await at(spinner)).x;
  await expect.poll(width).toBeGreaterThan(200);
  // measure only once the view has settled: the stage may still be resizing while the inspector loads
  await atRest(nozzle);
  const assembled = await width();

  // the slider works with the keyboard and stops anywhere
  const slider = page.getByRole('slider', { name: 'Exploded view' });
  await slider.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('20');
  await page.keyboard.press('End');
  await expect(slider).toHaveValue('100');
  await page.getByRole('button', { name: 'Assemble' }).click();
  await expect(slider).toHaveValue('0');
  await expect.poll(width).toBe(assembled);

  await page.getByRole('button', { name: 'Rear', exact: true }).click();
  await expect.poll(async () => Math.abs(await width())).toBeLessThan(6);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(() => at(nozzle)).toEqual(home);
  await expect(nozzle).toHaveAttribute('aria-pressed', 'true');
});

test('clicking the model selects the part, isolation makes the others unreachable', async ({ page }) => {
  await signIn(page, 'engineer', '/assets/AT-0042?component=CMP-0007');
  const record = page.getByRole('region', { name: 'Component record' });
  await page.getByRole('button', { name: 'Front', exact: true }).click();
  await atRest(pin(page, /Spinner cone/));
  const box = (await stage(page).boundingBox())!;
  const middle = { x: box.width / 2 + 25, y: box.height / 2 + 25 };
  await stage(page).locator('canvas').click({ position: middle });
  await expect(record.getByRole('heading', { name: 'Spinner cone' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Spinner cone/ }).first()).toHaveAttribute('aria-pressed', 'true');

  await pin(page, /Fan case/).click();
  await page.getByRole('button', { name: 'Isolate' }).click();
  await stage(page).locator('canvas').click({ position: middle });
  await expect(record.getByRole('heading', { name: 'Fan case' })).toBeVisible();
});

test('status colours come from the records and always have a text legend', async ({ page }) => {
  await signIn(page, 'engineer', '/assets');
  await expect(page.getByRole('list', { name: 'Status colours' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Status', exact: true }).click();
  const components: { status: string }[] = (await (await page.request.get('/api/assets/AT-0042')).json()).components;
  const due = components.filter((c) => c.status === 'INSPECTION_DUE').length;
  await expect(page.getByRole('list', { name: 'Status colours' })).toContainText(`Inspection due${due}`);
});

test('shortcuts work only inside the 3D view', async ({ page }) => {
  await signIn(page, 'engineer', '/assets');
  const slider = page.getByRole('slider', { name: 'Exploded view' });
  await page.getByRole('searchbox', { name: 'Search assets' }).pressSequentially('e');
  await expect(slider).toHaveValue('0');
  await stage(page).focus();
  await page.keyboard.press('e');
  await expect(slider).toHaveValue('100');
  await page.keyboard.press('3');
  await expect(page.getByRole('button', { name: 'Side', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button', { name: 'Side', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('full screen returns to the same view', async ({ page }) => {
  await signIn(page, 'engineer', '/assets');
  await page.getByRole('button', { name: 'Side', exact: true }).click();
  const rotor = pin(page, /Fan rotor/);
  const before = await atRest(rotor);
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(page.getByRole('button', { name: 'Leave full screen' })).toBeVisible();
  await page.getByRole('button', { name: 'Front', exact: true }).click();
  await page.getByRole('button', { name: 'Leave full screen' }).click();
  await expect(page.getByRole('button', { name: 'Side', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => at(rotor)).toEqual(before);
});

test.describe('with normal motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('animations end where the instant change ends, also when interrupted', async ({ page }) => {
    await signIn(page, 'engineer', '/assets/AT-0042?component=CMP-0007');
    const nozzle = pin(page, /Exhaust nozzle/);
    const home = await atRest(nozzle);
    await page.getByRole('button', { name: 'Explode' }).click();
    await page.getByRole('button', { name: 'Focus' }).click();
    await page.getByRole('button', { name: 'Front', exact: true }).click();
    await page.getByRole('button', { name: 'Reset view' }).click();
    // one pixel of rounding is accepted
    await expect.poll(async () => Math.hypot((await at(nozzle)).x - home.x, (await at(nozzle)).y - home.y)).toBeLessThanOrEqual(1.5);
    await expect(page.getByRole('slider', { name: 'Exploded view' })).toHaveValue('0');
  });
});

test('3D views reuse their graphics contexts instead of piling them up', async ({ page }) => {
  // count WebGL contexts made and released in this document
  await page.addInitScript(() => {
    const counts = { made: 0, lost: 0 };
    Object.assign(window, { glCounts: counts });
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement & { counted?: boolean }, type: string, ...rest: unknown[]) {
      const context = (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      if (context && type.startsWith('webgl') && !this.counted) {
        this.counted = true;
        counts.made++;
        this.addEventListener('webglcontextlost', () => counts.lost++);
      }
      return context;
    } as typeof original;
  });
  // the sign-in page's own check answers 401 before signing in
  const problems = watchConsole(page, [/status of 401/]);
  const counts = () => page.evaluate(() => (window as unknown as { glCounts: { made: number; lost: number } }).glCounts);
  await signIn(page, 'engineer', '/assets/AT-0042');
  // the entrance and the workspace each have one pooled context, kept for the next visit: making one is a slow
  // round trip to the graphics process, 0.1 to 0.2 s on a laptop GPU
  await expect.poll(async () => (await counts()).made).toBe(2);
  expect((await counts()).lost).toBe(0);
  const go = async (path: string, heading: string, made: number, lost: number) => {
    const before = await counts();
    // in-app navigation keeps the document, and with it the counts
    await page.evaluate((p) => {
      history.pushState({}, '', p);
      dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect.poll(async () => (await counts()).made).toBe(before.made + made);
    await expect.poll(async () => (await counts()).lost).toBe(before.lost + lost);
  };
  for (let round = 0; round < 3; round++) {
    // the presentation has a context of its own, made on the way in and released on the way out; the workspace
    // takes its pooled context back
    await go('/studio', 'Trace every requirement to its evidence.', 1, 0);
    await go('/assets/AT-0042', 'Turbofan display assembly', 0, 1);
  }
  // however often the views change, the document holds the two pooled contexts and no more
  const final = await counts();
  expect([final.made, final.made - final.lost]).toEqual([5, 2]);
  expect(problems).toEqual([]);
});

test('in a laptop window the part label stays clear of the view buttons', async ({ page }) => {
  // at 1280 by 720 the stage is narrow enough that the view buttons move below the title
  await page.setViewportSize({ width: 1280, height: 720 });
  await signIn(page, 'engineer', '/assets/AT-0042?component=CMP-0002');
  const label = page.locator('app-asset-viewer .callout');
  await expect(label).toContainText('Fan rotor');
  const bar = await page.locator('app-asset-viewer .top').boundingBox();
  const box = await label.boundingBox();
  expect(bar && box).toBeTruthy();
  const overlaps =
    box!.x < bar!.x + bar!.width && bar!.x < box!.x + box!.width && box!.y < bar!.y + bar!.height && bar!.y < box!.y + box!.height;
  expect(overlaps).toBe(false);
});
