/**
 * Captures the figures used in the requirement compliance report:
 * home, Hindi studio, Kannada studio, brief editor, settings matrix,
 * overview dashboard. Requires a dev/preview server on port 4173.
 *
 * Run from repo root:  node scripts/screenshots.mjs
 * Output: /home/user/report-img/*.png
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = '/home/user/report-img';
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173/';

const HI = 'हमें एक ऑनलाइन स्टोर चाहिए जिसमें लॉगिन, सर्च और रिपोर्ट शामिल होने चाहिए। बजट ₹40,000 तक है। अंतिम तिथि 15 मार्च 2027 है। ऑनलाइन चैट सुविधा शामिल नहीं है। एक मॉडर्न डिज़ाइन चाहिए।';
const KN = 'ನಮಗೆ ಲಾಗಿನ್, ಹುಡುಕಾಟ ಮತ್ತು ವರದಿ ಇರಬೇಕು। ಬಜೆಟ್ ₹40,000 ವರೆಗೆ। ಕೊನೆಯ ದಿನಾಂಕ 15 ಮಾರ್ಚ್ 2027। ಆನ್‌ಲೈನ್ ಚಾಟ್ ಇಲ್ಲ।';

const log = (m) => console.log(m);

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 2
});

async function shot(name) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(`shot ${name}`);
}

try {
  /* 1 — home hero (fresh) */
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor({ timeout: 20000 });
  await shot('01-home');

  /* 2 — Hindi analysis in the studio */
  await page.getByLabel('Client request').fill(HI);
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).waitFor();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByText('Evidence detail').waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await shot('02-studio-hindi');

  /* 3 — Kannada analysis (same studio, new input) */
  const box = page.locator('#client-message');
  await box.fill(KN);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.waitForTimeout(1500);
  await shot('03-studio-kannada');

  /* 4 — brief editor (Hindi quotations, स्रोत labels — re-run Hindi for the brief) */
  await box.fill(HI);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Project brief', exact: true }).click();
  await page.getByRole('heading', { name: 'Brief editor' }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  await shot('04-brief');

  /* 5 — settings capability matrix */
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  await page.getByText('✓ interface + extraction').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot('05-settings');

  /* 6 — overview dashboard (now populated with the saved analyses) */
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  await shot('06-overview');

  log('ALL_OK');
} catch (e) {
  log('ERROR: ' + e.message);
  await page.screenshot({ path: `${OUT}/99-error.png` }).catch(() => {});
} finally {
  await browser.close();
}
