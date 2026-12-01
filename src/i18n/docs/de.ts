import { DocsViewLocale } from "./types";

export const DOCS_DE: DocsViewLocale = {
  badge: "Dokumentation & Leitfaden",
  heroGuideDirect: "Vollständiger GoalRecall-Leitfaden · Direktlink: /docs",
  heroTitlePrefix: "Beherrsche ",
  heroTitleHighlight: "GoalRecall",
  heroTitleSuffix: " von Anfang bis Ende.",
  heroDescription:
    "Schritt-für-Schritt-Anleitung für 40-Sekunden-Erfolgsnotizen, ehrliche Stellenanalysen ohne erfundene Skills, wiederverwendbare Antworten in der Q&A-Datenbank und fokussierte Lebensläufe.",
  navTitle: "Kapitel nach Ablauf",
  searchPlaceholder: "Modul, Frage oder Stichwort suchen (z. B. PDF, Free, Q&A, Lücke)...",
  searchEmptyTitle: "Keine passenden Einträge gefunden",
  searchEmptyDesc: "Versuche Begriffe wie Erfolge, Stellen, Lebenslauf, Papierkorb, Backup oder Datenschutz.",
  clearSearchBtn: "Suche zurücksetzen",
  searchResultsLabel: (count: number) => `${count} Treffer gefunden`,
  searchChapterTag: "Kapitel",
  searchFaqTag: "FAQ",
  demoDeckBtn: "Öffentliches Profil ansehen",
  shortcutBtn: "Erfolg erfassen (⌘K)",
  accessAccount: "Anmelden",
  signInForToolLabel: "Zum Öffnen dieses Moduls anmelden",
  download: {
    buttonLabel: "Leitfaden herunterladen",
    menuHeading: "Automatisch aus der aktuellen Doku erzeugt",
    markdownLabel: "Markdown (.md)",
    markdownDesc: "Strukturierter Text mit allen Kapiteln & FAQ",
    pdfLabel: "PDF (.pdf)",
    pdfDesc: "Formatiertes Dokument zum Lesen oder Drucken",
    downloadedNotice: (format) => `Vollständiger Leitfaden als ${format} heruntergeladen.`,
    tocHeading: "Inhaltsverzeichnis nach Ablauf",
    generatedLabel: "Automatisch generiert aus /docs",
  },
  stageLabels: {
    start: "1. Einstieg",
    grow: "2. Ausbauen & Belegen",
    apply: "3. Bewerben & Interview",
    share: "4. Teilen & Kontrolle",
  },
  chapters: [
    {
      id: "overview",
      stage: "start",
      number: "01",
      title: "Überblick & Ablaufkarte",
      subtitle: "Deine Karriere als verlässliche Single Source of Truth.",
      summary:
        "GoalRecall bündelt Positionen, Projekte, Zertifizierungen und belegte Erfolge an einem Ort – bereit für Mitarbeitergespräche, öffentliches Profil und Bewerbungen.",
      whatItSolvesTitle: "Welches Problem es löst",
      whatItSolves:
        "Verhindert das Vergessen wichtiger Kennzahlen und ersetzt veraltete Word-Dateien. Vertrauliches bleibt im Privaten Tresor; nur freigegebene Inhalte erscheinen öffentlich.",
      howToTitle: "Der Ablauf in 4 Schritten",
      steps: [
        {
          title: "1. Basis anlegen",
          desc: "Bestehenden Lebenslauf importieren (PDF, DOCX oder Text) oder Stationen manuell erfassen.",
        },
        {
          title: "2. Erfolge direkt festhalten",
          desc: "Mit Neuer Erfolg oder Strg+K / ⌘K Wirkung und Kennzahlen in unter einer Minute speichern.",
        },
        {
          title: "3. Ehrlich bewerben",
          desc: "Anforderungen in Stellen & Match prüfen, fokussierten PDF/Word-Lebenslauf exportieren und Antworten in der Q&A-Datenbank sichern.",
        },
        {
          title: "4. Teilen & sichern",
          desc: "Freigegebene Erfolge über /u/name teilen und jederzeit ein vollständiges JSON-Backup laden.",
        },
      ],
      keyRulesTitle: "Grundprinzipien",
      keyRules: [
        "Jeder neue Eintrag ist standardmäßig privat.",
        "GoalRecall erfindet niemals fehlende Skills oder Zahlen.",
        "Vollständiger Export im offenen JSON-Format ist jederzeit möglich.",
      ],
      keywords: ["ueberblick", "start", "tresor", "ssot", "ablauf"],
      ctaLabel: "Zum Logbuch",
      ctaAction: "timeline",
    },
    {
      id: "base-profile",
      stage: "start",
      number: "02",
      title: "Basis-Lebenslauf, Stationen & Erfolge",
      subtitle: "Historie importieren und Erfolge in 40 Sekunden erfassen.",
      summary:
        "Alle Erfolge werden übersichtlich unter Unternehmen oder persönlichen Projekten organisiert.",
      whatItSolvesTitle: "Verbindung von Stationen und Export",
      whatItSolves:
        "Jede Station enthält Rolle, Zeitraum, Tech-Stack und Stichpunkte. Einträge mit 'Im Lebenslauf aufnehmen' fließen automatisch in den Export ein.",
      howToTitle: "Zwei Wege zur Basis",
      steps: [
        {
          title: "Lebenslauf importieren (PDF, DOCX, Text)",
          desc: "Unternehmen, Zeiträume und Stichpunkte automatisch auslesen und offene Felder prüfen.",
        },
        {
          title: "40-Sekunden-Schnellerfassung (⌘K / Ctrl+K)",
          desc: "Nur Titel und Wirkung sind Pflicht; optionale Akkordeons (+) liefern bei Bedarf Tiefe.",
        },
        {
          title: "Stapel-Einfügen oder Bullet-Umwandlung",
          desc: "Mehrere Stichpunkte gesammelt einfügen oder bestehende Stichpunkte per Klick in Erfolge umwandeln.",
        },
        {
          title: "Sortieren & Filtern",
          desc: "Reihenfolge je Station anpassen und nach Firma, Kategorie, Tag oder Zeitraum filtern.",
        },
      ],
      keyRulesTitle: "Empfehlungen",
      keyRules: [
        "Schalte 'Im Lebenslauf aufnehmen' für konkrete Resultate ein und für interne Notizen aus.",
        "Nutze den Bereich Persönliche Projekte für Nebenprojekte oder Open Source.",
        "Öffentliche Sichtbarkeit lässt sich je Erfolg einzeln steuern.",
      ],
      keywords: ["import", "lebenslauf", "cv", "pdf", "docx", "stationen", "erfolg", "40 sekunden"],
      ctaLabel: "Lebenslauf importieren",
      ctaAction: "cv_upload",
    },
    {
      id: "ai-assistant",
      stage: "grow",
      number: "03",
      title: "KI-Assistent: Google XYZ & STAR",
      subtitle: "Aus Rohnotizen messbare Aussagen und Interview-Antworten formen.",
      summary:
        "Auf Basis deiner echten Einträge hilft der Assistent bei Google-XYZ-Formulierungen und STAR-Geschichten.",
      whatItSolvesTitle: "Wofür welches Format gedacht ist",
      whatItSolves:
        "Reine Aufgabenbeschreibungen zeigen keinen Geschäftswert. XYZ betont Resultate im Lebenslauf; STAR strukturiert Situation, Aufgabe, Aktion und Ergebnis im Gespräch.",
      howToTitle: "Ehrlich anwenden",
      steps: [
        {
          title: "Mit Fakten starten",
          desc: "Festhalten, was sich verbessert hat, wie es gemessen wurde und was du konkret umgesetzt hast.",
        },
        {
          title: "Google-XYZ-Satz bilden",
          desc: "Ergebnis [X], gemessen an [Y], durch Maßnahme [Z] kompakt verbinden.",
        },
        {
          title: "STAR vor Interviews durchgehen",
          desc: "Situation, Aufgabe, Aktion und Ergebnis vor Fach- oder Führungsgesprächen prüfen.",
        },
      ],
      keyRulesTitle: "Wahrheitsregeln",
      keyRules: [
        "Fehlen exakte Prozentwerte, formuliere reale qualitative Effekte statt Schätzungen.",
        "KI-Funktionen nutzen das monatliche Kontingent im Free-Tarif.",
      ],
      keywords: ["ki", "google xyz", "star", "interview", "kennzahlen", "kontingent"],
      ctaLabel: "Erfolg erfassen",
      ctaAction: "quick_log",
    },
    {
      id: "career-portfolio",
      stage: "grow",
      number: "04",
      title: "Zertifizierungen, Produkte & Karriereplan",
      subtitle: "Nachweise, eigene Produkte und Ziele mit Checklisten bündeln.",
      summary:
        "Eigene Tabs im Logbuch verwalten Produkte, technische Zertifikate und Karriereziele samt Checkliste.",
      whatItSolvesTitle: "Mehr als klassische Anstellungen",
      whatItSolves:
        "Macht eigene Softwareprojekte und Zertifikate sichtbar und wandelt erreichte Ziele per Klick in Nachweise um.",
      howToTitle: "Funktionen der Tabs",
      steps: [
        {
          title: "Produkte & Projekte",
          desc: "Titel, Kurzbeschreibung, Live-Link, Repository, Stack und verknüpfte Erfolge speichern.",
        },
        {
          title: "Technische Zertifizierungen",
          desc: "Aussteller, Daten, Nachweis-ID/-URL und belegte Skills verwalten.",
        },
        {
          title: "Karriereplan",
          desc: "Ziele mit Checkliste verfolgen und erreichte Ziele direkt in Zertifikate oder Erfolge umwandeln.",
        },
      ],
      keyRulesTitle: "Sichtbarkeit",
      keyRules: [
        "Produkte und Zertifizierungen haben jeweils einen eigenen Öffentlich/Privat-Schalter.",
        "Karriereplan-Ziele bleiben vollständig privat.",
      ],
      keywords: ["zertifizierungen", "produkte", "portfolio", "karriereplan", "ziele"],
      ctaLabel: "Logbuch öffnen",
      ctaAction: "timeline",
    },
    {
      id: "revisions-trash",
      stage: "grow",
      number: "05",
      title: "Versionsverlauf, Visueller Diff & Papierkorb",
      subtitle: "Automatische Versionen, Textvergleich und sichere Wiederherstellung.",
      summary:
        "Inhaltliche Änderungen speichern automatisch eine Revision; gelöschte Einträge landen zuerst im Papierkorb.",
      whatItSolvesTitle: "Sorgenfrei überarbeiten",
      whatItSolves:
        "Änderungen zwischen zwei Ständen Wort für Wort vergleichen und frühere Fassungen oder Gelöschtes wiederherstellen.",
      howToTitle: "So funktioniert die Wiederherstellung",
      steps: [
        {
          title: "Verlauf am Eintrag öffnen",
          desc: "Alle gespeicherten Versionen inklusive Übersicht der geänderten Felder ansehen.",
        },
        {
          title: "Visuellen Diff prüfen",
          desc: "Hinzugefügte und entfernte Passagen vor dem Zurücksetzen vergleichen.",
        },
        {
          title: "Aus dem Papierkorb holen",
          desc: "Im Papierkorb-Tab gelöschte Erfolge oder Stationen wiederherstellen oder endgültig löschen.",
        },
      ],
      keyRulesTitle: "Versionsregeln",
      keyRules: [
        "Reine Leerzeichen-Korrekturen erzeugen keine unnötigen Versionen.",
        "Wiederherstellen legt einen neuen nachvollziehbaren Stand an.",
      ],
      keywords: ["verlauf", "revisionen", "diff", "vergleichen", "wiederherstellen", "papierkorb"],
      ctaLabel: "Verlauf im Logbuch öffnen",
      ctaAction: "timeline",
    },
    {
      id: "offers-match",
      stage: "apply",
      number: "06",
      title: "Stellenangebote, Ehrlicher Match & Free/Pro",
      subtitle: "Anforderungen ehrlich abgleichen und Bewerbungsstatus steuern.",
      summary:
        "Link, Ausschreibung oder Notiz speichern, Abdeckung prüfen, Lebenslauf-Auswahl treffen und Status aktualisieren.",
      whatItSolvesTitle: "Klartext ohne Schönfärberei",
      whatItSolves:
        "Trennt belegte Erfahrung, verwandte Erfahrung und fehlende Anforderungen sauber voneinander.",
      howToTitle: "Ablauf in Stellen & Match",
      steps: [
        {
          title: "1. Stelle speichern (auch nur per Link)",
          desc: "Flexible Eingabe akzeptiert URL oder Kurznotiz und startet im Status Gespeichert.",
        },
        {
          title: "2. Anforderungsanalyse prüfen",
          desc: "Zeigt an, wie viele erkannte Anforderungen durch deine Historie belegt sind.",
        },
        {
          title: "3. Lebenslauf-Auswahl kuratieren",
          desc: "Reale Stationen, Erfolge und Skills auswählen; Fehlende Anforderungen werden niemals automatisch eingefügt.",
        },
        {
          title: "4. Status pflegen",
          desc: "Wechsle zwischen Gespeichert, Beworben, Im Gespräch, Fortgeschritten, Abgelehnt und Archiviert.",
        },
      ],
      keyRulesTitle: "Free-Limit (Graceful Downgrade)",
      keyRules: [
        "Free erlaubt bis zu 3 aktive (nicht archivierte) Stellen mit individueller Lebenslauf-Auswahl.",
        "Frühere Auswahlen über 3 hinaus bleiben vollständig erhalten und lesbar.",
        "Alte kuratierte Stellen archivieren, um Free-Plätze freizugeben, oder auf Pro upgraden.",
      ],
      keywords: ["stellen", "angebote", "match", "anforderungen", "luecke", "free", "pro", "archivieren"],
      ctaLabel: "Stellen & Match öffnen",
      ctaAction: "offers",
    },
    {
      id: "cv-export",
      stage: "apply",
      number: "07",
      title: "Fokussierter Lebenslauf-Export (PDF & Word)",
      subtitle: "Saubere Vektor-PDFs, DOCX und Markdown in Sekunden.",
      summary:
        "Exportiere deinen Basis-Lebenslauf oben in der Leiste oder direkt vorgefiltert aus einer Stelle.",
      whatItSolvesTitle: "Ein Datenstamm, passende Formate",
      whatItSolves:
        "Verhindert Formatfehler in Textprogrammen und hält alle Bewerbungsversionen konsistent.",
      howToTitle: "Export in 3 Schritten",
      steps: [
        {
          title: "Basis oder Stelle wählen",
          desc: "Aus einer Stelle heraus werden deine dort gewählten Stationen und Erfolge vorbefüllt.",
        },
        {
          title: "Titel, Kurzprofil & Reihenfolge anpassen",
          desc: "Kontaktdaten, Zielrolle und ausgewählte Skills prüfen.",
        },
        {
          title: "Vorlage und Format wählen",
          desc: "Zwischen ATS und Executive wählen und als Vektor-PDF, Word (.docx) oder Markdown laden.",
        },
      ],
      keyRulesTitle: "Sicherheit beim Export",
      keyRules: [
        "Gelöschte oder deaktivierte Einträge werden automatisch ausgelassen.",
        "PDF-Dateien enthalten durchsuchbaren Vektortext für ATS-Systeme.",
      ],
      keywords: ["export", "lebenslauf", "cv", "pdf", "docx", "word", "markdown", "ats"],
      ctaLabel: "Lebenslauf exportieren",
      ctaAction: "cv_export",
    },
    {
      id: "qa-bank",
      stage: "apply",
      number: "08",
      title: "Globale Q&A-Datenbank (Fragen & Antworten)",
      subtitle: "Eigene Antworten einmal festhalten und überall wiederverwenden.",
      summary:
        "Die Q&A-Datenbank speichert wiederkehrende Bewerbungs- und Interviewfragen dauerhaft mit deinen eigenen Antworten – unabhängig von einzelnen Stellen.",
      whatItSolvesTitle: "Nie wieder dieselben Antworten neu schreiben",
      whatItSolves:
        "Deterministische Suche erkennt exakte und ähnliche Fragen (DE/ES/EN normalisiert) ohne erfundene KI-Texte.",
      howToTitle: "Nutzung unter /qa-bank oder im Stellen-Tab",
      steps: [
        {
          title: "Aus einer Stelle oder global öffnen",
          desc: "Nutze den Tab Fragen (Q&A) in jeder Stelle oder die globale Ansicht /qa-bank.",
        },
        {
          title: "Frage einfügen oder eintippen",
          desc: "Groß-/Kleinschreibung, Akzente und Satzzeichen werden für Treffer automatisch normalisiert.",
        },
        {
          title: "Kopieren, global aktualisieren oder Variante speichern",
          desc: "Mit 1 Klick kopieren (inkl. Nutzungszähler) und bei exakten Treffern aktualisieren oder als Variante sichern.",
        },
      ],
      keyRulesTitle: "Garantien der Q&A-Datenbank",
      keyRules: [
        "Dauerhaft gespeichert: Einträge werden bei Tarifwechsel niemals gelöscht.",
        "Nur Frage und Antwort sind Pflicht.",
        "Keine generierten KI-Antworten: alles stammt von dir.",
      ],
      keywords: ["qa", "q&a", "datenbank", "fragen", "antworten", "variante"],
      ctaLabel: "Q&A-Datenbank öffnen",
      ctaAction: "qa_bank",
    },
    {
      id: "privacy-backup-faq",
      stage: "share",
      number: "09",
      title: "Öffentliches Profil, Inbox, Backup & FAQ",
      subtitle: "Gezielt teilen, Nachrichten erhalten und Datenhoheit behalten.",
      summary:
        "Verwalte /u/name, lies Recruiter-Nachrichten im privaten Posteingang, lade JSON-Backups und sende Feedback über das Widget.",
      whatItSolvesTitle: "Sichtbarkeit ohne Datenabfluss",
      whatItSolves:
        "Dein Privater Tresor bleibt abgeschottet; nur öffentlich markierte Inhalte erscheinen im Profil und bei First Mate.",
      howToTitle: "Teilen und sichern",
      steps: [
        {
          title: "Profil /u/name veröffentlichen",
          desc: "Öffentlichen Handle wählen und gezielt freigegebene Erfolge markieren.",
        },
        {
          title: "Posteingang (Inbox) nutzen",
          desc: "Recruiter kontaktieren dich direkt über dein Profil, ohne deine private Adresse vorab preiszugeben.",
        },
        {
          title: "JSON-Backup exportieren oder einspielen",
          desc: "Kompletten Datenbestand (inkl. Zielen, Stellen und Q&A) in den Einstellungen sichern oder wiederherstellen.",
        },
        {
          title: "Feedback senden (Myfeedin-Widget)",
          desc: "Unten rechts Fehler melden oder Wünsche einreichen – angemeldet oder als Gast.",
        },
      ],
      keyRulesTitle: "Datenschutz-Versprechen",
      keyRules: [
        "Zero Lock-In dank offenem JSON-Format.",
        "Das Feedback-Widget liest niemals private Tresordaten.",
      ],
      keywords: ["profil", "datenschutz", "inbox", "json", "backup", "myfeedin", "faq"],
      ctaLabel: "Öffentliches Profil öffnen",
      ctaAction: "public_deck",
    },
  ],
  overviewMap: {
    title: "Drei Säulen von GoalRecall",
    pillars: [
      {
        title: "Privater Tresor (SSOT)",
        desc: "Stationen, belegte Erfolge, Zertifikate, Ziele und Q&A-Datenbank an einem Ort.",
      },
      {
        title: "Ehrliche Bewerbungen",
        desc: "Realitätsgetreue Stellenanalyse und ATS-PDF/Word-Export ohne Schönfärberei.",
      },
      {
        title: "Profil & Datenhoheit",
        desc: "Selektives /u/name-Profil, privater Posteingang und voller JSON-Export.",
      },
    ],
  },
  aiExample: {
    title: "Praxisbeispiel: Rohnotiz zu Google XYZ & STAR",
    copyBtn: "XYZ-Text kopieren",
    copiedBtn: "Kopiert",
    beforeLabel: "Schnelle Rohnotiz",
    beforeText: "Redis-Cache im Payment-Service repariert, weil er zu Spitzenzeiten langsam wurde.",
    afterLabel: "Google-XYZ-Formulierung",
    afterText:
      "Reduzierte die p99-Latenz des Payment-Gateways zu Spitzenzeiten um 34 %, gemessen mit Datadog und Prometheus, durch Neugestaltung des verteilten Redis-Cluster-Caches.",
    xyzTitle: "Google-XYZ-Formel",
    xyzFormula: "Erreicht [X: Wirkung], gemessen an [Y: Kennzahl], durch [Z: technische Maßnahme]",
    starTitle: "STAR-Interviewstruktur",
    starItems: [
      { letter: "S", label: "Situation", desc: "Ausgangslage und technischer Engpass." },
      { letter: "T", label: "Aufgabe", desc: "Klares Ziel und Rahmenbedingungen." },
      { letter: "A", label: "Aktion", desc: "Eigene Architekturentscheidung und Umsetzung." },
      { letter: "R", label: "Ergebnis", desc: "Messbarer nachweisbarer Effekt." },
    ],
  },
  offersMatrix: {
    title: "Bedeutung der Kennzahlen & Status in Stellen & Match",
    subtitle: "Klare Begriffe zeigen sofort, was belegt ist und wo jede Bewerbung steht.",
    metrics: [
      {
        label: "In deiner Historie",
        meaning: "Anforderungen mit echtem Beleg im Logbuch – bereit für den Lebenslauf.",
      },
      {
        label: "Nahe Erfahrung",
        meaning: "Verwandter Tech-Stack oder ähnliche Rolle mit solider Übertragbarkeit.",
      },
      {
        label: "Fehlt dir",
        meaning: "Nicht in der Historie vorhanden und wird niemals automatisch ergänzt.",
      },
    ],
    statusesTitle: "Die 6 Pipeline-Status",
    statuses: [
      { name: "Gespeichert", desc: "Neu erfasst zur Prüfung der Anforderungen." },
      { name: "Beworben", desc: "Bewerbung mit Lebenslauf eingereicht." },
      { name: "Im Gespräch", desc: "Aktive Interviewphase." },
      { name: "Fortgeschritten", desc: "Endrunde oder Angebotsprüfung." },
      { name: "Abgelehnt", desc: "Absage oder geschlossene Stelle." },
      { name: "Archiviert", desc: "Pausiert; gibt im Free-Tarif einen Platz ohne Datenverlust frei." },
    ],
    freePlanNote:
      "Aktives Free-Limit: bis zu 3 nicht archivierte Stellen mit eigener Lebenslauf-Auswahl. Frühere Auswahlen darüber hinaus bleiben vollständig erhalten; archiviere ältere Stellen oder wechsle zu Pro.",
  },
  faq: {
    title: "Häufige Fragen (FAQ)",
    subtitle: "Klare Antworten zu Datenschutz, Free/Pro-Limits und Datenbesitz.",
    items: [
      {
        q: "Was bedeutet das aktive Free-Limit von 3 bei mehr vorhandenen Kuratierungen?",
        a: "Im Free-Tarif sind bis zu 3 nicht archivierte Stellen mit eigener Lebenslauf-Auswahl aktiv. Ältere Einträge bleiben komplett erhalten; archiviere einfach ältere Stellen oder upgrade auf Pro.",
      },
      {
        q: "Fügt GoalRecall fehlende Skills automatisch in den Lebenslauf ein?",
        a: "Nein. Fehlende Anforderungen dienen nur als ehrliche Lückenanalyse vor dem Bewerben.",
      },
      {
        q: "Werden Q&A-Einträge gelöscht, wenn ich eine Stelle archiviere oder lösche?",
        a: "Nein. Die Q&A-Datenbank liegt unabhängig in einer globalen Sammlung.",
      },
      {
        q: "Erzeugt die Q&A-Datenbank KI-Antworten?",
        a: "Nein. Du schreibst alle Antworten selbst; die Dublettensuche arbeitet deterministisch.",
      },
      {
        q: "Können private Erfolge versehentlich öffentlich erscheinen?",
        a: "Nein. Nur explizit als öffentlich markierte Einträge erscheinen unter /u/name.",
      },
      {
        q: "Wie sichere ich alle Daten lokal?",
        a: "In den Einstellungen über JSON exportieren – inklusive Stationen, Erfolgen, Zertifikaten, Zielen, Stellen und Q&A.",
      },
    ],
  },
  footerReady: {
    title: "Bereit für deinen nächsten Erfolg?",
    subtitle: "Halte Wirkung in 40 Sekunden fest und nutze sie für Lebenslauf, Stellen und Interviews.",
    btn: "Neuer Erfolg (⌘K)",
  },
};
