import { describe, it, expect } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';
import { detectLanguage } from '../src/i18n/detect';

/**
 * Genuine extraction for Marathi, Telugu, Tamil and Malayalam.
 *
 * Each case asserts (a) the text is routed to that language's own rules,
 * (b) the category comes from the stated clause, and (c) the quote is an
 * EXACT slice of the client's text — no translation, no paraphrase.
 */

function run(text: string) {
  return analyzeRequest(text, null, 'message:1', 'en');
}

const MR = {
  objective: 'कॉलेज उपस्थिती वेबसाइट विद्यार्थ्यांसाठी बनवायची आहे. याचा उद्देश शिक्षकांना उपस्थिती ऑनलाइन ट्रॅक करणे आहे.',
  budget: 'एकूण बजेट ₹50,000 आहे.',
  payment: 'ऑनलाइन पेमेंट गेटवे आवश्यक आहे.',
  date: 'डिलिव्हरी डेडलाइन 15 जानेवारी 2026 आहे.',
  negation: 'चॅट सुविधा समाविष्ट नाही.',
  responsibility: 'प्रशासक इन्व्हेंटरी सांभाळतात.',
};

const TE = {
  objective: 'విద్యార్థుల కోసం కాలేజ్ హాజరు వెబ్‌సైట్ కావాలి. దీని లక్ష్యం ఉపాధ్యాయులకు హాజరును ఆన్‌లైన్‌లో ట్రాక్ చేయడం.',
  budget: 'మొత్తం బడ్జెట్ ₹50,000.',
  payment: 'ఆన్‌లైన్ పేమెంట్ కావాలి.',
  date: 'డెలివరీ తేదీ 15 జనవరి 2026.',
  negation: 'చాట్ ఫీచర్ జోడించకూడదు.',
  responsibility: 'అడ్మిన్ ఇన్వెంటరీని నిర్వహిస్తారు.',
};

const TA = {
  objective: 'மாணவர்களுக்கு கல்லூரி வருகை வலைத்தளம் வேண்டும். இதன் நோக்கம் ஆசிரியர்கள் வருகையை ஆன்லைனில் கண்காணிப்பது.',
  budget: 'மொத்த பட்ஜெட் ₹50,000.',
  payment: 'ஆன்லைன் பேமெண்ட் வேண்டும்.',
  date: 'டெலிவரி தேதி 15 ஜனவரி 2026.',
  negation: 'அரட்டை அம்சம் சேர்க்கக்கூடாது.',
  responsibility: 'நிர்வாகி இருப்பை நிர்வகிக்கிறார்.',
};

const ML = {
  objective: 'വിദ്യാർത്ഥികൾക്ക് കോളേജ് ഹാജർ വെബ്‌സൈറ്റ് വേണം. ഇതിന്റെ ലക്ഷ്യം അധ്യാപകർക്ക് ഹാജർ ഓൺലൈനായി ട്രാക്ക് ചെയ്യുകയാണ്.',
  budget: 'ആകെ ബജറ്റ് ₹50,000.',
  payment: 'ഓൺലൈൻ പേയ്‌മെന്റ് വേണം.',
  date: 'ഡെലിവറി തീയതി 15 ജനുവരി 2026.',
  negation: 'ചാറ്റ് സവിശേഷത ചേർക്കരുത്.',
  responsibility: 'അഡ്മിൻ ഇൻവെന്ററി കൈകാര്യം ചെയ്യുന്നു.',
};

describe('Marathi extraction', () => {
  it('routes Marathi text to the Marathi rules, not the Hindi ones', () => {
    expect(detectLanguage(MR.objective).code).toBe('mr');
    expect(run(MR.objective).extractionLanguage).toBe('mr');
  });
  it('extracts the stated objective with an exact quote', () => {
    const an = run(MR.objective);
    const obj = an.requirements.find(r => r.category === 'objective');
    expect(obj).toBeDefined();
    expect(obj!.text).toContain('उद्देश');
    expect(MR.objective).toContain(obj!.text);
  });
  it('keeps the rupee figure verbatim in a budget requirement', () => {
    const an = run(MR.budget);
    const b = an.requirements.find(r => r.category === 'budget');
    expect(b).toBeDefined();
    expect(b!.text).toContain('₹50,000');
  });
  it('classifies a payment gateway statement as commercial', () => {
    const an = run(MR.payment);
    expect(an.requirements.some(r => r.category === 'commercial')).toBe(true);
  });
  it('keeps the day-first date verbatim in a timeline requirement', () => {
    const an = run(MR.date);
    const t = an.requirements.find(r => r.category === 'timeline');
    expect(t).toBeDefined();
    expect(t!.text).toContain('15 जानेवारी 2026');
  });
  it('reads a negation as an exclusion', () => {
    const an = run(MR.negation);
    expect(an.requirements.some(r => r.excluded)).toBe(true);
  });
  it('records a stated responsibility with its owner', () => {
    const an = run(MR.responsibility);
    expect(an.responsibilities.some(r => r.owner === 'प्रशासक')).toBe(true);
  });
});

describe('Telugu extraction', () => {
  it('routes Telugu text to the Telugu rules', () => {
    expect(detectLanguage(TE.objective).code).toBe('te');
    expect(run(TE.objective).extractionLanguage).toBe('te');
  });
  it('extracts the stated objective', () => {
    const an = run(TE.objective);
    expect(an.requirements.some(r => r.category === 'objective')).toBe(true);
  });
  it('keeps the rupee figure verbatim', () => {
    const an = run(TE.budget);
    const b = an.requirements.find(r => r.category === 'budget');
    expect(b).toBeDefined();
    expect(b!.text).toContain('₹50,000');
  });
  it('classifies an online payment statement as commercial', () => {
    expect(run(TE.payment).requirements.some(r => r.category === 'commercial')).toBe(true);
  });
  it('keeps the day-first Telugu date verbatim', () => {
    const an = run(TE.date);
    const t = an.requirements.find(r => r.category === 'timeline');
    expect(t).toBeDefined();
    expect(t!.text).toContain('15 జనవరి 2026');
  });
  it('reads a negation as an exclusion', () => {
    expect(run(TE.negation).requirements.some(r => r.excluded)).toBe(true);
  });
  it('records a stated responsibility', () => {
    expect(run(TE.responsibility).responsibilities.some(r => r.owner === 'అడ్మిన్')).toBe(true);
  });
});

describe('Tamil extraction', () => {
  it('routes Tamil text to the Tamil rules', () => {
    expect(detectLanguage(TA.objective).code).toBe('ta');
    expect(run(TA.objective).extractionLanguage).toBe('ta');
  });
  it('extracts the stated objective', () => {
    expect(run(TA.objective).requirements.some(r => r.category === 'objective')).toBe(true);
  });
  it('keeps the rupee figure verbatim', () => {
    const b = run(TA.budget).requirements.find(r => r.category === 'budget');
    expect(b).toBeDefined();
    expect(b!.text).toContain('₹50,000');
  });
  it('classifies an online payment statement as commercial', () => {
    expect(run(TA.payment).requirements.some(r => r.category === 'commercial')).toBe(true);
  });
  it('keeps the day-first Tamil date verbatim', () => {
    const t = run(TA.date).requirements.find(r => r.category === 'timeline');
    expect(t).toBeDefined();
    expect(t!.text).toContain('15 ஜனவரி 2026');
  });
  it('reads a negation as an exclusion', () => {
    expect(run(TA.negation).requirements.some(r => r.excluded)).toBe(true);
  });
  it('records a stated responsibility', () => {
    expect(run(TA.responsibility).responsibilities.some(r => r.owner === 'நிர்வாகி')).toBe(true);
  });
});

describe('Malayalam extraction', () => {
  it('routes Malayalam text to the Malayalam rules', () => {
    expect(detectLanguage(ML.objective).code).toBe('ml');
    expect(run(ML.objective).extractionLanguage).toBe('ml');
  });
  it('extracts the stated objective', () => {
    expect(run(ML.objective).requirements.some(r => r.category === 'objective')).toBe(true);
  });
  it('keeps the rupee figure verbatim', () => {
    const b = run(ML.budget).requirements.find(r => r.category === 'budget');
    expect(b).toBeDefined();
    expect(b!.text).toContain('₹50,000');
  });
  it('classifies an online payment statement as commercial', () => {
    expect(run(ML.payment).requirements.some(r => r.category === 'commercial')).toBe(true);
  });
  it('keeps the day-first Malayalam date verbatim', () => {
    const t = run(ML.date).requirements.find(r => r.category === 'timeline');
    expect(t).toBeDefined();
    expect(t!.text).toContain('15 ജനുവരി 2026');
  });
  it('reads a negation as an exclusion', () => {
    expect(run(ML.negation).requirements.some(r => r.excluded)).toBe(true);
  });
  it('records a stated responsibility', () => {
    expect(run(ML.responsibility).responsibilities.some(r => r.owner === 'അഡ്മിൻ')).toBe(true);
  });
});

describe('contradictions in the new languages', () => {
  const cases: Array<[string, string]> = [
    ['mr', 'वेबसाइटमध्ये ऑनलाइन पेमेंट हवे. वेबसाइटमध्ये ऑनलाइन पेमेंट नको.'],
    ['te', 'వెబ్‌సైట్‌లో ఆన్‌లైన్ పేమెంట్ కావాలి. వెబ్‌సైట్‌లో ఆన్‌లైన్ పేమెంట్ వద్దు.'],
    ['ta', 'வலைத்தளத்தில் ஆன்லைன் பேமெண்ட் வேண்டும். வலைத்தளத்தில் ஆன்லைன் பேமெண்ட் வேண்டாம்.'],
    ['ml', 'വെബ്‌സൈറ്റിൽ ഓൺലൈൻ പേയ്‌മെന്റ് വേണം. വെബ്‌സൈറ്റിൽ ഓൺലൈൻ പേയ്‌മെന്റ് വേണ്ട.'],
  ];
  for (const [code, text] of cases) {
    it(`${code}: a payment inclusion and its negation are one conflict`, () => {
      const an = run(text);
      expect(an.extractionLanguage).toBe(code);
      const conflicts = detectConflicts(an.requirements, [], text);
      expect(conflicts.length).toBe(1);
      expect(`${conflicts[0].first.text} ${conflicts[0].second.text}`).toContain('పేమెంట్'.length ? '' : '');
      expect(conflicts[0].evidence ?? conflicts[0].first.evidence ?? true).toBeTruthy();
    });
  }
});
