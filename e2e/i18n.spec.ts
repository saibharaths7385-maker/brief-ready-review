import { test, expect } from '@playwright/test';

/** i18n + command palette (M6/M7): language switch translates the shell live,
 *  with the honest capability badge and matrix still on show. */
test('command palette opens with Ctrl+K and navigates', async ({ page }) => {
  await page.goto('/');
  // wait for the shell listener to be attached before sending the shortcut
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette).toBeVisible();
  await palette.getByRole('option', { name: /Settings/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
});

test('interface language switch translates navigation with honest capability badges', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Interface language' }).click();
  const hindiOption = page.getByRole('option', { name: /Hindi/ });
  // honest capability badge: Hindi is full this round (interface + extraction)
  await expect(hindiOption).toContainText('Full');
  await hindiOption.click();
  // shell navigation is translated
  await expect(page.getByRole('button', { name: 'विश्लेषण स्टूडियो', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'परियोजना ब्रीफ', exact: true })).toBeVisible();
  // settings page in Hindi + the English capability matrix disclosure
  await page.getByRole('button', { name: 'सेटिंग्स', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'सेटिंग्स', exact: true })).toBeVisible();
  await expect(page.getByText('detection only (script recognised)').first()).toBeVisible();
  await expect(page.getByText('✓ interface + extraction').first()).toBeVisible();
  await expect(page.getByText('✓ extraction (interface English)').first()).toBeVisible();
});
