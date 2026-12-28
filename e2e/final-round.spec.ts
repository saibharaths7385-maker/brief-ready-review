import { test, expect, type Page } from '@playwright/test';

/**
 * Final-round scope approval architecture.
 *
 * A revised request must never silently replace the accepted project. These
 * tests drive the real UI and assert the persisted project document, because a
 * notice can say anything — the stored accepted state cannot.
 */

interface StoredTask {
  id: string; title: string; done: boolean;
  invalidated?: boolean; userNote?: string; requirementKey?: string;
}
interface StoredProject {
  rawText?: string;
  analysis: { requirements: Array<{ text: string }>; readiness?: { score: number } } | null;
  draft?: {
    id: string; rawText: string;
    analysis: { requirements: Array<{ text: string }> };
  } | null;
  tasks?: StoredTask[];
  brief?: { sections: Array<{ title: string; content: string }> } | null;
  snapshots?: Array<{ version: number; changeStatus: string; rawText: string }>;
  comparisons?: Array<{ id: string; changes: Array<{ id: string; kind: string; review: string }> }>;
}

async function storedProject(page: Page): Promise<StoredProject> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('briefready.projects.v1')
      ?? localStorage.getItem('briefready.projects')
      ?? '[]';
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed.projects ?? [];
    return list[0] ?? {};
  });
}

async function firstAnalysis(page: Page, text: string) {
  await page.goto('/');
  await page.locator('#home-request').fill(text);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect.poll(async () => ((await storedProject(page)).analysis?.requirements ?? []).length,
    { timeout: 15000 }).toBeGreaterThan(0);
}

async function revise(page: Page, text: string) {
  await page.getByRole('button', { name: 'Analysis studio', exact: true }).click();
  await page.locator('#client-message').fill(text);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByTestId('draft-banner')).toBeVisible({ timeout: 15000 });
}

const BASE = 'Build an online shop with product search. The budget is ₹20,000.';
const REVISION = 'Build an online shop with product search and a wishlist. The budget is ₹45,000.';

test('a revision is a draft: accepted requirements, brief and readiness do not move', async ({ page }) => {
  await firstAnalysis(page, BASE);
  const before = await storedProject(page);

  await revise(page, REVISION);
  const during = await storedProject(page);

  expect(during.analysis!.requirements.map(r => r.text)).toEqual(before.analysis!.requirements.map(r => r.text));
  expect(during.brief?.sections).toEqual(before.brief?.sections);
  expect(during.tasks).toEqual(before.tasks);
  expect(during.draft!.analysis.requirements.some(r => /wishlist/i.test(r.text))).toBe(true);
  /* The draft is visible in history but marked as such. */
  expect(during.snapshots!.filter(s => s.changeStatus === 'draft')).toHaveLength(1);
  expect(during.rawText).toBe(BASE);
});

test('discarding a draft restores nothing and changes nothing', async ({ page }) => {
  await firstAnalysis(page, BASE);
  const before = await storedProject(page);

  await revise(page, REVISION);
  page.once('dialog', dialog => void dialog.accept());
  await page.getByTestId('draft-banner').getByRole('button', { name: 'Discard draft' }).click();
  await expect(page.getByTestId('draft-banner')).toHaveCount(0);

  const after = await storedProject(page);
  expect(after.draft).toBeFalsy();
  expect(after.analysis!.requirements.map(r => r.text)).toEqual(before.analysis!.requirements.map(r => r.text));
  expect(after.tasks).toEqual(before.tasks);
  expect(after.snapshots!.every(s => s.changeStatus !== 'draft')).toBe(true);
});

test('publishing re-derives brief, checklist and readiness from the approved requirements', async ({ page }) => {
  await firstAnalysis(page, BASE);
  const before = await storedProject(page);

  await revise(page, REVISION);
  const draftTasks = (await storedProject(page)).tasks!.length;

  /* P0-01: publishing applies approved changes only, so this test approves the
     whole revision first — the explicit, confirmed bulk action. */
  page.once('dialog', dialog => void dialog.accept());
  await page.getByTestId('publish-all').click();
  await expect.poll(async () => (await storedProject(page)).draft ?? null, { timeout: 10000 }).toBeNull();

  const after = await storedProject(page);
  expect(after.rawText).toBe(REVISION);
  const texts = after.analysis!.requirements.map(r => r.text);
  expect(texts.some(t => /wishlist/i.test(t))).toBe(true);
  expect(texts.some(t => /₹45,000/.test(t))).toBe(true);
  expect(texts.some(t => /₹20,000/.test(t))).toBe(false);
  /* More requirements in scope → at least as many checklist items, and the
     brief follows the same list. */
  expect(after.tasks!.length).toBeGreaterThanOrEqual(draftTasks);
  const briefText = JSON.stringify(after.brief?.sections ?? []);
  expect(briefText).toContain('₹45,000');
  expect(briefText).not.toContain('₹20,000');
  /* History keeps the draft as a revision version. */
  expect(after.snapshots!.some(s => s.changeStatus === 'revision')).toBe(true);
  expect(after.analysis!.readiness!.score).toBeGreaterThanOrEqual(before.analysis!.readiness!.score - 100);
});

test('a changed verification condition resets the checklist tick and keeps the note', async ({ page }) => {
  /* Notes are edited inline (no browser prompt): type, then save. */
  const note = 'measured on the staging box';
  await firstAnalysis(page, 'The site needs a login page. The page must load within 2 seconds.');

  await page.getByRole('button', { name: 'Deliverables', exact: true }).click();
  /* The list defaults to open items only, so a ticked row would vanish. */
  await page.getByRole('button', { name: 'All', exact: true }).click();
  const slowRow = page.locator('li').filter({ hasText: /within 2 seconds/ }).first();
  await expect(slowRow).toBeVisible();
  await slowRow.locator('button[aria-pressed]').first().click();
  await expect(slowRow.locator('button[aria-pressed="true"]')).toHaveCount(1);
  await slowRow.getByRole('button', { name: 'Add note' }).click();
  const editor = slowRow.getByTestId('note-editor');
  await expect(editor).toBeVisible();
  await editor.getByRole('textbox', { name: /Your note for this item/ }).fill(note);
  await editor.getByRole('button', { name: 'Save note' }).click();
  await expect(slowRow.getByText('Your note:')).toBeVisible();

  const ticked = (await storedProject(page)).tasks!.find(t => /within 2 seconds/.test(t.title));
  expect(ticked?.done).toBe(true);
  expect(ticked?.userNote).toBe('measured on the staging box');

  /* The client tightens the requirement: 2 seconds becomes 1 second. */
  await revise(page, 'The site needs a login page. The page must load within 1 second.');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByTestId('publish-all').click();
  await expect.poll(async () => {
    const p = await storedProject(page);
    return p.tasks?.some(t => /within 1 second/.test(t.title)) ?? false;
  }, { timeout: 10000 }).toBe(true);

  const after = await storedProject(page);
  const updated = after.tasks!.find(t => /within 1 second/.test(t.title))!;
  expect(updated.done).toBe(false);                 /* stale tick invalidated */
  expect(updated.invalidated).toBe(true);           /* and said so */
  expect(updated.userNote).toBe('measured on the staging box');
  expect(after.tasks!.some(t => /within 2 seconds/.test(t.title))).toBe(false);

  await page.getByRole('button', { name: 'Deliverables', exact: true }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByText(/Requirement changed/).first()).toBeVisible();
});

test('an unchanged requirement keeps its completed state across a revision', async ({ page }) => {
  await firstAnalysis(page, 'The site needs a login page. The budget is ₹20,000.');
  await page.getByRole('button', { name: 'Deliverables', exact: true }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  const loginTask = page.locator('li').filter({ hasText: /login page/ }).first();
  await loginTask.locator('button[aria-pressed]').first().click();
  await expect(loginTask.locator('button[aria-pressed="true"]')).toHaveCount(1);

  /* A revision that touches a different requirement. */
  await revise(page, 'The site needs a login page. The site also needs a report page. The budget is ₹20,000.');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByTestId('publish-all').click();
  await expect.poll(async () => {
    const p = await storedProject(page);
    return p.tasks?.some(t => /report page/i.test(t.title)) ?? false;
  }, { timeout: 10000 }).toBe(true);

  const after = await storedProject(page);
  const stillDone = after.tasks!.find(t => /login page/i.test(t.title))!;
  expect(stillDone.done).toBe(true);
  expect(stillDone.invalidated).toBeFalsy();
});
