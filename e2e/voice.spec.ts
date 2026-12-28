import { test, expect } from '@playwright/test';

/**
 * §8: recording requires a dated acknowledgement that the conversation may be
 * transcribed. Every test except the consent test itself pre-seeds it, because
 * that is what a returning reviewer's browser looks like.
 */
test.beforeEach(async ({ page }, testInfo) => {
  if (/consent/i.test(testInfo.title)) return;
  await page.addInitScript(() => {
    try { window.localStorage.setItem('briefready.voice.consent.v1', '2026-12-22T00:00:00.000Z'); } catch { /* ignore */ }
  });
});

/**
 * Voice input in a real browser, driven by an injected fake recogniser.
 *
 * What this proves: the panel's relationship with a provider — capability
 * gating, start/stop, text never being lost, the confirmation before an append,
 * the honest "unavailable" state, and the restart cap. What it does NOT prove:
 * recognition accuracy, which needs real recorded audio (see
 * development/VOICE_TEST_REPORT.md, V13).
 */

const FAKE = `
  class FakeRecognition {
    constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
    start() {
      window.__voiceStarts = (window.__voiceStarts || 0) + 1;
      const interim = [{ transcript: 'Include a chat', confidence: 0.4 }];
      interim.isFinal = false;
      setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [interim] }), 20);
      const final = [{ transcript: 'Include a chat feature if the budget allows.', confidence: 0.92 }];
      final.isFinal = true;
      setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 60);
    }
    stop() {}
    abort() {}
  }
  /* Chromium exposes SpeechRecognition as well as the webkit alias; both must
     be replaced or the real recogniser would be used and never answer. */
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
`;

async function openStudio(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Analysis studio' })).toBeVisible();
}

test('dictation is editable, confirmed and analysed as speech-derived text', async ({ page }) => {
  await page.addInitScript(FAKE);
  await openStudio(page);

  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await expect(panel).toBeVisible();
  /* Privacy disclosure is shown before anything is recorded. */
  await expect(panel.getByText(/browser vendor’s speech service|browser vendor's speech service/)).toBeVisible();
  await expect(panel.getByText(/not a word-for-word recording/)).toBeVisible();

  await panel.getByRole('button', { name: 'Start recording' }).click();
  const transcript = panel.getByLabel(/Recognised text/);
  await expect(transcript).toHaveValue(/chat feature if the budget allows/, { timeout: 5000 });

  /* The reviewer corrects the transcript; the correction is what is accepted. */
  await transcript.fill('Include a chat feature if the budget allows, and export to PDF.');
  await panel.getByRole('button', { name: 'Stop' }).click();
  await expect(panel.getByText(/Paused|Ready/).first()).toBeVisible();

  page.once('dialog', dialog => void dialog.accept());
  await panel.getByRole('button', { name: 'Use this text' }).click();

  const message = page.locator('#client-message');
  await expect(message).toHaveValue(/export to PDF/);
  await expect(message).toHaveValue(/Build an online shop with product search/);
  await expect(page.getByText('Speech-derived text added to the message', { exact: false })).toBeVisible();
  /* V06: the message is labelled as coming from a reviewed transcript. */
  await expect(page.getByText(/Speech-derived text · reviewed before analysis/)).toBeVisible();

  await page.getByRole('button', { name: 'Analyze request' }).click();
  /* Closed loop: the dictated conditional wording stays conditional. */
  await expect(page.getByText(/conditional/i).first()).toBeVisible();
  await expect(page.getByText(/Speech-derived text · reviewed before analysis/)).toBeVisible();
});

test('without a recogniser the panel says so instead of pretending to record', async ({ page }) => {
  await page.addInitScript(`
    delete window.webkitSpeechRecognition;
    delete window.SpeechRecognition;
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
  `);
  await openStudio(page);

  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await expect(panel.getByText(/does not expose the Web Speech API/)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Start recording' })).toHaveCount(0);
  await expect(panel.getByText(/Nothing is recorded and nothing is sent anywhere/)).toBeVisible();
});

test('a recogniser that keeps ending cannot produce an endless restart loop', async ({ page }) => {
  await page.addInitScript(`
    class EndingRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        window.__voiceStarts = (window.__voiceStarts || 0) + 1;
        setTimeout(() => this.onend && this.onend(), 10);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = EndingRecognition;
    window.webkitSpeechRecognition = EndingRecognition;
  `);
  await openStudio(page);
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByText(/Recording stopped after several silent restarts/)).toBeVisible({ timeout: 8000 });
  const starts = await page.evaluate(() => (window as unknown as { __voiceStarts?: number }).__voiceStarts ?? 0);
  expect(starts).toBeLessThanOrEqual(4);
  await expect(panel.getByRole('button', { name: 'Start recording' })).toBeVisible();
});

test('the voice panel is usable on a small screen', async ({ page }) => {
  await page.addInitScript(FAKE);
  await page.setViewportSize({ width: 390, height: 844 });
  await openStudio(page);
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/chat/, { timeout: 5000 });
  const box = await panel.boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(390);
});

test('V07: an answer can be dictated and still needs explicit approval', async ({ page }) => {
  await page.addInitScript(`
    class FakeRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'Exclude any blog or forum from this build.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 40);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
  `);
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search and login. We might support payments later.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Clarification questions' })).toBeVisible();

  const card = page.getByRole('list', { name: 'Prioritized clarification questions' }).locator('> li').first();
  await card.getByRole('button', { name: /Dictate answer/ }).click();
  await card.getByRole('button', { name: 'Start recording' }).click();
  await expect(card.locator('textarea').last()).toHaveValue(/blog or forum/, { timeout: 5000 });
  await card.getByRole('button', { name: 'Stop' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await card.getByRole('button', { name: 'Use this text' }).click();

  /* The answer box holds the dictated text, but nothing has been approved yet. */
  const answerBox = card.getByLabel('Client answer');
  await expect(answerBox).toHaveValue(/blog or forum/);
  await expect(page.getByText('no recorded answers', { exact: false }).or(page.getByText('0 recorded answer'))).toBeVisible();
  await card.getByRole('button', { name: 'Record answer' }).click();
  /* Approval gate unchanged: the proposal is still preview-only. */
  await expect(page.getByText('Proposed update — preview only')).toBeVisible();
});

test('R2/R4 in the browser: late final results are kept and a refused start never says Listening', async ({ page }) => {
  /* A recogniser that delivers one segment synchronously and a second one only
     after stop(), and which reports a permission failure for the second run. */
  await page.addInitScript(`
    window.__mode = 'normal';
    class SlowFinalRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        window.__starts = (window.__starts || 0) + 1;
        if (window.__mode === 'deny') {
          setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }, 20);
          return;
        }
        const first = [{ transcript: 'The budget is forty five thousand rupees', confidence: 0.9 }];
        first.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [first] }), 20);
      }
      stop() {
        const late = [{ transcript: 'and delivery is in March', confidence: 0.9 }];
        late.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [late] }), 30);
      }
      abort() {}
    }
    window.SpeechRecognition = SlowFinalRecognition;
    window.webkitSpeechRecognition = SlowFinalRecognition;
  `);
  await openStudio(page);
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/forty five thousand/, { timeout: 5000 });
  await panel.getByRole('button', { name: 'Stop' }).click();
  /* The last segment arrives after Stop; it must still reach the editor. */
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/delivery is in March/, { timeout: 5000 });
  page.once('dialog', dialog => void dialog.accept());
  await panel.getByRole('button', { name: 'Use this text' }).click();
  await expect(page.locator('#client-message')).toHaveValue(/and delivery is in March/);

  /* Second run: the recogniser refuses. The panel must not claim to listen. */
  await page.evaluate(() => { (window as unknown as { __mode: string }).__mode = 'deny'; });
  await page.getByRole('button', { name: /Voice input/ }).click();
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByText(/Microphone permission was blocked|Allow it/)).toBeVisible({ timeout: 5000 });
  await expect(panel.getByText(/Listening/)).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Start recording' })).toBeVisible();
});

test('§4 in the browser: a code-switched request is read without being rewritten', async ({ page }) => {
  await page.addInitScript(`
    class MixedRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು, but payment gateway nahi chahiye.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = MixedRecognition;
    window.webkitSpeechRecognition = MixedRecognition;
  `);
  await openStudio(page);
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/Kannada support/, { timeout: 5000 });
  await panel.getByRole('button', { name: 'Stop' }).click();

  const reading = panel.getByTestId('mixed-reading');
  await expect(reading).toBeVisible({ timeout: 5000 });
  await expect(reading).toContainText('attendance website');
  await expect(reading).toContainText('₹20,000');
  await expect(reading).toContainText('Kannada support');
  await expect(reading).toContainText('payment gateway');
  /* The transcript keeps both scripts; nothing was translated. */
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/ಬೇಕು/);
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/nahi chahiye/);
});

test('§5: the landing page has the microphone, and it fills the request box', async ({ page }) => {
  await page.addInitScript(`
    class LandingRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'We need a booking site with login.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = LandingRecognition;
    window.webkitSpeechRecognition = LandingRecognition;
  `);
  await page.goto('/');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  /* §3: the speech language is chosen explicitly. */
  await expect(panel.getByLabel('Speech language')).toBeVisible();
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/booking site/, { timeout: 5000 });
  await panel.getByRole('button', { name: 'Stop' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await panel.getByRole('button', { name: 'Use this text' }).click();
  await expect(page.locator('#home-request')).toHaveValue(/booking site with login/);
});

test('§6: the assistant walks questions one at a time and never self-approves', async ({ page }) => {
  await page.addInitScript(`
    class AssistantRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'Exclude any blog or forum from this build.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = AssistantRecognition;
    window.webkitSpeechRecognition = AssistantRecognition;
  `);
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search and login. We might add payments later.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();

  await page.getByRole('button', { name: 'Start assistant' }).click();
  const step = page.getByTestId('assistant-step');
  await expect(step).toBeVisible();
  await expect(step.getByText(/Question 1 of \d+/)).toBeVisible();
  const firstQuestion = await step.locator('p.font-semibold').innerText();

  /* Dictate the answer; it lands in the assistant's box, not in scope. */
  await step.getByRole('button', { name: /Dictate answer/ }).click();
  await step.getByRole('button', { name: 'Start recording' }).click();
  await expect(step.getByLabel(/Recognised text/)).toHaveValue(/blog or forum/, { timeout: 5000 });
  await step.getByRole('button', { name: 'Stop' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await step.getByRole('button', { name: 'Use this text' }).click();
  await expect(step.getByRole('textbox', { name: /Answer/ })).toHaveValue(/blog or forum/);

  /* Recording the answer is the approval step: it produces a proposal, not scope. */
  await step.getByRole('button', { name: 'Record answer' }).click();
  await expect(page.getByText('Proposed update — preview only')).toBeVisible();

  /* The assistant advances to the next unanswered question. */
  await expect(page.getByTestId('assistant-step').getByText(/Question 2 of \d+/)).toBeVisible();
  const secondQuestion = await page.getByTestId('assistant-step').locator('p.font-semibold').innerText();
  expect(secondQuestion).not.toBe(firstQuestion);
});

test('§7: a dictated answer keeps its speech provenance and is labelled', async ({ page }) => {
  await page.addInitScript(`
    class ProvenanceRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'Exclude any blog or forum from this build.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = ProvenanceRecognition;
    window.webkitSpeechRecognition = ProvenanceRecognition;
  `);
  await page.goto('/');
  await page.locator('#home-request').fill('Build an online shop with product search and login.');
  await page.getByRole('button', { name: 'Start analysis' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();
  await page.getByRole('button', { name: 'Clarification questions', exact: true }).click();

  const card = page.getByRole('list', { name: 'Prioritized clarification questions' }).locator('> li').first();
  await card.getByRole('button', { name: /Dictate answer/ }).click();
  await card.getByRole('button', { name: 'Start recording' }).click();
  await expect(card.getByLabel(/Recognised text/)).toHaveValue(/blog or forum/, { timeout: 5000 });
  await card.getByRole('button', { name: 'Stop' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await card.getByRole('button', { name: 'Use this text' }).click();
  await card.getByRole('button', { name: 'Record answer' }).click();

  /* The answer is stored with the transcript it came from and shown as such. */
  await expect(card.getByText('speech-derived')).toBeVisible();
  const stored = await page.evaluate(() => {
    const raw = window.localStorage.getItem('briefready.projects.v1') ?? window.localStorage.getItem('briefready:projects');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { projects?: Array<{ answers?: Array<{ speechProvenance?: { provider?: string } }> }> } | Array<{ answers?: unknown }>;
    const projects = Array.isArray(parsed) ? parsed : parsed.projects ?? [];
    for (const project of projects) {
      const answers = (project as { answers?: Array<{ speechProvenance?: { provider?: string; transcriptVersionId?: string } }> }).answers ?? [];
      const withProvenance = answers.find(answer => answer.speechProvenance);
      if (withProvenance) return withProvenance.speechProvenance ?? null;
    }
    return null;
  });
  expect(stored?.provider).toBe('browser');
});


test('§8: the microphone needs consent, and the disclosure says where the audio goes', async ({ page }) => {
  await page.addInitScript(`
    class ConsentRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {}
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = ConsentRecognition;
    window.webkitSpeechRecognition = ConsentRecognition;
  `);
  await page.goto('/');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });

  /* Honest disclosure: BriefReady stores no audio; the browser's service does the words. */
  await expect(panel.getByTestId('audio-disclosure')).toContainText('never uploads audio');
  await expect(panel.getByTestId('audio-disclosure')).toContainText('browser’s speech service');

  /* Without consent the microphone cannot be started. */
  const start = panel.getByRole('button', { name: 'Start recording' });
  await expect(start).toBeDisabled();
  await expect(panel.getByText('Before the first recording')).toBeVisible();

  await panel.getByRole('button', { name: /I have the client’s permission/ }).click();
  await expect(start).toBeEnabled();
  await expect(panel.getByText(/Consent recorded/)).toBeVisible();

  /* Withdrawal removes consent and the ability to record. */
  await panel.getByRole('button', { name: 'Withdraw' }).click();
  await expect(panel.getByRole('button', { name: 'Start recording' })).toBeDisabled();
});

for (const theme of ['light', 'dark', 'midnight', 'warm', 'contrast']) {
  test(`§5: the voice panel is legible in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript(`
      try {
        /* loadSettings() merges over defaults, so a partial object is fine. */
        window.localStorage.setItem('briefready.settings', JSON.stringify({ theme: '${theme}' }));
      } catch {}
      class ThemeRecognition {
        constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
        start() {}
        stop() {}
        abort() {}
      }
      window.SpeechRecognition = ThemeRecognition;
      window.webkitSpeechRecognition = ThemeRecognition;
    `);
    await page.goto('/');
    await page.getByRole('button', { name: /Voice input/ }).click();
    const panel = page.getByRole('region', { name: 'Voice input' });
    await expect(panel).toBeVisible();
    await expect(panel.getByLabel('Speech language')).toBeVisible();
    await expect(panel.getByTestId('audio-disclosure')).toBeVisible();

    /* The panel must follow the theme, and its text must not be invisible. */
    const settings = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="audio-disclosure"]') as HTMLElement | null;
      if (!el) return null;
      const style = getComputedStyle(el);
      return {
        theme: document.documentElement.dataset.theme ?? '',
        classDark: document.documentElement.classList.contains('dark'),
        colour: style.color,
        background: getComputedStyle(el.parentElement ?? el).backgroundColor,
      };
    });
    expect(settings).not.toBeNull();
    expect(settings!.theme).toBe(theme);
    /* A readable colour is either clearly dark or clearly light, never mid-grey. */
    const parts = (settings!.colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    expect(parts).toHaveLength(3);
    const luminance = (0.2126 * parts[0]! + 0.7152 * parts[1]! + 0.0722 * parts[2]!) / 255;
    expect(luminance < 0.45 || luminance > 0.55).toBe(true);
    if (theme === 'midnight' || theme === 'contrast' || theme === 'dark') expect(settings!.classDark).toBe(true);
    if (theme === 'light' || theme === 'warm') expect(settings!.classDark).toBe(false);
  });
}

test('§4/§7 end to end: a dictated code-switched request produces the right brief', async ({ page }) => {
  await page.addInitScript(`
    class SpecRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        const final = [{ transcript: 'I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು, but payment gateway nahi chahiye.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = SpecRecognition;
    window.webkitSpeechRecognition = SpecRecognition;
  `);
  /* Start from an empty request so nothing typed can stand in for speech. */
  await page.goto('/');
  await page.getByRole('button', { name: 'Start analysis', exact: true }).click();
  await page.locator('#client-message').fill('');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByLabel(/Recognised text/)).toHaveValue(/payment gateway nahi chahiye/, { timeout: 5000 });
  await panel.getByRole('button', { name: 'Stop' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await panel.getByRole('button', { name: 'Use this text' }).click();
  await page.getByRole('button', { name: 'Analyze request' }).click();

  /* The analysis now agrees with the panel: budget, feature, exclusion. */
  const budget = page.locator('article').filter({ hasText: 'budget twenty thousand hai' }).first();
  await expect(budget.getByTestId('interpreted-amount')).toContainText('₹20,000');
  await expect(budget.getByTestId('interpreted-amount')).toContainText('no currency was spoken');
  const feature = page.locator('article').filter({ hasText: 'Kannada support' }).first();
  await expect(feature).toBeVisible();
  await expect(feature.getByText('Excluded', { exact: true })).toHaveCount(0);
  const excluded = page.locator('article').filter({ hasText: 'payment gateway' }).first();
  await expect(excluded.getByText('Excluded', { exact: true })).toBeVisible();

  /* And the brief says the same thing. */
  await page.getByRole('button', { name: 'Project brief' }).click();
  await expect(page.getByRole('heading', { name: 'Brief editor' })).toBeVisible();
  const brief = page.locator('body');
  await expect(brief).toContainText('₹20,000');
  await expect(brief).toContainText('Excluded — the client ruled this out');
  await expect(brief).toContainText('Kannada support');
});

test('§8: closing the panel stops the recording and releases the microphone', async ({ page }) => {
  await page.addInitScript(`
    class CloseRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {
        window.__voiceStarts = (window.__voiceStarts || 0) + 1;
        const final = [{ transcript: 'We need a shop with login.', confidence: 0.9 }];
        final.isFinal = true;
        setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [final] }), 30);
      }
      stop() { window.__voiceStops = (window.__voiceStops || 0) + 1; }
      abort() { window.__voiceAborts = (window.__voiceAborts || 0) + 1; }
    }
    window.SpeechRecognition = CloseRecognition;
    window.webkitSpeechRecognition = CloseRecognition;
    let held = 0;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default microphone' }],
        getUserMedia: async () => {
          const track = { kind: 'audio', stop: () => { window.__tracksStopped = (window.__tracksStopped || 0) + 1; } };
          held += 1;
          return { getTracks: () => [track], id: 'stream' + held };
        },
      },
    });
  `);
  await page.goto('/');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByText('Listening')).toBeVisible();

  /* Close the panel while it is listening. */
  await page.getByRole('button', { name: /Voice input/ }).click();
  await expect(panel).toHaveCount(0);

  const state = await page.evaluate(() => ({
    aborts: (window as unknown as { __voiceAborts?: number }).__voiceAborts ?? 0,
    tracksStopped: (window as unknown as { __tracksStopped?: number }).__tracksStopped ?? 0,
  }));
  expect(state.aborts).toBeGreaterThan(0);
  expect(state.tracksStopped).toBeGreaterThan(0);

  /* Reopening shows an idle panel: a cancelled recording is never resumed. */
  await page.getByRole('button', { name: /Voice input/ }).click();
  const reopened = page.getByRole('region', { name: 'Voice input' });
  await expect(reopened.getByText('Listening')).toHaveCount(0);
  await expect(reopened.getByLabel(/Recognised text/)).toHaveCount(0);
});

test('§8: navigating away from the studio releases the microphone', async ({ page }) => {
  await page.addInitScript(`
    class NavRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {}
      stop() {}
      abort() { window.__voiceAborts = (window.__voiceAborts || 0) + 1; }
    }
    window.SpeechRecognition = NavRecognition;
    window.webkitSpeechRecognition = NavRecognition;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default microphone' }],
        getUserMedia: async () => ({ getTracks: () => [{ kind: 'audio', stop: () => { window.__tracksStopped = (window.__tracksStopped || 0) + 1; } }] }),
      },
    });
  `);
  await page.goto('/');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  await expect(panel.getByText('Listening')).toBeVisible();

  /* Leave the studio for another page: the panel unmounts. */
  await page.getByRole('button', { name: 'Project brief' }).click();
  await expect(page.getByRole('heading', { name: 'Brief editor' })).toBeVisible();
  await expect(panel).toHaveCount(0);
  const state = await page.evaluate(() => ({
    aborts: (window as unknown as { __voiceAborts?: number }).__voiceAborts ?? 0,
    tracksStopped: (window as unknown as { __tracksStopped?: number }).__tracksStopped ?? 0,
  }));
  expect(state.aborts).toBeGreaterThan(0);
  expect(state.tracksStopped).toBeGreaterThan(0);
});

test('§8: a microphone that answers after the panel closed is released, not held open', async ({ page }) => {
  await page.addInitScript(`
    class SlowRecognition {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
      start() {}
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = SlowRecognition;
    window.webkitSpeechRecognition = SlowRecognition;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default microphone' }],
        /* Permission takes 400 ms — long enough for the panel to be closed. */
        getUserMedia: () => new Promise(resolve => setTimeout(() => resolve({
          getTracks: () => [{ kind: 'audio', stop: () => { window.__tracksStopped = (window.__tracksStopped || 0) + 1; } }],
          id: 'late-stream',
        }), 400)),
      },
    });
  `);
  await page.goto('/');
  await page.getByRole('button', { name: /Voice input/ }).click();
  const panel = page.getByRole('region', { name: 'Voice input' });
  await panel.getByRole('button', { name: 'Start recording' }).click();
  /* Close immediately, while the permission prompt is still outstanding. */
  await page.getByRole('button', { name: /Voice input/ }).click();
  await expect(panel).toHaveCount(0);

  await page.waitForTimeout(700);
  const stopped = await page.evaluate(() => (window as unknown as { __tracksStopped?: number }).__tracksStopped ?? 0);
  /* The late stream was closed by the panel rather than left open. */
  expect(stopped).toBeGreaterThan(0);
});
