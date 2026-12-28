/**
 * Error matrix — §8.
 *
 * One row per failure the interface can reach, with three things a reviewer
 * needs: what happened, whether the text already recognised is safe, and the
 * next action. The list is exhaustive over `VoiceErrorCode`; a new code without a
 * row fails `tests/voice-errors.test.ts`.
 *
 * The rule behind every row: recognised text is never thrown away because of a
 * failure, and no row ever suggests that retrying will fix a missing microphone.
 */
import type { VoiceErrorCode } from './types';

export interface ErrorRow {
  code: VoiceErrorCode;
  title: string;
  /** What the reviewer should do next. */
  nextStep: string;
  /** Is any text already recognised kept? */
  keepsText: boolean;
  /** Can a retry plausibly help? Mirrors VoiceError.recoverable. */
  retryHelps: boolean;
}

export const ERROR_MATRIX: Record<VoiceErrorCode, ErrorRow> = {
  'permission-denied': {
    code: 'permission-denied',
    title: 'Microphone permission was refused',
    nextStep: 'Allow the microphone in the browser’s site settings for this page, then open the panel again — or type the request.',
    keepsText: true, retryHelps: true,
  },
  'no-microphone': {
    code: 'no-microphone',
    title: 'No microphone was found',
    nextStep: 'Connect a microphone or headset and reopen the panel. Typing works exactly the same.',
    keepsText: true, retryHelps: false,
  },
  'unsupported-browser': {
    code: 'unsupported-browser',
    title: 'This browser has no speech recognition',
    nextStep: 'Use a browser that provides the Web Speech API (Chrome or Edge), or type the request. No paid service is required either way.',
    keepsText: true, retryHelps: false,
  },
  'not-allowed': {
    code: 'not-allowed',
    title: 'The recogniser refused to start',
    nextStep: 'Check the microphone permission and that no other application is holding the microphone, then try again.',
    keepsText: true, retryHelps: true,
  },
  'provider-unavailable': {
    code: 'provider-unavailable',
    title: 'Speech recognition is unavailable',
    nextStep: 'The browser’s speech service could not be reached. Type the request, or try again when the device is online.',
    keepsText: true, retryHelps: true,
  },
  'no-speech': {
    code: 'no-speech',
    title: 'Nothing was heard',
    nextStep: 'Check the level meter: if it is flat, the input is muted or the wrong device is selected. Then start again.',
    keepsText: true, retryHelps: true,
  },
  network: {
    code: 'network',
    title: 'The connection dropped mid-sentence',
    nextStep: 'Everything recognised so far is kept. Reconnect and continue, or type the rest.',
    keepsText: true, retryHelps: true,
  },
  interrupted: {
    code: 'interrupted',
    title: 'Recording was interrupted',
    nextStep: 'Another page or application took the microphone. Text so far is kept; start again when ready.',
    keepsText: true, retryHelps: true,
  },
  timeout: {
    code: 'timeout',
    title: 'The recogniser stopped responding',
    nextStep: 'Text so far is kept. Start a new attempt; nothing already recognised is lost.',
    keepsText: true, retryHelps: true,
  },
  unknown: {
    code: 'unknown',
    title: 'Something went wrong with the microphone',
    nextStep: 'Text so far is kept. Try again, or type the request — the rest of the product is unaffected.',
    keepsText: true, retryHelps: true,
  },
};

export function explainError(code: VoiceErrorCode): ErrorRow {
  return ERROR_MATRIX[code];
}

export const ERROR_CODES = Object.keys(ERROR_MATRIX) as VoiceErrorCode[];
