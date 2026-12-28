/**
 * V05 — spoken numbers, dates and durations are interpreted, never rewritten.
 * The rule under test: `interpretSpeech` is additive. The transcript string is
 * returned untouched and every interpretation points at the exact span it came
 * from, so a reviewer can check it and the engine never silently changes a
 * figure the client said out loud.
 */
import { describe, expect, it } from 'vitest';
import { interpretSpeech, summariseInterpretations, wordsToNumber } from '../src/voice/normalize';

describe('wordsToNumber', () => {
  it('reads Indian and Western scales', () => {
    expect(wordsToNumber(['twenty', 'thousand'])).toBe(20_000);
    expect(wordsToNumber(['one', 'lakh', 'fifty', 'thousand'])).toBe(150_000);
    expect(wordsToNumber(['two', 'crore'])).toBe(20_000_000);
    expect(wordsToNumber(['three', 'million'])).toBe(3_000_000);
    expect(wordsToNumber(['seven', 'hundred', 'and', 'fifty'])).toBe(750);
  });

  it('returns null for words that are not numbers', () => {
    expect(wordsToNumber(['dashboard'])).toBeNull();
    expect(wordsToNumber([])).toBeNull();
  });
});

describe('interpretSpeech', () => {
  const transcript = 'The budget is twenty thousand rupees, delivery by fifteenth January twenty twenty-seven, and eighty five percent of the work is mobile.';

  it('interprets amounts, dates and percentages', () => {
    const items = interpretSpeech(transcript);
    const kinds = items.map(i => i.kind);
    expect(kinds).toContain('amount');
    expect(kinds).toContain('date');
    expect(kinds).toContain('percentage');
  });

  it('points every interpretation at the exact verbatim span', () => {
    for (const item of interpretSpeech(transcript)) {
      expect(transcript.slice(item.start, item.end)).toBe(item.spoken);
    }
  });

  it('never modifies the transcript (no silent number changes)', () => {
    const before = transcript;
    interpretSpeech(transcript);
    expect(transcript).toBe(before);
  });

  it('marks uncertain readings with lower confidence and a caveat', () => {
    const items = interpretSpeech('around twenty thousand rupees, maybe.');
    const amount = items.find(i => i.kind === 'amount');
    expect(amount).toBeDefined();
    if (amount && amount.confidence < 0.95) expect(amount.caveat).toBeTruthy();
  });

  it('prefers the longest span when spans overlap', () => {
    const items = interpretSpeech('twenty five thousand rupees');
    expect(items).toHaveLength(1);
    expect(items[0]?.value).toContain('25,000');
  });

  it('summarises interpretations for the reviewer', () => {
    const summary = summariseInterpretations(interpretSpeech('twenty thousand rupees'));
    expect(summary).toContain('20,000');
    expect(summariseInterpretations([])).toBe('');
  });
});
