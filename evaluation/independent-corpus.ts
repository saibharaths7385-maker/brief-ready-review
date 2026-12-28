/**
 * Independent acceptance corpus — 100 client requests, written for the Round 3
 * corrective upgrade and deliberately *unlike* the shipped 520-request benchmark.
 *
 * Why a second corpus exists: the 520-request benchmark was authored alongside the
 * engine and shares its vocabulary ("booking website for a physiotherapy clinic",
 * "appointment slot", "contact form"). Measuring only against it invites the
 * mistake of tuning to the benchmark. This set uses different domains (course
 * platforms, restaurants, clinics, salons, logistics, legal, real estate, gyms),
 * different sentence shapes (conversational, telegraphic, contradictory, hedging)
 * and commercial shapes the first corpus never had (subscription pricing next to a
 * project budget, total funds next to a spending cap, deposits).
 *
 * Labels are written from the request text alone, before running the engine, and
 * are never adjusted to make a number look better. Where a label turned out to be
 * wrong, the correction is recorded in the item's `labelNote`.
 *
 * Roles for money labels:
 *   project-budget — the one-off build budget
 *   total-funds    — money available across several workstreams
 *   cap            — a ceiling for a named scope ("no more than … on the website")
 *   subscription   — recurring revenue the client charges members/users
 *   deposit        — a staged payment of the build
 *   fee            — a recurring cost the client pays (hosting, licence)
 *
 * Roles exist because "₹499 per month" and "₹18,000 maximum budget" are not the
 * same kind of number, and an engine that files both as the project budget is
 * wrong even though it found both figures.
 */
import type { LocaleCode } from '../src/engine/multilingual';

export type MoneyRole = 'project-budget' | 'total-funds' | 'cap' | 'subscription' | 'deposit' | 'fee';

export interface IndependentAmount {
  value: number;
  role: MoneyRole;
}

export type IndependentKind =
  | 'complete'
  | 'optional'
  | 'undecided'
  | 'conditional'
  | 'commercial'
  | 'conflict'
  | 'incomplete'
  | 'multilingual';

export interface IndependentItem {
  id: string;
  language: LocaleCode;
  kind: IndependentKind;
  text: string;
  /** Markers that must reach some requirement (any category, any status). */
  features?: string[];
  /** Markers that must reach a requirement whose `excluded` is true. */
  exclusions?: string[];
  /** Money that must be captured, with the role it plays in the request. */
  amounts?: IndependentAmount[];
  /** Markers that must reach a requirement flagged `optional`. */
  optional?: string[];
  /** Markers whose ownership is undecided: a question or a non-confirmed record must name them. */
  undecided?: string[];
  /** Markers that must reach a non-confirmed requirement or a responsibility. */
  uncertain?: string[];
  /** Deadline year that must appear in a requirement. */
  deadlineYear?: number;
  /** A contradiction is planted, so a conflict must be reported. */
  conflict?: boolean;
  /** A request with no contradiction: no conflict may be invented. */
  clean?: boolean;
  /** Markers that must NOT appear in a `confirmed` requirement. */
  notConfirmed?: string[];
  /** Marker that a clarification question must ask about. */
  askAbout?: string;
  /** Recorded when a label was corrected after inspection. */
  labelNote?: string;
}

export const INDEPENDENT_CORPUS: IndependentItem[] = [
  /* ── A. Complete, well-formed requests (25) ───────────────────────────── */
  {
    id: 'I-001', language: 'en', kind: 'complete',
    text: 'We run a small bakery and need a website where customers can see the daily menu and place pickup orders. Budget is 45000 rupees and we want it live by March 2027.',
    features: ['daily menu', 'pickup orders'], amounts: [{ value: 45000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-002', language: 'en', kind: 'complete',
    text: 'Legal practice needs a site with lawyer profiles, a case enquiry form and a page listing practice areas. Our budget is 90000 rupees. Must be online before 15 August 2026.',
    features: ['lawyer profiles', 'enquiry form', 'practice areas'], amounts: [{ value: 90000, role: 'project-budget' }], deadlineYear: 2026, clean: true,
  },
  {
    id: 'I-003', language: 'en', kind: 'complete',
    text: 'Build a gym member portal with class timetables, attendance history and online membership renewal. No mobile app for now. Budget 120000 rupees, launch January 2027.',
    features: ['class timetables', 'attendance history', 'membership renewal'], exclusions: ['mobile app'], amounts: [{ value: 120000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-004', language: 'en', kind: 'complete',
    text: 'Independent restaurant group wants a single site listing all four locations with opening hours, menus and a table reservation form. Budget 60000 rupees, ready by 30 June 2027.',
    features: ['opening hours', 'menus', 'table reservation'], amounts: [{ value: 60000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-005', language: 'en', kind: 'complete',
    text: 'We are a courier company. The site must show live shipment tracking and a rate calculator. Do not build a customer login area. Budget 150000 rupees, deadline December 2027.',
    features: ['shipment tracking', 'rate calculator'], exclusions: ['login'], amounts: [{ value: 150000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-006', language: 'en', kind: 'complete',
    text: 'Estate agency needs property listings with photo galleries, a mortgage calculator and an enquiry form. We have 200000 rupees for this. Launch by 1 September 2027.',
    features: ['property listings', 'photo galleries', 'mortgage calculator', 'enquiry form'], amounts: [{ value: 200000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-007', language: 'en', kind: 'complete',
    text: 'A dental clinic wants online appointment booking, insurance information pages and a contact form. The budget is 85000 rupees and we need it by 20 October 2026.',
    features: ['appointment booking', 'insurance information', 'contact form'], amounts: [{ value: 85000, role: 'project-budget' }], deadlineYear: 2026, clean: true,
  },
  {
    id: 'I-008', language: 'en', kind: 'complete',
    text: 'Our wine shop needs an online catalogue, stock availability and a click-and-collect option. Do not add age verification popups. Budget 70000 rupees, live by May 2027.',
    features: ['online catalogue', 'stock availability', 'click-and-collect'], exclusions: ['age verification'], amounts: [{ value: 70000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-009', language: 'en', kind: 'complete',
    text: 'Charity website with donation pages, volunteer signup and a news section. Budget is 35000 rupees. We need it before our appeal on 1 November 2026.',
    features: ['donation pages', 'volunteer signup', 'news section'], amounts: [{ value: 35000, role: 'project-budget' }], deadlineYear: 2026, clean: true,
  },
  {
    id: 'I-010', language: 'en', kind: 'complete',
    text: 'Plumbing firm needs a service area map, an emergency callout form and photo gallery of past work. Budget 40000 rupees, deadline 5 April 2027.',
    features: ['service area map', 'emergency callout', 'photo gallery'], amounts: [{ value: 40000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-011', language: 'en', kind: 'complete',
    text: 'We need a language school site with course levels, timetable and a trial lesson booking form. Budget is 55000 rupees and the launch target is 12 February 2027.',
    features: ['course levels', 'timetable', 'trial lesson booking'], amounts: [{ value: 55000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-012', language: 'en', kind: 'complete',
    text: 'Photographer portfolio with album galleries, print price list and enquiry form. No booking calendar needed. Budget 30000 rupees, ready by 1 March 2027.',
    features: ['album galleries', 'print price list', 'enquiry form'], exclusions: ['booking calendar'], amounts: [{ value: 30000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-013', language: 'en', kind: 'complete',
    text: 'A driving school wants lesson package prices, instructor bios and an online test booking. Budget 48000 rupees, deadline 15 July 2027.',
    features: ['lesson package prices', 'instructor bios', 'test booking'], amounts: [{ value: 48000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-014', language: 'en', kind: 'complete',
    text: 'We sell hand-made furniture. Need a product catalogue with dimensions, a delivery cost estimator and a contact form. Budget 65000 rupees, live before 1 December 2027.',
    features: ['product catalogue', 'dimensions', 'delivery cost estimator'], amounts: [{ value: 65000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-015', language: 'en', kind: 'complete',
    text: 'Veterinary clinic site must include opening hours, an appointment request form and emergency contact details. Do not include an online shop. Budget 52000 rupees, deadline 9 September 2027.',
    features: ['opening hours', 'appointment request', 'emergency contact'], exclusions: ['online shop'], amounts: [{ value: 52000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-016', language: 'en', kind: 'complete',
    text: 'Recruitment agency needs a job board, candidate registration and employer enquiry form. Budget 110000 rupees, launch 1 April 2027.',
    features: ['job board', 'candidate registration', 'employer enquiry'], amounts: [{ value: 110000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-017', language: 'en', kind: 'complete',
    text: 'Our yoga studio needs a class schedule, teacher profiles and a membership enquiry form. Budget is 38000 rupees. We want it by 1 June 2027.',
    features: ['class schedule', 'teacher profiles', 'membership enquiry'], amounts: [{ value: 38000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-018', language: 'en', kind: 'complete',
    text: 'Build a site for a tool hire business: catalogue with daily rates, availability checker and delivery request form. Budget 75000 rupees, deadline 30 November 2027.',
    features: ['daily rates', 'availability checker', 'delivery request'], amounts: [{ value: 75000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-019', language: 'en', kind: 'complete',
    text: 'A funeral service website with service information, price list and contact form. Keep it plain and calm, no chat widget. Budget 25000 rupees, live by 1 May 2027.',
    features: ['service information', 'price list', 'contact form'], exclusions: ['chat widget'], amounts: [{ value: 25000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-020', language: 'en', kind: 'complete',
    text: 'We run cooking classes. Need course calendar, ingredient allergen notes and a booking form. Budget 42000 rupees, deadline 14 February 2027.',
    features: ['course calendar', 'allergen notes', 'booking form'], amounts: [{ value: 42000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-021', language: 'en', kind: 'complete',
    text: 'Architects studio portfolio with project case studies, team page and a client enquiry form. Budget 95000 rupees, ready by 1 October 2027.',
    features: ['project case studies', 'team page', 'client enquiry'], amounts: [{ value: 95000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-022', language: 'en', kind: 'complete',
    text: 'Our farm shop needs product listings, weekly box subscription signup and a collection point map. Do not include online payments. Budget 58000 rupees, deadline 1 August 2027.',
    features: ['product listings', 'box subscription', 'collection point map'], exclusions: ['online payments'], amounts: [{ value: 58000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-023', language: 'en', kind: 'complete',
    text: 'Tutoring centre needs a tutor directory, subject list and lesson enquiry form. Budget 33000 rupees, launch by 1 April 2027.',
    features: ['tutor directory', 'subject list', 'lesson enquiry'], amounts: [{ value: 33000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },
  {
    id: 'I-024', language: 'en', kind: 'complete',
    text: 'A boutique hotel wants room types, availability calendar and a reservation enquiry form. No online payment. Budget 140000 rupees, deadline 1 December 2026.',
    features: ['room types', 'availability calendar', 'reservation enquiry'], exclusions: ['online payment'], amounts: [{ value: 140000, role: 'project-budget' }], deadlineYear: 2026, clean: true,
  },
  {
    id: 'I-025', language: 'en', kind: 'complete',
    text: 'We build garden offices. Site needs a gallery, specification list, finance calculator and site survey request form. Budget 88000 rupees, live by 1 July 2027.',
    features: ['gallery', 'specification list', 'finance calculator', 'site survey request'], amounts: [{ value: 88000, role: 'project-budget' }], deadlineYear: 2027, clean: true,
  },

  /* ── B. Optional / nice-to-have wording (12) ──────────────────────────── */
  {
    id: 'I-026', language: 'en', kind: 'optional',
    text: 'A receipt emailed to the customer would be nice, but not essential.',
    features: ['receipt'], optional: ['receipt'], notConfirmed: [],
  },
  {
    id: 'I-027', language: 'en', kind: 'optional',
    text: 'We need a booking form for the clinic. An SMS reminder would be nice to have if there is budget left.',
    features: ['booking form'], optional: ['SMS reminder'], amounts: [],
  },
  {
    id: 'I-028', language: 'en', kind: 'optional',
    text: 'Core site: menu, opening hours and contact page. A blog is optional. Nobody has asked for online ordering.',
    features: ['menu', 'opening hours', 'contact page'], optional: ['blog'], exclusions: ['online ordering'],
  },
  {
    id: 'I-029', language: 'en', kind: 'optional',
    text: 'We would like customer reviews on product pages. A loyalty points widget would be nice but is not a priority.',
    features: ['customer reviews'], optional: ['loyalty points'],
  },
  {
    id: 'I-030', language: 'en', kind: 'optional',
    text: 'Please add a photo gallery to the studio site. A newsletter signup box is nice to have; skip it if it costs extra.',
    features: ['photo gallery'], optional: ['newsletter signup'],
  },
  {
    id: 'I-031', language: 'en', kind: 'optional',
    text: 'The site needs a price list and a location map. A testimonials slider is not essential, so do it only if time allows.',
    features: ['price list', 'location map'], optional: ['testimonials slider'],
  },
  {
    id: 'I-032', language: 'en', kind: 'optional',
    text: 'Members should be able to see class credits. A referral code feature would be nice, but we can live without it.',
    features: ['class credits'], optional: ['referral code'],
  },
  {
    id: 'I-033', language: 'en', kind: 'optional',
    text: 'We need an events calendar and a venue hire enquiry form. A downloadable brochure is optional.',
    features: ['events calendar', 'venue hire enquiry'], optional: ['downloadable brochure'],
  },
  {
    id: 'I-034', language: 'en', kind: 'optional',
    text: 'Build the shop with product search and basket. Wishlist is nice to have only.',
    features: ['product search', 'basket'], optional: ['Wishlist'],
  },
  {
    id: 'I-035', language: 'en', kind: 'optional',
    text: 'Customers must be able to track their order. Chat support would be a bonus, not a requirement.',
    features: ['track their order'], optional: ['Chat support'],
  },
  {
    id: 'I-036', language: 'en', kind: 'optional',
    text: 'The salon site needs a treatment list and an online booking form. Gift vouchers are a maybe.',
    features: ['treatment list', 'online booking form'], optional: ['Gift vouchers'],
  },
  {
    id: 'I-037', language: 'en', kind: 'optional',
    text: 'We want a portfolio with case studies and a contact form. A dark mode toggle would be nice but is not required.',
    features: ['portfolio', 'contact form'], optional: ['dark mode'],
  },

  /* ── C. Undecided ownership / responsibilities (12) ───────────────────── */
  {
    id: 'I-038', language: 'en', kind: 'undecided',
    text: 'We haven\'t decided who will provide product images yet.',
    undecided: ['product images'], uncertain: ['product images'],
  },
  {
    id: 'I-039', language: 'en', kind: 'undecided',
    text: 'The site needs a product catalogue. We are not sure yet whether our team or your agency writes the product descriptions.',
    features: ['product catalogue'], undecided: ['product descriptions'], uncertain: ['product descriptions'],
  },
  {
    id: 'I-040', language: 'en', kind: 'undecided',
    text: 'A booking form is required. Ownership of the confirmation email copy is TBD.',
    features: ['booking form'], undecided: ['confirmation email copy'], uncertain: ['confirmation email copy'],
  },
  {
    id: 'I-041', language: 'en', kind: 'undecided',
    text: 'We still need to decide who supplies the logo files and the brand guidelines.',
    undecided: ['logo files'], uncertain: ['logo files'],
  },
  {
    id: 'I-042', language: 'en', kind: 'undecided',
    text: 'Menu content and photographs are undecided — someone in the team will handle it, but nobody has been assigned.',
    undecided: ['photographs'], uncertain: ['photographs'],
  },
  {
    id: 'I-043', language: 'en', kind: 'undecided',
    text: 'The vendor might supply the stock spreadsheet; please ask us before importing anything.',
    uncertain: ['stock spreadsheet'], askAbout: 'stock spreadsheet',
  },
  {
    id: 'I-044', language: 'en', kind: 'undecided',
    text: 'Hosting is not decided yet. Whoever provides it must give us access.',
    undecided: ['Hosting'], uncertain: ['Hosting'],
  },
  {
    id: 'I-045', language: 'en', kind: 'undecided',
    text: 'We may let the supplier write the FAQ answers, but that is still open.',
    undecided: ['FAQ answers'], uncertain: ['FAQ answers'],
  },
  {
    id: 'I-046', language: 'en', kind: 'undecided',
    text: 'Payment provider selection is undecided. The rest of the shop scope is settled.',
    undecided: ['Payment provider'], uncertain: ['Payment provider'],
  },
  {
    id: 'I-047', language: 'en', kind: 'undecided',
    text: 'Not yet decided: who approves the final text before launch.',
    undecided: ['approves the final text'], uncertain: ['approves the final text'],
  },
  {
    id: 'I-048', language: 'en', kind: 'undecided',
    text: 'The clinic will send patient forms. It is unclear who will digitise them.',
    features: ['patient forms'], undecided: ['digitise them'], uncertain: ['digitise them'],
  },
  {
    id: 'I-049', language: 'en', kind: 'undecided',
    text: 'Delivery prices need checking with the warehouse, and we have not decided who reviews them.',
    undecided: ['Delivery prices'], uncertain: ['Delivery prices'],
  },

  /* ── D. Conditional / deferred / proposed (10) ────────────────────────── */
  {
    id: 'I-050', language: 'en', kind: 'conditional',
    text: 'Build the shop with product pages and checkout. A loyalty scheme could be added later if sales justify it.',
    features: ['product pages', 'checkout'], uncertain: ['loyalty scheme'],
  },
  {
    id: 'I-051', language: 'en', kind: 'conditional',
    text: 'We need a booking calendar. Live chat only if the budget allows.',
    features: ['booking calendar'], uncertain: ['Live chat'],
  },
  {
    id: 'I-052', language: 'en', kind: 'conditional',
    text: 'Phase one is the catalogue and enquiry form. A customer portal is planned for phase two next year.',
    features: ['catalogue', 'enquiry form'], uncertain: ['customer portal'],
  },
  {
    id: 'I-053', language: 'en', kind: 'conditional',
    text: 'Add a newsletter archive. Multilingual versions might follow once the English site is live.',
    features: ['newsletter archive'], uncertain: ['Multilingual'],
  },
  {
    id: 'I-054', language: 'en', kind: 'conditional',
    text: 'The core site is the menu and reservations. Gift card sales would be considered later.',
    features: ['menu', 'reservations'], uncertain: ['Gift card'],
  },
  {
    id: 'I-055', language: 'en', kind: 'conditional',
    text: 'We could add a staff scheduling view eventually, but for now just the client booking form.',
    features: ['booking form'], uncertain: ['staff scheduling'],
  },
  {
    id: 'I-056', language: 'en', kind: 'conditional',
    text: 'Job listings and an application form are required. Video interviews are proposed but not agreed.',
    features: ['Job listings', 'application form'], uncertain: ['Video interviews'],
  },
  {
    id: 'I-057', language: 'en', kind: 'conditional',
    text: 'Start with the product catalogue and price list. A trade portal may come later depending on demand.',
    features: ['product catalogue', 'price list'], uncertain: ['trade portal'],
  },
  {
    id: 'I-058', language: 'en', kind: 'conditional',
    text: 'The main site needs class schedules and instructor profiles. Push notifications are a future idea.',
    features: ['class schedules', 'instructor profiles'], uncertain: ['Push notifications'],
  },
  {
    id: 'I-059', language: 'en', kind: 'conditional',
    text: 'We must have the enquiry form and branch locator. A second-language version is deferred until 2028.',
    features: ['enquiry form', 'branch locator'], uncertain: ['second-language'],
  },

  /* ── E. Commercial shapes: subscription vs project budget (15) ────────── */
  {
    id: 'I-060', language: 'en', kind: 'commercial',
    text: 'Members pay ₹499 per month. My maximum project budget is ₹18,000.',
    amounts: [{ value: 499, role: 'subscription' }, { value: 18000, role: 'project-budget' }],
  },
  {
    id: 'I-061', language: 'en', kind: 'commercial',
    text: 'We have ₹50,000 across marketing and development. Spend no more than ₹20,000 on the website.',
    amounts: [{ value: 50000, role: 'total-funds' }, { value: 20000, role: 'cap' }],
  },
  {
    id: 'I-062', language: 'en', kind: 'commercial',
    text: 'Our build budget is ₹75,000. Hosting will cost ₹1,200 per month after launch.',
    amounts: [{ value: 75000, role: 'project-budget' }, { value: 1200, role: 'fee' }],
  },
  {
    id: 'I-063', language: 'en', kind: 'commercial',
    text: 'Customers subscribe at ₹250 a month for the box. The website budget is ₹40,000.',
    amounts: [{ value: 250, role: 'subscription' }, { value: 40000, role: 'project-budget' }],
  },
  {
    id: 'I-064', language: 'en', kind: 'commercial',
    text: 'Total funds available are ₹120,000 for the site and the adverts together. Please keep the site portion under ₹80,000.',
    amounts: [{ value: 120000, role: 'total-funds' }, { value: 80000, role: 'cap' }],
  },
  {
    id: 'I-065', language: 'en', kind: 'commercial',
    text: 'We will pay ₹30,000 up front and ₹20,000 on delivery. That is the whole project budget.',
    amounts: [{ value: 30000, role: 'deposit' }, { value: 20000, role: 'deposit' }],
  },
  {
    id: 'I-066', language: 'en', kind: 'commercial',
    text: 'The software licence is ₹1,500 each month. One-off development is capped at ₹55,000.',
    amounts: [{ value: 1500, role: 'fee' }, { value: 55000, role: 'cap' }],
  },
  {
    id: 'I-067', language: 'en', kind: 'commercial',
    text: 'Membership fees are ₹399 monthly. We can spend ₹33,000 on building the portal.',
    amounts: [{ value: 399, role: 'subscription' }, { value: 33000, role: 'project-budget' }],
  },
  {
    id: 'I-068', language: 'en', kind: 'commercial',
    text: 'Marketing has ₹25,000 and development has ₹45,000. The website must come out of the development pot only.',
    amounts: [{ value: 25000, role: 'total-funds' }, { value: 45000, role: 'total-funds' }],
  },
  {
    id: 'I-069', language: 'en', kind: 'commercial',
    text: 'Our budget is ₹60,000 including the ₹9,000 annual domain and hosting renewal.',
    amounts: [{ value: 60000, role: 'project-budget' }, { value: 9000, role: 'fee' }],
  },
  {
    id: 'I-070', language: 'en', kind: 'commercial',
    text: 'Users pay ₹99 per month for premium access. Build cost should not exceed ₹28,000.',
    amounts: [{ value: 99, role: 'subscription' }, { value: 28000, role: 'cap' }],
  },
  {
    id: 'I-071', language: 'en', kind: 'commercial',
    text: 'We have 200000 rupees total for the launch, and the website share is 50000 rupees.',
    amounts: [{ value: 200000, role: 'total-funds' }, { value: 50000, role: 'cap' }],
  },
  {
    id: 'I-072', language: 'en', kind: 'commercial',
    text: 'Subscriptions bring in ₹700 per member each month. The rebuild budget is ₹48,000.',
    amounts: [{ value: 700, role: 'subscription' }, { value: 48000, role: 'project-budget' }],
  },
  {
    id: 'I-073', language: 'en', kind: 'commercial',
    text: 'Payments: ₹15,000 deposit now, ₹15,000 at handover. Website budget is ₹30,000 in total.',
    amounts: [{ value: 15000, role: 'deposit' }, { value: 30000, role: 'project-budget' }],
  },
  {
    id: 'I-074', language: 'en', kind: 'commercial',
    text: 'The client charges ₹350 a month per user. Do not confuse that with the ₹25,000 website budget.',
    amounts: [{ value: 350, role: 'subscription' }, { value: 25000, role: 'project-budget' }],
  },

  /* ── F. Planted contradictions (10) ──────────────────────────────────── */
  {
    id: 'I-075', language: 'en', kind: 'conflict',
    text: 'The website budget is ₹30,000. The website budget is ₹55,000.', conflict: true,
  },
  {
    id: 'I-076', language: 'en', kind: 'conflict',
    text: 'We need the site live by March 2027. The launch date is August 2027.', conflict: true,
  },
  {
    id: 'I-077', language: 'en', kind: 'conflict',
    text: 'Budget for the project is 40000 rupees. Our maximum budget for the project is 90000 rupees.', conflict: true,
  },
  {
    id: 'I-078', language: 'en', kind: 'conflict',
    text: 'The site must support 500 products. The catalogue will hold 2000 products.', conflict: true,
  },
  {
    id: 'I-079', language: 'en', kind: 'conflict',
    text: 'Delivery is due 10 May 2027 and also due 10 May 2028.', conflict: true,
  },
  {
    id: 'I-080', language: 'en', kind: 'conflict',
    text: 'We have a budget of ₹25,000. The total cost will be ₹70,000.', conflict: true,
  },
  {
    id: 'I-081', language: 'en', kind: 'conflict',
    text: 'The launch is planned for January 2027. We also told the board it launches January 2028.', conflict: true,
  },
  {
    id: 'I-082', language: 'en', kind: 'conflict',
    text: 'Page load must be under 2 seconds. Page load must be under 6 seconds.', conflict: true,
  },
  {
    id: 'I-083', language: 'en', kind: 'conflict',
    text: 'The deposit is ₹10,000. The deposit is ₹40,000.', conflict: true,
  },
  {
    id: 'I-084', language: 'en', kind: 'conflict',
    text: 'Site budget 80000 rupees. Site budget 20000 rupees.', conflict: true,
  },

  /* ── G. Incomplete or ambiguous (8) ──────────────────────────────────── */
  {
    id: 'I-085', language: 'en', kind: 'incomplete',
    text: 'We need a website.', askAbout: 'website',
  },
  {
    id: 'I-086', language: 'en', kind: 'incomplete',
    text: 'Something modern and fast, please.',
    askAbout: 'modern',
  },
  {
    id: 'I-087', language: 'en', kind: 'incomplete',
    text: 'Make it look good and work on phones.',
    features: ['phones'],
  },
  {
    id: 'I-088', language: 'en', kind: 'incomplete',
    text: 'Our current site is bad, fix it.',
    askAbout: 'current site',
  },
  {
    id: 'I-089', language: 'en', kind: 'incomplete',
    text: 'We want more customers from the internet.',
    askAbout: 'customers',
  },
  {
    id: 'I-090', language: 'en', kind: 'incomplete',
    text: 'As discussed on the phone.',
    askAbout: 'phone',
  },
  {
    id: 'I-091', language: 'en', kind: 'incomplete',
    text: 'A shop, not sure what for yet.',
    features: ['shop'],
  },
  {
    id: 'I-092', language: 'en', kind: 'incomplete',
    text: 'Budget and deadline to be confirmed later. We do need a landing page.',
    features: ['landing page'], undecided: ['Budget'], uncertain: ['Budget'],
  },

  /* ── H. Multilingual (8) ─────────────────────────────────────────────── */
  {
    id: 'I-093', language: 'hi', kind: 'multilingual',
    text: 'हमें एक ऑनलाइन कोर्स प्लेटफ़ॉर्म चाहिए जिसमें वीडियो पाठ और क्विज़ हों। बजट ₹75000 है। ऑनलाइन भुगतान शामिल न करें।',
    features: ['वीडियो', 'क्विज़'], exclusions: ['भुगतान'], amounts: [{ value: 75000, role: 'project-budget' }],
  },
  {
    id: 'I-094', language: 'hi', kind: 'multilingual',
    text: 'हमें सैलून के लिए बुकिंग साइट चाहिए। कीमत सूची और समीक्षा पेज दरकार है। बजट ₹30000, समय 30 जून 2027।',
    features: ['कीमत सूची', 'समीक्षा'], amounts: [{ value: 30000, role: 'project-budget' }], deadlineYear: 2027,
  },
  {
    id: 'I-095', language: 'kn', kind: 'multilingual',
    text: 'ನಮಗೆ ಒಂದು ಆನ್‌ಲೈನ್ ಕೋರ್ಸ್ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಬೇಕು. ವೀಡಿಯೊ ಪಾಠ ಮತ್ತು ರಸಪ್ರಶ್ನೆ ಇರಬೇಕು. ಬಜೆಟ್ ₹60000.',
    features: ['ವೀಡಿಯೊ', 'ರಸಪ್ರಶ್ನೆ'], amounts: [{ value: 60000, role: 'project-budget' }],
  },
  {
    id: 'I-096', language: 'ta', kind: 'multilingual',
    text: 'எங்களுக்கு உணவகத்திற்கு இணையதளம் வேண்டும். மெனு பட்டியல் மற்றும் மேசை முன்பதிவு இருக்க வேண்டும். பட்ஜெட் ₹45000.',
    features: ['மெனு', 'முன்பதிவு'], amounts: [{ value: 45000, role: 'project-budget' }],
  },
  {
    id: 'I-097', language: 'de', kind: 'multilingual',
    text: 'Wir brauchen eine Website für unser Fitnessstudio mit Kursplan und Mitgliederanmeldung. Das Budget beträgt 55000 Euro. Online-Zahlungen ausschließen.',
    features: ['Kursplan', 'Mitgliederanmeldung'], exclusions: ['Online-Zahlungen'], amounts: [{ value: 55000, role: 'project-budget' }],
  },
  {
    id: 'I-098', language: 'es', kind: 'multilingual',
    text: 'Necesitamos una web para la panadería con menú diario y formulario de pedidos. Presupuesto 35000 euros. No incluye pagos online.',
    features: ['menú diario', 'formulario de pedidos'], exclusions: ['pagos'], amounts: [{ value: 35000, role: 'project-budget' }],
  },
  {
    id: 'I-099', language: 'ar', kind: 'multilingual',
    text: 'نحتاج موقعاً لصالون التجميل مع قائمة الخدمات ونموذج الحجز. الميزانية 40000 ريال. لا تشمل الدفع الإلكتروني.',
    features: ['قائمة الخدمات', 'نموذج الحجز'], exclusions: ['الدفع'], amounts: [{ value: 40000, role: 'project-budget' }],
  },
  {
    id: 'I-100', language: 'en', kind: 'multilingual',
    text: 'We need a site for our clinic. We also want Hindi and Kannada versions later. Budget ₹90,000, deadline 1 March 2028.',
    features: ['Hindi', 'Kannada'], amounts: [{ value: 90000, role: 'project-budget' }], deadlineYear: 2028,
  },
];

export const INDEPENDENT_SIZE = INDEPENDENT_CORPUS.length;

export function itemsOfKind(kind: IndependentKind): IndependentItem[] {
  return INDEPENDENT_CORPUS.filter(item => item.kind === kind);
}
