import type { MissingItem, ProjectType, Requirement } from '../../types';
import { makeId } from '../../utils/id';

type Template = Omit<MissingItem, 'id' | 'status'> & { answered: (text: string, reqs: Requirement[]) => boolean; mentioned?: RegExp };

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
    { key: 'platform', label: 'Supported devices and browsers', importance: 'important', explanation: 'Responsive layout and browser support affect implementation and testing.', question: 'Which devices and browsers must the website support?', answered: (_, r) => r.some(x => x.category === 'platform') },
    { key: 'content', label: 'Content ownership', importance: 'important', explanation: 'Knowing who supplies copy, images, and updates prevents delivery delays.', question: 'Who will provide and approve the website copy, images, and other content?', answered: (_, r) => r.some(x => x.category === 'content') },
    { key: 'design', label: 'Design references', importance: 'optional', explanation: 'References help translate qualitative visual preferences into a reviewable direction.', question: 'Are there websites, brand assets, or visual references to follow?', answered: (_, r) => r.some(x => x.category === 'design') }
  ],
  'ecommerce-website': [
    { key: 'catalog', label: 'Product catalogue details', importance: 'important', explanation: 'Product types, variants, and catalogue size affect the build.', question: 'What product types, variants, and approximate catalogue size are expected?', answered: (t, r) => r.some(x => x.category === 'features') && /\bproduct|catalog|inventory\b/i.test(t) },
    { key: 'checkout', label: 'Checkout approach', importance: 'important', explanation: 'The checkout flow and external providers affect integration and testing; no provider is assumed.', question: 'Will checkout happen on-site or through an external provider, and which provider should be used?', answered: (t, r) => r.some(x => x.category === 'integrations') && /\bpayment|checkout|stripe|shopify\b/i.test(t) },
    { key: 'content', label: 'Product content ownership', importance: 'important', explanation: 'Product descriptions, images, and inventory data need a defined owner.', question: 'Who supplies product descriptions, images, and catalogue data?', answered: (_, r) => r.some(x => x.category === 'content') }
  ],
  'mobile-app': [
    { key: 'platform', label: 'Mobile operating systems', importance: 'critical', explanation: 'iOS, Android, or both materially change implementation and testing.', question: 'Should the app support iOS, Android, or both?', answered: (_, r) => r.some(x => x.category === 'platform') },
    { key: 'offline', label: 'Offline and device capabilities', importance: 'optional', explanation: 'Offline behavior and device permissions influence architecture.', question: 'Does the app need offline use or device features such as camera, location, or notifications?', answered: (t, r) => r.some(x => x.category === 'features') && /\boffline|camera|location|notification\b/i.test(t) }
  ],
  'saas-platform': [
    { key: 'roles', label: 'User roles and access', importance: 'important', explanation: 'Roles and access rules affect workflows and data protection; a login system is not assumed.', question: 'Which user roles exist, and what can each role view or change?', answered: (t, r) => r.some(x => x.category === 'features' || x.category === 'functional') && /\brole|permission|access|admin|login\b/i.test(t) },
    { key: 'security', label: 'Security and privacy requirements', importance: 'important', explanation: 'Stored user or business data requires clear handling and access expectations.', question: 'What data will be stored, and what security or privacy requirements apply?', answered: (_, r) => r.some(x => x.category === 'nonfunctional' && /\bsecure|security\b/i.test(x.text)) }
  ],
  'dashboard': [
    { key: 'data-source', label: 'Data sources', importance: 'critical', explanation: 'Dashboard design depends on the source, freshness, and quality of its data.', question: 'Which data sources should the dashboard use, and how often should data refresh?', answered: (t, r) => r.some(x => x.category === 'integrations') || /\bdata source|database|API\b/i.test(t) },
    { key: 'metrics', label: 'Metrics and reports', importance: 'important', explanation: 'Named metrics and report definitions prevent misleading or incomplete views.', question: 'Which metrics, filters, and reports must be available?', answered: (t, r) => r.some(x => x.category === 'features' || x.category === 'functional') && /\bmetric|report|chart|sales|analytics\b/i.test(t) }
  ],
  'ai-application': [
    { key: 'ai-behavior', label: 'AI behavior and boundaries', importance: 'critical', explanation: 'Expected tasks, out-of-scope requests, and escalation behavior define a testable AI experience.', question: 'What should the AI do, what must it avoid, and when should it hand off to a person?', answered: (t, r) => r.some(x => x.category === 'features' || x.category === 'functional') && /\bchatbot|assistant|answer|generate|recommend|AI\b/i.test(t) },
    { key: 'ai-data', label: 'Data and privacy', importance: 'important', explanation: 'Inputs, retention, and sensitive information affect privacy and safety decisions.', question: 'What data may the AI process, and how should sensitive data be handled?', answered: (t, r) => r.some(x => x.category === 'content' || x.category === 'integrations') && /\bdata|privacy|document|knowledge base\b/i.test(t) }
  ],
  'portfolio-website': [
    { key: 'portfolio-content', label: 'Portfolio content and rights', importance: 'important', explanation: 'Project images, descriptions, and permission to publish them must be clear.', question: 'Who will supply project descriptions and images, and are they approved for publication?', answered: (_, r) => r.some(x => x.category === 'content') },
    { key: 'design', label: 'Visual references', importance: 'optional', explanation: 'References help agree on portfolio style and presentation.', question: 'Are there portfolio examples or brand assets to use as visual references?', answered: (_, r) => r.some(x => x.category === 'design') }
  ],
  'graphic-design': [
    { key: 'formats', label: 'File formats and dimensions', importance: 'critical', explanation: 'Final dimensions and editable formats determine the production files.', question: 'What dimensions, output formats, and editable source files are required?', answered: (t, r) => r.some(x => x.category === 'deliverables') && /\b(?:pdf|svg|png|jpg|figma|source|dimension|print)\b/i.test(t) },
    { key: 'brand-assets', label: 'Brand assets and usage', importance: 'important', explanation: 'Existing logos, fonts, and usage rights affect the design and handover.', question: 'Which brand assets and usage or licensing rules should be followed?', answered: (t, r) => r.some(x => x.category === 'design' || x.category === 'deliverables') && /\bbrand|font|license|asset\b/i.test(t) }
  ],
  'automation-project': [
    { key: 'trigger', label: 'Automation trigger', importance: 'critical', explanation: 'The start condition defines when the workflow should run.', question: 'What event or schedule should trigger the automation?', answered: (t) => /\btrigger|when .* arrives|every day|schedule|on receipt\b/i.test(t) },
    { key: 'systems', label: 'Connected systems', importance: 'critical', explanation: 'The systems and accounts involved determine integration feasibility.', question: 'Which applications or systems should the automation read from and write to?', answered: (t, r) => r.some(x => x.category === 'integrations') },
    { key: 'exceptions', label: 'Exception handling', importance: 'important', explanation: 'Failure, duplicate, and approval behavior should be understood before automation is relied on.', question: 'What should happen when a step fails, data is missing, or human approval is needed?', answered: (t) => /\bapproval|retry|error|failure|exception|duplicate\b/i.test(t) }
  ],
  'general-software': [
    { key: 'platform', label: 'Target platform', importance: 'important', explanation: 'The intended platform affects technology, deployment, and testing.', question: 'Where should this software run: web, desktop, mobile, or another platform?', answered: (_, r) => r.some(x => x.category === 'platform') }
  ]
};

export function findMissingInformation(text: string, type: ProjectType, requirements: Requirement[]): MissingItem[] {
  const templates = [...COMMON, ...CONTEXT[type]];
  return templates
    .filter(item => !item.answered(text, requirements))
    .map(item => ({
      id: makeId('missing'),
      key: item.key,
      label: item.label,
      importance: item.importance,
      status: item.mentioned?.test(text) ? 'unclear' as const : 'missing' as const,
      explanation: item.explanation,
      question: item.question
    }));
}

