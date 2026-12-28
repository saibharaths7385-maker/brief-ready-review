/**
 * French (Français) extraction rules — Latin script.
 *
 * Independent table: French need/negation/budget/date vocabulary. Accented
 * characters are matched as written, so evidence quotes reproduce the source
 * exactly.
 */
import type { LocaleRules } from './rules';

export const fr: LocaleRules = {
  code: 'fr',
  label: 'French',
  roles: [
    'client', 'clients', 'utilisateur', 'utilisateurs', 'professeur', 'enseignant',
    'enseignante', 'étudiant', 'étudiants', 'élève', 'administrateur', 'gérant',
    'employé', 'développeur', 'propriétaire', 'équipe', 'parent'
  ],
  need: /besoin|a besoin|ont besoin|il faut|elle doit|doit|doivent|nécessite|nécessitent|requiert|requièrent|veut|veulent|souhaite|souhaitent/i,
  addVerb: /ajouter|ajoutez|ajoute|inclure|incluez|intégrer|intègre/i,
  responsibilityVerbs: /gère|gèrent|administre|administrent|met à jour|mettent à jour|approuve|approuvent|envoie|envoient|écrit|écrivent|supervise|supervisent/i,
  permissionVerbs: /peut|peuvent|a le droit|ont le droit|est autorisé|sont autorisés/i,
  budgetWords: /budget|coût|cout|prix|montant|euros|euro|dollars|tarif|frais/i,
  paymentWords: /paiement à la livraison|paiement par carte|passerelle de paiement|paiement en ligne|abonnement mensuel|frais mensuels|frais annuels/i,
  hostingInBudget: /(?:hébergement|hébergeur)[^.\n]*(?:budget)|(?:budget)[^.\n]*(?:hébergement|hébergeur)/i,
  amount: /(?:₹|€|\$)\s?[\d\s.,]+|\d[\d\s.,]*\s*(?:₹|€|euros?|dollars?|milliers|millions)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}(?:er)?\s*(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?:\s*\d{4})?/i,
    /(?:date|délai|échéance|livraison)[^.\n]{0,24}\d{1,2}(?:[\/.\-]\d{1,2})?(?:[\/.\-]\d{2,4})?/i
  ],
  relativeTime: /(?:en\s*)?(?:deux|trois|quatre|cinq|six|sept|huit|\d+)\s*(?:semaines|jours|mois)/i,
  months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  objects: [
    { re: /formulaire/i, category: 'features' },
    { re: /blog|article|articles/i, category: 'features' },
    { re: /profil|profils|équipe/i, category: 'features' },
    { re: /créneau|créneaux|rendez-vous/i, category: 'features' },
    { re: /connexion|mot de passe|OTP/i, category: 'features' },
    { re: /recherche|rechercher|filtre|filtrer/i, category: 'features' },
    { re: /panier|paiement|commandes|commande/i, category: 'features' },
    { re: /rapport|tableau de bord|graphique|métriques/i, category: 'features' },
    { re: /notification|notifications|WhatsApp|courriel|e-mail/i, category: 'features' },
    { re: /présence|présences|absences/i, category: 'functional' },
    { re: /inventaire|stock/i, category: 'features' },
    { re: /réservation|rendez-vous/i, category: 'features' },
    { re: /chat|messages|messagerie/i, category: 'features' },
    { re: /coupon|remise|remboursement|portefeuille/i, category: 'commercial' },
    { re: /facture|reçu/i, category: 'features' },
    { re: /application mobile|application|appli/i, category: 'features' },
    { re: /page|écran/i, category: 'pages' },
    { re: /mobile|ordinateur|navigateur|web/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL|PostgreSQL/i, category: 'technology' },
    { re: /design|logo|thème|marque|couleurs/i, category: 'design' },
    { re: /contenu|textes|photos|images|vidéo/i, category: 'content' },
    { re: /sécurité|confidentialité|chiffrement/i, category: 'nonfunctional' },
    { re: /vitesse|temps de chargement|temps de réponse/i, category: 'nonfunctional' },
    { re: /intégration|connexion|connecter/i, category: 'integrations' }
  ],
  audience: /(?:pour|destiné à|destinée à)\s+(?:les|le|la|des)?\s*(?:étudiants|élèves|universitaires|utilisateurs|clients|patients|administrateurs|professeurs)|(?:étudiants|clients|patients|administrateurs)[^.]*\b(?:utilisent|peuvent|gèrent|réservent)\b/i,
  objective: /objectif|but|finalité/i,
  constraints: /seulement|uniquement|limité|obligatoire|restreint|interdit/i,
  negation: /\bne pas\b|n'est pas|\bpas de\b|pas d'|\baucun\b|\bsans\b|\bjamais\b|n'inclut pas|exclure|supprimer|retirer|pas nécessaire/i,
  vague: [
    { re: /moderne/i, phrase: 'moderne' },
    { re: /rapide|rapidement/i, phrase: 'rapide' },
    { re: /facile à utiliser|convivial|intuitif/i, phrase: 'facile à utiliser' },
    { re: /joli|attrayant|élégant/i, phrase: 'joli' },
    { re: /professionnel/i, phrase: 'professionnel' }
  ],
  epistemic: /peut-être|probablement|environ|éventuellement/i,
  optional: /optionnel|facultatif|si nécessaire|alternatif/i,
  conditional: /si |lorsque |après |condition|conditionnel/i,
  approval: /après validation|validation|approuvé|approbation/i,
  operational: /après connexion|au démarrage|après mise à jour|chaque fois/i,
  recurring: /quotidien|quotidiennement|hebdomadaire|mensuel|mensuellement|chaque semaine|chaque mois/i,
  deferred: /à l'avenir|plus tard|phase suivante|pas maintenant/i,
  proposed: /nous envisageons|à l'étude|proposé|en discussion/i,
  deliverables: /livraison|fichiers finaux|fichiers sources|livrable/i,
  acceptance: /acceptation|critères d'acceptation|rapport de test|considéré comme terminé/i,
  design: /design|logo|thème|charte graphique|couleurs/i,
  content: /contenu|textes|photos|images|vidéo/i,
  pages: /page d'accueil|accueil|page|écran/i,
  platform: /mobile|ordinateur|navigateur|application web/i,
  commercial: /paiement à la livraison|remboursement|remise|abonnement|passerelle de paiement|carte/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /\bcomprend\b|\binclut\b|\bavec\b|\bainsi que\b/i
};
