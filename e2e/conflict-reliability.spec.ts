import { test, expect } from '@playwright/test';
import { STORAGE_KEY } from '../src/storage/projectStore';

/**
 * P0.3 in the real UI: a conflict whose rejected statement can no longer be
 * identified must NOT be marked resolved. The stale-reference case is produced
 * by editing the persisted conflict record (as a re-analysis would), then
 * resolving from the Conflict center.
 */
interface StoredConflict {
  id: string; status: string;
  first: { requirementId: string; text: string };
  second: { requirementId: string; text: string };
}
interface StoredProject {
  analysis: { requirements: Array<{ id: string; text: string }> } | null;
  conflicts?: StoredConflict[];
}

const KANNADA_PAYMENT =
  'ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬೇಕು. ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬಾರದು.';

async function project(page: import('@playwright/test').Page): Promise<StoredProject> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as StoredProject[]) : [];
    return list[0];
  }, STORAGE_KEY);
}

test('a stale conflict reference stays open instead of resolving by guesswork', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(KANNADA_PAYMENT);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect.poll(async () => (await project(page)).conflicts?.length ?? 0, { timeout: 15000 }).toBe(1);

  const before = await project(page);
  const acceptedBefore = before.analysis!.requirements.map((r) => r.text).sort();

  /* Simulate a re-analysis: the recorded side no longer points at anything. */
  await page.evaluate((key) => {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]');
    const p = list[0];
    p.conflicts[0].second = { requirementId: 'gone-requirement', text: 'A statement that is no longer in the brief.' };
    localStorage.setItem(key, JSON.stringify(list));
  }, STORAGE_KEY);
  await page.reload();

  /* After a reload no project is selected: pick the stored one, then open the
     Conflict center from the navigation (the in-page shortcut only exists
     right after an analysis). */
  await page.getByRole('combobox', { name: 'Switch project' }).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Conflict center', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Conflict center' })).toBeVisible();
  const card = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li').first();
  await card.getByRole('button', { name: 'Resolve' }).click();
  const panel = card.getByTestId('conflict-decision-panel');
  /* Keep the FIRST statement, i.e. delete the stale second one. */
  await panel.getByRole('radio').nth(0).check();
  await panel.getByRole('button', { name: 'Apply resolution' }).click();

  /* The card must not say "resolved", the accepted requirements must be
     untouched, and the reviewer must be told why. */
  await expect(page.getByRole('status')).toContainText(/left open/i);
  const after = await project(page);
  expect(after.conflicts![0].status).not.toBe('resolved');
  expect(after.analysis!.requirements.map((r) => r.text).sort()).toEqual(acceptedBefore);
  await expect(card.getByText('resolved', { exact: true })).toHaveCount(0);
});
