import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../../firebase";
import {
  OfferModality,
  OfferParserQuota,
  OfferRequirementItem,
  OfferSalaryExpectation,
  ParsedJobOffer,
  ParsedOfferSalaryPeriod,
  ParsedOfferWorkMode,
  ParseJobOfferResponse,
} from "../../../types/offer";
import { normalizeRequirementKey } from "./offerParser";

export const DEFAULT_MONTHLY_OFFER_PARSE_LIMIT = 15;
export const OFFER_TEXT_MAX_CHARS = 10_000;
export const OFFER_TEXT_MIN_CHARS = 80;

function getCurrentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function resolveParseEndpoint(): string {
  const customBase =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_FUNCTIONS_URL as string | undefined)
      : undefined;
  if (customBase && customBase.trim()) {
    return `${customBase.trim().replace(/\/+$/, "")}/parseJobOffer`;
  }
  return "/api/offers/parse";
}

/**
 * Fetches the user's current monthly processing quota from Firestore (read-only).
 * Never exposes internal token counters to the UI.
 */
export async function fetchCurrentOfferQuota(): Promise<OfferParserQuota> {
  const fallback: OfferParserQuota = {
    used: 0,
    limit: DEFAULT_MONTHLY_OFFER_PARSE_LIMIT,
    remaining: DEFAULT_MONTHLY_OFFER_PARSE_LIMIT,
  };

  const uid = auth?.currentUser?.uid;
  if (!uid || !db) return fallback;

  try {
    const period = getCurrentPeriodKey();
    const snap = await getDoc(doc(db, "users", uid, "usage", period));
    if (!snap.exists()) return fallback;
    const data = snap.data();
    const used =
      typeof data?.offerParsesUsed === "number" && data.offerParsesUsed >= 0
        ? Math.trunc(data.offerParsesUsed)
        : 0;
    const limit =
      typeof data?.offerParsesLimit === "number" && data.offerParsesLimit > 0
        ? Math.trunc(data.offerParsesLimit)
        : DEFAULT_MONTHLY_OFFER_PARSE_LIMIT;

    return {
      used,
      limit,
      remaining: Math.max(0, limit - used),
    };
  } catch {
    return fallback;
  }
}

export class OfferAiParseError extends Error {
  code?: string;
  quota?: OfferParserQuota;

  constructor(message: string, code?: string, quota?: OfferParserQuota) {
    super(message);
    this.name = "OfferAiParseError";
    this.code = code;
    this.quota = quota;
  }
}

export async function parseJobOfferWithAi(params: {
  rawText: string;
  capturedAt?: string;
}): Promise<ParseJobOfferResponse> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new OfferAiParseError(
      "Debes iniciar sesión para analizar ofertas con IA.",
      "UNAUTHENTICATED"
    );
  }

  const idToken = await currentUser.getIdToken();
  const endpoint = resolveParseEndpoint();

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      rawText: params.rawText,
      capturedAt: params.capturedAt || new Date().toISOString().slice(0, 10),
    }),
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? ((await response.json()) as Record<string, unknown>)
    : {};

  if (!response.ok) {
    const errorMessage =
      typeof data.error === "string"
        ? data.error
        : "No se pudo analizar la oferta. Puedes completar los campos manualmente.";
    const code = typeof data.code === "string" ? data.code : undefined;
    const quota =
      data.quota && typeof data.quota === "object"
        ? (data.quota as OfferParserQuota)
        : undefined;
    throw new OfferAiParseError(errorMessage, code, quota);
  }

  return data as unknown as ParseJobOfferResponse;
}

export function mapWorkModeToOfferModality(
  workMode: ParsedOfferWorkMode
): "" | OfferModality {
  switch (workMode) {
    case "remote":
      return "100% Remoto";
    case "hybrid":
      return "Híbrido";
    case "onsite":
      return "Presencial";
    default:
      return "";
  }
}

function mapSalaryPeriod(
  period: ParsedOfferSalaryPeriod | null
): OfferSalaryExpectation["period"] {
  switch (period) {
    case "year":
      return "anual";
    case "hour":
      return "hora";
    default:
      return "mensual";
  }
}

export function mapParsedSalaryToExpectation(
  salary: ParsedJobOffer["salary"]
): OfferSalaryExpectation | undefined {
  if (salary.min == null && salary.max == null) return undefined;
  return {
    min: salary.min ?? undefined,
    max: salary.max ?? undefined,
    currency: salary.currency || "USD",
    period: mapSalaryPeriod(salary.period),
  };
}

export function formatParsedSalaryLabel(salary: ParsedJobOffer["salary"]): string {
  if (salary.raw) return salary.raw;
  if (salary.min == null && salary.max == null) return "";
  const currency = salary.currency ? `${salary.currency} ` : "";
  const range =
    salary.min != null && salary.max != null
      ? `${salary.min} - ${salary.max}`
      : String(salary.min ?? salary.max ?? "");
  const period = salary.period ? ` / ${salary.period}` : "";
  return `${currency}${range}${period}`.trim();
}

export function buildRequirementsFromParsedOffer(
  offer: ParsedJobOffer
): OfferRequirementItem[] {
  const items: OfferRequirementItem[] = [];
  const seen = new Set<string>();

  const pushItem = (
    label: string,
    priority: OfferRequirementItem["priority"],
    category: OfferRequirementItem["category"]
  ) => {
    const clean = label.trim();
    if (!clean) return;
    const key = normalizeRequirementKey(clean);
    if (!key || seen.has(key)) return;
    seen.add(key);
    items.push({
      id: `req-${items.length + 1}-${key.replace(/\s+/g, "-").slice(0, 12)}`,
      label: clean,
      normalizedKey: key,
      priority,
      category,
      source: "auto",
    });
  };

  for (const tech of offer.stack.core) {
    pushItem(tech, "must_have", "stack");
  }
  for (const tech of offer.stack.aiTools) {
    pushItem(tech, "must_have", "tooling");
  }
  for (const tech of offer.stack.niceToHave) {
    pushItem(tech, "nice_to_have", "stack");
  }

  return items;
}
