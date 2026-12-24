import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the entrance offers the whole rendering without a pointer', async ({ page }) => {
  await page.goto('/sign-in');
  const rendering = page.getByRole('button', { name: 'Show the rendering' });
  await expect(rendering).toHaveAttribute('aria-pressed', 'false');
  await rendering.click();
  await expect(page.getByRole('button', { name: 'Show the drawing' })).toHaveAttribute('aria-pressed', 'true');
  // the form works throughout
  await expect(page.getByLabel('User name')).toBeEditable();
});

test('the overview is the first page and shows what the API reports', async ({ page }) => {
  await signIn(page, 'engineer');
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible();
  const overview = await (await page.request.get('/api/planning/overview')).json();
  const work = page.getByRole('region', { name: 'Open work' });
  await expect(work.getByRole('link', { name: /active finding/ })).toContainText(String(overview.counts.findingsActive));
  await expect(work.getByRole('link', { name: /waiting/ })).toContainText(String(overview.counts.reviewsPending));

  // the parts that need attention are the asset's non-conforming components, and lead to them in the workspace
  const asset = await (await page.request.get('/api/assets/AT-0042')).json();
  const attention = asset.components.filter((c: { status: string }) => c.status !== 'CONFORMING');
  const plate = page.getByRole('region', { name: asset.name });
  await expect(plate.getByRole('listitem')).toHaveCount(attention.length);
  await plate.getByRole('link', { name: new RegExp(attention[0].name) }).click();
  await expect(page).toHaveURL(new RegExp(`/assets/AT-0042\\?component=${attention[0].ref}`));
  await expect(page.getByRole('region', { name: 'Component record' }).getByRole('heading', { name: attention[0].name })).toBeVisible();
});
