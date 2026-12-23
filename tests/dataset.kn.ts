/**
 * Kannada extraction dataset — 22 independently specified cases.
 *
 * Mirrors the Hindi suite in coverage but with independent Kannada
 * requests: objectives, features, budgets, dates, constraints,
 * responsibilities, permissions, vague-language ambiguities, recurring and
 * deferred flags. Fragments are checked verbatim (evidence contract:
 * quote === original.slice(start, end)).
 */
import type { ExtractCase } from './helpers/extract-matcher';

export const KANNADA_CASES: ExtractCase[] = [
  {
    name: 'objective: clear direction for the project',
    text: 'ನಮಗೆ ಈ ಯೋಜನೆಗಾಗಿ ಸ್ಪಷ್ಟ ದಿಕ್ಕು ಬೇಕು।',
    contains: [{ category: 'objective', text: 'ಸ್ಪಷ್ಟ ದಿಕ್ಕು' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'features: login, search, reports',
    text: 'ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಲಾಗಿನ್, ಹುಡುಕಾಟ ಮತ್ತು ವರದಿ ಇರಬೇಕು।',
    contains: [
      { category: 'features', text: 'ಲಾಗಿನ್' },
      { category: 'features', text: 'ಹುಡುಕಾಟ' },
      { category: 'features', text: 'ವರದಿ' }
    ],
    extractionLanguage: 'kn'
  },
  {
    name: 'budget: rupee figure preserved exactly',
    text: 'ಒಟ್ಟು ಬಜೆಟ್ ₹40,000 ಆಗಿದೆ।',
    contains: [{ category: 'budget', text: '₹40,000' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'budget: lakh figure preserved exactly',
    text: 'ಯೋಜನೆಯ ವೆಚ್ಚ 2,50,000 ರೂಪಾಯಿ ವರೆಗೆ।',
    contains: [{ category: 'budget', text: '2,50,000' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'timeline: calendar date preserved exactly',
    text: 'ಕೊನೆಯ ದಿನಾಂಕ 15 ಮಾರ್ಚ್ 2027।',
    contains: [{ category: 'timeline', text: '15 ಮಾರ್ಚ್ 2027' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'timeline: numeric date preserved exactly',
    text: 'ಲಾಂಚ್ 25/12/2027 ರಂದು।',
    contains: [{ category: 'timeline', text: '25/12/2027' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'timeline: relative window (two weeks)',
    text: 'ಕೆಲಸ ಎರಡು ವಾರಗಳಲ್ಲಿ ಪೂರ್ಣಗೊಳ್ಳಬೇಕು।',
    contains: [{ category: 'timeline', text: 'ಎರಡು ವಾರಗಳಲ್ಲಿ' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'constraint: only managers approve refunds',
    text: 'ಕೇವಲ ವ್ಯವಸ್ಥಾಪಕರು ಮಾತ್ರ ರಿಫಂಡ್ ಅನುಮೋದಿಸಬಹುದು।',
    contains: [{ category: 'constraints', text: 'ರಿಫಂಡ್' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'exclusion: chat feature not included',
    text: 'ಆನ್‌ಲೈನ್ ಚಾಟ್ ಇಲ್ಲ।',
    contains: [{ category: 'features', text: 'ಚಾಟ್' }],
    notContains: [{ category: 'features', text: 'ಚಾಟ್' }],
    expectFlag: ['excluded'],
    extractionLanguage: 'kn'
  },
  {
    name: 'responsibility: admin manages inventory',
    text: 'ಆಡಳಿತಿಗರು ಇನ್ವೆಂಟರಿ ನಿರ್ವಹಿಸುತ್ತಾರೆ।',
    contains: [],
    stakeholders: ['ಆಡಳಿತಿಗ'],
    responsibilities: ['ಇನ್ವೆಂಟರಿ'],
    extractionLanguage: 'kn'
  },
  {
    name: 'role-need: teachers get an attendance dashboard',
    text: 'ಶಿಕ್ಷಕರಿಗೆ ಹಾಜರಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಬೇಕು।',
    contains: [{ category: 'features', text: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' }],
    stakeholders: ['ಶಿಕ್ಷಕ'],
    extractionLanguage: 'kn'
  },
  {
    name: 'vague: modern design → unclear + ambiguity',
    text: 'ಆಧುನಿಕ ವಿನ್ಯಾಸದ ವೆಬ್‌ಸೈಟ್ ಬೇಕು।',
    contains: [{ category: 'design', text: 'ಆಧುನಿಕ' }],
    expectStatus: 'unclear',
    ambiguities: ['ಆಧುನಿಕ'],
    extractionLanguage: 'kn'
  },
  {
    name: 'technical terms: OTP and WhatsApp survive verbatim',
    text: 'ನಮಗೆ OTP ಆಧಾರಿತ ಲಾಗಿನ್ ಮತ್ತು WhatsApp ಅಧಿಸೂಚನೆ ಬೇಕು।',
    contains: [
      { category: 'features', text: 'OTP' },
      { category: 'features', text: 'WhatsApp' }
    ],
    extractionLanguage: 'kn+en' /* Latin technical terms = honest mixed */
  },
  {
    name: 'numeric threshold: 1000 concurrent users preserved',
    text: 'ವ್ಯವಸ್ಥೆಯು ಒಟ್ಟಿಗೆ 1000 ಬಳಕೆದಾರರನ್ನು ನಿರ್ವಹಿಸಬೇಕು।',
    contains: [{ category: 'features', text: '1000' }],
    stakeholders: ['ಬಳಕೆದಾರ'],
    extractionLanguage: 'kn'
  },
  {
    name: 'audience: students and teachers',
    text: 'ಇದು ವಿದ್ಯಾರ್ಥಿಗಳು ಮತ್ತು ಶಿಕ್ಷಕರಿಗಾಗಿ ಇದೆ।',
    contains: [{ category: 'audience', text: 'ವಿದ್ಯಾರ್ಥಿಗಳು' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'commercial: cash on delivery accepted only',
    text: 'ಈಗ ಕೇವಲ ಕ್ಯಾಶ್ ಆನ್ ಡೆಲಿವರಿ ಸ್ವೀಕಾರ।',
    contains: [{ category: 'commercial', text: 'ಕ್ಯಾಶ್ ಆನ್ ಡೆಲಿವರಿ' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'commercial: hosting inside budget (never a feature)',
    text: 'ಹೋಸ್ಟಿಂಗ್ ಬಜೆಟ್ನಲ್ಲಿ ಸೇರಿಸಲಾಗಿದೆ।',
    contains: [{ category: 'commercial', text: 'ಹೋಸ್ಟಿಂಗ್' }],
    notContains: [{ category: 'features', text: 'ಹೋಸ್ಟಿಂಗ್' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'recurring: monthly report flagged recurring',
    text: 'ಮಾಸಿಕ ವರದಿ ಪ್ರತಿ ತಿಂಗಳು ಕಳುಹಿಸಬೇಕು।',
    contains: [{ category: 'features', text: 'ವರದಿ' }],
    expectRecurring: 'ಮಾಸಿಕ',
    extractionLanguage: 'kn'
  },
  {
    name: 'deferred: online payments possible later',
    text: 'ಭವಿಷ್ಯದಲ್ಲಿ ನಾವು ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬಹುದು।',
    contains: [{ category: 'commercial', text: 'ಪಾವತಿ' }],
    expectFlag: ['deferred'],
    extractionLanguage: 'kn'
  },
  {
    name: 'pages: home, about, contact',
    text: 'ಮುಖಪುಟ, ಬಗ್ಗೆ ಪುಟ ಮತ್ತು ಸಂಪರ್ಕ ಪುಟ ಬೇಕು।',
    contains: [{ category: 'pages', text: 'ಮುಖಪುಟ' }],
    extractionLanguage: 'kn'
  },
  {
    name: 'acceptance: delivery only after test-report approval',
    text: 'ಪರೀಕ್ಷಾ ವರದಿ ಸ್ವೀಕೃತಿಯ ನಂತರ ಅಂತಿಮ ಡೆಲಿವರಿ ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ।',
    contains: [{ category: 'acceptance', text: 'ಸ್ವೀಕೃತಿ' }],
    expectFlag: ['conditional'],
    extractionLanguage: 'kn'
  },
  {
    name: 'permission: customers may view order status',
    text: 'ಗ್ರಾಹಕರು ತಮ್ಮ ಆರ್ಡರ್ ಸ್ಥಿತಿಯನ್ನು ನೋಡಬಹುದು।',
    contains: [],
    stakeholders: ['ಗ್ರಾಹಕ'],
    minQuestions: 1,
    extractionLanguage: 'kn'
  }
];
