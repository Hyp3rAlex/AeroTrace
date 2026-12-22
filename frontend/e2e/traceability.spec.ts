import { expect, test } from '@playwright/test';
import { signIn, watchConsole } from './support';

test('evidence can be followed from requirement to component and back', async ({ page }) => {
  await signIn(page, 'engineer', '/traceability');
  const problems = watchConsole(page); // the check for an existing session before sign-in answers 401 as intended

  // gaps are visible and filters live in the address
  const states = page.getByRole('group', { name: 'Filter by evidence status' });
  await states.getByRole('button', { name: /No check defined/ }).click();
  await expect(page).toHaveURL(/status=UNVERIFIED/);
  await expect(page.getByRole('row')).toHaveCount(3);
  await expect(page.getByRole('row', { name: /Screens are usable with a screen reader/ })).toContainText('None');
  await states.getByRole('button', { name: /No check defined/ }).click();

  await page.getByRole('searchbox', { name: 'Search requirements' }).fill('REQ-0101');
  await page.getByRole('link', { name: /Fan tip clearance/ }).click();
  const panel = page.getByRole('complementary', { name: 'Selected requirement' });
  await expect(panel).toContainText('INS-0002');
  await expect(panel.getByRole('link', { name: /QA-0001/ })).toBeVisible();
  await page.reload();
  await expect(panel.getByRole('heading', { name: 'Fan tip clearance' })).toBeVisible();
  await panel.getByRole('link', { name: 'Open CMP-0002' }).click();
  const record = page.getByRole('region', { name: 'Component record' });
  await expect(record.getByRole('heading', { name: 'Fan rotor' })).toBeVisible();
  await record.getByRole('link', { name: 'REQ-0101' }).click();
  await expect(panel.getByRole('heading', { name: 'Fan tip clearance' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('graph and table show the same connections', async ({ page }) => {
  await signIn(page, 'engineer', '/traceability/graph?focus=REQ-0101');
  const graph = page.getByRole('region', { name: 'Graph, scrollable' });
  await expect(graph.getByRole('button', { name: /^Requirement REQ-0101/ })).toHaveAttribute('aria-pressed', 'true');
  const side = page.getByRole('complementary', { name: 'Selected record' });
  await expect(side.getByRole('listitem')).toHaveText([
    'applies to CMP-0002',
    'is checked by INS-0002',
    'depends on REQ-0102',
    'depends on REQ-0103',
  ]);

  // by keyboard from record to record
  await graph.getByRole('button', { name: /^Inspection INS-0002/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/focus=INS-0002/);
  await expect(side).toContainText('led to');

  await page.getByRole('button', { name: 'List of links', exact: true }).click();
  await expect(page.getByRole('row', { name: /INS-0002.*led to.*QA-0001/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Find a record' }).fill('QA-0001');
  await expect(page.getByRole('row')).toHaveCount(2);
});

test('timeline filters by type, person and record and opens the source', async ({ page }) => {
  await signIn(page, 'engineer', '/timeline?record=CMP-0007');
  await page.getByLabel('Type').selectOption('REVIEW');
  await page.getByLabel('Person').selectOption('reviewer');
  const events = page.getByRole('main').getByRole('listitem');
  await expect(events).toHaveCount(1);
  const entry = events.getByRole('button');
  await expect(entry).toHaveAttribute('aria-expanded', 'false');
  await entry.click();
  await expect(events).toContainText('belongs to the demo data');
  await events.getByRole('link', { name: 'Open finding QA-0003' }).click();
  await expect(page.getByRole('heading', { name: 'Nozzle roughness above limit' })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Type')).toHaveValue('REVIEW');
  await page.getByLabel('From').fill('2099-01-01');
  await page.getByLabel('From').blur();
  await expect(page.getByText('No event matches these filters.')).toBeVisible();
  // one control resets every filter, next to the filters as well as in the empty result
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page.getByLabel('Type')).toHaveValue('');
  await expect(page.getByLabel('From')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
});
