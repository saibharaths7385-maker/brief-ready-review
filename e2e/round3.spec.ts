import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Round 3 end-to-end: conflict intelligence, scope history, clarification
 *  answers and approval — one integrated workflow plus export/re-import
 *  and mobile reachability. Everything asserted is produced by the real
 *  deterministic engines; no fixtures are injected. */

const CONFLICTED =
  'Build an online shop with product search and login. The budget is ₹20,000 and the budget should be ₹45,000. ' +
  'Final delivery deadline is December 30 but final delivery deadline is January 15. ' +
  'Maximum 3 pages are allowed, exactly 5 pages are required.';

const REVISION =
  'Build an online shop with product search. Remove the login feature. Add online payments. The budget is ₹45,000.';

async function analyzeConflicted(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('#home-request').fill(CONFLICTED);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Analyze request' }).click();
}

test('round 3 integrated workflow: conflicts → clarification → approval → scope revision', async ({ page }) => {
  await analyzeConflicted(page);

  /* 1–2. The analysis workflow surfaces open conflicts. */
  await expect(page.getByText(/open requirement conflict/)).toBeVisible();

  /* 3. Conflict Center: three evidence-backed conflicts from the request. */
  await page.getByRole('button', { name: /Open conflict center/ }).click();
  await expect(page.getByRole('heading', { name: 'Conflict center' })).toBeVisible();
  const cards = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li');
  await expect(cards).toHaveCount(3);
  await expect(page.getByText('confirmed', { exact: true }).first()).toBeVisible();

  /* 4. Original context around the exact quote. */
  await cards.first().getByRole('button', { name: 'Original context' }).first().click();
  await expect(cards.first().locator('mark').first()).toBeVisible();

  /* 5. Acknowledge is recorded with history. */
  await cards.first().getByRole('button', { name: 'Acknowledge' }).click();
  await expect(cards.first().getByText('acknowledged', { exact: true }).first()).toBeVisible();

  /* 6–7. Record a client answer; the proposal is preview-only. */
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Clarification questions' })).toBeVisible();
  const scopeCard = page.locator('li').filter({ hasText: 'What is in scope, and what should explicitly be excluded?' }).first();
  await scopeCard.getByLabel('Client answer').fill('Exclude any blog or forum from this build.');
  await scopeCard.getByRole('button', { name: 'Record answer' }).click();
  await expect(page.getByText('Proposed update — preview only')).toBeVisible();
  await expect(page.getByText(/Readiness changes from \d+ to \d+/)).toBeVisible();
  await expect(page.getByText('proposed', { exact: true }).first()).toBeVisible();
  /* The accepted state is untouched until approval. */
  await page.getByRole('button', { name: 'Project brief' }).click();
  await expect(page.getByText('blog or forum')).toHaveCount(0);

  /* 8–9. Explicit approval applies atomically and regenerates the brief. */
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  await page.getByRole('button', { name: 'Approve update' }).click();
  await expect(page.getByText(/Update approved/)).toBeVisible();
  await page.getByRole('button', { name: 'Project brief' }).click();
  await expect(page.getByText('blog or forum').first()).toBeVisible();

  /* 10. Persistence across reload: answers, approval snapshot, conflict state. */
  await page.reload();
  await page.getByLabel('Switch project').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  await page.getByRole('button', { name: /Answer history/ }).click();
  await expect(page.getByText('Exclude any blog or forum from this build.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Conflict center', exact: true }).click();
  await expect(page.getByText('acknowledged', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  await expect(page.getByText('Clarification approval').first()).toBeVisible();

  /* 11. Submit a revision: new snapshot + comparison. */
  await page.getByRole('button', { name: 'Analysis studio' }).click();
  await page.locator('#client-message').fill(REVISION);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  await expect(page.getByText('v3', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Compare', exact: true }).click();

  /* 12. Added / removed / modified / unchanged with stable identity. */
  const changes = page.locator('li').filter({ hasText: /New in version|explicitly removed|changed from|carries it over unchanged|excluded in version/ });
  await expect(page.getByText('Add online payments').first()).toBeVisible();
  await expect(page.getByText(/explicitly removed in version 3/).first()).toBeVisible();
  await expect(page.getByText('Budget changed from ₹20,000 to ₹45,000.')).toBeVisible();
  await expect(page.getByText(/follow-up mode carries it over unchanged/).first()).toBeVisible();
  await expect(changes.first()).toBeVisible();

  /* Review action on a scope change. */
  await page.getByRole('button', { name: /Accept .*apply to requirements/ }).first().click();
  await expect(page.getByText('accepted', { exact: true }).first()).toBeVisible();

  /* Change report export. */
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export report' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('scope-change-report');
});

test('round 3 export and re-import preserves conflicts, snapshots and answers', async ({ page }) => {
  await analyzeConflicted(page);

  /* Acknowledge one conflict so state can be verified after the round trip. */
  await page.getByRole('button', { name: /Open conflict center/ }).click();
  const cards = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li');
  await expect(cards).toHaveCount(3);
  await cards.first().getByRole('button', { name: 'Acknowledge' }).click();
  await expect(cards.first().getByText('acknowledged', { exact: true }).first()).toBeVisible();

  /* Export the structured project JSON. */
  await page.getByRole('button', { name: 'Project brief' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON' }).click();
  const download = await downloadPromise;
  const jsonPath = await download.path();
  expect(jsonPath).toBeTruthy();
  const raw = JSON.parse(fs.readFileSync(jsonPath!, 'utf8')) as Record<string, unknown>;
  expect(Array.isArray(raw.snapshots)).toBe(true);
  expect((raw.snapshots as unknown[]).length).toBeGreaterThanOrEqual(1);
  expect((raw.conflicts as unknown[]).length).toBe(3);
  expect(raw.analysis).toBeTruthy();

  /* Wipe local storage, re-import, and verify the Round 3 collections. */
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  const tmp = path.join(os.tmpdir(), `briefready-e2e-${Date.now()}.json`);
  fs.copyFileSync(jsonPath!, tmp);
  await page.locator('input[type="file"]').setInputFiles(tmp);
  await expect(page.getByText(/Imported 1 project/)).toBeVisible();

  /* Import does not hijack the active project — select it explicitly. */
  await page.getByLabel('Switch project').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Conflict center', exact: true }).click();
  await expect(page.getByText('acknowledged', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  await expect(page.getByText('v1', { exact: true }).first()).toBeVisible();
  fs.rmSync(tmp, { force: true });
});

test('mobile: conflict center and scope tracker are reachable from the drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await page.getByRole('button', { name: 'Open navigation' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer.getByRole('button', { name: 'Conflict center', exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Conflict center', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Conflict center' })).toBeVisible();

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('button', { name: 'Scope changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Scope changes' })).toBeVisible();
});
