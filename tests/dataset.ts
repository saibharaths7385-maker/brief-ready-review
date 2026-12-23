/**
 * Independent evaluation dataset — 20 realistic client requests with
 * human-reviewable expected requirements.
 *
 * Each expectation is a (category, contains) pair: at least one extracted
 * requirement of that category must contain the fragment (case-insensitive)
 * in its requirement text. Expectations were written from the request text
 * by hand, not generated from engine output.
 */
export interface ExpectedRequirement {
  category: string;
  contains: string;
}
export interface DatasetCase {
  id: string;
  title: string;
  text: string;
  expected: ExpectedRequirement[];
}

export const DATASET: DatasetCase[] = [
  {
    id: 'dental-clinic',
    title: 'Detailed dental-clinic website',
    text: 'Create a responsive website for a neighborhood dental clinic. The objective is to let prospective patients find services and request an appointment. Include Home, Services, About, and Contact pages; a form with name, email, preferred date, and message; and a map link. Do not include online payments or patient records. The clinic supplies approved copy and photographs. Use the existing navy and teal logo colors. Target current Chrome, Safari, and Firefox on mobile and desktop. Deliver editable source files and a deployment handover guide. Budget is $4,500. Launch by 30 September 2026. Acceptance: the form sends a confirmation email, required fields are validated, and all pages pass keyboard navigation checks.',
    expected: [
      { category: 'objective', contains: 'responsive website' },
      { category: 'nonfunctional', contains: 'responsive' },
      { category: 'pages', contains: 'Contact' },
      { category: 'features', contains: 'Home' },
      { category: 'features', contains: 'Services' },
      { category: 'features', contains: 'About' },
      { category: 'features', contains: 'name' },
      { category: 'features', contains: 'email' },
      { category: 'features', contains: 'preferred date' },
      { category: 'features', contains: 'message' },
      { category: 'constraints', contains: 'online payments' },
      { category: 'content', contains: 'photographs' },
      { category: 'platform', contains: 'desktop' },
      { category: 'deliverables', contains: 'source files' },
      { category: 'budget', contains: '4,500' },
      { category: 'timeline', contains: '30 September 2026' },
      { category: 'acceptance', contains: 'confirmation email' }
    ]
  },
  {
    id: 'candles-shop',
    title: 'Handmade-candle online store',
    text: 'Build an online store for handmade candles. Include product pages, search, a shopping cart, and customer reviews. Use Shopify if it fits. We need it ready within 8 weeks. Budget is $6,000. I will provide product photos.',
    expected: [
      { category: 'objective', contains: 'online store' },
      { category: 'pages', contains: 'product pages' },
      { category: 'features', contains: 'search' },
      { category: 'features', contains: 'shopping cart' },
      { category: 'features', contains: 'customer reviews' },
      { category: 'technology', contains: 'Shopify' },
      { category: 'integrations', contains: 'Shopify' },
      { category: 'timeline', contains: '8 weeks' },
      { category: 'budget', contains: '$6,000' },
      { category: 'content', contains: 'photos' }
    ]
  },
  {
    id: 'portfolio-site',
    title: 'Photography portfolio (vague)',
    text: 'I need a modern portfolio website for my photography work. Make it attractive and user-friendly.',
    expected: [
      { category: 'objective', contains: 'portfolio website' },
      { category: 'design', contains: 'modern' },
      { category: 'design', contains: 'attractive' },
      { category: 'nonfunctional', contains: 'user-friendly' }
    ]
  },
  {
    id: 'mobile-booking',
    title: 'Cross-platform booking app',
    text: 'Create an iOS and Android app where customers can browse available appointments, book a time, and receive booking reminders. It should be simple to use.',
    expected: [
      { category: 'objective', contains: 'iOS and Android app' },
      { category: 'platform', contains: 'iOS' },
      { category: 'functional', contains: 'book a time' },
      { category: 'nonfunctional', contains: 'simple' }
    ]
  },
  {
    id: 'educational-platform',
    title: 'Learning platform for teachers',
    text: 'Build an online learning platform for high-school teachers. Teachers should be able to publish lessons and students can submit assignments. Include progress reports.',
    expected: [
      { category: 'objective', contains: 'learning platform' },
      { category: 'audience', contains: 'teachers' },
      { category: 'functional', contains: 'publish lessons' },
      { category: 'features', contains: 'progress reports' }
    ]
  },
  {
    id: 'ai-chatbot',
    title: 'AI customer-support chatbot',
    text: 'We want an AI chatbot for customer support. It should answer questions quickly and be secure.',
    expected: [
      { category: 'objective', contains: 'AI chatbot' },
      { category: 'functional', contains: 'answer questions' },
      { category: 'nonfunctional', contains: 'secure' }
    ]
  },
  {
    id: 'sales-dashboard',
    title: 'CRM-backed sales dashboard',
    text: 'Create a business dashboard showing monthly sales, open orders, and top products. Data comes from our existing CRM API. Managers need CSV export.',
    expected: [
      { category: 'objective', contains: 'business dashboard' },
      { category: 'integrations', contains: 'CRM API' },
      { category: 'functional', contains: 'CSV export' }
    ]
  },
  {
    id: 'invoice-automation',
    title: 'PDF invoice automation',
    text: 'Automate invoice processing: when a PDF arrives by email, extract the supplier, invoice number, and total, then save the result in our accounting tool. Send an alert if a value is missing.',
    expected: [
      { category: 'objective', contains: 'invoice processing' },
      { category: 'functional', contains: 'save the result' },
      { category: 'functional', contains: 'alert' }
    ]
  },
  {
    id: 'brand-identity',
    title: 'Coffee-company brand identity',
    text: 'Design a professional logo and brand identity for a small coffee company. We need something modern.',
    expected: [
      { category: 'objective', contains: 'brand identity' },
      { category: 'design', contains: 'professional' },
      { category: 'design', contains: 'modern' }
    ]
  },
  {
    id: 'subscription-saas',
    title: 'Consultant project SaaS',
    text: 'Build a SaaS platform for independent consultants to organize client projects. Include project lists, notes, and file attachments. We have not decided on hosting yet.',
    expected: [
      { category: 'objective', contains: 'SaaS platform' },
      { category: 'features', contains: 'project lists' },
      { category: 'features', contains: 'notes' },
      { category: 'features', contains: 'file attachments' }
    ]
  },
  {
    id: 'very-incomplete',
    title: 'Almost empty request',
    text: 'Can you make something cool for my business soon? It needs to be easy and affordable.',
    expected: [
      { category: 'objective', contains: 'something cool' }
    ]
  },
  {
    id: 'restaurant-site',
    title: 'Restaurant website',
    text: 'Create a website for our restaurant with a menu page, opening hours, location map, and a form for private event enquiries. We will supply menu text and photos.',
    expected: [
      { category: 'objective', contains: 'restaurant' },
      { category: 'pages', contains: 'menu page' },
      { category: 'features', contains: 'opening hours' },
      { category: 'features', contains: 'location map' },
      { category: 'features', contains: 'form for private event' },
      { category: 'content', contains: 'photos' }
    ]
  },
  {
    id: 'python-tool',
    title: 'Internal Python utility',
    text: 'Build a small internal tool in Python that exports CSV reports. Deadline is 15/06/2026.',
    expected: [
      { category: 'objective', contains: 'internal tool' },
      { category: 'technology', contains: 'Python' },
      { category: 'functional', contains: 'CSV reports' },
      { category: 'timeline', contains: '15/06/2026' }
    ]
  },
  {
    id: 'flyer-design',
    title: 'Event flyer with budget range',
    text: 'Design a flyer for the event. Budget is $500 to $800. Deliver print-ready PDF files.',
    expected: [
      { category: 'objective', contains: 'flyer' },
      { category: 'budget', contains: '$500 to $800' },
      { category: 'deliverables', contains: 'PDF files' }
    ]
  },
  {
    id: 'cafe-unicode',
    title: 'Unicode request with yen budget',
    text: 'Build a café website for 東京 visitors. Budget is ¥500000.',
    expected: [
      { category: 'objective', contains: 'café website' },
      { category: 'budget', contains: '500000' }
    ]
  },
  {
    id: 'meeting-notes',
    title: 'Mostly irrelevant information',
    text: 'The meeting is on Monday. Please send the notes.',
    expected: [
      { category: 'timeline', contains: 'Monday' },
      { category: 'functional', contains: 'send the notes' }
    ]
  },
  {
    id: 'ai-assistant-acceptance',
    title: 'Document summarizer with acceptance',
    text: 'Create an AI assistant for summarizing documents. It must be secure. Acceptance criteria: summaries cite the source document.',
    expected: [
      { category: 'objective', contains: 'AI assistant' },
      { category: 'nonfunctional', contains: 'secure' },
      { category: 'acceptance', contains: 'summaries cite' }
    ]
  },
  {
    id: 'jewellery-shopify',
    title: 'Shopify store with an exclusion',
    text: 'Build a Shopify store for handmade jewellery. Do not use Magento. Budget is €2,000.',
    expected: [
      { category: 'objective', contains: 'jewellery' },
      { category: 'technology', contains: 'Shopify' },
      { category: 'integrations', contains: 'Shopify' },
      { category: 'constraints', contains: 'Magento' },
      { category: 'budget', contains: '€2,000' }
    ]
  },
  {
    id: 'photographer-deadline',
    title: 'Portfolio with deadline and acceptance',
    text: 'Create a photographer portfolio site. Launch by 30 June 2027. Acceptance: the gallery loads on mobile.',
    expected: [
      { category: 'objective', contains: 'portfolio site' },
      { category: 'timeline', contains: '30 June 2027' },
      { category: 'acceptance', contains: 'gallery loads' }
    ]
  },
  {
    id: 'bakery-logo-budget',
    title: 'Local logo project with maximum budget',
    text: 'Design a logo for a bakery in Bengaluru. It should look professional. We can spend up to ₹15000.',
    expected: [
      { category: 'objective', contains: 'logo' },
      { category: 'design', contains: 'professional' },
      { category: 'budget', contains: 'up to ₹15000' }
    ]
  }
];

