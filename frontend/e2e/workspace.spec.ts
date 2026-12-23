import { AxeBuilder } from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';
import { PASSWORD, signIn, signOut, watchConsole } from './support';

async function expectAccessible(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test('3D parts and the component list select the same record in both directions', async ({ page }) => {
  const problems = watchConsole(page, [/status of 401/]);
  await signIn(page, 'engineer', '/assets');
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
  await signIn(page, 'engineer', '/assets');
  await expect(page.getByText('This browser cannot show 3D graphics.')).toBeVisible();
  await page.getByRole('button', { name: /^Turbine rotor/ }).click();
  await expect(page.getByRole('region', { name: 'Component record' }).getByText('Not inspected yet.')).toBeVisible();
});

test('findings can be searched, filtered and shared by address', async ({ page }) => {
  await signIn(page, 'engineer', '/findings');
  const status = page.getByRole('group', { name: 'Status' });
  const chip = (name: string) => status.getByRole('button', { name: new RegExp(`^${name} \\d+$`) });
  const count = async (name: string) => Number((await chip(name).locator('.count').textContent())?.trim());
  // other tests may have added findings, so the counts are compared with what the page lists, not with the seed
  await expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
  const all = await count('All');
  await expect(page.getByText(`${all} ${all === 1 ? 'finding' : 'findings'}`, { exact: true })).toBeVisible();
  await chip('Resolved').click();
  await page.getByLabel('Search').fill('nozzle');
  await expect(page.getByRole('link', { name: 'QA-0003' })).toBeVisible();
  await page.reload();
  await expect(chip('Resolved')).toHaveAttribute('aria-pressed', 'true');
  // the counts follow the other filters: each chip counts the nozzle findings in its status
  const resolved = await count('Resolved');
  await expect(page.getByRole('row')).toHaveCount(resolved + 1);
  await expect.poll(() => count('All')).toBeLessThan(all);
  // one page of results has no pager, only its count
  await expect(page.getByRole('navigation', { name: 'Finding pages' })).toHaveCount(0);
  await expect(page.getByText(`${resolved} ${resolved === 1 ? 'finding' : 'findings'}`, { exact: true })).toBeVisible();
  await page.getByLabel('Search').fill('no such record');
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page.getByRole('link', { name: 'QA-0001' })).toBeVisible();
  await expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => count('All')).toBe(all);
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
  await signIn(page, 'reviewer', '/assets');
  await expect(page.getByRole('group', { name: 'Parts in the 3D view' }).getByRole('button')).toHaveCount(8);
  await expectAccessible(page);
  for (const [path, heading] of [
    ['/overview', 'Overview'],
    ['/findings?preview=QA-0001', 'Findings'],
    ['/findings/QA-0002', 'Missing witness marks on casing flange'],
    ['/reviews', 'Reviews'],
    ['/reviews/REV-0001', 'Missing witness marks on casing flange'],
    ['/verification', 'Software verification'],
    ['/traceability?ref=REQ-0101', 'Requirements and evidence'],
    ['/traceability/graph?focus=REQ-0101', 'Requirements and evidence'],
    ['/timeline', 'Engineering timeline'],
    ['/planning', 'Planning summary'],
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
    await signIn(page, 'engineer', '/assets');
    await expect(page.getByRole('region', { name: 'Component record' }).getByRole('heading', { name: 'Fan rotor' })).toBeVisible();
    for (const path of [
      '/overview',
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

test('the main menu shows every item at every width, as a bar on wide screens and a drawer below 1240 px', async ({ page }) => {
  await signIn(page, 'admin', '/verification');
  const items = ['Overview', 'Assets', 'Findings', 'Reviews', 'Traceability', 'Timeline', 'Verification', 'Planning', 'Audit log'];
  const header = page.getByRole('banner');
  for (const width of [320, 360, 390, 768, 820, 1024, 1180, 1239, 1240, 1280, 1366, 1440, 1536, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    // nothing in the top bar may run past the window, and the demo-data label stays in view
    const over = await header.evaluate(
      (h) =>
        Math.max(
          ...[...h.querySelectorAll<HTMLElement>('a, button')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().right),
        ) - innerWidth,
    );
    expect(over, `top bar overflows at ${width} px`).toBeLessThanOrEqual(0);
    await expect(header.getByRole('button', { name: 'Demo data' })).toBeVisible();
    const bar = header.getByRole('navigation', { name: 'Main' });
    if (width >= 1240) {
      for (const name of items) await expect(bar.getByRole('link', { name, exact: true }), `${name} at ${width} px`).toBeVisible();
      expect(await bar.evaluate((nav) => nav.scrollWidth - nav.clientWidth), `menu cut off at ${width} px`).toBeLessThanOrEqual(0);
    } else {
      await expect(bar).toBeHidden();
      await expect(header.getByRole('button', { name: 'Menu' })).toBeVisible();
    }
  }

  // the drawer is a modal dialog: every item, Escape closes it and the focus goes back to the menu button
  await page.setViewportSize({ width: 390, height: 844 });
  const open = header.getByRole('button', { name: 'Menu' });
  await open.click();
  const drawer = page.getByRole('dialog');
  for (const name of items) await expect(drawer.getByRole('link', { name, exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: 'Verification', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();
  // choosing a page navigates and closes the drawer
  await open.click();
  await drawer.getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page).toHaveURL(/\/reviews/);
  await expect(drawer).toBeHidden();
});

test('the demo-data label opens its full statement', async ({ page }) => {
  await signIn(page, 'engineer', '/findings');
  await page.getByRole('button', { name: 'Demo data' }).click();
  const note = page.locator('#demo-note');
  await expect(note.getByText('Synthetic demo data, not for operational use.')).toBeVisible();
  await expect(note.getByText(/real test runs of the AeroTrace software/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
});

test('an unknown address and a page the role may not open each explain themselves', async ({ page }) => {
  await signIn(page, 'engineer', '/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('Page not found | AeroTrace');
  await page.getByRole('main').getByRole('link', { name: 'Go to assets' }).click();
  await expect(page).toHaveURL(/\/assets\/AT-/);

  // engineers are not offered the audit log; opening it directly says why instead of offering a retry
  await expect(page.getByRole('banner').getByRole('link', { name: 'Audit log' })).toHaveCount(0);
  await page.goto('/audit');
  await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('a session that ends while working says so and returns to the page after signing in again', async ({ page, context }) => {
  await signIn(page, 'engineer', '/findings');
  await context.clearCookies();
  await page.getByRole('banner').getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page.getByText('Your session has ended. Sign in again to return to the page you were on.')).toBeVisible();
  await page.getByLabel('User name').fill('engineer');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/reviews/);
});
