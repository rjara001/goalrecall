import { Schema, Type } from "@google/genai";

export const OFFER_SCHEMA_VERSION = "2026-12-11.v2";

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

export interface OfferParserQuota {
  used: number;
  limit: number;
  remaining: number;
}

export interface ParseJobOfferResponse {
  offer: ParsedJobOffer;
  quota: OfferParserQuota;
  cached: boolean;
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
