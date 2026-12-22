import { APIResponse, Page, expect, test } from '@playwright/test';
import { signIn, signOut, watchConsole } from './support';

/** Calls the API with the signed-in session of the page. */
async function call(page: Page, method: 'get' | 'post', path: string, data?: unknown): Promise<APIResponse> {
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '';
  const response = await page.request[method](path, { data, headers: { 'X-XSRF-TOKEN': token } });
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true);
  return response;
}

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** A finding on the rotor balancing fixture that waits for review. The steps in the interface are covered by the golden path. */
async function submittedFinding(page: Page, title: string): Promise<string> {
  const inspect = async (measuredValue: number) =>
    (
      await (
        await call(page, 'post', '/api/inspections', {
          componentRef: 'CMP-0011',
          requirementRef: 'REQ-0109',
          performedOn: day(0),
          observation: 'Granite table check.',
          measuredValue,
        })
      ).json()
    ).ref as string;
  const finding = await (
    await call(page, 'post', '/api/findings', {
      inspectionRef: await inspect(0.05),
      title,
      description: 'Outside criteria.',
      severity: 'MAJOR',
      owner: 'engineer',
      dueDate: day(7),
    })
  ).json();
  const step = async (command: string, evidence: string | null) => {
    const { version } = await (await call(page, 'get', `/api/findings/${finding.ref}`)).json();
    await call(page, 'post', `/api/findings/${finding.ref}/transitions`, {
      command,
      version,
      note: 'Re-ground and measured again.',
      evidenceInspectionRef: evidence,
    });
  };
  await step('START', null);
  const withAction = await (
    await call(page, 'post', `/api/findings/${finding.ref}/actions`, {
      description: 'Re-grind the surface.',
      mandatory: true,
      owner: 'engineer2',
      dueDate: day(5),
    })
  ).json();
  await call(page, 'post', `/api/actions/${withAction.actions[0].ref}/complete`, { note: 'Done on machine 4.' });
  await step('SUBMIT', await inspect(0.012));
  return finding.ref;
}

test('a reviewer finds the waiting review, rejects it with a follow-up, and the packet holds the stored record', async ({ page }) => {
  const problems = watchConsole(page, [/status of 401/]);
  const title = `<b onclick="x">Plate</b> & table ${Date.now()}`; // must appear as text, never as markup
  await signIn(page, 'engineer', '/findings');
  await expect(page.getByRole('heading', { name: 'Findings' })).toBeVisible();
  const qa = await submittedFinding(page, title);
  await page.goto(`/findings/${qa}`);
  await page.getByRole('link', { name: /^REV-/ }).click();
  await expect(page.getByText('A reviewer who did not work on this finding decides.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve and resolve' })).toHaveCount(0);
  await signOut(page);

  await signIn(page, 'reviewer', '/reviews');
  await page.getByLabel('Search reviews').fill(qa);
  const entry = page.getByRole('list', { name: 'Reviews' }).getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Waiting since today');
  // the inbox keeps the list and shows the chain beside it; the decision is taken on the review page
  await entry.getByRole('link').click();
  await expect(entry.getByRole('link')).toHaveAttribute('aria-current', 'true');
  const preview = page.getByRole('complementary', { name: 'Review preview' });
  await expect(preview.getByRole('heading', { name: title })).toBeVisible();
  await expect(preview.getByRole('img', { name: /Measured 0.05 mm, outside limits/ })).toBeVisible();
  await page.reload();
  await expect(preview).toBeVisible(); // the selection is part of the address
  await preview.getByRole('link', { name: 'Open review to decide' }).click();
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(page.getByRole('img', { name: /Measured 0.05 mm, outside limits/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /Measured 0.012 mm/ })).toBeVisible();

  await page.getByRole('button', { name: 'Reject' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('What is missing or wrong?').fill('The device is not named.');
  await dialog.getByLabel('Follow-up action (optional)').fill('Name the measuring device.');
  await dialog.getByRole('button', { name: 'Reject' }).click();
  await expect(dialog).toBeHidden();
  const decision = page.getByRole('region', { name: 'Decision' });
  await expect(decision).toContainText('Rejected by Demo Reviewer');
  await expect(decision).toContainText('Name the measuring device.');
  await expect(page.getByRole('button', { name: 'Approve and resolve' })).toHaveCount(0);

  // the list no longer offers it, the decided filter does
  await page.goto(`/reviews?q=${qa}`);
  await expect(page.getByText('No review matches this search.')).toBeVisible();
  await page.getByRole('button', { name: 'Rejected' }).click();
  await expect(entry).toContainText('Decided by Demo Reviewer');

  // the packet shows what the database holds, as text
  await page.goto(`/findings/${qa}`);
  await page.getByRole('link', { name: 'Print packet' }).click();
  const sheet = page.getByRole('main');
  await expect(sheet.getByRole('heading', { level: 1 })).toContainText(title);
  await expect(sheet.locator('b')).toHaveCount(0);
  for (const text of [
    'In progress',
    'Generated by',
    'REQ-0109',
    '0.05 mm',
    'Done on machine 4.',
    'The device is not named.',
    'Requested by REV-',
    'No software test result is part of this evidence.',
    'The finding was not resolved when this packet was generated.',
  ])
    await expect(sheet).toContainText(text);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeHidden();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(problems).toEqual([]);
});
