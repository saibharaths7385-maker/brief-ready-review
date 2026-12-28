/**
 * Arabic (العربية) extraction rules — Arabic script (U+0600–U+06FF), right-to-left.
 *
 * Independent table: Arabic need/negation/budget/date vocabulary and month
 * names. Extraction is clause-based, so right-to-left order does not change the
 * offsets: evidence is always an exact slice of the original string.
 */
import type { LocaleRules } from './rules';

export const ar: LocaleRules = {
  code: 'ar',
  label: 'Arabic',
  roles: [
    'العميل', 'العملاء', 'المستخدم', 'المستخدمون', 'المعلم', 'المعلمة', 'الطالب',
    'الطلاب', 'المدير', 'المديرة', 'الموظف', 'المطور', 'المالك', 'ولي الأمر',
    'الفريق', 'المشرف'
  ],
  need: /نحتاج|تحتاج|مطلوب|يجب|ينبغي|أريد|نريد|مطلوب منه|يحتوي على|يتضمن|يضاف|إضافة/i,
  addVerb: /أضف|أضيفوا|أضفنا|إضافة|أضف أيضًا/i,
  responsibilityVerbs: /يقوم بـ|يقوم|تدير|يدير|يحدث|يحدث البيانات|يوافق|يرسل|يكتب|يتابع/i,
  permissionVerbs: /يمكنه|يمكنها|يمكنهم|مسموح|لديه صلاحية|لديها صلاحية/i,
  budgetWords: /ميزانية|الميزانية|تكلفة|التكلفة|سعر|السعر|مبلغ|ريال|درهم|دينار|دولار|يورو|رسوم/i,
  paymentWords: /الدفع عند الاستلام|الدفع الإلكتروني|بوابة الدفع|بطاقة الائتمان|اشتراك شهري|رسوم شهرية|رسوم سنوية/i,
  hostingInBudget: /(?:الاستضافة)[^.\n]*(?:الميزانية)|(?:الميزانية)[^.\n]*الاستضافة/i,
  amount: /(?:₹|\$|€|ريال|درهم|دينار)[\s]?[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:ريال|درهم|دينار|دولار|يورو|ألف|مليون)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}\s*(?:يناير|فبراير|مارس|أبريل|إبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)(?:\s*\d{4})?/i,
    /(?:تاريخ|الموعد النهائي|آخر موعد)[^.\n]{0,24}\d{1,2}(?:[\/.\-]\d{1,2})?(?:[\/.\-]\d{2,4})?/i
  ],
  relativeTime: /(?:أسبوع|أسبوعين|شهر|شهرين|يوم|يومين|ثلاثة أسابيع|أربعة أسابيع)\s*(?:خلال|في غضون)?/i,
  months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  objects: [
    { re: /مدونة|مقال/i, category: 'features' },
    { re: /نموذج|استمارة/i, category: 'features' },
    { re: /ملف|ملفات/i, category: 'features' },
    { re: /مواعيد|موعد/i, category: 'features' },
    { re: /تسجيل الدخول|كلمة المرور|رمز التحقق|OTP/i, category: 'features' },
    { re: /بحث|تصفية|فلتر/i, category: 'features' },
    { re: /سلة|الدفع|الطلبات|طلب/i, category: 'features' },
    { re: /تقرير|لوحة التحكم|رسوم بيانية|إحصاءات/i, category: 'features' },
    { re: /إشعار|إشعارات|واتساب|بريد إلكتروني/i, category: 'features' },
    { re: /الحضور|الغياب/i, category: 'functional' },
    { re: /المخزون|المستودع/i, category: 'features' },
    { re: /حجز|مواعيد|المواعيد/i, category: 'features' },
    { re: /دردشة|رسائل|محادثة/i, category: 'features' },
    { re: /خصم|استرداد|محفظة|قسيمة/i, category: 'commercial' },
    { re: /فاتورة|إيصال/i, category: 'features' },
    { re: /تطبيق|تطبيق الجوال|تطبيق الهاتف/i, category: 'features' },
    { re: /صفحة|الصفحات|شاشة/i, category: 'pages' },
    { re: /جوال|هاتف|سطح المكتب|متصفح|ويب/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL|PostgreSQL/i, category: 'technology' },
    { re: /تصميم|شعار|هوية|ألوان|العلامة التجارية/i, category: 'design' },
    { re: /محتوى|نصوص|صور|فيديو/i, category: 'content' },
    { re: /أمان|الخصوصية|تشفير/i, category: 'nonfunctional' },
    { re: /سرعة|زمن التحميل|وقت الاستجابة/i, category: 'nonfunctional' },
    { re: /تكامل|ربط|اتصال/i, category: 'integrations' }
  ],
  audience: /(?:للطلاب|للمستخدمين|للعملاء|للمعلمين|للطلبة|للمرضى|للمسؤولين|لطلاب الجامعة)|(?:طلاب الجامعة|الطلاب|العملاء|المرضى|المسؤولون|المشرفون)[^.\n]*(?:يستخدم|يمكنهم|يدير|يحجز)|(?:يستخدمه|يستخدمها|يستخدمون)[^.\n]/i,
  objective: /الهدف|هدف|الغرض|الغاية/i,
  constraints: /فقط|محدود|إلزامي|ممنوع|قيد/i,
  /* `دون` (without) matched inside `مدونة` (blog) and `لا` inside `مقالات`
     (articles), so a blog request was filed as an exclusion. Arabic-letter
     lookarounds keep the negaors to whole words. */
  negation: /(?<![\u0621-\u064A])لا\s|ليس|ليست|(?<![\u0621-\u064A])بدون(?![\u0621-\u064A])|(?<![\u0621-\u064A])دون(?![\u0621-\u064A])|غير مطلوب|ممنوع|لا يتضمن|لا يشمل|احذف|استبعد|إلغاء/i,
  vague: [
    { re: /حديث|عصري/i, phrase: 'حديث' },
    { re: /سريع|سريعة/i, phrase: 'سريع' },
    { re: /سهل الاستخدام|ودود/i, phrase: 'سهل الاستخدام' },
    { re: /جميل|جذاب/i, phrase: 'جميل' },
    { re: /احترافي|مهني/i, phrase: 'احترافي' }
  ],
  epistemic: /ربما|قد|تقريباً|محتمل/i,
  optional: /اختياري|إذا لزم|عند الحاجة|بديل/i,
  conditional: /إذا|لو|بعد|شرط|مشروط/i,
  approval: /بعد الموافقة|الموافقة|اعتماد|approval/i,
  operational: /بعد تسجيل الدخول|بعد البدء|في كل مرة|بعد التحديث/i,
  recurring: /يومياً|أسبوعياً|شهرياً|كل أسبوع|كل شهر|بانتظام/i,
  deferred: /في المستقبل|لاحقاً|المرحلة القادمة|ليس الآن/i,
  proposed: /نفكر في|قيد الدراسة|مقترح|تحت النقاش/i,
  deliverables: /التسليم|الملفات النهائية|ملفات المصدر|تسليم نهائي/i,
  acceptance: /القبول|معايير القبول|تقرير الاختبار|يعتبر مكتملاً/i,
  design: /تصميم|شعار|هوية بصرية|دليل العلامة|ألوان/i,
  content: /محتوى|نصوص|صور|فيديو/i,
  pages: /الصفحة الرئيسية|صفحة|شاشة/i,
  platform: /جوال|سطح المكتب|متصفح|تطبيق ويب/i,
  commercial: /الدفع عند الاستلام|استرداد|خصم|اشتراك|بوابة الدفع|بطاقة/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /يشمل|بما في ذلك|(?<![\u0621-\u064A])مع(?![\u0621-\u064A])/i
};
