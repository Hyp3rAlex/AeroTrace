import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { watchConsole } from './support';

test.describe('Aerospace Studio', () => {
  test('opens without signing in, draws the model and keeps every chapter reachable', async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto('/studio');
    await expect(page).toHaveTitle('Aerospace Studio | AeroTrace');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trace every requirement to its evidence.');
    // a wide screen starts the model at once
    await expect(page.locator('.stage canvas')).toBeVisible();
    await expect(page.getByText('Portfolio demonstrator. Synthetic inspection data, not for operational use.')).toBeVisible();

    const chapters = page.getByRole('navigation', { name: 'Chapters' });
    for (const [link, heading] of [
      ['Explorer', 'Inspect a part, not a picture'],
      ['Workflow', 'From requirement to review'],
      ['Verification', 'Evidence, not claims'],
      ['Technical details', 'How it is built'],
    ]) {
      await chapters.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { name: heading })).toBeInViewport();
    }
    // in-page links scroll and move focus; they never leave the page
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.locator('#architecture')).toBeFocused();
    await page.getByRole('link', { name: 'Back to the top' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();

    await page.locator('#explorer').scrollIntoViewIfNeeded();
    const spread = page.getByRole('slider', { name: 'Assembled to exploded' });
    await spread.focus();
    await page.keyboard.press('End');
    await expect(spread).toHaveValue('100');
    const part = page.getByRole('button', { name: 'Fan rotor' });
    await part.click();
    await expect(part).toHaveAttribute('aria-pressed', 'true');

    await expect(page.getByRole('heading', { name: '177 tests, 0 failed' })).toBeAttached();
    await expect(page.getByText('97.2 %, 1528 of 1571, gate 80 %')).toBeAttached();
    expect(problems).toEqual([]);
  });

  test('the links into the application still ask for sign-in', async ({ page }) => {
    await page.goto('/studio');
    await page.getByRole('banner').getByRole('link', { name: 'Open AeroTrace' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('with reduced motion on a phone it is complete without the model', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const problems = watchConsole(page);
    await page.goto('/studio');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.stage canvas')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Show the 3D model' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Line drawing of the illustrative display assembly' }).first()).toBeAttached();
    // nothing is wider than the screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // the studio follows the theme, so both tones are checked
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => localStorage.setItem('aerotrace.theme', t), theme);
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(result.violations.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    }

    await page.getByRole('button', { name: 'Show the 3D model' }).click();
    await expect(page.locator('.stage canvas')).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Assembled to exploded' })).toBeVisible();
    expect(problems).toEqual([]);
    await context.close();
  });
});
