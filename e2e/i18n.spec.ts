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
  await page.getByTestId('language-menu').click();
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
  /* The coverage matrix is measured, not asserted: full catalogs show 100%,
     core-shell languages show their real key count, and every language that
     advertises extraction has a rule table. */
  await expect(page.getByText(/Full · 120\/120 \(100%\)/).first()).toBeVisible();
  await expect(page.getByText(/Core · 37\/120 \(30%\)/).first()).toBeVisible();
  await expect(page.getByText('— verbatim only')).toHaveCount(0);
  await expect(page.getByTestId('language-coverage-summary')).toContainText('13 languages listed');
  await expect(page.getByTestId('language-coverage-summary')).toContainText('9 read by the voice interpreter');
});

test('three independent language preferences are exposed and persist', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.locator('#settings-locale').selectOption('kn');
  await page.locator('#settings-input-locale').selectOption('ta');
  await page.locator('#settings-brief-locale').selectOption('hi');
  /* Interface is Kannada, input preference Tamil, report Hindi — all at once. */
  await expect(page.getByRole('button', { name: 'ಅವಲೋಕನ', exact: true })).toBeVisible();
  await page.reload();
  /* Reload lands on the overview; open Settings again in the new language. */
  await page.getByRole('button', { name: 'ಸೆಟ್ಟಿಂಗ್ಸ್', exact: true }).click();
  await expect(page.locator('#settings-locale')).toHaveValue('kn');
  await expect(page.locator('#settings-input-locale')).toHaveValue('ta');
  await expect(page.locator('#settings-brief-locale')).toHaveValue('hi');
});

test('Arabic switches the whole document right-to-left and back', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('language-menu').click();
  await page.getByRole('option', { name: /Arabic/ }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  /* Arabic shell: the settings label is translated, so the UI is usable RTL. */
  await expect(page.getByRole('button', { name: 'الإعدادات', exact: true })).toBeVisible();
  await page.getByTestId('language-menu').click();
  await page.getByRole('option', { name: /English/ }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('P1-03: romanised Hindi is named and its extraction basis is disclosed', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-request').fill('Humein ek e-commerce website chahiye jisme product search ho. Budget 20,000 rupees hai aur deadline 15 January 2027 hai.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await expect(page.getByText(/Detected language: Hindi \(romanised\)/)).toBeVisible();
  await expect(page.getByText(/Romanised spelling has no script-specific rule table/)).toBeVisible();
  /* The figure and the date are still read out of the romanised request. */
  await expect(page.getByText(/20,000/).first()).toBeVisible();
});
