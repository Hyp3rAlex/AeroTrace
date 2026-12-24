import { Page, expect, test } from '@playwright/test';
import { signIn, signOut, watchConsole } from './support';

const PLATE = '/assets/AT-0043?component=CMP-0011';

async function recordFlatness(page: Page, value: string): Promise<void> {
  await page.getByRole('button', { name: 'Record inspection' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Measured value in mm').fill(value);
  await dialog.getByLabel('Observation').fill(`Checked on granite table, ${value} mm.`);
  await dialog.getByRole('button', { name: 'Record inspection' }).click();
  await expect(dialog).toBeHidden();
}

test('a deviation goes from failed inspection to reviewed resolution and leaves a complete trace', async ({ page }) => {
  const problems = watchConsole(page, [/status of 401/]);
  const title = `Base plate out of flatness ${Date.now()}`;

  // Engineer: find the asset through the registry and inspect a component
  await signIn(page, 'engineer', '/assets');
  await page.getByLabel('Search assets').fill('balancing');
  await expect(page.getByText('Turbofan display assembly', { exact: true }).first()).toBeVisible(); // the open asset stays on stage
  await page.getByRole('link', { name: /Rotor balancing fixture/ }).click();
  await page.getByRole('button', { name: /Base plate/ }).click();
  const inspector = page.getByRole('region', { name: 'Component record' });
  await expect(inspector.getByRole('heading', { name: 'Base plate' })).toBeVisible();

  // Missing input is refused with a message at the field
  await inspector.getByRole('button', { name: 'Record inspection' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Record inspection' }).click();
  await expect(page.getByText('This field is required.').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // The server derives the failure from the limits
  await recordFlatness(page, '0.034');
  await expect(inspector.getByText('Deviation without finding')).toBeVisible();
  await expect(inspector.getByRole('img', { name: /Measured 0.034 mm, outside limits/ })).toBeVisible();

  await inspector.getByRole('button', { name: 'Raise finding' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByLabel('Description').fill('Flatness exceeds 0.020 mm.');
  await dialog.getByLabel('Severity').selectOption('MAJOR');
  await dialog.getByLabel('Owner').selectOption('engineer');
  await dialog.getByRole('button', { name: 'Raise finding' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const findingUrl = page.url();

  // Submission stays blocked, with the reason, until actions and evidence exist
  await page.getByRole('button', { name: 'Start work' }).click();
  const submit = page.getByRole('button', { name: 'Submit for verification' });
  await expect(submit).toBeDisabled();
  await expect(page.getByText('Add at least one corrective action first.')).toBeVisible();
  await page.getByRole('button', { name: 'Add corrective action' }).click();
  await dialog.getByLabel('What needs to be done?').fill('Re-grind the reference surface.');
  await dialog.getByRole('button', { name: 'Add action' }).click();
  await expect(page.getByText('1 mandatory corrective action is still open.')).toBeVisible();
  await page.getByRole('button', { name: 'Complete action' }).click();
  await dialog.getByLabel('What was done?').fill('Surface re-ground.');
  await dialog.getByRole('button', { name: 'Complete action' }).click();
  await expect(page.getByText('Record a passing re-inspection of the same requirement first.')).toBeVisible();

  await page.goto(PLATE);
  await recordFlatness(page, '0.015');
  await page.goto(findingUrl);
  await submit.click();
  await dialog.getByLabel(/What was done/).fill('Re-ground and measured again.');
  await dialog.getByRole('button', { name: 'Submit for verification' }).click();
  await expect(page.getByText('Waiting for a reviewer to check the evidence.')).toBeVisible();
  await signOut(page);

  // Reviewer: decide, then confirm that everything is stored
  await signIn(page, 'reviewer', new URL(findingUrl).pathname);
  await page.getByRole('button', { name: 'Approve and resolve' }).click();
  await dialog.getByLabel('What did you check?').fill('Measurement and limits compared.');
  await dialog.getByRole('button', { name: 'Approve and resolve' }).click();
  await expect(page.getByRole('button', { name: 'Reopen' })).toBeVisible();

  await page.reload();
  const trace = page.getByRole('list', { name: 'Trace from requirement to review' });
  await expect(trace.getByText('REQ-0109')).toBeVisible();
  await expect(trace.getByText('Surface re-ground.')).toBeVisible();
  await expect(trace.getByText('Approved', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'History' }).getByRole('listitem')).toHaveCount(6);
  await page.getByRole('link', { name: 'Base plate' }).click();
  await expect(page.getByRole('button', { name: /Base plate Conforming/ })).toBeVisible();

  await page.getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByText(/^Review REV-\d+ approved/).first()).toBeVisible();
  expect(problems).toEqual([]);
});
