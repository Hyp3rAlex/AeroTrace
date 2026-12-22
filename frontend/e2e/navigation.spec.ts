import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the search opens pages and records from the keyboard and gives the focus back', async ({ page }) => {
  await signIn(page, 'engineer', '/findings');
  const button = page.getByRole('button', { name: 'Search Ctrl K' });
  await button.focus();
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox', { name: 'Search records and pages' });
  await expect(field).toBeFocused();
  // an engineer is not offered the audit log
  await field.fill('audit');
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.getByRole('option', { name: /Audit log/ })).toHaveCount(0);
  await field.fill('no such record');
  await expect(page.getByText('Nothing found.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(field).toHaveCount(0);
  await expect(button).toBeFocused();

  await page.keyboard.press('Control+k');
  await field.fill('cmp-0012');
  await expect(page.getByRole('option').first()).toContainText('Bearing block');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/assets\/AT-0043\?component=CMP-0012/);
  await expect(page.getByRole('region', { name: 'Component record' }).getByRole('heading', { name: 'Bearing block' })).toBeVisible();

  // arrow keys move through the list and wrap around
  await page.keyboard.press('Control+k');
  await field.fill('fan');
  const options = page.getByRole('option');
  await expect(options.filter({ hasText: 'CMP-0003' })).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');

  // Enter right after typing waits for the matching results
  await field.fill('traceability graph');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/traceability\/graph/);
  await expect(page.getByRole('navigation', { name: 'View' }).getByRole('link', { name: 'Graph' })).toHaveAttribute('aria-current', 'page');
});

test('the colour theme is light by default and survives a reload', async ({ page }) => {
  await signIn(page, 'engineer', '/findings');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByRole('button', { name: 'Use dark colours' }).click();
  await expect.poll(background).not.toBe(light);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Use light colours' })).toBeVisible();
  expect(await background()).not.toBe(light);
});

test('the findings table sorts, filters and previews without leaving the list', async ({ page }) => {
  await signIn(page, 'engineer', '/findings?q=AT-0042');
  const rows = page.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await page.getByRole('button', { name: 'Severity' }).click();
  await expect(page.getByRole('columnheader', { name: 'Severity' })).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('Major');
  await expect(rows.filter({ hasText: 'QA-0003' })).toContainText('Closed'); // resolved work is never overdue

  await rows.filter({ hasText: 'QA-0002' }).getByText('Awaiting verification').click();
  const preview = page.getByRole('complementary', { name: 'Finding preview' });
  await expect(preview.getByRole('heading', { name: 'Missing witness marks on casing flange' })).toBeVisible();
  await page.reload();
  await expect(preview).toBeVisible();
  await preview.getByRole('link', { name: 'Open finding' }).click();
  await expect(page).toHaveURL(/findings\/QA-0002$/);

  await page.goto('/findings');
  await page.getByLabel('Owner').selectOption('engineer2');
  await expect(rows.filter({ hasText: 'Demo Engineer One' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Overdue only' }).check();
  await expect(page.getByText('No finding matches these filters.')).toBeVisible();
});
