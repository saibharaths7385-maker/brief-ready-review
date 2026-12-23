/**
 * Hindi extraction suite — 22 independently specified cases (M13/upgrade).
 * Runs the real engine over original Hindi requests and asserts exact
 * original-language quotations, evidence offsets, preserved currency /
 * dates / technical terms, and honest clarifying questions.
 */
import { describe, expect, it } from 'vitest';
import { HINDI_CASES } from './dataset.hi';
import { runExtractSuite } from './helpers/extract-matcher';

runExtractSuite('Hindi request extraction (22 cases)', 'hi', HINDI_CASES);

describe('Hindi suite meta', () => {
  it('has at least 20 independently specified cases', () => {
    expect(HINDI_CASES.length).toBeGreaterThanOrEqual(20);
    const names = new Set(HINDI_CASES.map((c) => c.name));
    expect(names.size).toBe(HINDI_CASES.length);
    for (const c of HINDI_CASES) {
      expect(c.text.trim().length).toBeGreaterThan(10);
      expect(c.contains.every((k) => k.text.length > 0)).toBe(true);
    }
  });
});
