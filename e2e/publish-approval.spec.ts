import { test, expect } from '@playwright/test';
import { STORAGE_KEY } from '../src/storage/projectStore';

/**
 * P0-01 in the browser: a rejected change must not reach the accepted project
 * when the reviewer publishes, and an approved one must.
 *
 * The assertions read the persisted project (requirements, brief sections,
 * checklist) — not the notice — so they describe what the client would see.
 */
interface StoredProject {
  analysis: { requirements: Array<{ text: string }> } | null;
  brief?: { sections: Array<{ title: string; content: string }> } | null;
  tasks?: Array<{ title: string }>;
  conflicts?: Array<{ status: string }>;
  comparisons?: Array<{ changes: Array<{ id: string; kind: string; review: string; after?: { text: string } }> }>;
  draft?: unknown;
}

const BASE = 'Build an online shop with product search. The budget is ₹20,000.';
const REVISION = 'Build an online shop with product search and a wishlist. The budget is ₹45,000.';

async function project(page: import('@playwright/test').Page): Promise<StoredProject> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as StoredProject[]) : [];
    return list[0];
  }, STORAGE_KEY);
}

const texts = async (page: import('@playwright/test').Page) =>
  (await project(page)).analysis?.requirements.map((r) => r.text) ?? [];

test('a rejected change stays out when the revision is published', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(BASE);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect.poll(async () => (await texts(page)).length, { timeout: 15000 }).toBeGreaterThan(0);
  const acceptedBefore = await texts(page);

  /* A revision containing one addition (wishlist) and one change (budget). */
  await page.locator('#client-message').fill(REVISION);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByTestId('draft-banner')).toBeVisible();

  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  /* Approve the budget change, reject the added wishlist requirement. */
  const budgetCard = page
    .getByText('Budget changed from ₹20,000 to ₹45,000.')
    .locator('xpath=ancestor::li[1]');
  await expect(budgetCard).toBeVisible();
  await budgetCard.getByRole('button', { name: 'Accept & apply to requirements' }).click();
  const addedCard = page
    .getByText('New in version 2: “wishlist”.')
    .locator('xpath=ancestor::li[1]');
  await expect(addedCard).toBeVisible();
  await addedCard.getByRole('button', { name: 'Reject' }).click();

  await page.getByTestId('publish-approved').click();
  await expect.poll(async () => (await project(page)).draft ?? null, { timeout: 10000 }).toBeNull();

  const after = await texts(page);
  expect(after.some(t => /wishlist/i.test(t))).toBe(false);      /* rejected → never published */
  expect(after.some(t => /₹45,000/.test(t))).toBe(true);          /* approved → published */
  expect(after.some(t => /₹20,000/.test(t))).toBe(false);         /* replaced by the approved change */

  /* The derived artefacts describe the published state only. */
  const stored = await project(page);
  const briefSections = JSON.stringify(stored.brief?.sections ?? []);
  expect(briefSections).not.toMatch(/wishlist/i);
  expect((stored.tasks ?? []).some(t => /wishlist/i.test(t.title))).toBe(false);
  expect(acceptedBefore.some(t => /₹20,000/.test(t))).toBe(true);
});

test('an undecided change is not published by the plain publish action', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(BASE);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect.poll(async () => (await texts(page)).length, { timeout: 15000 }).toBeGreaterThan(0);

  await page.locator('#client-message').fill(REVISION);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByTestId('draft-banner')).toBeVisible();

  /* Publish without deciding anything: the accepted state must stay identical. */
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  await page.getByTestId('publish-approved').click();
  await expect.poll(async () => (await project(page)).draft ?? null, { timeout: 10000 }).toBeNull();

  const after = await texts(page);
  expect(after.some(t => /wishlist/i.test(t))).toBe(false);
  expect(after.some(t => /₹20,000/.test(t))).toBe(true);
  expect(after.some(t => /₹45,000/.test(t))).toBe(false);
});
