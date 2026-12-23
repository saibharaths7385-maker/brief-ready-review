/**
 * Hindi extraction dataset — 22 independently specified cases.
 *
 * Each case states its own request and the exact requirements, flags,
 * stakeholders, responsibilities and ambiguities that must come out of it.
 * Fragments are checked verbatim against requirement text, so currency
 * figures, dates, numbers and technical terms must survive extraction
 * unchanged (original-language quotation contract).
 */
import type { ExtractCase } from './helpers/extract-matcher';

export const HINDI_CASES: ExtractCase[] = [
  {
    name: 'objective: clear plan for the project',
    text: 'हमें इस परियोजना के लिए एक स्पष्ट योजना चाहिए।',
    contains: [{ category: 'objective', text: 'स्पष्ट योजना' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'features: login, search, reports in one include-clause',
    text: 'वेबसाइट में लॉगिन, सर्च और रिपोर्ट शामिल होने चाहिए।',
    contains: [
      { category: 'features', text: 'लॉगिन' },
      { category: 'features', text: 'सर्च' },
      { category: 'features', text: 'रिपोर्ट' }
    ],
    extractionLanguage: 'hi'
  },
  {
    name: 'budget: rupee figure preserved exactly',
    text: 'कुल बजट ₹40,000 है।',
    contains: [{ category: 'budget', text: '₹40,000' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'budget: lakh figure with Indian digit grouping preserved',
    text: 'परियोजना की लागत 2,50,000 रुपये तक है।',
    contains: [{ category: 'budget', text: '2,50,000' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'timeline: calendar date preserved exactly',
    text: 'अंतिम तिथि 15 मार्च 2027 है।',
    contains: [{ category: 'timeline', text: '15 मार्च 2027' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'timeline: numeric date preserved exactly',
    text: 'लॉन्च 25/12/2027 को होगा।',
    contains: [{ category: 'timeline', text: '25/12/2027' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'timeline: relative window (two weeks)',
    text: 'काम दो हफ्तों में पूरा होना चाहिए।',
    contains: [{ category: 'timeline', text: 'दो हफ्तों' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'constraint: manager-only refund approval',
    text: 'केवल प्रबंधक ही रिफंड स्वीकृत कर सकते हैं।',
    contains: [{ category: 'constraints', text: 'रिफंड' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'exclusion: chat feature explicitly out of scope',
    text: 'ऑनलाइन चैट सुविधा शामिल नहीं है।',
    contains: [{ category: 'features', text: 'चैट' }],
    notContains: [{ category: 'features', text: 'चैट' }],
    expectFlag: ['excluded'],
    extractionLanguage: 'hi'
  },
  {
    name: 'responsibility: admin manages inventory',
    text: 'प्रशासक इन्वेंटरी का प्रबंधन करते हैं।',
    contains: [],
    stakeholders: ['प्रशासक'],
    responsibilities: ['इन्वेंटरी'],
    extractionLanguage: 'hi'
  },
  {
    name: 'role-need: teachers get an attendance dashboard',
    text: 'शिक्षकों को हाजिरी लेने के लिए डैशबोर्ड चाहिए।',
    contains: [{ category: 'features', text: 'डैशबोर्ड' }],
    stakeholders: ['शिक्षक'],
    extractionLanguage: 'hi'
  },
  {
    name: 'vague: modern design → unclear + ambiguity',
    text: 'एक मॉडर्न डिज़ाइन वाली वेबसाइट चाहिए।',
    contains: [{ category: 'design', text: 'मॉडर्न' }],
    expectStatus: 'unclear',
    ambiguities: ['मॉडर्न'],
    extractionLanguage: 'hi'
  },
  {
    name: 'technical terms: OTP and WhatsApp survive verbatim',
    text: 'हमें OTP आधारित लॉगिन और WhatsApp सूचनाएँ चाहिए।',
    contains: [
      { category: 'features', text: 'OTP' },
      { category: 'features', text: 'WhatsApp' }
    ],
    extractionLanguage: 'hi+en' /* Latin technical terms = honest mixed */
  },
  {
    name: 'numeric threshold: 1000 concurrent users preserved',
    text: 'सिस्टम 1000 एक साथ उपयोगकर्ताओं को संभालना चाहिए।',
    contains: [{ category: 'features', text: '1000' }],
    stakeholders: ['उपयोगकर्ता'],
    extractionLanguage: 'hi'
  },
  {
    name: 'audience: students and teachers',
    text: 'यह ऐप छात्रों और शिक्षकों के लिए है।',
    contains: [{ category: 'audience', text: 'छात्रों' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'commercial: cash on delivery accepted only',
    text: 'अभी केवल कैश ऑन डिलीवरी स्वीकार है।',
    contains: [{ category: 'commercial', text: 'कैश ऑन डिलीवरी' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'commercial: hosting inside budget (never a feature)',
    text: 'होस्टिंग बजट में शामिल है।',
    contains: [{ category: 'commercial', text: 'होस्टिंग' }],
    notContains: [{ category: 'features', text: 'होस्टिंग' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'recurring: monthly report flagged recurring',
    text: 'मासिक रिपोर्ट हर महीने भेजी जाए।',
    contains: [{ category: 'features', text: 'रिपोर्ट' }],
    expectRecurring: 'मासिक',
    extractionLanguage: 'hi'
  },
  {
    name: 'deferred: online payments possible later',
    text: 'भविष्य में हम ऑनलाइन भुगतान जोड़ सकते हैं।',
    contains: [{ category: 'commercial', text: 'भुगतान' }],
    expectFlag: ['deferred'],
    extractionLanguage: 'hi'
  },
  {
    name: 'pages: home, about, contact',
    text: 'होम पेज, बारे में पेज और संपर्क पेज चाहिए।',
    contains: [{ category: 'pages', text: 'होम पेज' }],
    extractionLanguage: 'hi'
  },
  {
    name: 'acceptance: delivery only after test-report approval',
    text: 'परीक्षण रिपोर्ट स्वीकृति के बाद ही अंतिम डिलीवरी मानी जाएगी।',
    contains: [{ category: 'acceptance', text: 'स्वीकृति' }],
    expectFlag: ['conditional'],
    extractionLanguage: 'hi'
  },
  {
    name: 'permission: customers may view order status',
    text: 'ग्राहक अपने ऑर्डर की स्थिति देख सकते हैं।',
    contains: [],
    stakeholders: ['ग्राहक'],
    minQuestions: 1,
    extractionLanguage: 'hi'
  }
];
