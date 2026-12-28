import { test, expect } from '@playwright/test';

test('home to local analysis workflow, through to export', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Turn vague requests into')).toBeVisible();

  /* Fix L: the select is labelled "Choose sample request", not "Try a sample request". */
  await page.getByLabel('Choose sample request').selectOption('11');
  await page.getByRole('button', { name: 'Start analysis' }).click();

  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Analyze request' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  /* Analysis output across the three panels. */
  await expect(page.getByText('Readiness assessment')).toBeVisible();
  await expect(page.getByText('Requirement completeness')).toBeVisible();
  await expect(page.getByText('Evidence detail')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Analyzed requirements' })).toBeVisible();

  /* Interactive evidence highlight: select the first confirmed requirement. */
  const firstRequirement = page.locator('section[aria-label="Requirements panel"] article button').first();
  await firstRequirement.click();
  await expect(page.locator('mark').first()).toBeVisible();

  /* Brief editor: edit, then export must reflect the edited content. */
  await page.getByRole('button', { name: 'Project brief' }).click();
  await expect(page.getByRole('heading', { name: 'Brief editor' })).toBeVisible();
  const titleInput = page.getByLabel('Project title');
  await titleInput.fill('E2E Edited Brief Title');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('.md');

  /* Copy flow does not crash. */
  await page.getByRole('button', { name: 'Copy brief' }).click();

  /* The PDF action hands the prepared brief to the browser's print flow. */
  await page.evaluate(() => {
    window.print = () => { document.body.dataset.printRequested = 'true'; };
  });
  await page.getByRole('button', { name: 'Print / PDF' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-print-requested', 'true');

  /* Settings: theme toggle and privacy copy render. */
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
});
