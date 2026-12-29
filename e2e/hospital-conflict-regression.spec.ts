import { test, expect } from '@playwright/test';
import { STORAGE_KEY } from '../src/storage/projectStore';

const HOSPITAL = 'Build a hospital appointment booking website using React. The budget must not exceed ₹50,000. Patients must register before booking appointments. However, patients must also be allowed to book appointments without registering. The website must not store patient medical records. Include permanent storage of patient medical records. Deliver the project within 15 days. The final delivery deadline is 30 days after project commencement.';

test('full hospital request: true conflict detection and safe resolution lifecycle', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(HOSPITAL);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Conflict center', exact: true }).click();
  const cards = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li');
  await expect(cards).toHaveCount(3);
  const storage = cards.filter({ hasText: 'permanent storage of patient medical records' });
  await expect(storage).toHaveCount(1);
  await expect(storage).toContainText('must not store patient medical records');
  await expect(cards.filter({ hasText: 'without registering' })).toHaveCount(1);
  await expect(cards.filter({ hasText: 'deadline is 30 days' })).toContainText('potential');

  const project = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '[]')[0], STORAGE_KEY);
  const before = await project();
  const conflict = before.conflicts.find((c: any) => [c.first.text, c.second.text].includes('permanent storage of patient medical records'));
  const losing = [conflict.first, conflict.second].find((s: any) => s.text === 'permanent storage of patient medical records');
  const choice = conflict.first.requirementId === losing.requirementId ? 1 : 0;
  const beforeIds = before.analysis.requirements.map((r: any) => r.id).sort();
  const expectedIds = beforeIds.filter((id: string) => id !== losing.requirementId);

  await storage.getByRole('button', { name: 'Resolve' }).click();
  let panel = storage.getByTestId('conflict-decision-panel');
  await panel.getByRole('radio').nth(choice).check();
  await panel.getByRole('button', { name: 'Apply resolution' }).click();
  await expect(storage.getByText('resolved', { exact: true }).first()).toBeVisible();
  expect((await project()).analysis.requirements.map((r: any) => r.id).sort()).toEqual(expectedIds);
  await page.reload();
  await page.getByRole('combobox', { name: 'Switch project' }).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Conflict center', exact: true }).click();
  await storage.getByRole('button', { name: 'Reopen' }).click();
  expect((await project()).analysis.requirements.map((r: any) => r.id).sort()).toEqual(beforeIds);
  await storage.getByRole('button', { name: 'Resolve' }).click();
  panel = storage.getByTestId('conflict-decision-panel');
  await panel.getByRole('radio').nth(choice).check();
  await panel.getByRole('button', { name: 'Apply resolution' }).click();
  expect((await project()).analysis.requirements.map((r: any) => r.id).sort()).toEqual(expectedIds);
});
