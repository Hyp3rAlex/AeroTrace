import { AxeBuilder } from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';
import { signIn, signOut, watchConsole } from './support';

async function expectAccessible(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test('3D parts and the component list select the same record in both directions', async ({ page }) => {
  const problems = watchConsole(page, [/status of 401/]);
  await signIn(page, 'engineer');
  const pins = page.getByRole('group', { name: 'Parts in the 3D view' });
  const record = page.getByRole('region', { name: 'Component record' });
  await expect(pins.getByRole('button')).toHaveCount(8);

  // the most urgent component is preselected, and its status text comes from the API
  await expect(pins.getByRole('button', { name: 'Fan rotor, Finding open' })).toHaveAttribute('aria-pressed', 'true');

  await page
    .getByRole('button', { name: /^Combustor casing/ })
    .first()
    .click();
  await expect(pins.getByRole('button', { name: /Combustor casing/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(record.getByRole('link', { name: /QA-0002/ })).toBeVisible();

  // the pin works with the keyboard, and the selection survives a reload
  await pins.getByRole('button', { name: /Exhaust nozzle/ }).focus();
  await page.keyboard.press('Enter');
  await expect(record.getByRole('heading', { name: 'Exhaust nozzle' })).toBeVisible();
  await expect(page).toHaveURL(/component=CMP-0007/);
  await page.reload();
  await expect(record.getByRole('heading', { name: 'Exhaust nozzle' })).toBeVisible();

  // exploding the view moves the parts and keeps the selection
  const nozzle = pins.getByRole('button', { name: /Exhaust nozzle/ });
  const shaft = pins.getByRole('button', { name: /Main shaft/ });
  await expect(nozzle).toBeVisible();
  const gap = async () => Math.abs((await nozzle.boundingBox())!.y - (await shaft.boundingBox())!.y);
  const before = await gap();
  await page.getByRole('button', { name: 'Explode' }).click();
  await expect.poll(gap).toBeGreaterThan(before + 40);
  await expect(nozzle).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Isolate' }).click();
  await expect(page.getByRole('button', { name: 'Show all' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('without WebGL the same inspection data stays reachable through the list', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await signIn(page, 'engineer');
  await expect(page.getByText('This browser cannot show 3D graphics.')).toBeVisible();
  await page.getByRole('button', { name: /^Turbine rotor/ }).click();
  await expect(page.getByRole('region', { name: 'Component record' }).getByText('Not inspected yet.')).toBeVisible();
});

test('findings can be searched, filtered and shared by address', async ({ page }) => {
  await signIn(page, 'engineer', '/findings');
  await page.getByLabel('Status').selectOption('RESOLVED');
  await page.getByLabel('Search').fill('nozzle');
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'QA-0003' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Status')).toHaveValue('RESOLVED');
  await page.getByLabel('Search').fill('no such record');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('link', { name: 'QA-0001' })).toBeVisible();
});

test('roles limit what is offered and what is allowed', async ({ page }) => {
  await signIn(page, 'engineer');
  await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);
  await page.goto('/audit');
  await expect(page.getByRole('alert')).toContainText('Your role does not allow this.');
  await page.goto('/findings/QA-0002');
  await expect(page.getByText('Waiting for a reviewer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve and resolve' })).toHaveCount(0);
  await page.goto('/findings/QA-9999');
  await expect(page.getByRole('alert')).toContainText('Finding QA-9999 does not exist.');
});

test('an engineer edits the details of an asset, and retiring one with open findings is refused', async ({ page }) => {
  const problems = watchConsole(page, [/status of (401|409)/]);
  const dialog = page.getByRole('dialog');
  await signIn(page, 'engineer', '/assets/AT-0044');
  const registry = page.getByRole('region', { name: 'Asset registry' });
  await registry.getByRole('button', { name: 'Edit asset details' }).click();
  await dialog.getByLabel('Location').fill('Demo workshop, bay 5');
  await dialog.getByLabel('Lifecycle').selectOption('IN_STORAGE');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Demo workshop, bay 5, in storage')).toBeVisible();

  await registry.getByRole('link', { name: /Turbofan display assembly/ }).click();
  await registry.getByRole('button', { name: 'Edit asset details' }).click();
  await dialog.getByLabel('Lifecycle').selectOption('RETIRED');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByRole('alert')).toContainText('not resolved yet');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Demo hall A, stand 3, active')).toBeVisible();

  await signOut(page);
  await signIn(page, 'reviewer', '/assets/AT-0044');
  await expect(page.getByRole('heading', { name: 'Casing alignment stand' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit asset details' })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('a wrong password is refused and protected pages lead to sign-in', async ({ page }) => {
  await page.goto('/findings/QA-0001');
  await page.getByLabel('User name').fill('engineer');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('User name or password is wrong.');
  await signIn(page, 'engineer', '/findings/QA-0001');
  await expect(page.getByRole('heading', { name: 'Fan tip clearance above limit' })).toBeVisible();
});

test('main screens have no automatically detectable accessibility violations', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByLabel('User name')).toBeVisible();
  await expectAccessible(page);
  await signIn(page, 'reviewer');
  await expect(page.getByRole('group', { name: 'Parts in the 3D view' }).getByRole('button')).toHaveCount(8);
  await expectAccessible(page);
  for (const [path, heading] of [
    ['/findings?preview=QA-0001', 'Findings'],
    ['/findings/QA-0002', 'Missing witness marks on casing flange'],
    ['/reviews', 'Reviews'],
    ['/reviews/REV-0001', 'Missing witness marks on casing flange'],
    ['/verification', 'Software verification'],
    ['/traceability?ref=REQ-0101', 'Requirements and evidence'],
    ['/traceability/graph?focus=REQ-0101', 'Traceability graph'],
    ['/timeline', 'Engineering timeline'],
    ['/planning', 'Planning overview'],
    ['/planning/work-packages?ref=WP-0001', 'Work packages'],
    ['/planning/risks?ref=RSK-0001', 'Risks'],
    ['/planning/decisions?ref=DEC-0002', 'Decisions'],
    ['/audit', 'Audit log'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    // loaded: records, or the empty notice of a stack where no run was imported yet (this test can run alone)
    const empty = page.getByRole('heading', { name: 'No verification run has been imported' });
    await expect(page.getByRole('listitem').or(page.getByRole('row')).or(empty).first()).toBeVisible();
    await expectAccessible(page);
    // the same screen in dark colours
    await page.getByRole('button', { name: 'Use dark colours' }).click();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Use light colours' }).click();
  }
  await page.goto('/findings/QA-0003/packet');
  await expect(page.getByRole('heading', { name: /Nozzle roughness/ })).toBeVisible();
  await expectAccessible(page);
  await page.goto('/findings/QA-0002');
  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Reject' })).toBeFocused();
});

for (const width of [390, 820, 1280]) {
  test(`no screen overflows sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await signIn(page, 'engineer');
    await expect(page.getByRole('region', { name: 'Component record' }).getByRole('heading', { name: 'Fan rotor' })).toBeVisible();
    for (const path of [
      '/assets/AT-0042',
      '/findings',
      '/findings?preview=QA-0001',
      '/findings/QA-0003',
      '/findings/QA-0003/packet',
      '/reviews',
      '/reviews/REV-0001',
      '/verification',
      '/traceability',
      '/traceability/graph',
      '/timeline',
      '/planning',
      '/planning/work-packages?ref=WP-0001',
      '/planning/risks?ref=RSK-0003',
      '/planning/decisions?ref=DEC-0001',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => {
        const main = document.querySelector('main')!;
        return Math.max(main.scrollWidth - main.clientWidth, document.documentElement.scrollWidth - innerWidth);
      });
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

test('the main menu shows every item from tablet to wide screens, also with the longest menu', async ({ page }) => {
  await signIn(page, 'admin', '/verification');
  const menu = page.getByRole('navigation', { name: 'Main' });
  await expect(menu.getByRole('link', { name: 'Audit log' })).toBeVisible();
  for (const width of [820, 1024, 1180, 1181, 1240, 1241, 1280, 1366, 1439, 1440, 1520, 1521, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const cut = await menu.evaluate((nav) => nav.scrollWidth - nav.clientWidth);
    expect(cut, `menu cut off at ${width} px`).toBeLessThanOrEqual(0);
  }
});
