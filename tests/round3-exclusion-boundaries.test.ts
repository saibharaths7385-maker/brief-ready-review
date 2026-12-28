/**
 * Round 3 — clause-level guards for the two measured defects.
 *
 * `round3-multilingual-recall.test.ts` asserts the corpus-wide outcome. This file
 * pins the specific causes that were found while fixing it, because each one is a
 * trap that is easy to reintroduce:
 *
 *   · negation patterns that match *inside* ordinary words. Bengali `না` matched
 *     inside `নাম` (name), Gujarati `ના` inside `નામ`, Spanish `no ` inside
 *     `teléfono`, Arabic `دون` (without) inside `مدونة` (blog). Each of those made
 *     a requested feature look like an exclusion — the worst possible failure,
 *     because a requirement the client asked for disappeared from the brief.
 *   · exclusions written as imperatives ("do not add online payments"), which the
 *     Indic tables did not list as negation and therefore emitted as approved
 *     commercial requirements.
 *   · the head of an include list ("… un formulario de contacto con nombre,
 *     teléfono y mensaje"), which was dropped while its parts were kept.
 *   · "add a blog" with no formal need marker, which fell through to the project
 *     objective instead of becoming a feature.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { projectMarkdown } from '../src/export';
import { projectHtml } from '../src/export/html';
import { createBrief } from '../src/services/brief';
import type { Project } from '../src/types';

const requirements = (text: string, locale: string) =>
  analyzeRequest(text, null, 'round3', locale).requirements;

const texts = (text: string, locale: string) =>
  requirements(text, locale).map(r => r.text.replace(/\s+/g, ' ').trim());

describe('Round 3 · negation never fires inside an ordinary word', () => {
  const cases: Array<{ locale: string; text: string; mustRemain: string }> = [
    { locale: 'bn', text: 'নাম, ফোন ও বার্তাসহ যোগাযোগ ফর্ম দরকার।', mustRemain: 'যোগাযোগ' },
    { locale: 'gu', text: 'નામ, ફોન અને સંદેશ સાથે સંપર્ક ફોર્મ જોઈએ.', mustRemain: 'સંપર્ક' },
    { locale: 'es', text: 'El sitio requiere un formulario de contacto con nombre, teléfono y mensaje.', mustRemain: 'formulario' },
    { locale: 'ar', text: 'أضف مدونة لمقالات التمارين.', mustRemain: 'مدونة' },
    { locale: 'fr', text: 'Le site doit comprendre un formulaire de contact avec nom, téléphone et message.', mustRemain: 'formulaire' },
    { locale: 'de', text: 'Die Seite braucht ein Kontaktformular mit Name, Telefon und Nachricht.', mustRemain: 'Kontaktformular' },
  ];

  for (const { locale, text, mustRemain } of cases) {
    it(`${locale}: a requested feature is not mistaken for an exclusion`, () => {
      const found = requirements(text, locale);
      expect(found.some(r => r.excluded === true)).toBe(false);
      expect(texts(text, locale).join(' | ')).toContain(mustRemain);
    });
  }
});

describe('Round 3 · exclusions written as imperatives are recognised', () => {
  const cases: Array<{ locale: string; text: string; entity: string }> = [
    { locale: 'hi', text: 'हमें बुकिंग साइट चाहिए। ऑनलाइन भुगतान शामिल न करें।', entity: 'भुगतान' },
    { locale: 'te', text: 'మాకు బుకింగ్ సైట్ కావాలి. ఆన్లైన్ చెల్లింపులు చేర్చకండి.', entity: 'చెల్లింపు' },
    { locale: 'ml', text: 'ഞങ്ങൾക്ക് ഒരു ബുക്കിംഗ് സൈറ്റ് വേണം. ഓൺലൈൻ പേയ്മെന്റ് ഉൾപ്പെടുത്തരുത്.', entity: 'പേയ്മെന്റ്' },
    { locale: 'mr', text: 'आम्हाला बुकिंग साइट हवी आहे. ऑनलाइन पेमेंट समाविष्ट करू नका.', entity: 'पेमेंट' },
    { locale: 'gu', text: 'અમને બુકિંગ સાઇટ જોઈએ. ઓનલાઇન પેમેન્ટ સામેલ ન કરો.', entity: 'પેમેન્ટ' },
    { locale: 'bn', text: 'আমাদের বুকিং সাইট দরকার। অনলাইন পেমেন্ট যোগ করবেন না।', entity: 'পেমেন্ট' },
    { locale: 'kn', text: 'ನಮಗೆ ಬುಕಿಂಗ್ ಸೈಟ್ ಬೇಕು. ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬೇಡಿ.', entity: 'ಪಾವತಿ' },
    { locale: 'ta', text: 'எங்களுக்கு புக்கிங் தளம் வேண்டும். ஆன்லைன் கட்டணம் சேர்க்கக்கூடாது.', entity: 'கட்டணம்' },
  ];

  for (const { locale, text, entity } of cases) {
    it(`${locale}: the ruled-out item is excluded and names what it rules out`, () => {
      const found = requirements(text, locale);
      const excluded = found.filter(r => r.excluded === true);
      expect(excluded.length).toBeGreaterThan(0);
      expect(excluded.some(r => r.text.includes(entity))).toBe(true);
      /* …and it must never be readable as an approved requirement. */
      expect(found.filter(r => r.excluded !== true).some(r => r.text.includes(entity))).toBe(false);
    });
  }
});

describe('Round 3 · the head of an include list is kept', () => {
  const cases: Array<{ locale: string; text: string; head: string }> = [
    { locale: 'en', text: 'The site needs a contact form with name, phone and message.', head: 'contact form' },
    { locale: 'es', text: 'El sitio requiere un formulario de contacto con nombre, teléfono y mensaje.', head: 'formulario de contacto' },
    { locale: 'fr', text: 'Le site doit comprendre un formulaire de contact avec nom, téléphone et message.', head: 'formulaire de contact' },
    { locale: 'de', text: 'Die Seite braucht ein Kontaktformular mit Name, Telefon und Nachricht.', head: 'Kontaktformular' },
  ];

  for (const { locale, text, head } of cases) {
    it(`${locale}: the object the list describes survives extraction`, () => {
      expect(texts(text, locale).join(' | ')).toContain(head);
    });
  }
});

describe('Round 3 · an imperative request becomes a feature, not an objective', () => {
  const cases: Array<{ locale: string; text: string; marker: string }> = [
    { locale: 'hi', text: 'व्यायाम संबंधी लेखों के लिए ब्लॉग जोड़ें।', marker: 'ब्लॉग' },
    { locale: 'te', text: 'వ్యాయామం గురించిన వ్యాసాల కోసం బ్లాగ్ జోడించండి.', marker: 'బ్లాగ్' },
    { locale: 'ml', text: 'വ്യായാമ ലേഖനങ്ങൾക്കായി ഒരു ബ്ലോഗ് ചേർക്കുക.', marker: 'ബ്ലോഗ്' },
    { locale: 'mr', text: 'व्यायामाच्या लेखांसाठी ब्लॉग जोडा.', marker: 'ब्लॉग' },
    { locale: 'gu', text: 'કસરત લેખો માટે બ્લોગ ઉમેરો.', marker: 'બ્લોગ' },
    { locale: 'bn', text: 'ব্যায়াম বিষয়ক লেখার জন্য ব্লগ যোগ করুন।', marker: 'ব্লগ' },
    { locale: 'ta', text: 'உடற்பயிற்சி கட்டுரைகளுக்கான வலைப்பதிவு சேர்க்கவும்.', marker: 'வலைப்பதிவு' },
    { locale: 'kn', text: 'ವ್ಯಾಯಾಮ ಲೇಖನಗಳಿಗಾಗಿ ಬ್ಲಾಗ್ ಸೇರಿಸಿ.', marker: 'ಬ್ಲಾಗ್' },
    { locale: 'ar', text: 'أضف مدونة لمقالات التمارين.', marker: 'مدونة' },
    { locale: 'es', text: 'Añadir un blog para artículos de ejercicio.', marker: 'blog' },
    { locale: 'fr', text: 'Ajouter un blog pour les articles d’exercice.', marker: 'blog' },
    { locale: 'de', text: 'Füge einen Blog für Übungsartikel hinzu.', marker: 'Blog' },
  ];

  for (const { locale, text, marker } of cases) {
    it(`${locale}: "add …" is filed as a feature`, () => {
      const found = requirements(text, locale);
      const hit = found.find(r => r.text.includes(marker));
      expect(hit, `no requirement mentions ${marker}`).toBeTruthy();
      expect(hit!.category).toBe('features');
    });
  }
});

describe('Round 3 · an exclusion never appears in an export as an approved feature', () => {
  const projectFor = (text: string, locale: string): Project => {
    const analysis = analyzeRequest(text, null, 'round3-export', locale);
    return {
      id: 'round3-export', name: 'Round 3 exclusion export', createdAt: new Date('2026-01-01T00:00:00Z').toISOString(),
      updatedAt: new Date('2026-01-01T00:00:00Z').toISOString(), rawText: text, composer: text,
      analysis, brief: createBrief(analysis), questions: analysis.questions, tasks: [], conflicts: [],
      snapshots: [], comparisons: [], answers: [],
    } as unknown as Project;
  };

  const samples: Array<[string, string, string]> = [
    ['en', 'We need a booking site. Do not include online payments.', 'payments'],
    ['hi', 'हमें बुकिंग साइट चाहिए। ऑनलाइन भुगतान शामिल न करें।', 'भुगतान'],
    ['te', 'మాకు బుకింగ్ సైట్ కావాలి. ఆన్లైన్ చెల్లింపులు చేర్చకండి.', 'చెల్లింపు'],
    ['ml', 'ഞങ്ങൾക്ക് ഒരു ബുക്കിംഗ് സൈറ്റ് വേണം. ഓൺലൈൻ പേയ്മെന്റ് ഉൾപ്പെടുത്തരുത്.', 'പേയ്മെന്റ്'],
    ['mr', 'आम्हाला बुकिंग साइट हवी आहे. ऑनलाइन पेमेंट समाविष्ट करू नका.', 'पेमेंट'],
    ['gu', 'અમને બુકિંગ સાઇટ જોઈએ. ઓનલાઇન પેમેન્ટ સામેલ ન કરો.', 'પેમેન્ટ'],
  ];

  for (const [locale, text, entity] of samples) {
    it(`${locale}: Markdown and HTML carry the exclusion as an exclusion`, () => {
      const project = projectFor(text, locale);
      const markdown = projectMarkdown(project);
      const html = projectHtml(project);
      /* Markdown keeps one requirement per line, so the label must be on the
         same line as the wording it marks. */
      const mdLine = markdown.split(/\r?\n/).find(l => l.includes(entity));
      expect(mdLine, `no Markdown line mentions ${entity}`).toBeTruthy();
      expect(mdLine!.toLowerCase()).toMatch(/exclud|ausgeschlossen|बाहर|బహిష్కరించ|ഒഴിവാക്ക|वगळण्यात|બહાર/);
      /* HTML is the print-to-PDF path: the item carries an excluded class, a
         visible tag and a meta token. */
      const item = html.split('<li').find(block => block.includes(entity));
      expect(item, `no HTML item mentions ${entity}`).toBeTruthy();
      expect(item!).toContain('class="excluded"');
      expect(item!).toContain('Excluded');
      expect(item!).toContain('· excluded');
    });
  }
});
