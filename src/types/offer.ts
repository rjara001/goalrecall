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

export type ParsedOfferSeniority =
  | "junior"
  | "mid"
  | "senior"
  | "lead"
  | "staff"
  | "unknown";

export type ParsedOfferWorkMode =
  | "remote"
  | "hybrid"
  | "onsite"
  | "flexible"
  | "unknown";

export type ParsedOfferSalaryPeriod = "year" | "month" | "day" | "hour";

export interface ParsedJobOfferSalary {
  min: number | null;
  max: number | null;
  currency: string | null;
  period: ParsedOfferSalaryPeriod | null;
  raw: string | null;
}

export interface ParsedJobOfferStack {
  core: string[];
  niceToHave: string[];
  aiTools: string[];
}

export interface ParsedJobOffer {
  publishedAt: string | null;
  company: string | null;
  role: string;
  seniority: ParsedOfferSeniority;
  workMode: ParsedOfferWorkMode;
  locations: string[];
  salary: ParsedJobOfferSalary;
  stack: ParsedJobOfferStack;
  benefits: string[];
  highlights: string[];
  redFlags: string[];
}

export type OfferQuotaExceededBy = "requests" | "tokens" | "both";

export interface OfferParserQuota {
  used: number;
  limit: number;
  remaining: number;
  tokensUsed?: number;
  tokenCap?: number;
  tokensRemaining?: number;
  exceededBy?: OfferQuotaExceededBy;
}

export type OfferAiOperation = "parse_and_match" | "parse" | "match" | "validate_cv";

export interface OfferAiUsage {
  lastOperation: OfferAiOperation;
  model: string;
  cached: boolean;
  lastPromptTokens: number;
  lastOutputTokens: number;
  lastTotalTokens: number;
  cumulativeTokens: number;
  updatedAt: string;
}

export interface OfferTokenUsage {
  model: string;
  cached: boolean;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface VaultMatchExperienceItem {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate?: string;
  isCurrent?: boolean;
  summary?: string;
}

export interface VaultMatchLogItem {
  id: string;
  experienceId?: string;
  title: string;
  impact: string;
  tags: string[];
  category: string;
}

export interface VaultMatchCertificationItem {
  id: string;
  name: string;
  issuer: string;
  date?: string;
}

export interface VaultMatchSummary {
  skills: string[];
  experiences: VaultMatchExperienceItem[];
  logs: VaultMatchLogItem[];
  certifications: VaultMatchCertificationItem[];
  cvSummary?: string;
  languages?: string[];
}

export interface ParseJobOfferResponse {
  offer: ParsedJobOffer;
  alignment?: OfferHonestAlignment;
  tailoredSummary?: string;
  quota: OfferParserQuota;
  cached: boolean;
  usage: OfferTokenUsage;
}

export interface MatchJobOfferResponse {
  alignment: OfferHonestAlignment;
  tailoredSummary?: string;
  quota: OfferParserQuota;
  cached: boolean;
  usage: OfferTokenUsage;
}

export type CvValidationSeverity = "critical" | "warning" | "info";

export type CvFormatObservationCategory =
  | "formatting"
  | "truncation"
  | "duplication"
  | "chronology"
  | "language_mix"
  | "role_clarity"
  | "ats_conciseness";

export interface CvFormatObservation {
  id: string;
  category: CvFormatObservationCategory;
  severity: CvValidationSeverity;
  location: string;
  issue: string;
  suggestion: string;
}

export type CvAlignmentGapType =
  | "strength"
  | "narrative_gap"
  | "experience_gap"
  | "hard_filter";

export interface CvAlignmentObservation {
  id: string;
  kind: CvAlignmentGapType;
  severity: CvValidationSeverity;
  requirementOrAspect: string;
  evidenceInCv: string | null;
  observation: string;
  action: string;
}

export interface OfferCvValidationResult {
  evaluatedAt: number;
  cvLanguage: string;
  snapshotHash?: string;
  formatAndStyle: {
    summary: string;
    observations: CvFormatObservation[];
  };
  offerAlignment: {
    summary: string;
    strengths: CvAlignmentObservation[];
    narrativeGaps: CvAlignmentObservation[];
    experienceGaps: CvAlignmentObservation[];
    hardFilters: CvAlignmentObservation[];
  };
}

export interface ValidateCvAgainstOfferResponse {
  validation: OfferCvValidationResult;
  quota: OfferParserQuota;
  cached: boolean;
  usage: OfferTokenUsage;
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
  publishedAt?: string;
  seniority?: ParsedOfferSeniority;
  salaryRaw?: string;
  stack?: ParsedJobOfferStack;
  benefits?: string[];
  highlights?: string[];
  redFlags?: string[];
  status: JobOfferStatus;

  // Curaduría honesta y selección enfocada sin mutar la bóveda
  requirements?: OfferRequirementItem[];
  honestAlignment?: OfferHonestAlignment;
  tailoredSummary?: string;
  tailoredSelection?: OfferTailoredSelection;
  cvValidation?: OfferCvValidationResult;
  aiUsage?: OfferAiUsage;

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
