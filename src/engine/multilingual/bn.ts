/**
 * Bengali (বাংলা) extraction rules — Bengali script (U+0980–U+09FF).
 *
 * Independent table: Bengali need/negation/budget/date vocabulary and its own
 * month names. Hindi or Marathi rules are never applied to Bengali text.
 * Vocabulary is deliberately conservative — a missed phrase is better than a
 * fabricated requirement.
 */
import type { LocaleRules } from './rules';

export const bn: LocaleRules = {
  code: 'bn',
  label: 'Bengali',
  roles: [
    'গ্রাহক', 'ক্লায়েন্ট', 'ব্যবহারকারী', 'শিক্ষক', 'শিক্ষিকা', 'শিক্ষার্থী',
    'ছাত্র', 'ছাত্রী', 'অ্যাডমিন', 'অ্যাডমিনিস্ট্রেটর', 'ম্যানেজার', 'কর্মী',
    'ডেভেলপার', 'বিক্রেতা', 'মালিক', 'অভিভাবক', 'দল', 'টিম'
  ],
  need: /চাই|দরকার|প্রয়োজন|হবে|হওয়া উচিত|লাগবে|করতে হবে|তৈরি করতে হবে|যুক্ত করতে হবে|থাকতে হবে/i,
  addVerb: /যোগ করুন|যোগ করো|যুক্ত করুন|সামিল করুন|দিন/i,
  responsibilityVerbs: /করে|করেন|করবে|দেন|দেবে|পরিচালনা করেন|আপডেট করেন|অনুমোদন করেন|পাঠান|পাঠায়|লেখেন|দেখেন/i,
  permissionVerbs: /করতে পারেন|দেখতে পারেন|ব্যবহার করতে পারেন|অনুমতি আছে|অনুমতি দেওয়া হয়েছে/i,
  /* `ফি` matched inside `ফিজিওথেরাপি`; require it to stand as a word. */
  budgetWords: /বাজেট|খরচ|মূল্য|দাম|টাকা|রুপি|রুপী|ফি(?![জি])|শুল্ক/i,
  paymentWords: /ক্যাশ অন ডেলিভারি|COD|UPI|পেমেন্ট গেটওয়ে|কার্ড পেমেন্ট|অনলাইন পেমেন্ট|পেমেন্ট|মাসিক ফি|বার্ষিক ফি|সাবস্ক্রিপশন/i,
  hostingInBudget: /(?:হোস্টিং)[^.।]*(?:বাজেট|খরচ)|(?:বাজেট|খরচ)[^.।]*হোস্টিং/i,
  amount: /(?:₹|৳|taka|tk\.?\s?)[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:টাকা|রুপি|রুপী|হাজার|লাখ|কোটি)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}\s*(?:জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)(?:\s*,?\s*\d{4})?/i,
    /(?:তারিখ|সময়সীমা|ডেডলাইন)\s*[:\-]?\s*\d{1,2}[\/.\-]?\d{0,2}[\/.\-]?\d{0,4}/i
  ],
  relativeTime: /(?:দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|\d+)\s*(?:সপ্তাহ|দিন|মাস)(?:ের মধ্যে|ের ভিতরে| মধ্যে)?/i,
  months: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  objects: [
    { re: /ব্লগ|নিবন্ধ/i, category: 'features' },
    { re: /ফর্ম/i, category: 'features' },
    { re: /প্রোফাইল/i, category: 'features' },
    { re: /স্লট/i, category: 'features' },
    { re: /লগইন|লগ-ইন|সাইন[- ]?ইন|পাসওয়ার্ড|ওটিপি|OTP/i, category: 'features' },
    { re: /সার্চ|অনুসন্ধান|ফিল্টার/i, category: 'features' },
    { re: /কার্ট|চেকআউট|পেমেন্ট|অর্ডার/i, category: 'features' },
    { re: /রিপোর্ট|ড্যাশবোর্ড|চার্ট|মেট্রিক/i, category: 'features' },
    { re: /নোটিফিকেশন|বিজ্ঞপ্তি|WhatsApp|ইমেইল/i, category: 'features' },
    { re: /উপস্থিতি|হাজিরা/i, category: 'functional' },
    { re: /স্টক|ইনভেন্টরি|মজুদ/i, category: 'features' },
    { re: /বুকিং|আরক্ষণ|অ্যাপয়েন্টমেন্ট/i, category: 'features' },
    { re: /চ্যাট|বার্তা|মেসেজ/i, category: 'features' },
    { re: /কুপন|ছাড়|রিফান্ড|ওয়ালেট/i, category: 'commercial' },
    { re: /ইনভয়েস|বিল|রসিদ/i, category: 'features' },
    { re: /অ্যাপ|অ্যাপ্লিকেশন| মোবাইল অ্যাপ/i, category: 'features' },
    { re: /পেজ|পৃষ্ঠা|স্ক্রিন/i, category: 'pages' },
    { re: /মোবাইল|ডেস্কটপ|ব্রাউজার|ওয়েব/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL/i, category: 'technology' },
    { re: /ডিজাইন|লোগো|থিম|ব্র্যান্ড|রঙ/i, category: 'design' },
    { re: /কনটেন্ট|লেখা|ছবি|ভিডিও|কপি/i, category: 'content' },
    { re: /নিরাপত্তা|গোপনীয়তা|এনক্রিপশন/i, category: 'nonfunctional' },
    { re: /গতি|লোডিং সময়|রেসপন্স সময়/i, category: 'nonfunctional' },
    { re: /ইন্টিগ্রেশন|সংহতকরণ|কানেক্ট/i, category: 'integrations' }
  ],
  audience: /(?:জন্য|জন্যে)|(?:কলেজের শিক্ষার্থী|শিক্ষার্থী|ব্যবহারকারী|গ্রাহক|রোগী|প্রশাসক|অ্যাডমিন|শিক্ষক)[^.।]*(?:জন্য|ব্যবহার করে|ব্যবহার করেন|করতে পারেন|বুক|পরিচালনা)/i,
  objective: /উদ্দেশ্য|লক্ষ্য|উদ্দেশ|প্রধান লক্ষ্য/i,
  constraints: /শুধু|কেবল|সীমাবদ্ধ|বাধ্যতামূলক|নিষিদ্ধ/i,
  /* Bare `না` matched inside `নাম` (name), `বার্তা` and other ordinary words, so a
     requested contact form was filed as an exclusion. Only clause-level negative
     forms are listed here. */
  negation: /করবেন না|করবো না|করবে না|চাই না|দরকার নেই|নয়|নেই|ছাড়া|বাদে|বাদ|কখনো নয়|অন্তর্ভুক্ত নয়|সরিয়ে ফেলুন|মুছুন|নিষিদ্ধ|যোগ করবেন না/i,
  vague: [
    { re: /আধুনিক|মডার্ন/i, phrase: 'আধুনিক' },
    { re: /দ্রুত|তাড়াতাড়ি/i, phrase: 'দ্রুত' },
    { re: /ব্যবহারকারী[- ]?বান্ধব|সহজ/i, phrase: 'ব্যবহারকারী-বান্ধব' },
    { re: /সুন্দর|আকর্ষণীয়/i, phrase: 'সুন্দর' },
    { re: /পেশাদার|প্রফেশনাল/i, phrase: 'পেশাদার' }
  ],
  epistemic: /হয়তো|সম্ভবত|মোটামুটি|আনুমানিক/i,
  optional: /ঐচ্ছিক|প্রয়োজন হলে|দরকার হলে|বিকল্প/i,
  conditional: /যদি|তাহলে|পরে|শর্ত|শর্তসাপেক্ষ/i,
  approval: /অনুমোদনের পরে|অনুমোদন|স्वীকৃতি|approval/i,
  operational: /লগইনের পরে|শুরুর পরে|প্রতিবার|আপডেটের পরে/i,
  recurring: /প্রতিদিন|দৈনিক|সাপ্তাহিক|মাসিক|প্রতি সপ্তাহে|প্রতি মাসে|নিয়মিত/i,
  deferred: /ভবিষ্যতে|পরে|পরবর্তী ধাপে|এখন নয়/i,
  proposed: /ভাবছি|বিবেচনাধীন|প্রস্তাবিত|আলোচনায়/i,
  deliverables: /ডেলিভারি|চূড়ান্ত ফাইল|সোর্স ফাইল|হস্তান্তর/i,
  acceptance: /স্বীকৃতি|গ্রহণযোগ্য|মানদণ্ড|পরীক্ষা প্রতিবেদন/i,
  design: /ডিজাইন|লোগো|থিম|ব্র্যান্ড গাইড|রঙ/i,
  content: /কনটেন্ট|কপি|লেখা|ছবি|ভিডিও/i,
  pages: /হোমপেজ|পেজ|পৃষ্ঠা|স্ক্রিন/i,
  platform: /মোবাইল|ডেস্কটপ|ব্রাউজার|ওয়েব অ্যাপ/i,
  commercial: /ক্যাশ অন ডেলিভারি|COD|রিফান্ড|ছাড়|সাবস্ক্রিপশন|পেমেন্ট গেটওয়ে|UPI/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /যার মধ্যে|নিম্নলিখিত|সহ|সহযোগে/i
};
