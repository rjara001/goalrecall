export type DocStageId = "start" | "grow" | "apply" | "share";

export type DocChapterId =
  | "overview"
  | "base-profile"
  | "ai-assistant"
  | "career-portfolio"
  | "revisions-trash"
  | "offers-match"
  | "cv-export"
  | "qa-bank"
  | "privacy-backup-faq";

export type DocCtaAction =
  | "quick_log"
  | "cv_upload"
  | "timeline"
  | "offers"
  | "qa_bank"
  | "cv_export"
  | "public_deck";

export interface DocStep {
  title: string;
  desc: string;
}

export interface DocChapterContent {
  id: DocChapterId;
  stage: DocStageId;
  number: string;
  title: string;
  subtitle: string;
  summary: string;
  whatItSolvesTitle: string;
  whatItSolves: string;
  howToTitle: string;
  steps: DocStep[];
  keyRulesTitle: string;
  keyRules: string[];
  keywords: string[];
  ctaLabel?: string;
  ctaAction?: DocCtaAction;
}

export interface DocsViewLocale {
  badge: string;
  heroGuideDirect: string;
  heroTitlePrefix: string;
  heroTitleHighlight: string;
  heroTitleSuffix: string;
  heroDescription: string;
  navTitle: string;
  searchPlaceholder: string;
  searchEmptyTitle: string;
  searchEmptyDesc: string;
  clearSearchBtn: string;
  searchResultsLabel: (count: number) => string;
  searchChapterTag: string;
  searchFaqTag: string;
  demoDeckBtn: string;
  shortcutBtn: string;
  accessAccount: string;
  signInForToolLabel: string;
  stageLabels: Record<DocStageId, string>;
  chapters: DocChapterContent[];
  overviewMap: {
    title: string;
    pillars: { title: string; desc: string }[];
  };
  aiExample: {
    title: string;
    copyBtn: string;
    copiedBtn: string;
    beforeLabel: string;
    beforeText: string;
    afterLabel: string;
    afterText: string;
    xyzTitle: string;
    xyzFormula: string;
    starTitle: string;
    starItems: { letter: string; label: string; desc: string }[];
  };
  offersMatrix: {
    title: string;
    subtitle: string;
    metrics: { label: string; meaning: string }[];
    statusesTitle: string;
    statuses: { name: string; desc: string }[];
    freePlanNote: string;
  };
  faq: {
    title: string;
    subtitle: string;
    items: { q: string; a: string }[];
  };
  footerReady: {
    title: string;
    subtitle: string;
    btn: string;
  };
  download: {
    buttonLabel: string;
    menuHeading: string;
    markdownLabel: string;
    markdownDesc: string;
    pdfLabel: string;
    pdfDesc: string;
    downloadedNotice: (format: "MD" | "PDF") => string;
    tocHeading: string;
    generatedLabel: string;
  };
}
