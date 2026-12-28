/**
 * Figures for the Round 3 delivery report.
 *
 * Captures the three implemented commitments on the real build:
 *   01 home · 02 conflict detected · 03 conflict resolved (brief updated) ·
 *   04 clarification question with highlighted evidence · 05 scope comparison
 *   06 brief after resolution · 07 mobile conflict center
 *
 * Requires a preview server on port 4173 (`npx vite preview --port 4173`).
 * Run from repo root: node scripts/report-shots.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = '/home/user/report-img';
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173/';

const CONFLICT = 'We need a college attendance website for students. Budget is ₹20,000. Budget is ₹45,000.';
const REVISION = 'We need a college attendance website for students with a leave-request form. Budget is ₹45,000.';
const VAGUE = 'Build a modern, user-friendly college attendance website for students and teachers.';

const log = (m) => console.log(m);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2 });

const shot = async (name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(`shot ${name}`);
};

/** Fill the request and run a real analysis (home → studio → analyse). */
const analyze = async (text) => {
  const home = page.locator('#home-request');
  if (await home.count()) {
    await home.fill(text);
    await page.getByRole('button', { name: 'Start analysis' }).click();
    await page.getByRole('heading', { name: 'Analysis studio' }).waitFor({ timeout: 15000 });
  }
  await page.locator('#client-message').fill(text);
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.waitForTimeout(1600);
};

try {
  /* 01 — entry point */
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor({ timeout: 20000 });
  await shot('01-home');

  /* 02 — conflict detected */
  await analyze(CONFLICT);
  await page.getByRole('button', { name: /Open conflict center/ }).click();
  await page.getByRole('heading', { name: 'Conflict center' }).waitFor({ timeout: 15000 });
  await shot('02-conflict');

  /* 03 — resolution panel open (both statements visible while choosing) */
  const card = page.getByRole('list', { name: 'Detected conflicts' }).locator('> li').first();
  await card.getByRole('button', { name: 'Resolve' }).click();
  await card.getByTestId('conflict-decision-panel').waitFor();
  await shot('03-conflict-resolution');

  /* 04 — resolved: one budget stays, the brief follows */
  await card.getByTestId('conflict-decision-panel').getByRole('button', { name: 'Apply resolution' }).click();
  await page.waitForTimeout(1200);
  await shot('04-conflict-resolved');

  /* 08 — the resolved conflict on a phone, same session (real records) */
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('button', { name: 'Conflict center', exact: true }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/08-mobile-conflict.png` });
  log('shot 08-mobile-conflict');
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.waitForTimeout(400);

  await page.getByRole('button', { name: 'Project brief', exact: true }).click();
  await page.waitForTimeout(900);
  await shot('05-brief-after-resolution');

  /* 06 — revision compared: additions, modifications, removals */
  await page.getByRole('button', { name: 'Analysis studio', exact: true }).click();
  await analyze(REVISION);
  await page.getByRole('button', { name: 'Scope changes', exact: true }).click();
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await page.waitForTimeout(1400);
  await shot('06-scope-compare');

  /* 07 — clarification question built from a vague phrase, with the source
   *      sentence highlighted at the exact offsets */
  await page.getByRole('button', { name: 'Analysis studio', exact: true }).click();
  await analyze(VAGUE);
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  /* Full page, then a tight crop of the question card so the highlight is legible
     in print. */
  await page.getByTestId('question-evidence').first().scrollIntoViewIfNeeded();
  await shot('07-clarification-questions');
  const evidenceCard = page.getByTestId('question-evidence').first()
    .locator('xpath=ancestor::li[1]');
  await evidenceCard.screenshot({ path: `${OUT}/07-clarification-evidence.png` });
  log('shot 07-clarification-evidence');

  /* 08 — mobile view of the same conflict workflow */

  log('ALL_OK');
} catch (e) {
  log('ERROR: ' + e.message);
  await page.screenshot({ path: `${OUT}/99-error.png` }).catch(() => {});
} finally {
  await browser.close();
}
