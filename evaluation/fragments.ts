/**
 * Multilingual evaluation corpus — hand-authored fragments, composed requests.
 *
 * Why fragments and not 520 free-standing paragraphs: a request in Tamil or
 * German is only a fair test of the *extractor* if its grammar and markers are
 * written by a human who knows the language, and it is only a fair test of the
 * *metric* if the expected labels are known before the engine runs. Each
 * language therefore has a small set of authored fragments — an objective, five
 * feature clauses (each with a distinctive marker word), budget/deposit/conflict
 * figures with their numeric gold value, deadlines, exclusions and scope-change
 * clauses — which are composed into thirty labelled and ten held-out requests.
 *
 * Honest limitations, stated up front:
 *   • Fragments are business-request sentences, not free prose: they are
 *     simpler than real client mail, so recall is measured on easy grammar.
 *   • The labelled thirty and the held-out ten use *different fragment
 *     combinations*, not different vocabulary; they are unseen compositions,
 *     not unseen language.
 *   • Labels are derived from the fragments, never from engine output.
 *
 * Markers are Latin-script-neutral where possible so the same metric works for
 * Devanagari, Kannada, Arabic and Latin scripts.
 */
import type { LocaleCode } from '../src/i18n';

export interface FeatureFragment {
  /** The clause as the client would write it. */
  text: string;
  /** A distinctive word from `text` that must survive into a requirement. */
  marker: string;
}

export interface FigureFragment {
  text: string;
  amount: number;
}

export interface LanguageFragments {
  code: LocaleCode;
  objective: { text: string; marker: string };
  features: FeatureFragment[];
  budgets: FigureFragment[];
  deadlines: Array<{ text: string; year: number }>;
  exclusions: Array<{ text: string; marker: string }>;
  scopeChanges: Array<{ text: string; marker: string }>;
  /** Two contradictory budget statements for the conflict metric. */
  conflict: { a: FigureFragment; b: FigureFragment };
}

const en: LanguageFragments = {
  code: 'en',
  objective: { text: 'The objective is a booking website for a physiotherapy clinic.', marker: 'booking' },
  features: [
    { text: 'Patients must search available appointment slots by date.', marker: 'slots' },
    { text: 'The site needs a contact form with name, phone and message.', marker: 'contact' },
    { text: 'Include a team page with therapist profiles.', marker: 'therapist' },
    { text: 'Visitors should book and reschedule appointments online.', marker: 'reschedule' },
    { text: 'Add a blog for exercise guidance articles.', marker: 'blog' },
  ],
  budgets: [
    { text: 'The budget is 150000 rupees including hosting.', amount: 150000 },
    { text: 'Our budget is 95000 rupees for this phase.', amount: 95000 },
    { text: 'Budget 220000 rupees, payable in two milestones.', amount: 220000 },
  ],
  deadlines: [
    { text: 'Launch by 15 March 2027.', year: 2027 },
    { text: 'The site must go live before 30 June 2027.', year: 2027 },
    { text: 'Delivery deadline is 10 November 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'Do not include online payments.', marker: 'payments' },
    { text: 'No patient records or medical history storage.', marker: 'records' },
  ],
  scopeChanges: [
    { text: 'Also add a WhatsApp booking button.', marker: 'WhatsApp' },
    { text: 'Also add multilingual support for Hindi.', marker: 'multilingual' },
  ],
  conflict: {
    a: { text: 'The budget is 150000 rupees.', amount: 150000 },
    b: { text: 'The budget is 300000 rupees.', amount: 300000 },
  },
};

const hi: LanguageFragments = {
  code: 'hi',
  objective: { text: 'उद्देश्य एक फिज़ियोथेरेपी क्लिनिक के लिए बुकिंग वेबसाइट है।', marker: 'बुकिंग' },
  features: [
    { text: 'मरीज़ तारीख के अनुसार उपलब्ध अपॉइंटमेंट स्लॉट खोज सकें।', marker: 'स्लॉट' },
    { text: 'साइट पर नाम, फ़ोन और संदेश के साथ संपर्क फ़ॉर्म चाहिए।', marker: 'संपर्क' },
    { text: 'थेरेपिस्ट प्रोफ़ाइल के साथ टीम पेज भी चाहिए।', marker: 'प्रोफ़ाइल' },
    { text: 'मरीज़ ऑनलाइन अपॉइंटमेंट बुक और रीशेड्यूल कर सकें।', marker: 'रीशेड्यूल' },
    { text: 'व्यायाम संबंधी लेखों के लिए ब्लॉग जोड़ें।', marker: 'ब्लॉग' },
  ],
  budgets: [
    { text: 'बजट 150000 रुपये है, होस्टिंग सहित।', amount: 150000 },
    { text: 'इस चरण के लिए हमारा बजट 95000 रुपये है।', amount: 95000 },
    { text: 'बजट 220000 रुपये, दो माइलस्टोन में।', amount: 220000 },
  ],
  deadlines: [
    { text: '15 मार्च 2027 तक लॉन्च करें।', year: 2027 },
    { text: 'साइट 30 जून 2027 से पहले लाइव होनी चाहिए।', year: 2027 },
    { text: 'डिलीवरी की अंतिम तारीख 10 नवंबर 2027 है।', year: 2027 },
  ],
  exclusions: [
    { text: 'ऑनलाइन भुगतान शामिल न करें।', marker: 'भुगतान' },
    { text: 'मरीज़ों का रिकॉर्ड या मेडिकल इतिहास संग्रह नहीं चाहिए।', marker: 'रिकॉर्ड' },
  ],
  scopeChanges: [
    { text: 'साथ ही WhatsApp बुकिंग बटन जोड़ें।', marker: 'WhatsApp' },
    { text: 'साथ ही हिंदी के लिए बहुभाषी सहायता जोड़ें।', marker: 'बहुभाषी' },
  ],
  conflict: {
    a: { text: 'बजट 150000 रुपये है।', amount: 150000 },
    b: { text: 'बजट 300000 रुपये है।', amount: 300000 },
  },
};

const kn: LanguageFragments = {
  code: 'kn',
  objective: { text: 'ಉದ್ದೇಶ ಫಿಸಿಯೋಥೆರಪಿ ಕ್ಲಿನಿಕ್‌ಗಾಗಿ ಬುಕಿಂಗ್ ವೆಬ್‌ಸೈಟ್. ', marker: 'ಬುಕಿಂಗ್' },
  features: [
    { text: 'ರೋಗಿಗಳು ದಿನಾಂಕದ ಪ್ರಕಾರ ಲಭ್ಯವಿರುವ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಸ್ಲಾಟ್ ಹುಡುಕಬೇಕು.', marker: 'ಸ್ಲಾಟ್' },
    { text: 'ಸೈಟ್‌ನಲ್ಲಿ ಹೆಸರು, ಫೋನ್ ಮತ್ತು ಸಂದೇಶದೊಂದಿಗೆ ಸಂಪರ್ಕ ಫಾರ್ಮ್ ಬೇಕು.', marker: 'ಸಂಪರ್ಕ' },
    { text: 'ಥೆರಪಿಸ್ಟ್ ಪ್ರೊಫೈಲ್‌ಗಳೊಂದಿಗೆ ತಂಡದ ಪುಟ ಬೇಕು.', marker: 'ಪ್ರೊಫೈಲ್' },
    { text: 'ರೋಗಿಗಳು ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮತ್ತು ಮರುನಿಗದಿ ಮಾಡಬೇಕು.', marker: 'ಮರುನಿಗದಿ' },
    { text: 'ವ್ಯಾಯಾಮ ಲೇಖನಗಳಿಗಾಗಿ ಬ್ಲಾಗ್ ಸೇರಿಸಿ.', marker: 'ಬ್ಲಾಗ್' },
  ],
  budgets: [
    { text: 'ಬಜೆಟ್ 150000 ರೂಪಾಯಿ, ಹೋಸ್ಟಿಂಗ್ ಸೇರಿದಂತೆ.', amount: 150000 },
    { text: 'ಈ ಹಂತಕ್ಕೆ ನಮ್ಮ ಬಜೆಟ್ 95000 ರೂಪಾಯಿ.', amount: 95000 },
    { text: 'ಬಜೆಟ್ 220000 ರೂಪಾಯಿ, ಎರಡು ಮೈಲ್‌ಸ್ಟೋನ್‌ಗಳಲ್ಲಿ.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 ಮಾರ್ಚ್ 2027 ರೊಳಗೆ ಪ್ರಾರಂಭಿಸಿ.', year: 2027 },
    { text: 'ಸೈಟ್ 30 ಜೂನ್ 2027 ಕ್ಕಿಂತ ಮೊದಲು ಲೈವ್ ಆಗಬೇಕು.', year: 2027 },
    { text: 'ವಿತರಣೆಯ ಕೊನೆಯ ದಿನಾಂಕ 10 ನವೆಂಬರ್ 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬೇಡಿ.', marker: 'ಪಾವತಿ' },
    { text: 'ರೋಗಿಗಳ ದಾಖಲೆ ಅಥವಾ ವೈದ್ಯಕೀಯ ಇತಿಹಾಸ ಸಂಗ್ರಹ ಬೇಡ.', marker: 'ದಾಖಲೆ' },
  ],
  scopeChanges: [
    { text: 'ಜೊತೆಗೆ WhatsApp ಬುಕಿಂಗ್ ಬಟನ್ ಸೇರಿಸಿ.', marker: 'WhatsApp' },
    { text: 'ಜೊತೆಗೆ ಕನ್ನಡಕ್ಕೆ ಬಹುಭಾಷಾ ಬೆಂಬಲ ಸೇರಿಸಿ.', marker: 'ಬಹುಭಾಷಾ' },
  ],
  conflict: {
    a: { text: 'ಬಜೆಟ್ 150000 ರೂಪಾಯಿ.', amount: 150000 },
    b: { text: 'ಬಜೆಟ್ 300000 ರೂಪಾಯಿ.', amount: 300000 },
  },
};

const ta: LanguageFragments = {
  code: 'ta',
  objective: { text: 'நோக்கம் ஒரு பிசியோதெரபி கிளினிக்கிற்கான முன்பதிவு இணையதளம் வேண்டும்.', marker: 'முன்பதிவு' },
  features: [
    { text: 'நோயாளிகள் தேதி வாரியாக கிடைக்கும் நேர ஸ்லாட் தேட வேண்டும்.', marker: 'ஸ்லாட்' },
    { text: 'பெயர், தொலைபேசி மற்றும் செய்தியுடன் தொடர்பு படிவம் வேண்டும்.', marker: 'தொடர்பு' },
    { text: 'சிகிச்சையாளர் சுயவிவரங்களுடன் குழு பக்கம் வேண்டும்.', marker: 'சுயவிவர' },
    { text: 'நோயாளிகள் இணையத்தில் முன்பதிவு செய்து மாற்றவும் வேண்டும்.', marker: 'மாற்ற' },
    { text: 'உடற்பயிற்சி கட்டுரைகளுக்கு வலைப்பதிவு சேர்க்க வேண்டும்.', marker: 'வலைப்பதிவு' },
  ],
  budgets: [
    { text: 'பட்ஜெட் 150000 ரூபாய், ஹோஸ்டிங் உட்பட.', amount: 150000 },
    { text: 'இந்த கட்டத்திற்கு எங்கள் பட்ஜெட் 95000 ரூபாய்.', amount: 95000 },
    { text: 'பட்ஜெட் 220000 ரூபாய், இரண்டு மைல்கற்களில்.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 மார்ச் 2027 க்குள் வெளியிட வேண்டும்.', year: 2027 },
    { text: 'இணையதளம் 30 ஜூன் 2027 க்கு முன் செயல்பட வேண்டும்.', year: 2027 },
    { text: 'வழங்கல் கடைசி தேதி 10 நவம்பர் 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'இணைய கட்டணம் சேர்க்க வேண்டாம்.', marker: 'கட்டணம்' },
    { text: 'நோயாளர் பதிவுகள் சேமிக்க வேண்டாம்.', marker: 'பதிவுகள்' },
  ],
  scopeChanges: [
    { text: 'கூடுதலாக WhatsApp முன்பதிவு பொத்தான் சேர்க்க வேண்டும்.', marker: 'WhatsApp' },
    { text: 'கூடுதலாக தமிழுக்கு பல்மொழி ஆதரவு வேண்டும்.', marker: 'பல்மொழி' },
  ],
  conflict: {
    a: { text: 'பட்ஜெட் 150000 ரூபாய்.', amount: 150000 },
    b: { text: 'பட்ஜெட் 300000 ரூபாய்.', amount: 300000 },
  },
};

const te: LanguageFragments = {
  code: 'te',
  objective: { text: 'లక్ష్యం ఒక ఫిజియోథెరపీ క్లినిక్ కోసం బుకింగ్ వెబ్‌సైట్ కావాలి.', marker: 'బుకింగ్' },
  features: [
    { text: 'రోగులు తేదీ ప్రకారం అందుబాటులో ఉన్న అపాయింట్‌మెంట్ స్లాట్ వెతకాలి.', marker: 'స్లాట్' },
    { text: 'పేరు, ఫోన్ మరియు సందేశంతో సంప్రదింపు ఫారం కావాలి.', marker: 'సంప్రదింపు' },
    { text: 'థెరపిస్ట్ ప్రొఫైల్స్‌తో జట్టు పేజీ కావాలి.', marker: 'ప్రొఫైల్స్' },
    { text: 'రోగులు ఆన్‌లైన్‌లో అపాయింట్‌మెంట్ బుక్ చేసి మార్చుకోవాలి.', marker: 'మార్చుకోవాలి' },
    { text: 'వ్యాయామ కథనాల కోసం బ్లాగ్ జోడించాలి.', marker: 'బ్లాగ్' },
  ],
  budgets: [
    { text: 'బడ్జెట్ 150000 రూపాయలు, హోస్టింగ్‌తో సహా.', amount: 150000 },
    { text: 'ఈ దశకు మా బడ్జెట్ 95000 రూపాయలు.', amount: 95000 },
    { text: 'బడ్జెట్ 220000 రూపాయలు, రెండు మైలురాళ్లలో.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 మార్చి 2027 లోపు ప్రారంభించాలి.', year: 2027 },
    { text: 'వెబ్‌సైట్ 30 జూన్ 2027 కంటే ముందు లైవ్ కావాలి.', year: 2027 },
    { text: 'డెలివరీ చివరి తేదీ 10 నవంబర్ 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'ఆన్‌లైన్ చెల్లింపులు చేర్చకండి.', marker: 'చెల్లింపులు' },
    { text: 'రోగుల రికార్డులు నిల్వ చేయకండి.', marker: 'రికార్డులు' },
  ],
  scopeChanges: [
    { text: 'అదనంగా WhatsApp బుకింగ్ బటన్ జోడించాలి.', marker: 'WhatsApp' },
    { text: 'అదనంగా తెలుగుకు బహుభాషా మద్దతు కావాలి.', marker: 'బహుభాషా' },
  ],
  conflict: {
    a: { text: 'బడ్జెట్ 150000 రూపాయలు.', amount: 150000 },
    b: { text: 'బడ్జెట్ 300000 రూపాయలు.', amount: 300000 },
  },
};

const ml: LanguageFragments = {
  code: 'ml',
  objective: { text: 'ലക്ഷ്യം ഒരു ഫിസിയോതെരപ്പി ക്ലിനിക്കിനുള്ള ബുക്കിംഗ് വെബ്‌സൈറ്റ് വേണം.', marker: 'ബുക്കിംഗ്' },
  features: [
    { text: 'രോഗികൾ തീയതി അനുസരിച്ച് ലഭ്യമായ അപ്പോയിന്റ്മെന്റ് സ്ലോട്ട് തിരയണം.', marker: 'സ്ലോട്ട്' },
    { text: 'പേര്, ഫോൺ, സന്ദേശം എന്നിവയുള്ള കോൺടാക്റ്റ് ഫോം വേണം.', marker: 'കോൺടാക്റ്റ്' },
    { text: 'തെരപ്പിസ്റ്റ് പ്രൊഫൈലുകളുള്ള ടീം പേജ് വേണം.', marker: 'പ്രൊഫൈലുകളുള്ള' },
    { text: 'രോഗികൾ ഓൺലൈനായി അപ്പോയിന്റ്മെന്റ് ബുക്ക് ചെയ്ത് മാറ്റണം.', marker: 'മാറ്റണം' },
    { text: 'വ്യായാമ ലേഖനങ്ങൾക്കായി ബ്ലോഗ് ചേർക്കണം.', marker: 'ബ്ലോഗ്' },
  ],
  budgets: [
    { text: 'ബജറ്റ് 150000 രൂപ, ഹോസ്റ്റിംഗ് ഉൾപ്പെടെ.', amount: 150000 },
    { text: 'ഈ ഘട്ടത്തിന് ഞങ്ങളുടെ ബജറ്റ് 95000 രൂപ.', amount: 95000 },
    { text: 'ബജറ്റ് 220000 രൂപ, രണ്ട് മൈൽസ്റ്റോണുകളിൽ.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 മാർച്ച് 2027 ന് മുൻപ് സമാരംഭിക്കണം.', year: 2027 },
    { text: 'വെബ്‌സൈറ്റ് 30 ജൂൺ 2027 ന് മുൻപ് ലൈവ് ആകണം.', year: 2027 },
    { text: 'ഡെലിവറി അവസാന തീയതി 10 നവംബർ 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'ഓൺലൈൻ പേയ്‌മെന്റ് ഉൾപ്പെടുത്തരുത്.', marker: 'പേയ്‌മെന്റ്' },
    { text: 'രോഗി രേഖകൾ സൂക്ഷിക്കരുത്.', marker: 'രേഖകൾ' },
  ],
  scopeChanges: [
    { text: 'കൂടാതെ WhatsApp ബുക്കിംഗ് ബട്ടൺ ചേർക്കണം.', marker: 'WhatsApp' },
    { text: 'കൂടാതെ മലയാളത്തിന് ബഹുഭാഷാ പിന്തുണ വേണം.', marker: 'ബഹുഭാഷാ' },
  ],
  conflict: {
    a: { text: 'ബജറ്റ് 150000 രൂപ.', amount: 150000 },
    b: { text: 'ബജറ്റ് 300000 രൂപ.', amount: 300000 },
  },
};

const mr: LanguageFragments = {
  code: 'mr',
  objective: { text: 'उद्दिष्ट एका फिजिओथेरपी क्लिनिकसाठी बुकिंग वेबसाइट आहे.', marker: 'बुकिंग' },
  features: [
    { text: 'रुग्णांनी तारखेनुसार उपलब्ध अपॉइंटमेंट स्लॉट शोधावेत.', marker: 'स्लॉट' },
    { text: 'नाव, फोन आणि संदेश असलेला संपर्क फॉर्म हवा.', marker: 'संपर्क' },
    { text: 'थेरपिस्ट प्रोफाइलसह टीम पेज हवे.', marker: 'प्रोफाइलसह' },
    { text: 'रुग्णांनी ऑनलाइन अपॉइंटमेंट बुक व बदलावे.', marker: 'बदलावे' },
    { text: 'व्यायाम लेखांसाठी ब्लॉग जोडावा.', marker: 'ब्लॉग' },
  ],
  budgets: [
    { text: 'बजेट 150000 रुपये आहे, होस्टिंगसह.', amount: 150000 },
    { text: 'या टप्प्यासाठी आमचे बजेट 95000 रुपये आहे.', amount: 95000 },
    { text: 'बजेट 220000 रुपये, दोन टप्प्यांत.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 मार्च 2027 पर्यंत सुरू करावे.', year: 2027 },
    { text: 'वेबसाइट 30 जून 2027 पूर्वी लाइव्ह व्हायला पाहिजे.', year: 2027 },
    { text: 'डिलिव्हरीची शेवटची तारीख 10 नोव्हेंबर 2027 आहे.', year: 2027 },
  ],
  exclusions: [
    { text: 'ऑनलाइन पेमेंट समाविष्ट करू नका.', marker: 'पेमेंट' },
    { text: 'रुग्णांचे रेकॉर्ड साठवू नका.', marker: 'रेकॉर्ड' },
  ],
  scopeChanges: [
    { text: 'तसेच WhatsApp बुकिंग बटण जोडा.', marker: 'WhatsApp' },
    { text: 'तसेच मराठीसाठी बहुभाषिक आधार जोडा.', marker: 'बहुभाषिक' },
  ],
  conflict: {
    a: { text: 'बजेट 150000 रुपये आहे.', amount: 150000 },
    b: { text: 'बजेट 300000 रुपये आहे.', amount: 300000 },
  },
};

const bn: LanguageFragments = {
  code: 'bn',
  objective: { text: 'উদ্দেশ্য একটি ফিজিওথেরাপি ক্লিনিকের জন্য বুকিং ওয়েবসাইট।', marker: 'বুকিং' },
  features: [
    { text: 'রোগীরা তারিখ অনুযায়ী উপলব্ধ অ্যাপয়েন্টমেন্ট স্লট খুঁজতে পারবেন।', marker: 'স্লট' },
    { text: 'নাম, ফোন ও বার্তাসহ যোগাযোগ ফর্ম দরকার।', marker: 'যোগাযোগ' },
    { text: 'থেরাপিস্ট প্রোফাইলসহ টিম পেজ দরকার।', marker: 'প্রোফাইলসহ' },
    { text: 'রোগীরা অনলাইনে অ্যাপয়েন্টমেন্ট বুক ও পরিবর্তন করতে পারবেন।', marker: 'পরিবর্তন' },
    { text: 'ব্যায়াম বিষয়ক লেখার জন্য ব্লগ যোগ করুন।', marker: 'ব্লগ' },
  ],
  budgets: [
    { text: 'বাজেট ১৫০০০০ টাকা, হোস্টিং সহ।', amount: 150000 },
    { text: 'এই ধাপের জন্য আমাদের বাজেট ৯৫০০০ টাকা।', amount: 95000 },
    { text: 'বাজেট ২২০০০০ টাকা, দুই ধাপে।', amount: 220000 },
  ],
  deadlines: [
    { text: '১৫ মার্চ ২০২৭ এর মধ্যে চালু করুন।', year: 2027 },
    { text: 'ওয়েবসাইট ৩০ জুন ২০২৭ এর আগে লাইভ হতে হবে।', year: 2027 },
    { text: 'ডেলিভারির শেষ তারিখ ১০ নভেম্বর ২০২৭।', year: 2027 },
  ],
  exclusions: [
    { text: 'অনলাইন পেমেন্ট যোগ করবেন না।', marker: 'পেমেন্ট' },
    { text: 'রোগীর রেকর্ড সংরক্ষণ নয়।', marker: 'রেকর্ড' },
  ],
  scopeChanges: [
    { text: 'সাথে WhatsApp বুকিং বোতাম যোগ করুন।', marker: 'WhatsApp' },
    { text: 'সাথে বাংলার জন্য বহুভাষিক সহায়তা যোগ করুন।', marker: 'বহুভাষিক' },
  ],
  conflict: {
    a: { text: 'বাজেট ১৫০০০০ টাকা।', amount: 150000 },
    b: { text: 'বাজেট ৩০০০০০ টাকা।', amount: 300000 },
  },
};

const gu: LanguageFragments = {
  code: 'gu',
  objective: { text: 'હેતુ ફિઝિયોથેરાપી ક્લિનિક માટે બુકિંગ વેબસાઇટ છે.', marker: 'બુકિંગ' },
  features: [
    { text: 'દર્દીઓ તારીખ મુજબ ઉપલબ્ધ એપોઇન્ટમેન્ટ સ્લોટ શોધી શકે.', marker: 'સ્લોટ' },
    { text: 'નામ, ફોન અને સંદેશ સાથે સંપર્ક ફોર્મ જોઈએ.', marker: 'સંપર્ક' },
    { text: 'થેરાપિસ્ટ પ્રોફાઇલ સાથે ટીમ પેજ જોઈએ.', marker: 'પ્રોફાઇલ' },
    { text: 'દર્દીઓ ઓનલાઇન એપોઇન્ટમેન્ટ બુક અને બદલી શકે.', marker: 'બદલી' },
    { text: 'કસરત લેખો માટે બ્લોગ ઉમેરો.', marker: 'બ્લોગ' },
  ],
  budgets: [
    { text: 'બજેટ 150000 રૂપિયા છે, હોસ્ટિંગ સહિત.', amount: 150000 },
    { text: 'આ તબક્કા માટે અમારું બજેટ 95000 રૂપિયા છે.', amount: 95000 },
    { text: 'બજેટ 220000 રૂપિયા, બે તબક્કામાં.', amount: 220000 },
  ],
  deadlines: [
    { text: '15 માર્ચ 2027 સુધીમાં શરૂ કરો.', year: 2027 },
    { text: 'વેબસાઇટ 30 જૂન 2027 પહેલાં લાઇવ થવી જોઈએ.', year: 2027 },
    { text: 'ડિલિવરીની છેલ્લી તારીખ 10 નવેમ્બર 2027 છે.', year: 2027 },
  ],
  exclusions: [
    { text: 'ઓનલાઇન પેમેન્ટ સામેલ ન કરો.', marker: 'પેમેન્ટ' },
    { text: 'દર્દીના રેકોર્ડ સંગ્રહ ન કરો.', marker: 'રેકોર્ડ' },
  ],
  scopeChanges: [
    { text: 'ઉપરાંત WhatsApp બુકિંગ બટન ઉમેરો.', marker: 'WhatsApp' },
    { text: 'ઉપરાંત ગુજરાતી માટે બહુભાષી સપોર્ટ ઉમેરો.', marker: 'બહુભાષી' },
  ],
  conflict: {
    a: { text: 'બજેટ 150000 રૂપિયા છે.', amount: 150000 },
    b: { text: 'બજેટ 300000 રૂપિયા છે.', amount: 300000 },
  },
};

const ar: LanguageFragments = {
  code: 'ar',
  objective: { text: 'الهدف هو موقع حجز لعيادة علاج طبيعي.', marker: 'حجز' },
  features: [
    { text: 'يجب أن يبحث المرضى عن مواعيد متاحة حسب التاريخ.', marker: 'مواعيد' },
    { text: 'نحتاج نموذج تواصل بالاسم والهاتف والرسالة.', marker: 'نموذج' },
    { text: 'أضف صفحة فريق بملفات المعالجين.', marker: 'فريق' },
    { text: 'يجب أن يحجز المرضى المواعيد ويعدلوها عبر الإنترنت.', marker: 'يحجز' },
    { text: 'أضف مدونة لمقالات التمارين.', marker: 'مدونة' },
  ],
  budgets: [
    { text: 'الميزانية 150000 ريال تشمل الاستضافة.', amount: 150000 },
    { text: 'ميزانيتنا لهذه المرحلة 95000 ريال.', amount: 95000 },
    { text: 'الميزانية 220000 ريال على مرحلتين.', amount: 220000 },
  ],
  deadlines: [
    { text: 'الإطلاق قبل 15 مارس 2027.', year: 2027 },
    { text: 'يجب أن يعمل الموقع قبل 30 يونيو 2027.', year: 2027 },
    { text: 'آخر موعد للتسليم هو 10 نوفمبر 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'لا تشمل الدفع عبر الإنترنت.', marker: 'الدفع' },
    { text: 'بدون تخزين سجلات المرضى.', marker: 'سجلات' },
  ],
  scopeChanges: [
    { text: 'أضف أيضًا زر حجز واتساب.', marker: 'واتساب' },
    { text: 'أضف أيضًا دعمًا متعدد اللغات للعربية.', marker: 'متعدد' },
  ],
  conflict: {
    a: { text: 'الميزانية 150000 ريال.', amount: 150000 },
    b: { text: 'الميزانية 300000 ريال.', amount: 300000 },
  },
};

const es: LanguageFragments = {
  code: 'es',
  objective: { text: 'El objetivo es un sitio web de reservas para una clínica de fisioterapia.', marker: 'reservas' },
  features: [
    { text: 'Los pacientes necesitan buscar horarios disponibles por fecha.', marker: 'horarios' },
    { text: 'El sitio requiere un formulario de contacto con nombre, teléfono y mensaje.', marker: 'formulario' },
    { text: 'Incluir una página de equipo con perfiles de terapeutas.', marker: 'equipo' },
    { text: 'Los visitantes deben reservar y reprogramar citas en línea.', marker: 'reprogramar' },
    { text: 'Añadir un blog con artículos de ejercicios.', marker: 'blog' },
  ],
  budgets: [
    { text: 'El presupuesto es 150000 euros, incluyendo el alojamiento.', amount: 150000 },
    { text: 'Nuestro presupuesto para esta fase es 95000 euros.', amount: 95000 },
    { text: 'Presupuesto 220000 euros, pagadero en dos hitos.', amount: 220000 },
  ],
  deadlines: [
    { text: 'Lanzamiento antes del 15 de marzo de 2027.', year: 2027 },
    { text: 'El sitio debe estar activo antes del 30 de junio de 2027.', year: 2027 },
    { text: 'La fecha límite de entrega es el 10 de noviembre de 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'No incluir pagos en línea.', marker: 'pagos' },
    { text: 'Sin almacenamiento de historiales médicos.', marker: 'historiales' },
  ],
  scopeChanges: [
    { text: 'También añadir un botón de reserva por WhatsApp.', marker: 'WhatsApp' },
    { text: 'También añadir soporte multilingüe para español.', marker: 'multilingüe' },
  ],
  conflict: {
    a: { text: 'El presupuesto es 150000 euros.', amount: 150000 },
    b: { text: 'El presupuesto es 300000 euros.', amount: 300000 },
  },
};

const fr: LanguageFragments = {
  code: 'fr',
  objective: { text: 'L’objectif est un site de réservation pour une clinique de kinésithérapie.', marker: 'réservation' },
  features: [
    { text: 'Les patients doivent rechercher les créneaux disponibles par date.', marker: 'créneaux' },
    { text: 'Le site a besoin d’un formulaire de contact avec nom, téléphone et message.', marker: 'formulaire' },
    { text: 'Inclure une page équipe avec les profils des kinés.', marker: 'équipe' },
    { text: 'Les visiteurs doivent réserver et reporter les rendez-vous en ligne.', marker: 'reporter' },
    { text: 'Ajouter un blog avec des articles d’exercices.', marker: 'blog' },
  ],
  budgets: [
    { text: 'Le budget est de 150000 euros, hébergement inclus.', amount: 150000 },
    { text: 'Notre budget pour cette phase est de 95000 euros.', amount: 95000 },
    { text: 'Budget 220000 euros, payable en deux jalons.', amount: 220000 },
  ],
  deadlines: [
    { text: 'Lancement avant le 15 mars 2027.', year: 2027 },
    { text: 'Le site doit être en ligne avant le 30 juin 2027.', year: 2027 },
    { text: 'La date limite de livraison est le 10 novembre 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'Ne pas inclure de paiement en ligne.', marker: 'paiement' },
    { text: 'Sans stockage des dossiers patients.', marker: 'dossiers' },
  ],
  scopeChanges: [
    { text: 'Ajouter aussi un bouton de réservation WhatsApp.', marker: 'WhatsApp' },
    { text: 'Ajouter aussi un support multilingue pour le français.', marker: 'multilingue' },
  ],
  conflict: {
    a: { text: 'Le budget est de 150000 euros.', amount: 150000 },
    b: { text: 'Le budget est de 300000 euros.', amount: 300000 },
  },
};

const de: LanguageFragments = {
  code: 'de',
  objective: { text: 'Das Ziel ist eine Buchungswebsite für eine Physiotherapie-Praxis.', marker: 'Buchungswebsite' },
  features: [
    { text: 'Patienten müssen freie Termine nach Datum suchen können.', marker: 'Termine' },
    { text: 'Die Seite braucht ein Kontaktformular mit Name, Telefon und Nachricht.', marker: 'Kontaktformular' },
    { text: 'Eine Teamseite mit Therapeutenprofilen einschließen.', marker: 'Teamseite' },
    { text: 'Besucher sollen Termine online buchen und verschieben können.', marker: 'verschieben' },
    { text: 'Einen Blog mit Übungsartikeln hinzufügen.', marker: 'Blog' },
  ],
  budgets: [
    { text: 'Das Budget beträgt 150000 Euro inklusive Hosting.', amount: 150000 },
    { text: 'Unser Budget für diese Phase beträgt 95000 Euro.', amount: 95000 },
    { text: 'Budget 220000 Euro, zahlbar in zwei Meilensteinen.', amount: 220000 },
  ],
  deadlines: [
    { text: 'Start bis 15. März 2027.', year: 2027 },
    { text: 'Die Website muss vor dem 30. Juni 2027 online sein.', year: 2027 },
    { text: 'Liefertermin ist der 10. November 2027.', year: 2027 },
  ],
  exclusions: [
    { text: 'Keine Online-Zahlungen einbeziehen.', marker: 'Online-Zahlungen' },
    { text: 'Keine Speicherung von Patientendaten.', marker: 'Patientendaten' },
  ],
  scopeChanges: [
    { text: 'Außerdem einen WhatsApp-Buchungsbutton ergänzen.', marker: 'WhatsApp-Buchungsbutton' },
    { text: 'Außerdem mehrsprachige Unterstützung für Deutsch ergänzen.', marker: 'mehrsprachige' },
  ],
  conflict: {
    a: { text: 'Das Budget beträgt 150000 Euro.', amount: 150000 },
    b: { text: 'Das Budget beträgt 300000 Euro.', amount: 300000 },
  },
};

export const FRAGMENTS: LanguageFragments[] = [en, hi, kn, ta, te, ml, mr, bn, gu, ar, es, fr, de];
