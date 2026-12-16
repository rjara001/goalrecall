import { Schema, Type } from "@google/genai";

export const OFFER_SCHEMA_VERSION = "2026-12-11.v2";
export const OFFER_PARSE_AND_MATCH_SCHEMA_VERSION = "2026-12-14.parse_and_match.v2";
export const OFFER_MATCH_SCHEMA_VERSION = "2026-12-14.match.v2";
export const OFFER_CV_VALIDATE_SCHEMA_VERSION = "2026-12-16.cv_validate.v2";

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

export interface OfferRequirementInput {
  id: string;
  label: string;
  normalizedKey?: string;
  priority: "must_have" | "nice_to_have";
  category?: string;
  source?: "auto" | "manual";
}

export interface OfferEvidenceRef {
  kind: "experience" | "log" | "skill" | "cv" | "certification";
  id?: string;
  label: string;
}

export interface OfferAlignmentMatch {
  requirementId: string;
  requirementLabel: string;
  priority: "must_have" | "nice_to_have";
  matchedVia: OfferEvidenceRef[];
  explanation: string;
}

export interface OfferAlignmentPartial {
  requirementId: string;
  requirementLabel: string;
  priority: "must_have" | "nice_to_have";
  transferableVia: OfferEvidenceRef[];
  reason: string;
  residualGap: string;
}

export interface OfferAlignmentGap {
  requirementId: string;
  requirementLabel: string;
  priority: "must_have" | "nice_to_have";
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

export const OFFER_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    publishedAt: { type: Type.STRING, nullable: true },
    company: { type: Type.STRING, nullable: true },
    role: { type: Type.STRING },
    seniority: {
      type: Type.STRING,
      enum: ["junior", "mid", "senior", "lead", "staff", "unknown"],
    },
    workMode: {
      type: Type.STRING,
      enum: ["remote", "hybrid", "onsite", "flexible", "unknown"],
    },
    locations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    salary: {
      type: Type.OBJECT,
      properties: {
        min: { type: Type.NUMBER, nullable: true },
        max: { type: Type.NUMBER, nullable: true },
        currency: { type: Type.STRING, nullable: true },
        period: {
          type: Type.STRING,
          enum: ["year", "month", "day", "hour"],
          nullable: true,
        },
        raw: { type: Type.STRING, nullable: true },
      },
      required: ["min", "max", "currency", "period", "raw"],
    },
    stack: {
      type: Type.OBJECT,
      properties: {
        core: { type: Type.ARRAY, items: { type: Type.STRING } },
        niceToHave: { type: Type.ARRAY, items: { type: Type.STRING } },
        aiTools: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["core", "niceToHave", "aiTools"],
    },
    benefits: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    redFlags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "publishedAt",
    "company",
    "role",
    "seniority",
    "workMode",
    "locations",
    "salary",
    "stack",
    "benefits",
    "highlights",
    "redFlags",
  ],
};

export const OFFER_ALIGNMENT_EVIDENCE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    kind: {
      type: Type.STRING,
      enum: ["experience", "log", "skill", "cv", "certification"],
    },
    id: { type: Type.STRING, nullable: true },
    label: { type: Type.STRING },
  },
  required: ["kind", "label"],
};

export const OFFER_ALIGNMENT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    matched: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirementId: { type: Type.STRING, nullable: true },
          requirementLabel: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["must_have", "nice_to_have"] },
          matchedVia: { type: Type.ARRAY, items: OFFER_ALIGNMENT_EVIDENCE_SCHEMA },
          explanation: { type: Type.STRING },
        },
        required: ["requirementLabel", "priority", "matchedVia", "explanation"],
      },
    },
    partial: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirementId: { type: Type.STRING, nullable: true },
          requirementLabel: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["must_have", "nice_to_have"] },
          transferableVia: { type: Type.ARRAY, items: OFFER_ALIGNMENT_EVIDENCE_SCHEMA },
          reason: { type: Type.STRING },
          residualGap: { type: Type.STRING },
        },
        required: ["requirementLabel", "priority", "transferableVia", "reason", "residualGap"],
      },
    },
    gap: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirementId: { type: Type.STRING, nullable: true },
          requirementLabel: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["must_have", "nice_to_have"] },
          reason: { type: Type.STRING },
        },
        required: ["requirementLabel", "priority", "reason"],
      },
    },
  },
  required: ["matched", "partial", "gap"],
};

export const OFFER_MATCH_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    alignment: OFFER_ALIGNMENT_RESPONSE_SCHEMA,
    tailoredSummary: { type: Type.STRING, nullable: true },
  },
  required: ["alignment", "tailoredSummary"],
};

export const OFFER_PARSE_AND_MATCH_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    offer: OFFER_RESPONSE_SCHEMA,
    alignment: OFFER_ALIGNMENT_RESPONSE_SCHEMA,
    tailoredSummary: { type: Type.STRING, nullable: true },
  },
  required: ["offer", "alignment", "tailoredSummary"],
};

const VALID_SENIORITY = new Set<ParsedOfferSeniority>([
  "junior",
  "mid",
  "senior",
  "lead",
  "staff",
  "unknown",
]);

const VALID_WORK_MODE = new Set<ParsedOfferWorkMode>([
  "remote",
  "hybrid",
  "onsite",
  "flexible",
  "unknown",
]);

const VALID_SALARY_PERIOD = new Set<ParsedOfferSalaryPeriod>([
  "year",
  "month",
  "day",
  "hour",
]);

function cleanStringArray(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

function cleanOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function cleanIsoDate(value: unknown): string | null {
  const s = cleanOptionalString(value);
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

function cleanNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Normalizes and enforces strict bounds on the LLM JSON output.
 */
export function normalizeParsedOffer(raw: unknown): ParsedJobOffer {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawSalary = (
    obj.salary && typeof obj.salary === "object" ? obj.salary : {}
  ) as Record<string, unknown>;
  const rawStack = (
    obj.stack && typeof obj.stack === "object" ? obj.stack : {}
  ) as Record<string, unknown>;

  const seniority = VALID_SENIORITY.has(obj.seniority as ParsedOfferSeniority)
    ? (obj.seniority as ParsedOfferSeniority)
    : "unknown";

  const workMode = VALID_WORK_MODE.has(obj.workMode as ParsedOfferWorkMode)
    ? (obj.workMode as ParsedOfferWorkMode)
    : "unknown";

  const period = VALID_SALARY_PERIOD.has(rawSalary.period as ParsedOfferSalaryPeriod)
    ? (rawSalary.period as ParsedOfferSalaryPeriod)
    : null;

  return {
    publishedAt: cleanIsoDate(obj.publishedAt),
    company: cleanOptionalString(obj.company),
    role: cleanOptionalString(obj.role) || "Rol sin especificar",
    seniority,
    workMode,
    locations: cleanStringArray(obj.locations, 6),
    salary: {
      min: cleanNumber(rawSalary.min),
      max: cleanNumber(rawSalary.max),
      currency: cleanOptionalString(rawSalary.currency),
      period,
      raw: cleanOptionalString(rawSalary.raw),
    },
    stack: {
      core: cleanStringArray(rawStack.core, 20),
      niceToHave: cleanStringArray(rawStack.niceToHave, 15),
      aiTools: cleanStringArray(rawStack.aiTools, 12),
    },
    benefits: cleanStringArray(obj.benefits, 8),
    highlights: cleanStringArray(obj.highlights, 5),
    redFlags: cleanStringArray(obj.redFlags, 4),
  };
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

export interface CvValidationExperienceInput {
  company: string;
  role: string;
  period: string;
  location?: string;
  parallelRoleLabel?: string;
  summary?: string;
  bullets: string[];
  technologies?: string[];
}

export interface CvValidationSkillGroupInput {
  category: string;
  items: string[];
}

export interface CvValidationSnapshotInput {
  language: "es" | "en";
  headline?: string;
  summary?: string;
  location?: string;
  experiences: CvValidationExperienceInput[];
  skills: string[];
  skillGroups?: CvValidationSkillGroupInput[];
  certifications: string[];
  education: string[];
  languages: string[];
}

const CV_FORMAT_OBSERVATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      enum: [
        "formatting",
        "truncation",
        "duplication",
        "chronology",
        "language_mix",
        "role_clarity",
        "ats_conciseness",
      ],
    },
    severity: { type: Type.STRING, enum: ["critical", "warning", "info"] },
    location: { type: Type.STRING },
    issue: { type: Type.STRING },
    suggestion: { type: Type.STRING },
  },
  required: ["category", "severity", "location", "issue", "suggestion"],
};

const CV_ALIGNMENT_OBSERVATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    severity: { type: Type.STRING, enum: ["critical", "warning", "info"] },
    requirementOrAspect: { type: Type.STRING },
    evidenceInCv: { type: Type.STRING, nullable: true },
    observation: { type: Type.STRING },
    action: { type: Type.STRING },
  },
  required: ["severity", "requirementOrAspect", "evidenceInCv", "observation", "action"],
};

export const OFFER_CV_VALIDATE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    formatAndStyle: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        observations: {
          type: Type.ARRAY,
          items: CV_FORMAT_OBSERVATION_SCHEMA,
        },
      },
      required: ["summary", "observations"],
    },
    offerAlignment: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        strengths: {
          type: Type.ARRAY,
          items: CV_ALIGNMENT_OBSERVATION_SCHEMA,
        },
        narrativeGaps: {
          type: Type.ARRAY,
          items: CV_ALIGNMENT_OBSERVATION_SCHEMA,
        },
        experienceGaps: {
          type: Type.ARRAY,
          items: CV_ALIGNMENT_OBSERVATION_SCHEMA,
        },
        hardFilters: {
          type: Type.ARRAY,
          items: CV_ALIGNMENT_OBSERVATION_SCHEMA,
        },
      },
      required: [
        "summary",
        "strengths",
        "narrativeGaps",
        "experienceGaps",
        "hardFilters",
      ],
    },
  },
  required: ["formatAndStyle", "offerAlignment"],
};
