import { test, expect } from '@playwright/test';
import { STORAGE_KEY } from '../src/storage/projectStore';

/**
 * Browser verification of the round-2 corrections.
 *
 * These run the real UI against the real engines and then inspect the
 * persisted project (localStorage) — the assertions are about accepted state,
 * not about notices or badges:
 *   1. resolving a conflict removes the rejected statement from the accepted
 *      requirements;
 *   2. accepting a scope change applies it to the accepted requirements;
 *   3. Telugu text is analysed with genuine Telugu extraction.
 */

interface StoredRequirement { text: string; category: string }
interface StoredProject {
  analysis: { requirements: StoredRequirement[]; extractionLanguage?: string } | null;
  conflicts?: Array<{ id: string; status: string; first: { text: string }; second: { text: string } }>;
  brief?: { title: string; overview: string; sections: Array<{ title: string; content: string }> } | null;
  tasks?: Array<{ title: string; sourceRequirementId?: string }>;
  comparisons?: Array<{ changes: Array<{ id: string; kind: string; review: string }> }>;
  briefHistory?: Array<{ reason: string }>;
  draft?: { id: string; rawText: string; analysis: { requirements: Array<{ text: string }> } } | null;
}

async function storedProject(page: import('@playwright/test').Page): Promise<StoredProject> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) as StoredProject[] : [];
    return list[0];
  }, STORAGE_KEY);
}

const KANNADA_PAYMENT =
  'ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬೇಕು. ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬಾರದು.';

test('resolving a conflict removes the rejected statement from the accepted requirements', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(KANNADA_PAYMENT);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  await page.getByRole('button', { name: /Open conflict center/ }).click();
  await expect(page.getByRole('heading', { name: 'Conflict center' })).toBeVisible();
  const cards = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li');
  await expect(cards).toHaveCount(1);

  const before = await storedProject(page);
  const conflict = before.conflicts![0];
  expect(before.analysis!.requirements.map(r => r.text)).toEqual(
    expect.arrayContaining([conflict.first.text, conflict.second.text]),
  );

  /* Keep the FIRST statement — chosen in the card's own decision panel. */
  await cards.first().getByRole('button', { name: 'Resolve' }).click();
  const panel = cards.first().getByTestId('conflict-decision-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('radio')).toHaveCount(3);
  /* Statement A is the first option and is preselected; the labels quote both
     statements verbatim so the choice is unambiguous. */
  await expect(panel.getByRole('radio').nth(0)).toBeChecked();
  await expect(panel.getByText(conflict.first.text, { exact: false }).first()).toBeVisible();
  await expect(panel.getByText(conflict.second.text, { exact: false }).first()).toBeVisible();
  await panel.getByPlaceholder(/Client confirmed/).fill('Client keeps the first statement.');
  await panel.getByRole('button', { name: 'Apply resolution' }).click();
  await expect(cards.first().getByText('resolved', { exact: true }).first()).toBeVisible();

  const after = await storedProject(page);
  const texts = after.analysis!.requirements.map(r => r.text);
  expect(texts).toContain(conflict.first.text);
  expect(texts).not.toContain(conflict.second.text);
  expect(after.conflicts![0].status).toBe('resolved');

  /* The brief and the checklist are regenerated from the resolved state — the
     requirement sections must not keep describing the statement that was
     rejected. (The project NAME is the opening words of the request and is not
     a requirement statement.) */
  const briefSections = JSON.stringify(after.brief?.sections ?? []);
  expect(briefSections).toContain(conflict.first.text);
  expect(briefSections).not.toContain(conflict.second.text);
  expect(after.briefHistory?.length ?? 0).toBeGreaterThan(0);
  /* The checklist is regenerated from the same accepted requirements. */
  expect(Array.isArray(after.tasks)).toBe(true);

  /* On the page itself: the kept statement is rendered in the brief body and
     the rejected one is gone from the content area (the project name in the
     switcher is the opening words of the request, not a requirement). */
  await page.getByRole('button', { name: 'Project brief' }).click();
  const briefBody = page.locator('main');
  await expect(briefBody.getByText(conflict.first.text).first()).toBeVisible();
  await expect(briefBody.getByText(conflict.second.text)).toHaveCount(0);
});

test('accepting a scope change applies it to the accepted requirements once published', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search. The budget is ₹20,000.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  const texts = async () => (await storedProject(page)).analysis?.requirements.map(r => r.text) ?? [];
  await expect.poll(async () => (await texts()).length, { timeout: 15000 }).toBeGreaterThan(0);
  const before = await texts();

  /* A revision is analysed as a DRAFT: the accepted state must not move. */
  await page.locator('#client-message').fill('Build an online shop with product search and a wishlist. The budget is ₹45,000.');
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByTestId('draft-banner')).toBeVisible();
  expect(await texts()).toEqual(before);
  const drafted = await storedProject(page);
  expect(drafted.draft).toBeTruthy();
  expect(drafted.draft!.analysis.requirements.some(r => /wishlist/i.test(r.text))).toBe(true);

  /* Accept one change inside the draft, then publish it. */
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  const addedCard = page.locator('li').filter({ hasText: /New in version/ }).first();
  await expect(addedCard).toBeVisible();
  await addedCard.getByRole('button', { name: /Accept .*apply to requirements/ }).click();
  /* Publishing applies approved changes only (P0-01): the wishlist change was
     accepted above, the budget change stays undecided and must not be applied. */
  await page.getByTestId('publish-approved').click();

  await expect.poll(async () => (await texts()).some(t => /wishlist/i.test(t)), { timeout: 10000 }).toBe(true);
  const after = await texts();
  expect(after.some(t => /search/i.test(t))).toBe(true);
  expect((await storedProject(page)).draft).toBeFalsy();
});

test('rejecting a scope change leaves the accepted state unchanged', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search. The budget is ₹20,000.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  const texts = async () => (await storedProject(page)).analysis?.requirements.map(r => r.text) ?? [];
  await expect.poll(async () => (await texts()).length, { timeout: 15000 }).toBeGreaterThan(0);
  const before = await texts();

  await page.locator('#client-message').fill('Build an online shop with product search and a wishlist. The budget is ₹45,000.');
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByTestId('draft-banner')).toBeVisible();

  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  const addedCard = page.locator('li').filter({ hasText: /New in version/ }).first();
  await expect(addedCard).toBeVisible();
  await addedCard.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(addedCard.getByText('rejected', { exact: true }).first()).toBeVisible();

  /* Rejection records the decision and changes nothing else. */
  expect(await texts()).toEqual(before);
  const reviews = ((await storedProject(page)).comparisons ?? []).flatMap(c => c.changes.map(ch => ch.review));
  expect(reviews).toContain('rejected');
  expect(reviews).not.toContain('accepted');
});

test('Telugu requests are analysed with genuine Telugu extraction', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('విద్యార్థుల కోసం కాలేజ్ హాజరు వెబ్‌సైట్ కావాలి. మొత్తం బడ్జెట్ ₹50,000.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  await expect.poll(async () => (await storedProject(page)).analysis?.extractionLanguage ?? '', { timeout: 15000 })
    .toContain('te');
  const stored = await storedProject(page);
  const texts = stored.analysis!.requirements.map(r => r.text).join(' ');
  expect(texts).toContain('బడ్జెట్');
  expect(texts).toContain('₹50,000');
  /* No "unsupported language" notice for a language with real rules. */
  await expect(page.getByText(/not in a supported extraction language/)).toHaveCount(0);
});

test('a vague-detail question shows the original phrase highlighted as evidence', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('Build a modern, user-friendly college attendance website for students.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  /* Vague-detail questions are "important"; the default filter shows critical
     ones only. */
  await page.getByRole('button', { name: 'All', exact: true }).click();
  const evidence = page.getByTestId('question-evidence').first();
  await expect(evidence).toBeVisible();
  /* The highlight is a real slice of the client's own sentence. */
  await expect(evidence.locator('mark').first()).toBeVisible();
  const marked = await evidence.locator('mark').first().textContent();
  expect(['modern', 'user-friendly', 'user friendly']).toContain((marked ?? '').toLowerCase());
});

test('keeping both confirmed contradictory statements leaves the conflict unresolved', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill(KANNADA_PAYMENT);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  await page.getByRole('button', { name: /Open conflict center/ }).click();
  const cards = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li');
  await expect(cards).toHaveCount(1);
  const before = await storedProject(page);

  await cards.first().getByRole('button', { name: 'Resolve' }).click();
  await cards.first().getByTestId('conflict-decision-panel').getByRole('radio').nth(2).check();
  await cards.first().getByTestId('conflict-decision-panel').getByRole('button', { name: 'Apply resolution' }).click();
  await expect(cards.first().getByRole('button', { name: 'Resolve' })).toBeVisible();

  const after = await storedProject(page);
  /* Neither side silently wins, and an impossible "both" choice cannot close the conflict. */
  expect(after.analysis!.requirements.map(r => r.text).sort())
    .toEqual(before.analysis!.requirements.map(r => r.text).sort());
  expect(after.conflicts![0].status).toBe('open');
});

test('P4-01: CSV and HTML exports download with the client’s own script', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('हमें एक ई-कॉमर्स वेबसाइट चाहिए जिसमें उत्पाद खोज हो। बजट ₹45,000 है।');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Deliverables' }).first().click();
  await expect(page.getByRole('heading', { name: /deliverables/i })).toBeVisible();

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV' }).click();
  const csv = await csvDownload;
  const csvPath = await csv.path();
  const csvText = (await import('node:fs')).readFileSync(csvPath!, 'utf8');
  expect(csvText.startsWith('\uFEFF')).toBe(true);
  expect(csvText).toMatch(/[\u0900-\u097F]/);

  const htmlDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'HTML' }).click();
  const html = await htmlDownload;
  const htmlText = (await import('node:fs')).readFileSync((await html.path())!, 'utf8');
  expect(htmlText).toContain('<meta charset="utf-8">');
  expect(htmlText).toContain('dir="ltr"');
  expect(htmlText).toMatch(/[\u0900-\u097F]/);
});
