import { DocsViewLocale } from "./types";

export const DOCS_FR: DocsViewLocale = {
  badge: "Documentation et Guide",
  heroGuideDirect: "Guide complet GoalRecall · Lien direct : /docs",
  heroTitlePrefix: "Maîtrisez ",
  heroTitleHighlight: "GoalRecall",
  heroTitleSuffix: " de bout en bout.",
  heroDescription:
    "Guide étape par étape pour enregistrer vos réussites en 40 secondes, analyser les offres sans inventer de compétences, réutiliser vos réponses dans la Banque Q&A et exporter des CV ciblés.",
  navTitle: "Chapitres du parcours",
  searchPlaceholder: "Rechercher un module, une question ou un mot-clé (ex: PDF, Free, Q&A)...",
  searchEmptyTitle: "Aucun résultat dans le guide",
  searchEmptyDesc: "Essayez un autre mot-clé comme réussites, offres, CV, corbeille, sauvegarde ou confidentialité.",
  clearSearchBtn: "Effacer la recherche",
  searchResultsLabel: (count: number) => `${count} résultat${count === 1 ? "" : "s"} trouvé${count === 1 ? "" : "s"}`,
  searchChapterTag: "Chapitre",
  searchFaqTag: "FAQ",
  demoDeckBtn: "Voir la Vitrine Publique",
  shortcutBtn: "Nouvelle Réussite (⌘K)",
  accessAccount: "Se Connecter",
  signInForToolLabel: "Connectez-vous pour ouvrir ce module",
  download: {
    buttonLabel: "Télécharger le guide",
    menuHeading: "Généré automatiquement depuis le guide actuel",
    markdownLabel: "Markdown (.md)",
    markdownDesc: "Texte structuré avec tous les chapitres et la FAQ",
    pdfLabel: "PDF (.pdf)",
    pdfDesc: "Document mis en page prêt à lire ou imprimer",
    downloadedNotice: (format) => `Guide complet téléchargé en ${format}.`,
    tocHeading: "Sommaire par parcours",
    generatedLabel: "Généré automatiquement depuis /docs",
  },
  stageLabels: {
    start: "1. Démarrer",
    grow: "2. Enrichir et Prouver",
    apply: "3. Postuler et Convaincre",
    share: "4. Partager et Maîtriser",
  },
  chapters: [
    {
      id: "overview",
      stage: "start",
      number: "01",
      title: "Vue d'ensemble et Carte Rapide",
      subtitle: "Votre parcours professionnel en une source unique, sans fichiers dispersés.",
      summary:
        "GoalRecall centralise vos postes, projets, certifications et réalisations vérifiées pour les réutiliser en entretien annuel, sur votre vitrine publique et dans vos candidatures.",
      whatItSolvesTitle: "Le problème résolu",
      whatItSolves:
        "Évite d'oublier vos métriques des mois après un projet et remplace les multiples CV Word désynchronisés. Le confidentiel reste dans votre Coffre Privé.",
      howToTitle: "Le parcours en 4 étapes",
      steps: [
        {
          title: "1. Créez votre base",
          desc: "Importez un CV existant (PDF, DOCX ou texte) ou ajoutez vos entreprises et projets manuellement.",
        },
        {
          title: "2. Capturez vos réussites à chaud",
          desc: "Utilisez Nouvelle Réussite ou Ctrl+K / ⌘K pour enregistrer impact et chiffres en moins d'une minute.",
        },
        {
          title: "3. Postulez avec honnêteté",
          desc: "Analysez les offres dans Offres & Match, exportez un CV ciblé en PDF/Word et gardez vos réponses dans la Banque Q&A.",
        },
        {
          title: "4. Partagez et sauvegardez",
          desc: "Publiez uniquement vos éléments non confidentiels sur /u/identifiant et exportez vos sauvegardes JSON à tout moment.",
        },
      ],
      keyRulesTitle: "Principes essentiels",
      keyRules: [
        "Chaque nouvel élément est privé par défaut ; rien n'est publié sans votre accord explicite.",
        "Aucune compétence ni métrique n'est jamais inventée dans votre CV.",
        "Export JSON complet et ouvert disponible à tout moment.",
      ],
      keywords: ["accueil", "resume", "coffre", "ssot", "parcours"],
      ctaLabel: "Ouvrir Mon Journal",
      ctaAction: "timeline",
    },
    {
      id: "base-profile",
      stage: "start",
      number: "02",
      title: "CV de Base, Expériences et Réussites",
      subtitle: "Importez votre parcours et notez vos résultats en 40 secondes.",
      summary:
        "Votre journal classe chaque réussite sous son entreprise ou dans vos projets personnels. Démarrez via l'import de CV ou la saisie rapide.",
      whatItSolvesTitle: "Lien entre expériences et CV",
      whatItSolves:
        "Chaque expérience conserve poste, dates, stack et puces d'origine. Les réussites marquées 'Inclure dans le CV' alimentent automatiquement vos exports.",
      howToTitle: "Construire votre socle",
      steps: [
        {
          title: "Importer un CV (PDF, DOCX ou texte)",
          desc: "Extrayez automatiquement entreprises, périodes, compétences et puces puis vérifiez les champs détectés.",
        },
        {
          title: "Saisie rapide 40 secondes (⌘K / Ctrl+K)",
          desc: "Seuls le titre et l'impact principal sont requis. Les accordéons (+) restent optionnels.",
        },
        {
          title: "Coller en lot ou promouvoir une puce",
          desc: "Collez plusieurs points d'un coup ou transformez les puces importées en réalisations détaillées.",
        },
        {
          title: "Trier et filtrer",
          desc: "Réorganisez vos réussites par expérience et filtrez par entreprise, catégorie, tag ou période.",
        },
      ],
      keyRulesTitle: "Bonnes pratiques",
      keyRules: [
        "Activez 'Inclure dans le CV' pour les points percutants et désactivez-le pour vos notes internes.",
        "Utilisez Projets Personnels pour vos initiatives hors emploi salarié.",
        "La visibilité publique se règle indépendamment sur chaque réussite.",
      ],
      keywords: ["importer", "cv", "pdf", "docx", "experience", "reussite", "40 secondes"],
      ctaLabel: "Importer un CV",
      ctaAction: "cv_upload",
    },
    {
      id: "ai-assistant",
      stage: "grow",
      number: "03",
      title: "Assistant IA : Google XYZ et STAR",
      subtitle: "Transformez vos notes brutes en impact mesurable et récits d'entretien.",
      summary:
        "À partir de vos faits réels, l'assistant structure vos puces au format Google XYZ et vos réponses comportementales au format STAR.",
      whatItSolvesTitle: "À quoi sert chaque format",
      whatItSolves:
        "Lister des tâches masque la valeur créée. XYZ met l'accent sur les résultats chiffrés dans le CV ; STAR structure Situation, Tâche, Action et Résultat pour les entretiens.",
      howToTitle: "Utiliser l'assistant avec rigueur",
      steps: [
        {
          title: "Partez de faits réels",
          desc: "Indiquez ce qui a changé, comment cela a été mesuré et quelle action technique vous avez menée.",
        },
        {
          title: "Formule Google XYZ",
          desc: "Assemblez Accompli [X], mesuré par [Y], grâce à [Z] en une phrase claire.",
        },
        {
          title: "Préparation STAR",
          desc: "Relisez Situation, Tâche, Action et Résultat avant vos entretiens techniques ou managériaux.",
        },
      ],
      keyRulesTitle: "Garde-fous d'honnêteté",
      keyRules: [
        "Sans chiffre exact, privilégiez un impact qualitatif réel plutôt qu'un pourcentage inventé.",
        "Les appels IA respectent le quota mensuel du plan gratuit.",
      ],
      keywords: ["ia", "google xyz", "star", "entretien", "metriques", "quota"],
      ctaLabel: "Ajouter une Réussite",
      ctaAction: "quick_log",
    },
    {
      id: "career-portfolio",
      stage: "grow",
      number: "04",
      title: "Certifications, Produits et Plan de Carrière",
      subtitle: "Centralisez vos diplômes, réalisations propres et objectifs.",
      summary:
        "Des onglets dédiés dans le Journal gèrent vos produits publiés, certifications techniques et objectifs de carrière avec liste d'actions.",
      whatItSolvesTitle: "Valoriser tout votre parcours",
      whatItSolves:
        "Met en avant vos logiciels personnels, certifications cloud et objectifs atteints, convertibles en 1 clic en certification ou réussite.",
      howToTitle: "Fonctionnalités par onglet",
      steps: [
        {
          title: "Produits & Projets",
          desc: "Renseignez titre, accroche, lien live, dépôt, technologies et réalisations liées.",
        },
        {
          title: "Certifications Techniques",
          desc: "Enregistrez organisme, dates, identifiant/lien de vérification et compétences.",
        },
        {
          title: "Plan de Carrière",
          desc: "Suivez vos objectifs avec checklist ; une fois atteints, convertissez-les en certification ou réussite en 1 clic.",
        },
      ],
      keyRulesTitle: "Contrôle de visibilité",
      keyRules: [
        "Produits et Certifications disposent d'un interrupteur public/privé dédié.",
        "Les objectifs du Plan de Carrière restent strictement privés.",
      ],
      keywords: ["certifications", "produits", "portfolio", "plan de carriere", "objectifs"],
      ctaLabel: "Ouvrir Mon Journal",
      ctaAction: "timeline",
    },
    {
      id: "revisions-trash",
      stage: "grow",
      number: "05",
      title: "Historique des Révisions, Diff Visuel et Corbeille",
      subtitle: "Versionnement automatique, comparateur visuel et récupération sûre.",
      summary:
        "Toute modification notable d'une réussite ou expérience crée une révision. Les éléments supprimés passent d'abord par la Corbeille.",
      whatItSolvesTitle: "Modifier sans crainte de perdre une ancienne version",
      whatItSolves:
        "Comparez mot à mot deux versions et restaurez une formulation antérieure ou un élément supprimé par erreur.",
      howToTitle: "Consulter et restaurer",
      steps: [
        {
          title: "Cliquez sur Historique",
          desc: "Consultez la chronologie des modifications avec le résumé des champs modifiés.",
        },
        {
          title: "Comparez en Diff Visuel",
          desc: "Visualisez ajouts et suppressions avant de restaurer une version.",
        },
        {
          title: "Récupérez depuis la Corbeille",
          desc: "Dans l'onglet Corbeille du Journal, restaurez ou supprimez définitivement.",
        },
      ],
      keyRulesTitle: "Comportement des révisions",
      keyRules: [
        "Les simples changements d'espaces ne créent pas de versions inutiles.",
        "La restauration crée une nouvelle version traçable sans effacer l'historique.",
      ],
      keywords: ["historique", "revisions", "diff", "comparer", "restaurer", "corbeille"],
      ctaLabel: "Voir le Journal",
      ctaAction: "timeline",
    },
    {
      id: "offers-match",
      stage: "apply",
      number: "06",
      title: "Offres d'emploi, Match Honnête et Plan Free/Pro",
      subtitle: "Évaluez les postes face à votre vécu réel et suivez vos candidatures.",
      summary:
        "Ajoutez une offre (lien, texte complet ou note), analysez l'alignement des critères, sélectionnez votre CV ciblé et suivez l'avancement.",
      whatItSolvesTitle: "Zéro invention et clarté immédiate",
      whatItSolves:
        "Au lieu de gonfler un score ou d'ajouter de faux mots-clés, GoalRecall sépare preuves réelles, expérience proche et manques réels.",
      howToTitle: "Parcours dans Offres & Match",
      steps: [
        {
          title: "1. Enregistrez l'offre (même avec un simple lien)",
          desc: "L'import tolérant accepte une URL ou une note rapide et crée l'offre au statut Enregistrée.",
        },
        {
          title: "2. Consultez l'Analyse des critères",
          desc: "Lisez le bilan ('X sur Y critères détectés soutenus par votre historique') et ajustez les critères manuellement si besoin.",
        },
        {
          title: "3. Composez votre Sélection de CV",
          desc: "Choisissez expériences, réussites et compétences réelles. Ce qui figure dans 'Manquant' n'est jamais ajouté automatiquement.",
        },
        {
          title: "4. Mettez à jour le statut",
          desc: "Suivez vos démarches : Enregistrée, Envoyée, En entretiens, Avancée, Refusée ou Archivée.",
        },
      ],
      keyRulesTitle: "Limite du plan Free (Graceful Downgrade)",
      keyRules: [
        "Le plan Free inclut jusqu'à 3 offres actives (non archivées) avec sélection CV sur mesure.",
        "Si vous aviez plus de 3 sélections auparavant, toutes restent intactes et consultables sans perte.",
        "Archivez d'anciennes offres pour libérer une place Free ou passez en Pro.",
      ],
      keywords: ["offres", "match", "criteres", "manques", "free", "pro", "archiver", "statuts"],
      ctaLabel: "Ouvrir Offres & Match",
      ctaAction: "offers",
    },
    {
      id: "cv-export",
      stage: "apply",
      number: "07",
      title: "Export de CV Ciblé (PDF et Word)",
      subtitle: "Générez des PDF vectoriels, fichiers DOCX et Markdown en quelques secondes.",
      summary:
        "Exportez votre CV de base depuis la barre supérieure ou lancez une version pré-filtrée depuis n'importe quelle offre.",
      whatItSolvesTitle: "Une source fiable, des formats propres",
      whatItSolves:
        "Évite les décalages de mise en page et garde chaque CV adapté fidèle à votre historique réel.",
      howToTitle: "Étapes d'export",
      steps: [
        {
          title: "Choisissez CV de base ou Offre",
          desc: "Depuis une offre, le brouillon reprend automatiquement les expériences et réussites choisies pour ce poste.",
        },
        {
          title: "Ajustez titre, résumé et ordre",
          desc: "Vérifiez coordonnées, intitulé visé, expériences visibles et compétences.",
        },
        {
          title: "Sélectionnez modèle et format",
          desc: "Alternez entre ATS et Executive puis téléchargez en PDF vectoriel, Word (.docx) ou Markdown.",
        },
      ],
      keyRulesTitle: "Garanties d'export",
      keyRules: [
        "Les éléments supprimés ou avec 'Inclure dans le CV' désactivé sont exclus.",
        "Le PDF généré contient du texte vectoriel sélectionnable compatible ATS.",
      ],
      keywords: ["exporter", "cv", "pdf", "docx", "word", "markdown", "ats"],
      ctaLabel: "Exporter le CV",
      ctaAction: "cv_export",
    },
    {
      id: "qa-bank",
      stage: "apply",
      number: "08",
      title: "Banque Globale de Questions & Réponses (Q&A)",
      subtitle: "Rédigez vos vraies réponses une fois, réutilisez-les partout.",
      summary:
        "La Banque Q&A conserve durablement vos questions d'entretien ou de formulaire avec vos réponses réelles, indépendamment des offres.",
      whatItSolvesTitle: "Ne réécrivez plus les mêmes réponses",
      whatItSolves:
        "Disponibilité, tarif, architecture, langues : la détection déterministe retrouve les questions identiques ou proches sans texte généré par IA.",
      howToTitle: "Utilisation via /qa-bank ou dans chaque offre",
      steps: [
        {
          title: "Ouvrez depuis une offre ou la vue globale",
          desc: "Utilisez l'onglet Questions (Q&A) d'une offre ou la route directe /qa-bank.",
        },
        {
          title: "Collez ou tapez la question",
          desc: "Le moteur normalise casse, accents et ponctuation pour détecter instantanément les doublons.",
        },
        {
          title: "Copiez, mettez à jour ou créez une variante",
          desc: "Copiez en 1 clic (avec compteur d'utilisation). En cas de correspondance exacte, mettez à jour la réponse globale ou enregistrez une variante.",
        },
      ],
      keyRulesTitle: "Engagements Q&A",
      keyRules: [
        "Conservation permanente : aucune entrée n'est supprimée si votre offre change.",
        "Seules la question et la réponse sont obligatoires.",
        "Zéro IA générative : vos réponses restent 100 % authentiques.",
      ],
      keywords: ["qa", "q&a", "banque", "questions", "reponses", "variante"],
      ctaLabel: "Ouvrir la Banque Q&A",
      ctaAction: "qa_bank",
    },
    {
      id: "privacy-backup-faq",
      stage: "share",
      number: "09",
      title: "Vitrine Publique, Inbox, Sauvegarde et FAQ",
      subtitle: "Partagez avec précision, recevez des contacts et gardez le contrôle.",
      summary:
        "Gérez votre page /u/identifiant, consultez les messages reçus dans Inbox, exportez vos sauvegardes JSON et envoyez vos retours via le widget.",
      whatItSolvesTitle: "Visibilité sans exposer vos données sensibles",
      whatItSolves:
        "Votre Coffre Privé reste isolé ; seuls les éléments marqués publics apparaissent dans la Vitrine et dans First Mate.",
      howToTitle: "Gérer partage et sauvegardes",
      steps: [
        {
          title: "Publiez votre lien /u/identifiant",
          desc: "Choisissez votre identifiant public et activez l'affichage uniquement sur les réussites autorisées.",
        },
        {
          title: "Consultez votre Messagerie privée (Inbox)",
          desc: "Les recruteurs peuvent vous contacter sans voir votre e-mail personnel avant votre réponse.",
        },
        {
          title: "Exportez ou restaurez en JSON",
          desc: "Téléchargez ou restaurez l'intégralité de vos données depuis Paramètres.",
        },
        {
          title: "Envoyez un retour (Widget Myfeedin)",
          desc: "Le bouton en bas à droite permet de signaler un bug ou suggérer une idée, connecté ou visiteur.",
        },
      ],
      keyRulesTitle: "Engagements confidentialité",
      keyRules: [
        "Zero Lock-In : vos données restent portables en JSON ouvert.",
        "Le widget de feedback ne lit jamais vos données privées.",
      ],
      keywords: ["vitrine", "confidentialite", "inbox", "json", "sauvegarde", "myfeedin", "faq"],
      ctaLabel: "Voir la Vitrine Publique",
      ctaAction: "public_deck",
    },
  ],
  overviewMap: {
    title: "Les trois piliers de GoalRecall",
    pillars: [
      {
        title: "Coffre Privé (SSOT)",
        desc: "Entreprises, réussites chiffrées, certifications, objectifs et Banque Q&A réunis.",
      },
      {
        title: "Candidature Honnête",
        desc: "Analyse de critères par offre et export CV ATS/Word sans données inventées.",
      },
      {
        title: "Vitrine et Souveraineté",
        desc: "Lien public /u/identifiant sélectif, Inbox privé et export JSON complet.",
      },
    ],
  },
  aiExample: {
    title: "Exemple réel : note rapide vers Google XYZ et STAR",
    copyBtn: "Copier le résultat XYZ",
    copiedBtn: "Copié",
    beforeLabel: "Note brute à chaud",
    beforeText: "Corrigé le cache Redis des paiements qui ralentissait aux heures de pointe.",
    afterLabel: "Formulation Google XYZ",
    afterText:
      "Réduit de 34 % la latence p99 de la passerelle de paiement lors des pics de trafic, mesurée via Datadog et Prometheus, en repensant le cache distribué avec Redis Cluster.",
    xyzTitle: "Structure Google XYZ",
    xyzFormula: "Accompli [X : impact], mesuré par [Y : métrique], en faisant [Z : action technique]",
    starTitle: "Découpage STAR pour entretien",
    starItems: [
      { letter: "S", label: "Situation", desc: "Contexte métier ou goulot technique." },
      { letter: "T", label: "Tâche", desc: "Objectif précis et contraintes." },
      { letter: "A", label: "Action", desc: "Décisions et exécution menées." },
      { letter: "R", label: "Résultat", desc: "Impact mesurable vérifiable." },
    ],
  },
  offersMatrix: {
    title: "Comprendre les libellés et statuts d'Offres & Match",
    subtitle: "Un langage clair pour voir ce que votre vécu prouve et où en est chaque candidature.",
    metrics: [
      {
        label: "Dans votre historique",
        meaning: "Critères soutenus par une preuve réelle prêts pour votre CV.",
      },
      {
        label: "Expérience proche",
        meaning: "Stack ou rôle équivalent pertinent même s'il n'est pas identique.",
      },
      {
        label: "Manquant",
        meaning: "Absent de votre historique ; jamais inventé ni ajouté automatiquement.",
      },
    ],
    statusesTitle: "Les 6 statuts du suivi",
    statuses: [
      { name: "Enregistrée", desc: "Offre capturée pour analyse des critères." },
      { name: "Envoyée", desc: "Candidature transmise avec votre CV." },
      { name: "En entretiens", desc: "Échanges ou entretiens en cours." },
      { name: "Avancée", desc: "Étapes finales ou offre en discussion." },
      { name: "Refusée", desc: "Poste fermé ou candidature non retenue." },
      { name: "Archivée", desc: "Mise en pause ; libère un emplacement Free sans perte." },
    ],
    freePlanNote:
      "Limite Free active : jusqu'à 3 offres non archivées avec sélection CV personnalisée. Vos sélections antérieures restent intactes et lisibles ; archivez d'anciennes offres ou passez en Pro pour en créer davantage.",
  },
  faq: {
    title: "Questions Fréquentes (FAQ)",
    subtitle: "Réponses claires sur la confidentialité, les limites Free/Pro et vos données.",
    items: [
      {
        q: "Que signifie conserver X sélections précédentes intactes avec une limite Free de 3 ?",
        a: "Votre compte est au plan Free (limité à 3 offres actives avec sélection CV personnalisée) et vous en aviez déjà plus de 3. Aucune donnée n'est supprimée ; archivez d'anciennes offres ou passez en Pro.",
      },
      {
        q: "GoalRecall ajoute-t-il des compétences manquantes dans le CV exporté ?",
        a: "Non. Les éléments marqués Manquants servent uniquement à visualiser les écarts réels avant de postuler.",
      },
      {
        q: "Les réponses de la Banque Q&A disparaissent-elles si j'archive une offre ?",
        a: "Non. La Banque Q&A est une collection globale autonome qui survit à toute offre archivée ou supprimée.",
      },
      {
        q: "La Banque Q&A utilise-t-elle l'IA pour répondre à ma place ?",
        a: "Non. Vous rédigez chaque réponse ; la recherche utilise une normalisation déterministe multilingue.",
      },
      {
        q: "Mes réussites privées peuvent-elles apparaître dans la Vitrine Publique ?",
        a: "Non. Seuls les éléments marqués explicitement publics sont visibles sur /u/identifiant.",
      },
      {
        q: "Comment sauvegarder toutes mes données hors ligne ?",
        a: "Ouvrez Paramètres et cliquez sur Exporter JSON pour télécharger tout votre historique.",
      },
    ],
  },
  footerReady: {
    title: "Prêt à enregistrer votre prochaine réussite ?",
    subtitle: "Notez votre impact en 40 secondes et réutilisez-le dans vos CV et entretiens.",
    btn: "Nouvelle Réussite (⌘K)",
  },
};
