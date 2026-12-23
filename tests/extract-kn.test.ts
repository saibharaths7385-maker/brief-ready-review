/**
 * Kannada extraction suite — 22 independently specified cases (M13/upgrade).
 * Runs the real engine over original Kannada requests and asserts exact
 * original-language quotations, evidence offsets, preserved currency /
 * dates / technical terms, and honest clarifying questions (Kannada
 * templates when the report locale is Kannada).
 */
import { describe, expect, it } from 'vitest';
import { KANNADA_CASES } from './dataset.kn';
import { runExtractSuite } from './helpers/extract-matcher';

runExtractSuite('Kannada request extraction (22 cases)', 'kn', KANNADA_CASES);

describe('Kannada suite meta', () => {
  it('has at least 20 independently specified cases', () => {
    expect(KANNADA_CASES.length).toBeGreaterThanOrEqual(20);
    const names = new Set(KANNADA_CASES.map((c) => c.name));
    expect(names.size).toBe(KANNADA_CASES.length);
    for (const c of KANNADA_CASES) {
      expect(c.text.trim().length).toBeGreaterThan(10);
      expect(c.contains.every((k) => k.text.length > 0)).toBe(true);
    }
  });
});
