import { test, expect } from '@playwright/test';

/** Mobile layout (M13): single-panel studio, drawer/bottom nav, touch targets. */
test.use({ viewport: { width: 390, height: 844 } });

test('mobile: overview, drawer navigation and single-panel studio', async ({ page }) => {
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

  // Studio on mobile: tabbed single-panel layout
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('button', { name: 'Analysis studio' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
  const tabs = page.getByRole('tablist', { name: 'Studio panels' });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole('tab', { name: /Requirements/ })).toBeVisible();
  await tabs.getByRole('tab', { name: /Inspector/ }).click();
  // switching tabs must not throw; inspector panel becomes the active one
  await expect(tabs.getByRole('tab', { name: /Inspector/ })).toHaveAttribute('aria-selected', 'true');
});

