import type { OfferParallelHandlingConfig } from "./offer";
import type { CvExportDocument } from "../features/cv-export/types";

export type SignalCategory =
  | "competencia"
  | "dominio"
  | "entorno"
  | "habilitacion";

export type SignalWeight = "direct" | "preferred";

export interface Signal {
  id: string;
  label: string;
  category: SignalCategory;
  weight: SignalWeight;
}

export type HighlightMatchLevel = "direct" | "adjacent" | "dimmed";

export interface HighlightSpan {
  experienceId?: string;
  logId?: string;
  start: number;
  end: number;
  matchLevel: HighlightMatchLevel;
  signalId: string;
}

export interface OfferDraftOverrides {
  summary?: string;
  experienceRoles?: Record<string, string>;
  experienceSummaries?: Record<string, string>;
  bullets?: Record<string, string>;
  skills?: string[];
}

export interface OfferDraftVisibility {
  hiddenExperienceIds: string[];
  hiddenBulletIds: string[];
  includeCertifications: boolean;
  includeEducation: boolean;
  includeLanguages: boolean;
  showHighlights: boolean;
}

export interface OfferDraft {
  baseVaultRef: {
    userId?: string;
    offerId: string;
  };
  overrides: OfferDraftOverrides;
  visibility: OfferDraftVisibility;
  exportName: string;
  language: "ES" | "EN";
  parallelResolution?: OfferParallelHandlingConfig;
}

export interface SignalIntersectionSummary {
  signals: Signal[];
  covered: Array<{ signal: Signal; matchedText: string[] }>;
  adjacent: Array<{ signal: Signal; transferableText: string[]; reason: string }>;
  gaps: Array<{ signal: Signal; reason: string }>;
  spansByBlock: Record<string, HighlightSpan[]>;
  experienceMatchLevel: Record<string, HighlightMatchLevel>;
  counts: {
    covered: number;
    adjacent: number;
    gaps: number;
    total: number;
  };
}

export interface CanonicalOfferCvSnapshot {
  offerId: string;
  exportName: string;
  language: "ES" | "EN";
  showHighlights: boolean;
  intersection: SignalIntersectionSummary;
  document: CvExportDocument;
}
