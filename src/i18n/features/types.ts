export type FeatureCategoryId =
  | "all"
  | "capture"
  | "ai"
  | "cv"
  | "offers"
  | "public"
  | "cloud";

export interface FeatureItem {
  id: string;
  category: Exclude<FeatureCategoryId, "all">;
  title: string;
  tag: string;
  short: string;
  description: string;
  metric: string;
  techHighlights: string[];
}

export interface FeaturesComparisonRow {
  feature: string;
  goalRecall: string;
  notion: string;
  docs: string;
  linkedin: string;
}

export interface FeaturesViewLocale {
  backToLogbook: string;
  activeSessionLabel: string;
  heroSubtitleAuth: string;
  highlights: {
    noLockIn: string;
    googleXyz: string;
    honestOffers: string;
    qaBank: string;
  };
  simulators: {
    kicker: string;
    heading: string;
    tabXyz: string;
    tabStar: string;
    tabCv: string;
    tabMatch: string;
    tabCloud: string;
    xyzLabel: string;
    xyzDesc: string;
    xyzTag: string;
    xyzXLabel: string;
    xyzYLabel: string;
    xyzZLabel: string;
    xyzOutputTitle: string;
    xyzPrefix: string;
    xyzMeasuredBy: string;
    xyzByDoing: string;
    copyBtn: string;
    copiedBtn: string;
    starLabel: string;
    starDesc: string;
    starS: string;
    starT: string;
    starA: string;
    starR: string;
    starSDesc: string;
    starTDesc: string;
    starADesc: string;
    starRDesc: string;
    cvLabel: string;
    cvDesc: string;
    cvInputLabel: string;
    cvOutputLabel: string;
    cvExtractedSummary: string;
    cvReprocessBtn: string;
    cvExtractBtn: string;
    matchLabel: string;
    matchDesc: string;
    matchSummary: string;
    matchInHistoryTitle: string;
    matchInHistoryItems: string[];
    matchAdjacentTitle: string;
    matchAdjacentItems: string[];
    matchMissingTitle: string;
    matchMissingItems: string[];
    matchQaPreviewTitle: string;
    matchQaQuestion: string;
    matchQaAnswer: string;
    cloudLabel: string;
    cloudDesc: string;
    cloudStatus: string;
  };
  catalogSubtitle: string;
  techHighlightsLabel: string;
  categories: { id: FeatureCategoryId; label: string }[];
  features: FeatureItem[];
  comparison: {
    kicker: string;
    notionCol: string;
    rows: FeaturesComparisonRow[];
  };
  footer: {
    readyTitle: string;
    readySubtitle: string;
    startNow: string;
    docsBtn: string;
    authCta: string;
  };
}
