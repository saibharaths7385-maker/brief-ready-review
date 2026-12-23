/**
 * Unseen evaluation dataset (M13) — deliberately SEPARATE from tests/dataset.ts.
 * These requests were written after the development dataset was frozen and
 * exercise different product shapes: ecommerce, attendance, mobile, freelance
 * design, SaaS, dashboards, automation, mixed-language, negation, future scope,
 * commercial rules, stakeholders and conditional requirements.
 *
 * Matching rule is identical to the dev dataset: a case passes when every
 * `contains` string appears (case-insensitively) inside at least one extracted
 * requirement text of the right category, and no `notContains` string appears
 * in any confirmed FEATURE requirement (features/pages/functional) — the M4
 * rule that commercial conditions such as "hosting included in the budget"
 * must never become product features. Metrics are aggregated separately from
 * the dev dataset.
 */
import type { Analysis, Requirement } from '../src/types';

export type UnseenCase = {
  id: string;
  group: string;
  text: string;
  contains: Array<{ category: Requirement['category']; value: string }>;
  notContains: string[];
  /** At least one requirement must carry this disposition/flag. */
  expectFlag?: 'deferred' | 'proposed' | 'conditional' | 'excluded' | 'optional';
  /** Minimum clarification questions the case must raise. */
  minQuestions?: number;
  /** Detected language code when the input is not English. */
  detectedLanguage?: string;
};

export const UNSEEN_CASES: UnseenCase[] = [
  {
    id: 'unseen-ecommerce',
    group: 'ecommerce',
    text: 'Build an online store for handmade candles. Include a product catalog, a shopping cart and a checkout flow. Budget is $40,000 and the store must launch before the holiday season.',
    contains: [
      { category: 'features', value: 'catalog' },
      { category: 'features', value: 'cart' },
      { category: 'budget', value: '40,000' }
    ],
    notContains: [],
    minQuestions: 1
  },
  {
    id: 'unseen-attendance',
    group: 'attendance',
    text: 'We need an attendance system for a school. Teachers mark attendance every morning and parents receive a weekly summary report. The office administrator can correct mistakes.',
    contains: [
      { category: 'objective', value: 'attendance system' }
    ],
    notContains: [],
    minQuestions: 1
  },
  {
    id: 'unseen-mobile',
    group: 'mobile',
    text: 'Create a mobile app for iOS and Android that tracks fitness workouts and shows weekly progress charts.',
    contains: [
      { category: 'platform', value: 'ios' },
      { category: 'functional', value: 'workout' }
    ],
    notContains: []
  },
  {
    id: 'unseen-freelance-design',
    group: 'freelance design',
    text: 'Design a logo and a brand kit for a neighbourhood coffee shop. Final files are due on 15 March 2027.',
    contains: [
      { category: 'objective', value: 'logo' },
      { category: 'timeline', value: '15 March 2027' }
    ],
    notContains: []
  },
  {
    id: 'unseen-saas',
    group: 'saas',
    text: 'Build a SaaS dashboard for subscription metrics. paying customers see monthly revenue charts and can export invoices as PDF.',
    contains: [
      { category: 'objective', value: 'dashboard' },
      { category: 'functional', value: 'export' }
    ],
    notContains: []
  },
  {
    id: 'unseen-dashboards',
    group: 'dashboards',
    text: 'Executives need weekly KPI dashboards that drill down from region to store level. Data refreshes overnight.',
    contains: [
      { category: 'features', value: 'dashboard' }
    ],
    notContains: [],
    minQuestions: 1
  },
  {
    id: 'unseen-automation',
    group: 'automation',
    text: 'Automate invoice generation whenever an order is marked paid, and email the invoice to the customer automatically.',
    contains: [
      { category: 'objective', value: 'invoice' }
    ],
    notContains: []
  },
  {
    id: 'unseen-mixed-language',
    group: 'mixed-language',
    text: 'हमें एक online store चाहिए जिसमें product catalog और shopping cart हो। checkout भी चाहिए। यह बहुत ज़रूरी है कि सब कुछ जल्दी हो।',
    contains: [],
    notContains: [],
    detectedLanguage: 'hi',
    minQuestions: 1
  },
  {
    id: 'unseen-negation',
    group: 'negation',
    text: 'Build a customer portal. Do not include an online chat feature. Users will not see admin controls in the portal.',
    contains: [
      { category: 'objective', value: 'portal' }
    ],
    notContains: ['online chat', 'admin controls'],
    expectFlag: 'excluded'
  },
  {
    id: 'unseen-future',
    group: 'future',
    text: 'Ship the booking page first. We might add online payments later, and a loyalty program is only a possibility for now.',
    contains: [
      { category: 'pages', value: 'booking' },
      { category: 'features', value: 'online payments' }
    ],
    notContains: [],
    expectFlag: 'deferred',
    minQuestions: 1
  },
  {
    id: 'unseen-commercial',
    group: 'commercial',
    text: 'For now only cash on delivery is required. Hosting is included in the budget, but product prices are managed by the shop owner.',
    contains: [
      { category: 'commercial', value: 'cash on delivery' }
    ],
    notContains: ['hosting'],
    minQuestions: 1
  },
  {
    id: 'unseen-stakeholders',
    group: 'stakeholders',
    text: 'Customers can track their orders in the portal. Administrators manage inventory and refund requests. Suppliers receive low-stock alerts.',
    contains: [
      { category: 'functional', value: 'orders' },
      { category: 'functional', value: 'inventory' }
    ],
    notContains: [],
    minQuestions: 1
  },
  {
    id: 'unseen-conditional',
    group: 'conditional',
    text: 'The shop must go live after client approval of the final catalogue. Only managers can approve refunds.',
    contains: [
      { category: 'functional', value: 'go live' }
    ],
    notContains: [],
    expectFlag: 'conditional',
    minQuestions: 1
  }
];

/** Same matching rule as the dev dataset (category equality + containment). */
export function matchUnseen(reqs: Requirement[], contains: UnseenCase['contains']) {
  const matched = contains.filter(c =>
    reqs.some(r => r.category === c.category && r.text.toLowerCase().includes(c.value.toLowerCase()))
  );
  return { matched: matched.length, total: contains.length };
}

export function confirmedClient(reqs: Requirement[]): Requirement[] {
  return reqs.filter(r => r.source === 'client' && r.status === 'confirmed' && !r.excluded);
}

export function unseenSummary(results: Array<{ id: string; group: string; passed: boolean; matched: number; total: number }>) {
  const matched = results.reduce((n, r) => n + r.matched, 0);
  const total = results.reduce((n, r) => n + r.total, 0);
  return {
    cases: results.length,
    passed: results.filter(r => r.passed).length,
    expectationRecall: total ? matched / total : 1,
    byGroup: results
  };
}

