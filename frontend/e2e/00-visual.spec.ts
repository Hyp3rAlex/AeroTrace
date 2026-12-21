import { Page, expect, test } from '@playwright/test';
import { signIn } from './support';

/**
 * Screenshot baselines for representative screens. Dates in API answers are replaced, because the demo data is relative to
 * the day of seeding. The 3D canvas is covered: its pixels depend on the graphics driver.
 * The file name makes it run first, on fresh data, because other tests add records.
 * After an intended change: `scripts/e2e.sh visual --update-snapshots`, look at the new images, then commit them.
 */
test.use({ timezoneId: 'UTC', locale: 'en-GB', viewport: { width: 1280, height: 800 } });

async function fixDates(page: Page): Promise<void> {
  await page.route('**/api/**', async (route) => {
    const response = await route.fetch();
    const type = response.headers()['content-type'] ?? '';
    if (!type.includes('json')) return route.fulfill({ response });
    const body = (await response.text())
      .replace(/"\d{4}-\d\d-\d\dT[^"]*"/g, '"2026-03-02T09:30:00Z"')
      .replace(/"\d{4}-\d\d-\d\d"/g, '"2026-03-02"');
    return route.fulfill({ response, body });
  });
}

const SCREENS = [
  ['findings', '/findings?q=AT-0042&preview=QA-0001&sort=ref', 'Fan tip clearance above limit'],
  ['finding', '/findings/QA-0003', 'Nozzle roughness above limit'],
  ['matrix', '/traceability?category=ASSET&ref=REQ-0101', 'Fan tip clearance'],
  ['workspace', '/assets/AT-0042?component=CMP-0002', 'Fan rotor'],
] as const;

for (const theme of ['light', 'dark'] as const) {
  test(`representative screens look as intended in ${theme} colours`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('aerotrace.theme', t), theme);
    await fixDates(page);
    await signIn(page, 'engineer', '/findings');
    for (const [name, path, heading] of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
        mask: [page.getByRole('region', { name: 'Asset view' })],
        maskColor: '#171c20',
        // small enough that one changed word fails
        maxDiffPixels: 100,
      });
    }
  });
}
