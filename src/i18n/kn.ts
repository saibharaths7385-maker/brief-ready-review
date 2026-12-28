/**
 * Kannada (ಕನ್ನಡ) catalog — question/brief templates only.
 * The interface stays English this round (capability badge: "Extract");
 * clarification questions and brief labels are translated so a Kannada
 * request produces a Kannada questionnaire. Missing keys fall back to English.
 */
import type { Catalog } from './index';

export const kn: Catalog = {
  /* fixed clarification-question templates (missing details) */
  'missing.objective': 'ಈ ಯೋಜನೆಯು ಏನನ್ನು ಸಾಧಿಸಬೇಕು?',
  'missing.audience': 'ಇದನ್ನು ಯಾರು ಬಳಸುತ್ತಾರೆ ಮತ್ತು ಅವರ ಪ್ರಮುಖ ಅಗತ್ಯತೆಗಳು ಯಾವುವು?',
  'missing.scope': 'ಯಾವುದು ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಬರುತ್ತದೆ ಮತ್ತು ಯಾವುದನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೊರಗಿಡಬೇಕು?',
  'missing.features': 'ಮೊದಲ ವಿತರಣೆಗೆ ಯಾವ ವೈಶಿಷ್ಟ್ಯಗಳು ಅತ್ಯಗತ್ಯ?',
  'missing.budget': 'ಬಜೆಟ್ ಮಿತಿ ಅಥವಾ ಗರಿಷ್ಠ ಬಜೆಟ್ ಎಷ್ಟಿರಬೇಕು?',
  'missing.timeline': 'ಯಾವ ದಿನಾಂಕ ಅಥವಾ ವಿತರಣೆಯ ಅವಧಿ ಗುರಿಯಾಗಬೇಕು?',
  'missing.acceptance': 'ಕೆಲಸವು ಪೂರ್ಣ ಮತ್ತು ಸ್ವೀಕಾರಾರ್ಹ ಎಂದು ಹೇಗೆ ನಿರ್ಧರಿಸುತ್ತೀರಿ?',
  'missing.platform': 'ವೆಬ್‌ಸೈಟ್ ಯಾವ ಸಾಧನ ಮತ್ತು ಬ್ರೌಸರ್‌ಗಳಲ್ಲಿ ಕಾರ್ಯನಿರ್ವಹಿಸಬೇಕು?',
  'missing.content': 'ವೆಬ್‌ಸೈಟ್ ಪಠ್ಯ, ಚಿತ್ರಗಳು ಮತ್ತು ಇತರ ವಿಷಯವನ್ನು ಯಾರು ಒದಗಿಸಿ ಅನುಮೋದಿಸುತ್ತಾರೆ?',
  'missing.design': 'ಅನುಸರಿಸಬೇಕಾದ ಯಾವ ವೆಬ್‌ಸೈಟ್, ಬ್ರ್ಯಾಂಡ್ ಆಸ್ತಿ ಅಥವಾ ದೃಶ್ಯ ಉಲ್ಲೇಖಗಳಿವೆ?',
  'missing.roles': 'ಯಾರು ಯಾವ ಜವಾಬ್ದಾರಿ ವಹಿಸಿಕೊಳ್ಳುತ್ತಾರೆ — ನಿರೀಕ್ಷೆಯನ್ನು ದಾಖಲಿಸಿ.',
  'missing.security': 'ಯಾವ ಡೇಟಾ ಮತ್ತು ಭದ್ರತಾ ನಿಯಂತ್ರಣಗಳು ಅಗತ್ಯ (ಉದಾ. ಎನ್‌ಕ್ರಿಪ್ಶನ್ ಅಥವಾ ಹೆಸರಿಸಿದ ಮಾನದಂಡ)?',
  'missing.constraints': 'ನೆನಪಿನಲ್ಲಿಡಬೇಕಾದ ಯಾವ ನಿರ್ಬಂಧಗಳಿವೆ?',
  'missing.catalog': 'ಯಾವ ಉತ್ಪನ್ನ ವಿವರಗಳು ಮತ್ತು ವರ್ಗಗಳು ಸೇರುತ್ತವೆ?',
  'missing.checkout': 'ಪಾವತಿ ಮತ್ತು ಚೆಕ್ಔಟ್ ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸಬೇಕು?',
  /* ambiguity + responsibility templates */
  'ambiguous.template': 'ಮೂಲದಲ್ಲಿ “{phrase}” ಅಸ್ಪಷ್ಟವಾಗಿದೆ. ಇದು ಅಕ್ಷರಶಃ ಅರ್ಥವೇ ಅಥವಾ ಉದ್ದೇಶವೇ ಎಂದು ಸ್ಪಷ್ಟಪಡಿಸಿ.',
  'responsibility.template': 'ಮೂಲದಲ್ಲಿ “{task}” ಉಲ್ಲೇಖಿಸಲಾಗಿದೆ, ಆದರೆ ಇದಕ್ಕೆ ಯಾರು ಜವಾಬ್ದಾರರು ಎಂಬುದು ಅಸ್ಪಷ್ಟ.',
  /* brief section titles + CTAs */
  'brief.downloadCta': 'ನಿಮ್ಮ ವರದಿಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
  'brief.downloadHint': 'ಸಿದ್ಧ ಬ್ರೀಫ್ ಅನ್ನು Markdown ಅಥವಾ JSON ಆಗಿ ರಫ್ತು ಮಾಡಿ, ಅಥವಾ PDF ಆಗಿ ಮುದ್ರಿಸಿ.',
  'brief.section.objective': 'ಉದ್ದೇಶ',
  'brief.section.audience': 'ಗುರಿತ್ತಿನ ಪ್ರೇಕ್ಷಕರು',
  'brief.section.confirmed': 'ದೃಢೀಕರಿಸಿದ ಅಗತ್ಯತೆಗಳು',
  'brief.section.unclear': 'ಅಸ್ಪಷ್ಟ ಅಗತ್ಯತೆಗಳು',
  'brief.section.functional': 'ಕಾರ್ಯಾತ್ಮಕ ಅಗತ್ಯತೆಗಳು',
  'brief.section.nonfunctional': 'ಕಾರ್ಯೇತರ ಅಗತ್ಯತೆಗಳು',
  'brief.section.scope': 'ವ್ಯಾಪ್ತಿ',
  'brief.section.constraints': 'ನಿರ್ಬಂಧಗಳು',
  'brief.section.deliverables': 'ಡೆಲಿವರಿಗಳು',
  'brief.section.budget': 'ಬಜೆಟ್',
  'brief.section.commercial': 'ವಾಣಿಜ್ಯ ಷರತ್ತುಗಳು',
  'brief.section.stakeholders': 'ಪಾಲ್ಗೊಳ್ಳುವವರು',
  'brief.section.responsibilities': 'ಜವಾಬ್ದಾರಿಗಳು',
  'brief.section.timeline': 'ಸಮಯ-ಗಡು',
  'brief.section.questions': 'ಅನಿರ್ಧಾರಿತ ಪ್ರಶ್ನೆಗಳು',
  'brief.section.acceptance': 'ಸ್ವೀಕಾರಾರ್ಹತೆ ಮಾನದಂಡಗಳು',
  'brief.section.risks': 'ಅಪಾಯಗಳು (ಅಂಚೆ ಮೌಲ್ಯಮಾಪನ)',
  'brief.section.suggestions': 'ಸಲಹೆಗಳು (ಗ್ರಾಹಕ ಅನುಮೋದನೆ ಇಲ್ಲ)',
  /* brief labels */
  'brief.label.unclear': ' [ಅಸ್ಪಷ್ಟ — ಸ್ಪಷ್ಟೀಕರಣ ಅಗತ್ಯ]',
  'brief.label.optional': ' [ಐಚ್ಛಿಕ — ಬದ್ಧತೆಯಲ್ಲ]',
  'brief.label.conditional': ' [ಷರತ್ತಿನ]',
  'brief.label.unresolved': ' [ಪರಿಹಾರವಾಗದ — ನಿರ್ಧಾರ ಅಗತ್ಯ]',
  'brief.label.source': ' — ಮೂಲ: ',
  'brief.label.none': 'ಏನೂ ಸಿಗಲಿಲ್ಲ',
  'brief.label.notProvided': 'ಒದಗಿಸಲಾಗಿಲ್ಲ',
  'brief.label.undecided': 'ನಿರ್ಧಾರವಾಗಿಲ್ಲ',
  /* multilingual honesty */
  'i18n.extractionUnavailable': 'ಈ ವಿನಂತಿಯು ಬೆಂಬಲಿತ ಹೊರತೆಗೆದ ಭಾಷೆಯಲ್ಲಿ ಇಲ್ಲ (ಬೆಂಬಲಿತ: English, हिन्दी, ಕನ್ನಡ, मराठी, తెలుగు, தமிழ், മലയാളം). ಏನೂ ಹೊರತೆಗೆದಿಲ್ಲ — ಅಗತ್ಯತೆಗಳನ್ನು ಕೈಯಾರೆ ಸೇರಿಸಿ ಅಥವಾ ಬೆಂಬಲಿತ ಭಾಷೆಯಲ್ಲಿ ಅನುವಾದ ಅಂಟಿಸಿ.',
  'i18n.nothingExtracted': 'ಈ ಪಠ್ಯದಿಂದ ಇನ್ನೂ ಯಾವ ಅಗತ್ಯತೆಗಳೂ ಹೊರತೆಗೆದಿಲ್ಲ — ಕೈಯಾರೆ ಸೇರಿಸಿ ಅಥವಾ ವಿವರ ಹೆಚ್ಚಿಸಿ.'
};
