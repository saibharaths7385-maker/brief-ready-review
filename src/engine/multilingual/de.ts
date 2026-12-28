/**
 * German (Deutsch) extraction rules — Latin script.
 *
 * Independent table. German compounds are matched as written; verbs are listed
 * in the forms clients actually use (braucht / benötigt / muss).
 */
import type { LocaleRules } from './rules';

export const de: LocaleRules = {
  code: 'de',
  label: 'German',
  roles: [
    'kunde', 'kunden', 'benutzer', 'nutzer', 'lehrer', 'lehrerin', 'student',
    'studenten', 'schüler', 'administrator', 'manager', 'mitarbeiter',
    'entwickler', 'inhaber', 'team', 'eltern'
  ],
  need: /braucht|brauchen|benötigt|benötigen|muss|müssen|soll|sollen|erfordert|erfordern|will|wollen|wünscht|wünschen|notwendig/i,
  addVerb: /hinzufügen|füge|ergänzen|ergänze|einfügen|einbeziehen|aufnehmen/i,
  responsibilityVerbs: /verwaltet|verwalten|pflegt|pflegen|aktualisiert|aktualisieren|genehmigt|genehmigen|sendet|senden|schreibt|schreiben|überwacht|überwachen/i,
  permissionVerbs: /kann|können|darf|dürfen|ist berechtigt|sind berechtigt/i,
  budgetWords: /budget|kosten|preis|betrag|euro|euros|dollar|gebühr|honorar/i,
  paymentWords: /nachnahme|kartenzahlung|zahlungsanbieter|online-zahlung|monatsabo|monatliche gebühr|jährliche gebühr/i,
  hostingInBudget: /(?:hosting)[^.\n]*(?:budget)|(?:budget)[^.\n]*hosting/i,
  amount: /(?:₹|€|\$)\s?[\d.,\s]+|\d[\d.,\s]*\s*(?:₹|€|euros?|dollars?|tausend|millionen)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}\.?\s*(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?:\s*\d{4})?/i,
    /(?:datum|frist|deadline|lieferung)[^.\n]{0,24}\d{1,2}(?:[\/.\-]\d{1,2})?(?:[\/.\-]\d{2,4})?/i
  ],
  relativeTime: /(?:in\s*)?(?:zwei|drei|vier|fünf|sechs|sieben|acht|\d+)\s*(?:wochen|tagen|monaten)/i,
  months: ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'],
  objects: [
    { re: /formular/i, category: 'features' },
    { re: /blog|artikel/i, category: 'features' },
    { re: /profil|profile|team/i, category: 'features' },
    { re: /termin|termine/i, category: 'features' },
    { re: /anmeldung|login|passwort|OTP/i, category: 'features' },
    { re: /suche|suchen|filter/i, category: 'features' },
    { re: /warenkorb|zahlung|bestellungen|bestellung/i, category: 'features' },
    { re: /bericht|dashboard|diagramm|kennzahlen/i, category: 'features' },
    { re: /benachrichtigung|benachrichtigungen|WhatsApp|e-mail/i, category: 'features' },
    { re: /anwesenheit|anwesenheiten|fehlzeiten/i, category: 'functional' },
    { re: /lagerbestand|bestand|inventar/i, category: 'features' },
    { re: /buchung|buchungen|termin|termine/i, category: 'features' },
    { re: /chat|nachrichten|messaging/i, category: 'features' },
    { re: /gutschein|rabatt|rückerstattung|guthaben/i, category: 'commercial' },
    { re: /rechnung|beleg/i, category: 'features' },
    { re: /mobile app|app|anwendung/i, category: 'features' },
    { re: /seite|seiten|bildschirm/i, category: 'pages' },
    { re: /mobil|desktop|browser|web/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL|PostgreSQL/i, category: 'technology' },
    { re: /design|logo|theme|marke|farben/i, category: 'design' },
    { re: /inhalte|texte|fotos|bilder|video/i, category: 'content' },
    { re: /sicherheit|datenschutz|verschlüsselung/i, category: 'nonfunctional' },
    { re: /geschwindigkeit|ladezeit|antwortzeit/i, category: 'nonfunctional' },
    { re: /integration|schnittstelle|anbindung/i, category: 'integrations' }
  ],
  audience: /(?:für|für die|für den)\s+(?:studenten|schüler|studierende|universitätsstudenten|benutzer|kunden|patienten|administratoren|lehrer)|(?:studenten|kunden|patienten|administratoren)[^.]*\b(?:nutzen|können|verwalten|buchen)\b/i,
  objective: /ziel|zweck|absicht/i,
  constraints: /nur|ausschließlich|begrenzt|verpflichtend|beschränkt|verboten/i,
  negation: /\bnicht\b|\bkein(e|en|er|em|es)?\b|\bohne\b|\bniemals\b|enthält nicht|ausschließen|entfernen|streichen/i,
  vague: [
    { re: /modern/i, phrase: 'modern' },
    { re: /schnell|zügig/i, phrase: 'schnell' },
    { re: /benutzerfreundlich|einfach zu bedienen|intuitiv/i, phrase: 'benutzerfreundlich' },
    { re: /schön|attraktiv|elegant/i, phrase: 'schön' },
    { re: /professionell/i, phrase: 'professionell' }
  ],
  epistemic: /vielleicht|möglicherweise|etwa|ungefähr|wahrscheinlich/i,
  optional: /optional|falls nötig|bei bedarf|alternativ/i,
  conditional: /wenn |sobald |nachdem |bedingung|bedingt/i,
  approval: /nach freigabe|freigabe|genehmigt|approval/i,
  operational: /nach dem login|beim start|nach dem update|jedes mal/i,
  recurring: /täglich|wöchentlich|monatlich|jede woche|jeden monat|regelmäßig/i,
  deferred: /in zukunft|später|nächste phase|nicht jetzt/i,
  proposed: /wir denken an|in prüfung|vorgeschlagen|in diskussion/i,
  deliverables: /lieferung|finale dateien|quelldateien|übergabe/i,
  acceptance: /abnahme|akzeptanzkriterien|testbericht|gilt als abgeschlossen/i,
  design: /design|logo|theme|markenrichtlinie|farben/i,
  content: /inhalte|texte|bilder|fotos|video/i,
  pages: /startseite|seite|bildschirm/i,
  platform: /mobil|desktop|browser|web-app|webseite|website/i,
  commercial: /nachnahme|rückerstattung|rabatt|abo|zahlungsanbieter|karte/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /\bnenthält\b|\benthält\b|\bumfasst\b|\bmit\b|\bsowie\b/i
};
