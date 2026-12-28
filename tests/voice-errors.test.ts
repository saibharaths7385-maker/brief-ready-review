/**
 * §8 — the error matrix is exhaustive and never promises the impossible.
 */
import { describe, expect, it } from 'vitest';
import { ERROR_CODES, ERROR_MATRIX, explainError } from '../src/voice/errors';
import type { VoiceErrorCode } from '../src/voice/types';

/* Kept as a literal on purpose: adding a code to the union must break this test. */
const ALL_CODES: VoiceErrorCode[] = [
  'permission-denied', 'no-microphone', 'no-speech', 'network',
  'provider-unavailable', 'unsupported-browser', 'interrupted', 'timeout',
  'not-allowed', 'unknown',
];

describe('error matrix', () => {
  it('covers every error code the session can produce', () => {
    expect([...ERROR_CODES].sort()).toEqual([...ALL_CODES].sort());
  });

  it('keeps recognised text in every row', () => {
    for (const code of ALL_CODES) expect(ERROR_MATRIX[code].keepsText).toBe(true);
  });

  it('gives each row a title and a next step a person can act on', () => {
    for (const code of ALL_CODES) {
      const row = ERROR_MATRIX[code];
      expect(row.title.length).toBeGreaterThan(8);
      expect(row.nextStep.length).toBeGreaterThan(30);
      expect(row.nextStep).not.toMatch(/undefined|null/);
    }
  });

  it('does not suggest that retrying fixes missing hardware or a missing API', () => {
    expect(ERROR_MATRIX['no-microphone'].retryHelps).toBe(false);
    expect(ERROR_MATRIX['unsupported-browser'].retryHelps).toBe(false);
    expect(explainError('permission-denied').retryHelps).toBe(true);
  });

  it('offers a typed path in the failures a person cannot fix from here', () => {
    expect(ERROR_MATRIX['unsupported-browser'].nextStep).toMatch(/type|typing/i);
    expect(ERROR_MATRIX['no-microphone'].nextStep).toMatch(/Typing/i);
  });
});
