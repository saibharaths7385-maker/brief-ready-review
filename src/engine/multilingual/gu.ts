/**
 * Gujarati (ગુજરાતી) extraction rules — Gujarati script (U+0A80–U+0AFF).
 *
 * Independent table with Gujarati need/negation/budget/date vocabulary and its
 * own month names; no other language's rules are reused.
 */
import type { LocaleRules } from './rules';

export const gu: LocaleRules = {
  code: 'gu',
  label: 'Gujarati',
  roles: [
    'ગ્રાહક', 'ક્લાયન્ટ', 'વપરાશકર્તા', 'શિક્ષક', 'શિક્ષિકા', 'વિદ્યાર્થી',
    'એડમિન', 'મેનેજર', 'કર્મચારી', 'ડેવલપર', 'માલિક', 'વાલી', 'ટીમ', 'સ્ટાફ'
  ],
  need: /જોઈએ|જરૂર|જરૂરી|આવશ્યક|થવું જોઈએ|કરવું પડશે|બનાવવું છે|ઉમેરવું છે|હોવું જોઈએ|મળવું જોઈએ/i,
  addVerb: /ઉમેરો|ઉમેરવું|સામેલ કરો|આપો/i,
  responsibilityVerbs: /કરે છે|કરે|કરશે|આપે છે|આપશે|સંભાળે છે|અપડેટ કરે છે|મંજૂરી આપે છે|મોકલે છે|લખે છે/i,
  permissionVerbs: /કરી શકે છે|જોઈ શકે છે|વાપરી શકે છે|પરવાનગી છે|પરવાનગી આપી છે/i,
  budgetWords: /બજેટ|ખર્ચ|કિંમત|ભાવ|રૂપિયા|રૂપિયો|ફી|ચાર્જ/i,
  paymentWords: /કેશ ઓન ડિલિવરી|COD|UPI|પેમેન્ટ ગેટવે|કાર્ડ પેમેન્ટ|ઓનલાઇન પેમેન્ટ|પેમેન્ટ|માસિક ફી|વાર્ષિક ફી|સબ્સ્ક્રિપ્શન/i,
  hostingInBudget: /(?:હોસ્ટિંગ)[^.।]*(?:બજેટ|ખર્ચ)|(?:બજેટ|ખર્ચ)[^.।]*હોસ્ટિંગ/i,
  amount: /(?:₹|rs\.?\s?|રૂ\.?\s?)[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:રૂપિયા|રૂપિયો|રૂ\.|હજાર|લાખ|કરોડ)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}\s*(?:જાન્યુઆરી|ફેબ્રુઆરી|માર્ચ|એપ્રિલ|મે|જૂન|જુલાઈ|ઓગસ્ટ|સપ્ટેમ્બર|ઓક્ટોબર|નવેમ્બર|ડિસેમ્બર)(?:\s*,?\s*\d{4})?/i,
    /(?:તારીખ|સમયમર્યાદા|ડેડલાઇન)\s*[:\-]?\s*\d{1,2}[\/.\-]?\d{0,2}[\/.\-]?\d{0,4}/i
  ],
  relativeTime: /(?:બે|ત્રણ|ચાર|પાંચ|છ|સાત|આઠ|નવ|દસ|\d+)\s*(?:અઠવાડિયા|દિવસ|મહિના)(?:માં|ની અંદર)?/i,
  months: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'],
  objects: [
    { re: /બ્લોગ|લેખ/i, category: 'features' },
    { re: /ફોર્મ/i, category: 'features' },
    { re: /પ્રોફાઇલ/i, category: 'features' },
    { re: /સ્લોટ/i, category: 'features' },
    { re: /લોગિન|સાઇન[- ]?ઇન|પાસવર્ડ|ઓટીપી|OTP/i, category: 'features' },
    { re: /શોધ|સર્ચ|ફિલ્ટર/i, category: 'features' },
    { re: /કાર્ટ|ચેકઆઉટ|પેમેન્ટ|ઓર્ડર/i, category: 'features' },
    { re: /રિપોર્ટ|ડેશબોર્ડ|ચાર્ટ|મેટ્રિક/i, category: 'features' },
    { re: /નોટિફિકેશન|સૂચના|WhatsApp|ઈમેલ/i, category: 'features' },
    { re: /હાજરી|ઉપસ્થિતિ/i, category: 'functional' },
    { re: /સ્ટોક|ઇન્વેન્ટરી/i, category: 'features' },
    { re: /બુકિંગ|એપોઇન્ટમેન્ટ/i, category: 'features' },
    { re: /ચેટ|સંદેશ|મેસેજ/i, category: 'features' },
    { re: /કૂપન|ડિસ્કાઉન્ટ|રિફંડ|વોલેટ/i, category: 'commercial' },
    { re: /ઇન્વોઇસ|બિલ|રસીદ/i, category: 'features' },
    { re: /એપ|એપ્લિકેશન|મોબાઇલ એપ/i, category: 'features' },
    { re: /પેજ|પાનું|સ્ક્રીન/i, category: 'pages' },
    { re: /મોબાઇલ|ડેસ્કટોપ|બ્રાઉઝર|વેબ/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL/i, category: 'technology' },
    { re: /ડિઝાઇન|લોગો|થીમ|બ્રાન્ડ|રંગ/i, category: 'design' },
    { re: /કન્ટેન્ટ|લખાણ|ફોટો|વિડિયો|કોપી/i, category: 'content' },
    { re: /સુરક્ષા|ગોપનીયતા|એન્ક્રિપ્શન/i, category: 'nonfunctional' },
    { re: /ઝડપ|લોડિંગ સમય|પ્રતિસાદ સમય/i, category: 'nonfunctional' },
    { re: /ઇન્ટિગ્રેશન|જોડાણ|કનેક્ટ/i, category: 'integrations' }
  ],
  audience: /(?:માટે)|(?:કોલેજના વિદ્યાર્થીઓ|વિદ્યાર્થી|વપરાશકર્તા|ગ્રાહક|દર્દી|વહીવટકર્તા|એડમિન|શિક્ષક)[^.।]*(?:માટે|વાપરે છે|વાપરી શકે છે|બુક|સંચાલિત કરે છે)/i,
  objective: /ઉદ્દેશ|ધ્યેય|લક્ષ્ય|હેતુ/i,
  constraints: /ફક્ત|માત્ર|મર્યાદિત|ફરજિયાત|પ્રતિબંધ/i,
  /* Bare `ના` matched inside `નામ` (name); only clause-level negatives are listed. */
  negation: /નહીં|નથી|વગર|સિવાય|બહાર|ક્યારેય નહીં|સમાવેશ નથી|દૂર કરો|કાઢી નાખો|ન\s*કરો|સામેલ\s*ન|ઉમેરો\s*ન|કરો નહીં/i,
  vague: [
    { re: /આધુનિક|મોડર્ન/i, phrase: 'આધુનિક' },
    { re: /ઝડપી|ઝડપથી/i, phrase: 'ઝડપી' },
    { re: /વપરાશકર્તા[- ]?મૈત્રીપૂર્ણ|સરળ/i, phrase: 'વપરાશકર્તા-મૈત્રીપૂર્ણ' },
    { re: /સુંદર|આકર્ષક/i, phrase: 'સુંદર' },
    { re: /વ્યાવસાયિક|પ્રોફેશનલ/i, phrase: 'વ્યાવસાયિક' }
  ],
  epistemic: /કદાચ|સંભવતઃ|અંદાજે|લગભગ/i,
  optional: /વૈકલ્પિક|જરૂરી હોય તો|વિકલ્પ/i,
  conditional: /જો|તો|પછી|શરત|શરતી/i,
  approval: /મંજૂરી પછી|મંજૂરી|સ્વીકૃતિ|approval/i,
  operational: /લોગિન પછી|શરૂ થયા પછી|દર વખતે|અપડેટ પછી/i,
  recurring: /દરરોજ|દૈનિક|સાપ્તાહિક|માસિક|દર અઠવાડિયે|દર મહિને|નિયમિત/i,
  deferred: /ભવિષ્યમાં|પછી|આગલા તબક્કે|અત્યારે નહીં/i,
  proposed: /વિચારી રહ્યા છીએ|વિચારણામાં|સૂચિત|ચર્ચામાં/i,
  deliverables: /ડિલિવરી|અંતિમ ફાઇલ|સોર્સ ફાઇલ|સોંપણી/i,
  acceptance: /સ્વીકૃતિ|સ્વીકાર્ય|માપદંડ|પરીક્ષણ અહેવાલ/i,
  design: /ડિઝાઇન|લોગો|થીમ|બ્રાન્ડ માર્ગદર્શિકા|રંગ/i,
  content: /કન્ટેન્ટ|કોપી|લખાણ|ફોટો|વિડિયો/i,
  pages: /હોમપેજ|પેજ|પાનું|સ્ક્રીન/i,
  platform: /મોબાઇલ|ડેસ્કટોપ|બ્રાઉઝર|વેબ એપ/i,
  commercial: /કેશ ઓન ડિલિવરી|COD|રિફંડ|ડિસ્કાઉન્ટ|સબ્સ્ક્રિપ્શન|પેમેન્ટ ગેટવે|UPI/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /જેમાં|નીચે મુજબ|સાથે|સમાવેશ/i
};
