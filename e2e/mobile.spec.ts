import { test, expect } from '@playwright/test';

/** Mobile layout (M13): single-panel studio, drawer/bottom nav, touch targets. */
test.use({ viewport: { width: 390, height: 844 } });

test('mobile: overview, drawer navigation and single-panel studio', async ({ page }) => {
  const editedRequirement = 'User-edited checkout interpretation';
  await page.addInitScript((editedText) => { window.prompt = () => editedText; }, editedRequirement);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Turn vague requests into/i })).toBeVisible();

  // Bottom nav (hidden on desktop) is visible on mobile
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();

  // Open the mobile drawer via the topbar menu button and reach Settings
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();

  // Studio navigation stays synchronized across its top tabs and panel footers.
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('button', { name: 'Analysis studio' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  const topNavigation = page.getByRole('navigation', { name: 'Studio panel navigation' });
  const topTabs = topNavigation.getByRole('tablist', { name: 'Studio panels' });
  const inputPanel = page.locator('section[aria-label="Original request panel"]');
  const requirementsPanel = page.locator('section[aria-label="Requirements panel"]');
  const inspectorPanel = page.locator('section[aria-label="Evidence and intelligence panel"]');
  const clientMessage = 'Build a bakery ecommerce website with online ordering and payment. Budget $8,000; launch in six weeks.';

  await expect(topNavigation).toBeVisible();
  await expect(topTabs.getByRole('tab', { name: '1 · Message' })).toHaveAttribute('aria-selected', 'true');
  await expect(topNavigation.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
  await page.getByLabel('Client request').fill(clientMessage);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(requirementsPanel).toContainText('Requirement completeness');

  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [panel, navigation] of [
    [inputPanel, 'Message panel navigation'],
    [requirementsPanel, 'Requirements panel navigation'],
    [inspectorPanel, 'Inspector panel navigation']
  ] as const) {
    await expect(panel).toBeVisible();
    await expect(page.getByRole('navigation', { name: navigation })).toBeVisible();
  }

  await topTabs.getByRole('tab', { name: '2 · Requirements' }).click();
  await expect(topTabs.getByRole('tab', { name: '2 · Requirements' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('navigation', { name: 'Requirements panel navigation' })
    .getByRole('tab', { name: '2 · Requirements' })).toHaveAttribute('aria-selected', 'true');

  const firstRequirement = requirementsPanel.locator('article').first();
  await firstRequirement.getByRole('button').first().click();
  await expect(inputPanel.locator('mark')).toBeAttached();
  await firstRequirement.getByRole('button', { name: 'Edit interpretation' }).click();
  const editedCard = requirementsPanel.locator('article').filter({ hasText: editedRequirement });
  await expect(editedCard).toBeVisible();

  await page.getByRole('navigation', { name: 'Requirements panel navigation' })
    .getByRole('button', { name: 'Next: 3 · Inspector' }).click();
  await expect(topTabs.getByRole('tab', { name: '3 · Inspector' })).toHaveAttribute('aria-selected', 'true');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(inspectorPanel).toBeVisible();
  await page.getByRole('navigation', { name: 'Inspector panel navigation' })
    .getByRole('button', { name: 'Previous: 2 · Requirements' }).click();
  await expect(requirementsPanel).toBeVisible();
  await expect.poll(async () => (await requirementsPanel.boundingBox())?.y ?? Infinity).toBeLessThan(100);

  await page.getByRole('navigation', { name: 'Requirements panel navigation' })
    .getByRole('button', { name: 'Previous: 1 · Message' }).click();
  await expect(inputPanel).toBeVisible();
  await expect(page.getByLabel('Client request')).toHaveValue(clientMessage);
  await expect(inputPanel.locator('mark')).toBeAttached();

  await page.getByRole('navigation', { name: 'Message panel navigation' })
    .getByRole('button', { name: 'Next: 2 · Requirements' }).click();
  await expect(requirementsPanel).toBeVisible();
  await expect(requirementsPanel).toContainText('Requirement completeness');
  await page.getByRole('navigation', { name: 'Requirements panel navigation' })
    .getByRole('button', { name: 'Next: 3 · Inspector' }).click();
  await expect(inspectorPanel).toBeVisible();
  await expect(inspectorPanel.getByText(editedRequirement, { exact: true })).toBeVisible();
});

