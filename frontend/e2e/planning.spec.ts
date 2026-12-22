import { expect, test } from '@playwright/test';
import { signIn, signOut, watchConsole } from './support';

test('a risk and a decision are planned, decided by a second person, and kept in the history', async ({ page }) => {
  const problems = watchConsole(page, [/status of (401|400|409)/]);
  // 400 and 409 are the two refusals that this test provokes
  const mark = String(Date.now());
  const dialog = page.getByRole('dialog');
  await signIn(page, 'engineer', '/planning/work-packages');

  // work package, with a server-side refusal shown in the form
  await page.getByRole('button', { name: 'New work package' }).click();
  await dialog.getByLabel('Title').fill(`Label check ${mark}`);
  await dialog.getByLabel('Scope').fill('All identification labels.');
  await dialog.getByLabel('Deliverable').fill('Recorded inspections.');
  await dialog.getByLabel('Owner').selectOption('engineer2');
  await dialog.getByLabel('Due date').fill('2020-01-01');
  await dialog.getByRole('button', { name: 'Create work package' }).click();
  await expect(dialog.getByRole('alert')).toContainText('The due date cannot be in the past.');
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await dialog.getByLabel('Due date').fill(soon);
  await dialog.getByRole('button', { name: 'Create work package' }).click();
  await expect(dialog).toBeHidden();
  const details = page.getByRole('complementary', { name: /^Selected/ });
  await expect(details.getByRole('heading', { name: `Label check ${mark}` })).toBeVisible();
  const wp = (await details.locator('.ref').first().textContent())!;

  // risk in this work package: the score comes from the server
  await page.getByRole('navigation', { name: 'Planning' }).getByRole('link', { name: 'Risks' }).click();
  await page.getByRole('button', { name: 'New risk' }).click();
  await dialog.getByLabel('Title').fill(`Labels hidden ${mark}`);
  await dialog.getByLabel('Cause and effect').fill('Some labels are behind covers.');
  await dialog.getByLabel('Likelihood', { exact: true }).selectOption('4');
  await dialog.getByLabel('Impact', { exact: true }).selectOption('4');
  await dialog.getByLabel('Mitigation', { exact: true }).fill('Remove the covers first.');
  await dialog.getByLabel('Owner').selectOption('engineer');
  await dialog.getByLabel('Due date').fill(soon);
  await dialog.getByLabel('Work package (optional)').selectOption(wp);
  await dialog.getByRole('button', { name: 'Record risk' }).click();
  await expect(details.getByText('score 16, high')).toBeVisible();
  await expect(details.getByText('Not assessed yet')).toBeVisible();

  // the overview counts it and leads back to it
  await page.getByRole('navigation', { name: 'Planning' }).getByRole('link', { name: 'Overview' }).click();
  await page.getByRole('link', { name: `Labels hidden ${mark}` }).click();
  await expect(details.getByRole('heading', { name: `Labels hidden ${mark}` })).toBeVisible();

  // an open risk keeps the work package open
  await details.getByRole('link', { name: new RegExp(wp) }).click();
  await details.getByRole('button', { name: 'Edit work package' }).click();
  await dialog.getByLabel('Status').selectOption('DONE');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByRole('alert')).toContainText('1 linked risk has no treatment yet.');
  await page.keyboard.press('Escape');

  // decision: proposed by the engineer, decided by the reviewer
  await page.getByRole('navigation', { name: 'Planning' }).getByRole('link', { name: 'Decisions' }).click();
  await page.getByRole('button', { name: 'Propose a decision' }).click();
  await dialog.getByLabel('Title').fill(`Remove covers ${mark}`);
  await dialog.getByLabel('Context').fill('Labels behind covers cannot be read.');
  await dialog.getByLabel('Alternatives considered').fill('Use a mirror.');
  await dialog.getByLabel('Proposed outcome').fill('Remove the covers.');
  await dialog.getByLabel('Reasons').fill('A mirror hides damage.');
  await dialog.getByLabel('Work package (optional)').selectOption(wp);
  await dialog.getByRole('button', { name: 'Propose decision' }).click();
  await expect(details.getByText('A reviewer decides.')).toBeVisible();
  await expect(details.getByRole('button', { name: 'Accept decision' })).toHaveCount(0);
  const address = new URL(page.url());
  await signOut(page);

  await signIn(page, 'reviewer', address.pathname + address.search);
  await expect(page.getByRole('button', { name: 'Propose a decision' })).toHaveCount(0);
  await details.getByRole('button', { name: 'Accept decision' }).click();
  await dialog.getByLabel('Reason').fill('Safer reading.');
  await dialog.getByRole('button', { name: 'Accept decision' }).click();
  await expect(details.getByText('Decided by Demo Reviewer')).toBeVisible();
  await details.getByRole('link', { name: 'Show history' }).click();
  await expect(page.getByText('Decision accepted: Safer reading.')).toBeVisible();
  await expect(page.getByText('Decision proposed', { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test('the planning overview and the requirements matrix report the same applicable requirements', async ({ page }) => {
  await signIn(page, 'reviewer', '/traceability');
  const summary = await page.getByText(/^\d+ requirements, \d+ apply\. Passing evidence is missing for \d+ of \d+\.$/).textContent();
  const [, missing, applicable] = summary!.match(/missing for (\d+) of (\d+)/)!;
  await page.goto('/planning');
  await expect(
    page.getByRole('link', { name: `${missing} of the ${applicable} requirements that apply lack passing evidence` }),
  ).toBeVisible();
});

test('each filled cell of the risk matrix opens the risks it counts', async ({ page }) => {
  await signIn(page, 'reviewer', '/planning');
  const cell = page.getByRole('table').getByRole('link').first();
  const name = await cell.ariaSnapshot(); // the accessible name, without the level word that is hidden from it
  const [, count, likelihood, impact] = name.match(/(\d+)\s+risks? with likelihood (\d) and impact (\d)/)!;
  await cell.click();
  await expect(page).toHaveURL(new RegExp(`likelihood=${likelihood}&impact=${impact}&active=true`));
  await expect(page.getByText(`Only risks with likelihood ${likelihood}`)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Risks' }).getByRole('listitem')).toHaveCount(Number(count));
  await page.getByRole('button', { name: 'Show all risks' }).click();
  await expect(page.getByText(/^Only risks/)).toHaveCount(0);
});
