import { APIResponse, Page, expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

/** Small evidence file for the disposable test stack only. */
const evidence = (commit: string, failing: boolean) => ({
  schema: 'aerotrace-evidence/1',
  source: 'LOCAL',
  environment: 'End-to-end fixture',
  commitSha: commit.repeat(40),
  branch: 'e2e-fixture',
  workingTreeClean: true,
  executedAt: failing ? '2026-01-03T10:00:00Z' : '2026-01-02T10:00:00Z',
  ciRunId: null,
  ciRunUrl: null,
  stages: [
    { stage: 'UNIT_TESTS', status: failing ? 'FAILED' : 'PASSED', durationMs: 1500, detail: null },
    { stage: 'E2E_TESTS', status: 'NOT_RUN', durationMs: null, detail: null },
  ],
  suites: [
    {
      category: 'BACKEND_UNIT',
      name: 'LimitsTest',
      durationMs: 12,
      reportName: 'TEST-LimitsTest.xml',
      reportSha256: commit.repeat(64),
      tests: [
        { key: 'backend:LimitsTest#a', name: 'accepts the limit', status: 'PASSED', durationMs: 5, message: null },
        {
          key: 'backend:LimitsTest#b',
          name: 'refuses a value above the limit',
          status: failing ? 'FAILED' : 'PASSED',
          durationMs: 7,
          message: failing ? 'expected: FAIL but was: PASS' : null,
        },
      ],
    },
  ],
  // only the newer file records the gate's minimum, as files collected before that field existed do not
  coverage: [{ scope: 'BACKEND', metric: 'LINE', covered: 9, total: 10, ...(failing ? { minimum: 0.8 } : {}) }],
});

async function upload(page: Page, data: unknown): Promise<APIResponse> {
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '';
  return page.request.post('/api/verification/runs', { data, headers: { 'X-XSRF-TOKEN': token } });
}

test('imported evidence is shown as it is, including failures and gaps', async ({ page }) => {
  await signIn(page, 'engineer', '/verification');
  await expect(page.getByRole('heading', { name: 'No verification run has been imported' })).toBeVisible();
  expect((await upload(page, evidence('a', false))).status()).toBe(403);
  await signOut(page);

  await signIn(page, 'admin', '/verification');
  expect((await upload(page, evidence('a', false))).status()).toBe(201);
  expect((await upload(page, evidence('a', false))).status()).toBe(200);
  expect((await upload(page, evidence('b', true))).status()).toBe(201);
  expect((await upload(page, { schema: 'something else' })).status()).toBe(400);

  await page.reload();
  const report = page.getByRole('article');
  await expect(report).toContainText('Latest run');
  await expect(report).toContainText('2 tests in this run: 1 passed, 1 failed');
  await expect(report).toContainText('expected: FAIL but was: PASS');
  await expect(report).toContainText('90.0 %');
  await expect(report).toContainText('9 of 10');
  await expect(report.getByRole('listitem').filter({ hasText: 'End-to-end tests' })).toContainText('Not run');
  await expect(report).toContainText('9 of 10, gate 80 %');

  // the runs of this branch, oldest first, and a shortcut to compare with the one before
  const lineage = report.getByRole('region', { name: 'Runs on e2e-fixture' });
  await expect(lineage.getByRole('listitem')).toHaveCount(2);
  await expect(lineage.getByRole('listitem').first()).toContainText('Incomplete');
  await expect(lineage.locator('a[aria-current="page"]')).toHaveCount(1);
  await lineage.getByRole('button', { name: /^Compare with VRN-\d+, the run before$/ }).click();
  await expect(report.getByRole('region', { name: 'Compare with another run' })).toContainText('refuses a value above the limit');

  // the earlier run passed its tests, but is not called passed while a required stage is missing
  await page
    .getByLabel('Run history')
    .getByRole('link', { name: /Incomplete/ })
    .click();
  await expect(report).toContainText('at least one required stage was not run');
  await expect(report).toContainText("did not record the gate's minimums");
  await report.getByRole('combobox', { name: 'Compare with another run' }).selectOption({ index: 1 });
  await expect(report).toContainText('refuses a value above the limit');

  await page.getByLabel('Filter by result').selectOption('PASSED');
  await expect(page.getByText('No run matches these filters.')).toBeVisible();
});
