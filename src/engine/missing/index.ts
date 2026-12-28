import type { MissingItem, ProjectType, Requirement } from '../../types';
import { makeId } from '../../utils/id';

type Template = Omit<MissingItem, 'id' | 'status'> & {
  answered?: (text: string, reqs: Requirement[]) => boolean;
  mentioned?: RegExp;
  /** Locale-aware split of text-dependent "answered" checks (M6). */
  answeredReqs?: (reqs: Requirement[]) => boolean;
  textGate?: { en: RegExp; hi?: RegExp; kn?: RegExp };
  /** 'and' (default): reqs && gate. 'or': reqs || gate (data-source style). */
  gateMode?: 'and' | 'or';
};

/** Per-language "was this topic mentioned?" checks — follows the INPUT text. */
const MENTIONED: Record<string, Partial<Record<string, RegExp>>> = {
  hi: {
    budget: /बजट|लागत|कीमत|मूल्य|रुपये|रुपया|शुल्क/i,
    timeline: /समय-सीमा|तारीख़|तारीख|दिनांक|डेडलाइन|लॉन्च|हफ़्त|हफ्ते|दिनों|महीने/i,
    acceptance: /स्वीकृति|स्वीकार्य|परीक्षण|मान्यता/i
  },
  kn: {
    budget: /ಬಜೆಟ್|ವೆಚ್ಚ|ಬೆಲೆ|ಶುಲ್ಕ|ರೂಪಾಯಿ/i,
    timeline: /ದಿನಾಂಕ|ತೇದಿ|ಡೆಡ್‌ಲೈನ್|ಲಾಂಚ್|ವಾರ|ದಿನಗಳ|ತಿಂಗಳ/i,
    acceptance: /ಸ್ವೀಕೃತಿ|ಸ್ವೀಕಾರಾರ್ಹ|ಪರೀಕ್ಷೆ|ಮಾನ್ಯತೆ/i
  },
  mr: {
    budget: /बजेट|खर्च|किंमत|मूल्य|रुपये|शुल्क/i,
    timeline: /मुदत|तारीख|दिनांक|डेडलाइन|आठवड|महिन/i,
    acceptance: /स्वीकृती|स्वीकारार्ह|चाचणी|मान्यता/i
  },
  te: {
    budget: /బడ్జెట్|ఖర్చు|ధర|రుసుము|రూపాయ/i,
    timeline: /తేదీ|గడువు|డెడ్‌లైన్|వారాల|రోజుల|నెలల/i,
    acceptance: /ఆమోద|ఆమోదయోగ్య|పరీక్ష|విజయవంత/i
  },
  ta: {
    budget: /பட்ஜெட்|செலவு|விலை|கட்டணம்|ரூபாய்/i,
    timeline: /தேதி|காலக்கெடு|வாரங்க|நாட்க|மாதங்க/i,
    acceptance: /ஒப்புதல்|ஏற்பு|ஏற்கத்தக்க|சோதனை/i
  },
  ml: {
    budget: /ബജറ്റ്|ചെലവ്|വില|ഫീസ്|രൂപ/i,
    timeline: /തീയതി|ഡെഡ്‌ലൈൻ|ആഴ്ച|ദിവസ|മാസ/i,
    acceptance: /അംഗീകാര|സ്വീകാര്യ|പരിശോധന|വിജയകര/i
  }
};

const COMMON: Template[] = [
  { key: 'objective', label: 'Project objective', importance: 'critical', explanation: 'A clear objective helps the team make scope and design decisions.', question: 'What outcome should this project achieve?', answered: (_, r) => r.some(x => x.category === 'objective') },
  { key: 'audience', label: 'Target users', importance: 'important', explanation: 'User needs affect content, workflows, and design decisions.', question: 'Who will use this product, and what are their main needs?', answered: (_, r) => r.some(x => x.category === 'audience') },
  { key: 'scope', label: 'Scope boundaries', importance: 'critical', explanation: 'Explicit inclusions and exclusions reduce scope creep and review disputes.', question: 'What is in scope, and what should explicitly be excluded?', answered: (_, r) => r.some(x => x.category === 'constraints') },
  { key: 'features', label: 'Required features', importance: 'important', explanation: 'The team needs a sufficiently specific feature list to estimate and implement the work.', question: 'Which features are essential for the first delivery?', answered: (_, r) => r.some(x => ['features', 'pages', 'functional'].includes(x.category)) },
  { key: 'budget', label: 'Budget', importance: 'important', explanation: 'A budget range informs scope, prioritization, and commercial planning.', question: 'What budget range or maximum budget should the team plan around?', mentioned: /\b(?:budget|cost|price|affordable|spend)\b/i, answered: (_, r) => r.some(x => x.category === 'budget') },
  { key: 'timeline', label: 'Deadline', importance: 'critical', explanation: 'A specific date or duration is needed for realistic scheduling.', question: 'What date or delivery window should be targeted?', mentioned: /\b(?:deadline|due|soon|quickly|as soon as possible|launch)\b/i, answered: (_, r) => r.some(x => x.category === 'timeline') },
  { key: 'acceptance', label: 'Acceptance criteria', importance: 'critical', explanation: 'Objective completion criteria make review and handover clearer.', question: 'How will you decide that the work is complete and acceptable?', mentioned: /\b(?:acceptance|success criteria|done when|complete when)\b/i, answered: (_, r) => r.some(x => x.category === 'acceptance') }
];

const CONTEXT: Record<ProjectType, Template[]> = {
  'business-website': [
    { key: 'platform', label: 'Supported devices and browsers', importance: 'important', explanation: 'Responsive layout and browser support affect implementation and testing.', question: 'Which devices and browsers must the website support?', answered: (_, r) => r.some(x => x.category === 'platform' && /\b(?:browser|chrome|safari|firefox|edge|desktop|mobile|device|ios|android|tablet|phone)\b/i.test(x.text)) },
    { key: 'content', label: 'Content ownership', importance: 'important', explanation: 'Knowing who supplies copy, images, and updates prevents delivery delays.', question: 'Who will provide and approve the website copy, images, and other content?', answered: (_, r) => r.some(x => x.category === 'content') },
    { key: 'design', label: 'Design references', importance: 'optional', explanation: 'References help translate qualitative visual preferences into a reviewable direction.', question: 'Are there websites, brand assets, or visual references to follow?', answered: (_, r) => r.some(x => x.category === 'design') }
  ],
  'ecommerce-website': [
    { key: 'catalog', label: 'Product catalogue details', importance: 'important', explanation: 'Product types, variants, and catalogue size affect the build.', question: 'What product types, variants, and approximate catalogue size are expected?', answeredReqs: (r) => r.some(x => x.category === 'features'), textGate: { en: /\bproduct|catalog|inventory\b/i, hi: /उत्पाद|सूची|कैटलॉग|इन्वेंटरी/i, kn: /ಉತ್ಪಾದ|ಪಟ್ಟಿ|ಕ್ಯಾಟಲಾಗ್|ಇನ್ವೆಂಟರಿ/i } },
    { key: 'checkout', label: 'Checkout approach', importance: 'important', explanation: 'The checkout flow and external providers affect integration and testing; no provider is assumed.', question: 'Will checkout happen on-site or through an external provider, and which provider should be used?', answeredReqs: (r) => r.some(x => x.category === 'integrations'), textGate: { en: /\bpayment|checkout|stripe|shopify\b/i, hi: /भुगतान|चेकआउट|पेमेंट|स्ट्राइप/i, kn: /ಪಾವತಿ|ಚೆಕ್ಔಟ್|ಪೇಮೆಂಟ್|ಸ್ಟ್ರೈಪ್/i } },
    { key: 'content', label: 'Product content ownership', importance: 'important', explanation: 'Product descriptions, images, and inventory data need a defined owner.', question: 'Who supplies product descriptions, images, and catalogue data?', answered: (_, r) => r.some(x => x.category === 'content') }
  ],
  'mobile-app': [
    { key: 'platform', label: 'Mobile operating systems', importance: 'critical', explanation: 'iOS, Android, or both materially change implementation and testing.', question: 'Should the app support iOS, Android, or both?', answered: (_, r) => r.some(x => x.category === 'platform') },
    { key: 'offline', label: 'Offline and device capabilities', importance: 'optional', explanation: 'Offline behavior and device permissions influence architecture.', question: 'Does the app need offline use or device features such as camera, location, or notifications?', answeredReqs: (r) => r.some(x => x.category === 'features'), textGate: { en: /\boffline|camera|location|notification\b/i, hi: /ऑफलाइन|कैमरा|स्थान|सूचना/i, kn: /ಆಫ್ಲೈನ್|ಕ್ಯಾಮೆರಾ|ಸ್ಥಳ|ಅಧಿಸೂಚನೆ/i } }
  ],
  'saas-platform': [
    { key: 'roles', label: 'User roles and access', importance: 'important', explanation: 'Roles and access rules affect workflows and data protection; a login system is not assumed.', question: 'Which user roles exist, and what can each role view or change?', answeredReqs: (r) => r.some(x => x.category === 'features' || x.category === 'functional'), textGate: { en: /\brole|permission|access|admin|login\b/i, hi: /भूमिका|अनुमति|प्रशासक|लॉगिन|एक्सेस/i, kn: /ಪಾತ್ರ|ಅನುಮತಿ|ಆಡಳಿತ|ಲಾಗಿನ್/i } },
    { key: 'security', label: 'Security and privacy requirements', importance: 'important', explanation: 'Stored user or business data requires clear handling and access expectations.', question: 'What data will be stored, and what security or privacy requirements apply?', answered: (_, r) => r.some(x => x.category === 'nonfunctional' && /\bsecure|security\b/i.test(x.text)) }
  ],
  'dashboard': [
    { key: 'data-source', label: 'Data sources', importance: 'critical', explanation: 'Dashboard design depends on the source, freshness, and quality of its data.', question: 'Which data sources should the dashboard use, and how often should data refresh?', answeredReqs: (r) => r.some(x => x.category === 'integrations'), gateMode: 'or', textGate: { en: /\bdata source|database|API\b/i, hi: /डेटा स्रोत|डेटाबेस|API/i, kn: /ಡೇಟಾ ಮೂಲ|ಡೇಟಾಬೇಸ್|API/i } },
    { key: 'metrics', label: 'Metrics and reports', importance: 'important', explanation: 'Named metrics and report definitions prevent misleading or incomplete views.', question: 'Which metrics, filters, and reports must be available?', answeredReqs: (r) => r.some(x => x.category === 'features' || x.category === 'functional'), textGate: { en: /\bmetric|report|chart|sales|analytics\b/i, hi: /मेट्रिक|रिपोर्ट|चार्ट|बिक्री|एनालिटिक्स/i, kn: /ಮೆಟ್ರಿಕ್|ವರದಿ|ಚಾರ್ಟ್|ಮಾರಾಟ|ವಿಶ್ಲೇಷಣೆ/i } }
  ],
  'ai-application': [
    { key: 'ai-behavior', label: 'AI behavior and boundaries', importance: 'critical', explanation: 'Expected tasks, out-of-scope requests, and escalation behavior define a testable AI experience.', question: 'What should the AI do, what must it avoid, and when should it hand off to a person?', answeredReqs: (r) => r.some(x => x.category === 'features' || x.category === 'functional'), textGate: { en: /\bchatbot|assistant|answer|generate|recommend|AI\b/i, hi: /चैटबॉट|सहायक|उत्तर|जनरेट|सिफारिश|AI/i, kn: /ಚಾಟ್‌ಬಾಟ್|ಸಹಾಯಕ|ಉತ್ತರ|ರಚಿಸ|ಶಿಫಾರಸು|AI/i } },
    { key: 'ai-data', label: 'Data and privacy', importance: 'important', explanation: 'Inputs, retention, and sensitive information affect privacy and safety decisions.', question: 'What data may the AI process, and how should sensitive data be handled?', answeredReqs: (r) => r.some(x => x.category === 'content' || x.category === 'integrations'), textGate: { en: /\bdata|privacy|document|knowledge base\b/i, hi: /डेटा|गोपनीयता|दस्तावेज़|नॉलेज बेस/i, kn: /ಡೇಟಾ|ಗೌಪ್ಯತೆ|ದಸ್ತಾವೇಜ್|ನಾಲೆಡ್ಜ್ ಬೇಸ್/i } }
  ],
  'portfolio-website': [
    { key: 'portfolio-content', label: 'Portfolio content and rights', importance: 'important', explanation: 'Project images, descriptions, and permission to publish them must be clear.', question: 'Who will supply project descriptions and images, and are they approved for publication?', answered: (_, r) => r.some(x => x.category === 'content') },
    { key: 'design', label: 'Visual references', importance: 'optional', explanation: 'References help agree on portfolio style and presentation.', question: 'Are there portfolio examples or brand assets to use as visual references?', answered: (_, r) => r.some(x => x.category === 'design') }
  ],
  'graphic-design': [
    { key: 'formats', label: 'File formats and dimensions', importance: 'critical', explanation: 'Final dimensions and editable formats determine the production files.', question: 'What dimensions, output formats, and editable source files are required?', answeredReqs: (r) => r.some(x => x.category === 'deliverables'), textGate: { en: /\b(?:pdf|svg|png|jpg|figma|source|dimension|print)\b/i, hi: /पीडीएफ|svg|png|jpg|figma|आयाम|प्रिंट|स्रोत/i, kn: /ಪಿಡಿಎಫ್|svg|png|jpg|figma|ಆಯಾಮ|ಮುದ್ರಣ|ಮೂಲ/i } },
    { key: 'brand-assets', label: 'Brand assets and usage', importance: 'important', explanation: 'Existing logos, fonts, and usage rights affect the design and handover.', question: 'Which brand assets and usage or licensing rules should be followed?', answeredReqs: (r) => r.some(x => x.category === 'design' || x.category === 'deliverables'), textGate: { en: /\bbrand|font|license|asset\b/i, hi: /ब्रांड|फ़ॉन्ट|लाइसेंस|एसेट/i, kn: /ಬ್ರ್ಯಾಂಡ್|ಫಾಂಟ್|ಲೈಸೆನ್ಸ್|ಆಸ್ತಿ/i } }
  ],
  'automation-project': [
    { key: 'trigger', label: 'Automation trigger', importance: 'critical', explanation: 'The start condition defines when the workflow should run.', question: 'What event or schedule should trigger the automation?', answeredReqs: () => true, textGate: { en: /\btrigger|when .* arrives|every day|schedule|on receipt\b/i, hi: /ट्रिगर|जब भी|हर दिन|समय-सारणी|अनुसूची/i, kn: /ಟ್ರಿಗರ್|ಪ್ರತಿದಿನ|ವೇಳಾಪಟ್ಟಿ|ವೇಳೆ/i } },
    { key: 'systems', label: 'Connected systems', importance: 'critical', explanation: 'The systems and accounts involved determine integration feasibility.', question: 'Which applications or systems should the automation read from and write to?', answered: (t, r) => r.some(x => x.category === 'integrations') },
    { key: 'exceptions', label: 'Exception handling', importance: 'important', explanation: 'Failure, duplicate, and approval behavior should be understood before automation is relied on.', question: 'What should happen when a step fails, data is missing, or human approval is needed?', answeredReqs: () => true, textGate: { en: /\bapproval|retry|error|failure|exception|duplicate\b/i, hi: /अनुमोदन|पुनः|त्रुटि|विफल|अपवाद|दोहराव/i, kn: /ಅನುಮೋದನೆ|ಪುನರ್|ದೋಷ|ವೈಫಲ್ಯ|ನಕಲು/i } }
  ],
  'general-software': [
    { key: 'platform', label: 'Target platform', importance: 'important', explanation: 'The intended platform affects technology, deployment, and testing.', question: 'Where should this software run: web, desktop, mobile, or another platform?', answered: (_, r) => r.some(x => x.category === 'platform') }
  ]
};

function gateHit(item: Template, text: string, locale: string): boolean {
  if (!item.textGate) return true;
  const g = item.textGate;
  if (locale === 'en') return g.en.test(text);
  if (locale === 'kn') return (g.kn?.test(text) ?? false) || g.en.test(text);
  if (locale === 'hi' || locale === 'mr') return (g.hi?.test(text) ?? false) || g.en.test(text);
  /* mixed: any language's marker counts */
  return g.en.test(text) || (g.hi?.test(text) ?? false) || (g.kn?.test(text) ?? false);
}

function answeredFor(item: Template, text: string, reqs: Requirement[], locale: string): boolean {
  if (item.answeredReqs) {
    const reqsOk = item.answeredReqs(reqs);
    const gate = gateHit(item, text, locale);
    return item.gateMode === 'or' ? reqsOk || gate : reqsOk && gate;
  }
  return item.answered ? item.answered(text, reqs) : false;
}

function mentionedHit(item: Template, text: string, locale: string): boolean {
  if (locale === 'mixed') {
    return Object.values(MENTIONED).some((table) => table[item.key]?.test(text) ?? false)
      || (item.mentioned?.test(text) ?? false);
  }
  const map = MENTIONED[locale];
  if (map) {
    const localized = map[item.key];
    if (localized) return localized.test(text);
    return item.mentioned?.test(text) ?? false;
  }
  return item.mentioned?.test(text) ?? false;
}

export function findMissingInformation(
  text: string,
  type: ProjectType,
  requirements: Requirement[],
  locale: 'en' | 'hi' | 'kn' | 'mixed' | string = 'en'
): MissingItem[] {
  const templates = [...COMMON, ...CONTEXT[type]];
  return templates
    .filter(item => !answeredFor(item, text, requirements, locale))
    .map(item => ({
      id: makeId('missing'),
      key: item.key,
      label: item.label,
      importance: item.importance,
      status: mentionedHit(item, text, locale) ? 'unclear' as const : 'missing' as const,
      explanation: item.explanation,
      question: item.question
    }));
}
