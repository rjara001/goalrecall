export type JobOfferStatus =
  | "saved"        // Guardada (estado inicial al registrar)
  | "applied"      // Enviada (postulación enviada)
  | "interviewing" // En entrevistas
  | "advanced"     // Avanzada (etapa avanzada / finalista / oferta)
  | "rejected"     // Rechazada (nos descartaron)
  | "archived"     // Archivada
  | "offered"      // Legado -> normalizado a "advanced"
  | "accepted";    // Legado -> normalizado a "advanced"

export type OfferModality = "100% Remoto" | "Híbrido" | "Presencial";

export type OfferContractType =
  | "B2B / Contractor"
  | "Dependencia Directa"
  | "Freelance"
  | "Indefinido";

export type OfferSourceType = "pasted_text" | "url" | "mixed" | "manual";

export type OfferRequirementPriority = "must_have" | "nice_to_have";

export type OfferRequirementCategory =
  | "stack"
  | "architecture"
  | "domain"
  | "leadership"
  | "tooling"
  | "certification"
  | "language"
  | "general";

export interface OfferRequirementItem {
  id: string;
  label: string;
  normalizedKey: string;
  priority: OfferRequirementPriority;
  category: OfferRequirementCategory;
  source: "auto" | "manual";
}

export type OfferAlignmentBucket = "matched" | "partial" | "gap";

export type OfferEvidenceSource =
  | "experience"
  | "log"
  | "skill"
  | "cv"
  | "certification";

export interface OfferEvidenceRef {
  kind: OfferEvidenceSource;
  id?: string;
  label: string;
}

export interface OfferAlignmentMatch {
  requirementId: string;
  requirementLabel: string;
  priority: OfferRequirementPriority;
  matchedVia: OfferEvidenceRef[];
  explanation: string;
}

export interface OfferAlignmentPartial {
  requirementId: string;
  requirementLabel: string;
  priority: OfferRequirementPriority;
  transferableVia: OfferEvidenceRef[];
  reason: string;
  residualGap: string;
}

export interface OfferAlignmentGap {
  requirementId: string;
  requirementLabel: string;
  priority: OfferRequirementPriority;
  reason: string;
}

export interface OfferHonestAlignment {
  evaluatedAt: number;
  matched: OfferAlignmentMatch[];
  partial: OfferAlignmentPartial[];
  gap: OfferAlignmentGap[];
  counts: {
    matched: number;
    partial: number;
    gap: number;
    total: number;
  };
}

export type ParallelHandlingStrategy =
  | "prioritize_one"
  | "explicit_parallel"
  | "manual";

export interface OfferParallelConflictResolution {
  conflictId: string;
  periodLabel: string;
  mode: ParallelHandlingStrategy;
  primaryOrganizationKey?: string;
  parallelOrganizationKeys: string[];
  excludedOrganizationKeys?: string[];
  resolvedAt: number;
}

export interface OfferParallelHandlingConfig {
  strategy?: ParallelHandlingStrategy;
  resolutionsByConflict?: Record<string, OfferParallelConflictResolution>;
  parallelExperienceIds?: string[];
  parallelOrganizationKeys?: string[];
}

export interface OfferTailoredSelection {
  headline?: string;
  targetSummary?: string;
  selectedExperienceIds: string[];
  selectedLogIds: string[];
  selectedAchievementIds?: string[];
  parallelHandlingMode?: OfferParallelHandlingConfig;
  experienceOrder?: string[];
  logOrderByExperience?: Record<string, string[]>;
  highlightedSkillNames: string[];
  selectedCertificationIds?: string[];
  updatedAt: number;
}

export interface OfferSalaryExpectation {
  min?: number;
  max?: number;
  currency: string;
  period: "mensual" | "anual" | "hora";
}

export interface OfferParsedDraft {
  sourceType: OfferSourceType;
  rawInput: string;
  description: string;
  url?: string;
  company?: string;
  role?: string;
  location?: string;
  modality?: OfferModality;
  contractType?: OfferContractType;
  salaryExpectation?: OfferSalaryExpectation;
  summary?: string;
  requirements: OfferRequirementItem[];
  detectedFields: string[];
  hasAnyContent: boolean;
}

export type OfferPlanTier = "free" | "pro";

export interface OfferEntitlementSummary {
  plan: OfferPlanTier;
  canCreateOffer: boolean;
  canReadGaps: boolean;
  canEditRequirements: boolean;
  canExportBaseCv: boolean;
  canUseAdvancedTemplates: boolean;
  canUseDocxExport: boolean;
  focusedExportsLimit: number | null; // null = unlimited (pro)
  isGracefulDowngrade: boolean;
  downgradeNotice?: string;
}

export interface JobOffer {
  id: string;
  userId?: string;
  schemaVersion?: number;
  sourceType?: OfferSourceType;
  rawInput?: string;

  // Todos los metadatos son opcionales: nunca se inventan si no se infieren
  company?: string;
  role?: string;
  description: string;
  summary?: string;
  url?: string;
  location?: string;
  modality?: OfferModality;
  contractType?: OfferContractType;
  salaryExpectation?: OfferSalaryExpectation;
  extraConditions?: string;
  status: JobOfferStatus;

  // Curaduría honesta y selección enfocada sin mutar la bóveda
  requirements?: OfferRequirementItem[];
  honestAlignment?: OfferHonestAlignment;
  tailoredSelection?: OfferTailoredSelection;

  // Compatibilidad con documentos v1 previos en Firestore
  atsAnalysis?: {
    score: number;
    matchedKeywords: string[];
    missingKeywords: string[];
    recommendations: string[];
    keyRequirements: string[];
  };

  tailoredCv?: {
    headline: string;
    targetSummary: string;
    selectedLogIds: string[];
    selectedExperienceIds: string[];
    highlightedSkills: string[];
  };

  interviewPrep?: {
    cheatSheet: string[];
    frequentQuestions: {
      question: string;
      focus: string;
      recommendedLogId?: string;
      suggestedStrategy: string;
    }[];
  };

  appliedDate?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export type OfferRecord = JobOffer;
