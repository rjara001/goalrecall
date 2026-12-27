import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../../firebase";
import {
  JobOffer,
  MatchJobOfferResponse,
  OfferAiOperation,
  OfferAiUsage,
  OfferModality,
  OfferParserQuota,
  OfferQuotaExceededBy,
  OfferRequirementItem,
  OfferSalaryExpectation,
  OfferTokenUsage,
  ParsedJobOffer,
  ParsedOfferSalaryPeriod,
  ParsedOfferWorkMode,
  ParseJobOfferResponse,
  ValidateCvAgainstOfferResponse,
  VaultMatchSummary,
} from "../../../types/offer";
import type { CvExportDocument } from "../../cv-export/types";
import { normalizeBulletText } from "../../../utils/bulletToLogMapper";
import { sanitizeSkillList } from "../../../utils/skillNormalizer";
import { collectAllCertifications } from "../../cv-export/services/cvExportBuilder";
import { VaultContext } from "./honestAlignmentEngine";
import { normalizeRequirementKey } from "./offerParser";
import {
  getDefaultPlanId,
  getPlanQuotas,
  resolveEffectivePlan,
} from "../../../utils/plans";

export const OFFER_TEXT_MAX_CHARS = 10_000;
export const OFFER_TEXT_MIN_CHARS = 80;
export const DEFAULT_MONTHLY_OFFER_PARSE_LIMIT =
  getPlanQuotas(getDefaultPlanId()).monthlyUses ?? 0;
export const DEFAULT_MONTHLY_TOKEN_CAP =
  getPlanQuotas(getDefaultPlanId()).technicalTokenCap ?? 0;

export function createDefaultOfferQuota(planId?: string | null): OfferParserQuota {
  const quotas = getPlanQuotas(planId || getDefaultPlanId());
  const limit = quotas.monthlyUses ?? 0;
  const tokenCap = quotas.technicalTokenCap ?? 0;
  return {
    used: 0,
    limit,
    remaining: limit,
    tokensUsed: 0,
    tokenCap,
    tokensRemaining: tokenCap,
  };
}

export function resolveQuotaExceededBy(
  quota?: OfferParserQuota
): OfferQuotaExceededBy | undefined {
  if (!quota) return undefined;
  if (quota.exceededBy) return quota.exceededBy;

  const requestsExceeded = quota.remaining <= 0 || quota.used >= quota.limit;
  const hasTokens =
    typeof quota.tokensUsed === "number" && typeof quota.tokenCap === "number";
  const tokensExceeded =
    (typeof quota.tokensRemaining === "number" && quota.tokensRemaining <= 0) ||
    (hasTokens && (quota.tokensUsed as number) >= (quota.tokenCap as number));

  if (requestsExceeded && tokensExceeded) return "both";
  if (requestsExceeded) return "requests";
  if (tokensExceeded) return "tokens";
  return undefined;
}

export function isOfferQuotaExhausted(quota?: OfferParserQuota): boolean {
  return Boolean(resolveQuotaExceededBy(quota));
}

export function isOfferQuotaNearLimit(quota?: OfferParserQuota): boolean {
  if (!quota || isOfferQuotaExhausted(quota)) return false;
  const reqRatio = quota.limit > 0 ? quota.used / quota.limit : 0;
  const tokenRatio =
    typeof quota.tokensUsed === "number" &&
    typeof quota.tokenCap === "number" &&
    quota.tokenCap > 0
      ? quota.tokensUsed / quota.tokenCap
      : 0;
  return reqRatio >= 0.8 || tokenRatio >= 0.8;
}

export function formatCompactTokenCount(value: number): string {
  const safe = Math.max(0, Math.trunc(value));
  if (safe < 1000) return String(safe);
  const inK = safe / 1000;
  return Number.isInteger(inK) ? `${inK}k` : `${inK.toFixed(1).replace(/\.0$/, "")}k`;
}

export function parseUsageDocToQuota(
  data: Record<string, unknown> | undefined | null,
  planId?: string | null
): OfferParserQuota {
  const planQuotas = getPlanQuotas(planId || getDefaultPlanId());
  const fallbackLimit = planQuotas.monthlyUses ?? 0;
  const fallbackTokenCap = planQuotas.technicalTokenCap ?? 0;
  const used =
    typeof data?.offerParsesUsed === "number" && data.offerParsesUsed >= 0
      ? Math.trunc(data.offerParsesUsed)
      : 0;
  const limit =
    planId
      ? fallbackLimit
      : typeof data?.offerParsesLimit === "number" && data.offerParsesLimit > 0
        ? Math.trunc(data.offerParsesLimit)
        : fallbackLimit;
  const tokensUsed =
    typeof data?.totalTokensUsed === "number" && data.totalTokensUsed >= 0
      ? Math.trunc(data.totalTokensUsed)
      : 0;
  const tokenCap =
    planId
      ? fallbackTokenCap
      : typeof data?.monthlyTokenCap === "number" && data.monthlyTokenCap > 0
        ? Math.trunc(data.monthlyTokenCap)
        : fallbackTokenCap;

  const requestsExceeded = used >= limit;
  const tokensExceeded = tokensUsed >= tokenCap;
  const exceededBy: OfferQuotaExceededBy | undefined =
    requestsExceeded && tokensExceeded
      ? "both"
      : requestsExceeded
        ? "requests"
        : tokensExceeded
          ? "tokens"
          : undefined;

  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    tokensUsed,
    tokenCap,
    tokensRemaining: Math.max(0, tokenCap - tokensUsed),
    ...(exceededBy ? { exceededBy } : {}),
  };
}

export function formatMonthlyQuotaExceededMessage(params: {
  quota?: OfferParserQuota;
  fallbackMessage?: string;
  language?: string;
  context?: "parse" | "match" | "validate_cv";
}): string {
  const { quota, fallbackMessage, language, context } = params;
  const isEn = language === "en";

  if (!quota) {
    return (
      fallbackMessage ||
      (isEn
        ? "Monthly AI quota reached."
        : "Has alcanzado la cuota mensual de IA.")
    );
  }

  const exceededBy = resolveQuotaExceededBy(quota);
  const fmt = new Intl.NumberFormat(isEn ? "en-US" : "es-ES");
  const hasTokenInfo =
    typeof quota.tokensUsed === "number" && typeof quota.tokenCap === "number";
  const tokensUsedStr = hasTokenInfo
    ? fmt.format(quota.tokensUsed as number)
    : undefined;
  const tokenCapStr = hasTokenInfo
    ? fmt.format(quota.tokenCap as number)
    : undefined;

  let base: string;
  if (exceededBy === "both" && hasTokenInfo) {
    base = isEn
      ? `Monthly AI quota reached: you used all ${quota.used}/${quota.limit} monthly analyses and the monthly processing capacity (${tokensUsedStr}/${tokenCapStr} tokens).`
      : `Cuota mensual de IA agotada: completaste tus ${quota.used}/${quota.limit} usos del mes y la capacidad mensual (${tokensUsedStr}/${tokenCapStr} tokens).`;
  } else if (exceededBy === "tokens" && hasTokenInfo) {
    base = isEn
      ? `Monthly AI processing capacity reached due to text volume (${tokensUsedStr}/${tokenCapStr} tokens), even though ${quota.remaining} of ${quota.limit} uses remain.`
      : `Capacidad mensual de IA alcanzada por volumen de texto (${tokensUsedStr}/${tokenCapStr} tokens), aunque te queden ${quota.remaining} de ${quota.limit} usos.`;
  } else if (exceededBy === "requests") {
    base = isEn
      ? `Monthly AI quota reached: you used ${quota.used} of ${quota.limit} analyses this month.`
      : `Cuota mensual de IA agotada: ya consumiste ${quota.used} de ${quota.limit} usos este mes.`;
  } else {
    base =
      fallbackMessage ||
      (isEn
        ? `Monthly AI quota reached (${quota.used}/${quota.limit} analyses).`
        : `Cuota mensual de IA alcanzada (${quota.used}/${quota.limit} usos).`);
  }

  if (context === "parse") {
    return `${base} ${
      isEn
        ? "You can still fill in the offer details manually."
        : "Puedes seguir completando la oferta manualmente."
    }`;
  }
  if (context === "match") {
    return `${base} ${
      isEn
        ? "Free local match was used instead."
        : "Se ejecutó el match local determinista sin costo."
    }`;
  }
  return base;
}

function getCurrentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function resolveOfferEndpoint(fnName: string, apiPath: string): string {
  const customBase =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_FUNCTIONS_URL as string | undefined)
      : undefined;
  if (customBase && customBase.trim()) {
    return `${customBase.trim().replace(/\/+$/, "")}/${fnName}`;
  }
  return apiPath;
}

/**
 * Fetches the user's current monthly AI usage & quota from Firestore (read-only).
 * Shared across parseJobOffer, matchJobOffer, and validateCvAgainstOffer.
 */
export async function fetchCurrentOfferQuota(): Promise<OfferParserQuota> {
  const uid = auth?.currentUser?.uid;
  if (!uid || !db) return createDefaultOfferQuota();

  let effectivePlan = getDefaultPlanId();
  try {
    const userSnap = await getDoc(doc(db, "users", uid));
    if (userSnap.exists()) {
      effectivePlan = resolveEffectivePlan(userSnap.data() as Record<string, unknown>);
    }
  } catch {
    // Fall back to default plan if user doc read fails
  }

  const fallback = createDefaultOfferQuota(effectivePlan);
  try {
    const period = getCurrentPeriodKey();
    const snap = await getDoc(doc(db, "users", uid, "usage", period));
    if (!snap.exists()) return fallback;
    return parseUsageDocToQuota(snap.data() as Record<string, unknown>, effectivePlan);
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

async function postOfferAiEndpoint<TResponse>(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackError: string
): Promise<TResponse> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new OfferAiParseError(
      "Debes iniciar sesión para analizar ofertas con IA.",
      "UNAUTHENTICATED"
    );
  }

  const idToken = await currentUser.getIdToken();

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? ((await response.json()) as Record<string, unknown>)
    : {};

  if (!response.ok) {
    const errorMessage =
      typeof data.error === "string" ? data.error : fallbackError;
    const code = typeof data.code === "string" ? data.code : undefined;
    const quota =
      data.quota && typeof data.quota === "object"
        ? (data.quota as OfferParserQuota)
        : undefined;
    throw new OfferAiParseError(errorMessage, code, quota);
  }

  return data as unknown as TResponse;
}

export interface VaultMatchOfferContext {
  offerText?: string;
  requirements?: OfferRequirementItem[];
}

function extractOfferMatchTokens(offerContext?: VaultMatchOfferContext): string[] {
  if (!offerContext) return [];
  const parts: string[] = [];
  if (offerContext.offerText) parts.push(offerContext.offerText);
  if (offerContext.requirements) {
    for (const req of offerContext.requirements) {
      if (req.label) parts.push(req.label);
      if (req.normalizedKey) parts.push(req.normalizedKey);
      if (req.category) parts.push(req.category);
    }
  }
  const combined = parts.join(" ").toLowerCase();
  if (!combined.trim()) return [];
  const tokens = combined.match(/[a-z0-9+#._-]{2,}/gi) || [];
  return Array.from(new Set(tokens.map((t) => t.toLowerCase())));
}

function scoreTextRelevance(text: string, tokens: string[], fullOfferLower: string): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let score = 0;
  if (fullOfferLower && lower.length >= 2 && fullOfferLower.includes(lower)) {
    score += 5;
  }
  for (const tok of tokens) {
    if (lower.includes(tok)) score += 1;
  }
  return score;
}

/**
 * Builds a compact, deterministic summary of the user's vault for AI semantic matching.
 * Deterministic ordering ensures identical vault states produce identical SHA-256 cache keys.
 * Prioritizes items matching offerContext first so key skills/logs are never dropped by caps.
 */
export function buildVaultMatchSummary(
  vault: VaultContext,
  offerContext?: VaultMatchOfferContext
): VaultMatchSummary {
  const offerTokens = extractOfferMatchTokens(offerContext);
  const fullOfferLower = [
    offerContext?.offerText || "",
    ...(offerContext?.requirements || []).map((r) => `${r.label} ${r.normalizedKey || ""}`),
  ]
    .join(" ")
    .toLowerCase();

  const skillSet = new Set<string>();
  for (const s of vault.user?.skills || []) {
    const name = s?.name?.trim();
    if (name) skillSet.add(name.slice(0, 120));
  }
  if (vault.storedCv?.skills) {
    const cvSkills = [
      ...(vault.storedCv.skills.technical || []),
      ...(vault.storedCv.skills.frameworks || []),
      ...(vault.storedCv.skills.toolsCloud || []),
      ...(vault.storedCv.skills.softSkills || []),
    ];
    for (const s of cvSkills) {
      const clean = s.trim();
      if (clean) skillSet.add(clean.slice(0, 120));
    }
  }

  const prioritizedSkills = Array.from(skillSet)
    .sort((a, b) => {
      if (offerTokens.length > 0) {
        const diff =
          scoreTextRelevance(b, offerTokens, fullOfferLower) -
          scoreTextRelevance(a, offerTokens, fullOfferLower);
        if (diff !== 0) return diff;
      }
      return a.localeCompare(b);
    })
    .slice(0, 250);

  const experiences = [...vault.experiences]
    .sort((a, b) => {
      if (offerTokens.length > 0) {
        const textA = `${a.role} ${a.company} ${a.summary || ""}`;
        const textB = `${b.role} ${b.company} ${b.summary || ""}`;
        const diff =
          scoreTextRelevance(textB, offerTokens, fullOfferLower) -
          scoreTextRelevance(textA, offerTokens, fullOfferLower);
        if (diff !== 0) return diff;
      }
      if (Boolean(b.isCurrent) !== Boolean(a.isCurrent)) {
        return b.isCurrent ? 1 : -1;
      }
      const dateCmp = (b.startDate || "").localeCompare(a.startDate || "");
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    })
    .slice(0, 40)
    .map((exp) => ({
      id: exp.id,
      company: (exp.company || "").trim().slice(0, 160),
      role: (exp.role || "").trim().slice(0, 160),
      startDate: (exp.startDate || "").trim().slice(0, 32),
      ...(exp.endDate ? { endDate: exp.endDate.trim().slice(0, 32) } : {}),
      ...(exp.isCurrent ? { isCurrent: true } : {}),
      ...(exp.summary ? { summary: exp.summary.trim().slice(0, 800) } : {}),
    }));

  const logs = vault.logs
    .filter((l) => !l.deletedAt)
    .sort((a, b) => {
      if (offerTokens.length > 0) {
        const textA = `${a.title} ${a.impact} ${(a.tags || []).join(" ")} ${a.category || ""}`;
        const textB = `${b.title} ${b.impact} ${(b.tags || []).join(" ")} ${b.category || ""}`;
        const diff =
          scoreTextRelevance(textB, offerTokens, fullOfferLower) -
          scoreTextRelevance(textA, offerTokens, fullOfferLower);
        if (diff !== 0) return diff;
      }
      const dateCmp = (b.date || "").localeCompare(a.date || "");
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    })
    .slice(0, 150)
    .map((l) => ({
      id: l.id,
      ...(l.experienceId ? { experienceId: l.experienceId } : {}),
      title: (l.title || "").trim().slice(0, 320),
      impact: (l.impact || "").trim().slice(0, 480),
      tags: (l.tags || []).map((t) => t.trim().slice(0, 60)).filter(Boolean).slice(0, 15),
      category: (l.category || "").trim().slice(0, 80),
    }));

  const certifications = collectAllCertifications(
    vault.certifications,
    vault.storedCv
  )
    .sort((a, b) => {
      if (offerTokens.length > 0) {
        const diff =
          scoreTextRelevance(`${b.name} ${b.issuer}`, offerTokens, fullOfferLower) -
          scoreTextRelevance(`${a.name} ${a.issuer}`, offerTokens, fullOfferLower);
        if (diff !== 0) return diff;
      }
      return a.id.localeCompare(b.id);
    })
    .slice(0, 50)
    .map((c) => ({
      id: c.rawId || c.id,
      name: (c.name || "").trim().slice(0, 180),
      issuer: (c.issuer || "").trim().slice(0, 140),
      ...(c.date ? { date: c.date.trim().slice(0, 32) } : {}),
    }));

  const cvSummary =
    (vault.storedCv?.summary?.trim() || vault.user?.bio?.trim() || "").slice(
      0,
      1500
    ) || undefined;
  const languages = (vault.storedCv?.languages || [])
    .map((lang) =>
      `${lang.language || ""}${lang.level ? ` (${lang.level})` : ""}`.trim()
    )
    .filter(Boolean)
    .slice(0, 20);

  return {
    skills: prioritizedSkills,
    experiences,
    logs,
    certifications,
    ...(cvSummary ? { cvSummary } : {}),
    ...(languages.length > 0 ? { languages } : {}),
  };
}

export function buildOfferAiUsage(
  prevUsage: OfferAiUsage | undefined,
  tokenUsage: OfferTokenUsage,
  operation: OfferAiOperation
): OfferAiUsage {
  const prevCumulative = Math.max(0, Math.trunc(prevUsage?.cumulativeTokens ?? 0));
  const promptTokens = tokenUsage.cached ? 0 : Math.max(0, Math.trunc(tokenUsage.promptTokens));
  const outputTokens = tokenUsage.cached ? 0 : Math.max(0, Math.trunc(tokenUsage.outputTokens));
  const totalTokens = tokenUsage.cached ? 0 : Math.max(0, Math.trunc(tokenUsage.totalTokens));

  return {
    lastOperation: operation,
    model: tokenUsage.model || "gemini-3.5-flash-lite",
    cached: Boolean(tokenUsage.cached),
    lastPromptTokens: promptTokens,
    lastOutputTokens: outputTokens,
    lastTotalTokens: totalTokens,
    cumulativeTokens: prevCumulative + totalTokens,
    updatedAt: new Date().toISOString(),
  };
}

export async function parseJobOfferWithAi(params: {
  rawText: string;
  capturedAt?: string;
  vaultSummary?: VaultMatchSummary;
}): Promise<ParseJobOfferResponse> {
  const endpoint = resolveOfferEndpoint("parseJobOffer", "/api/offers/parse");
  return postOfferAiEndpoint<ParseJobOfferResponse>(
    endpoint,
    {
      rawText: params.rawText,
      capturedAt: params.capturedAt || new Date().toISOString().slice(0, 10),
      ...(params.vaultSummary ? { vaultSummary: params.vaultSummary } : {}),
    },
    "No se pudo analizar la oferta. Puedes completar los campos manualmente."
  );
}

export async function matchJobOfferWithAi(params: {
  requirements: OfferRequirementItem[];
  vaultSummary: VaultMatchSummary;
  offerRole?: string;
  offerSummary?: string;
}): Promise<MatchJobOfferResponse> {
  const endpoint = resolveOfferEndpoint("matchJobOffer", "/api/offers/match");
  return postOfferAiEndpoint<MatchJobOfferResponse>(
    endpoint,
    {
      requirements: params.requirements,
      vaultSummary: params.vaultSummary,
      ...(params.offerRole ? { offerRole: params.offerRole } : {}),
      ...(params.offerSummary ? { offerSummary: params.offerSummary } : {}),
    },
    "No se pudo ejecutar el match semántico con IA. Puedes usar el motor local."
  );
}

export interface CvValidationSnapshotPayload {
  language: "es" | "en";
  headline?: string;
  summary?: string;
  location?: string;
  experiences: {
    company: string;
    role: string;
    period: string;
    location?: string;
    parallelRoleLabel?: string;
    summary?: string;
    bullets: string[];
    technologies?: string[];
  }[];
  skills: string[];
  skillGroups?: {
    category: string;
    items: string[];
  }[];
  certifications: string[];
  education: string[];
  languages: string[];
}

export function buildCvValidationSnapshotFromDocument(
  doc: CvExportDocument
): CvValidationSnapshotPayload {
  const dedupeBullets = (bullets: string[]): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const b of bullets) {
      const clean = (b || "").trim();
      if (!clean || /(?:\.\.\.|…)$/.test(clean)) continue;
      const key = normalizeBulletKey(clean);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  };

  function normalizeBulletKey(text: string): string {
    return normalizeBulletText(text);
  }

  const sanitizedFlatSkills = sanitizeSkillList(doc.flatSkills);
  const sanitizedSkillGroups =
    doc.groupSkillsByCategory && doc.skillGroups.length > 0
      ? doc.skillGroups
          .map((g) => ({
            category: g.category,
            items: sanitizeSkillList(g.items),
          }))
          .filter((g) => g.items.length > 0)
      : undefined;

  return {
    language: doc.language,
    headline: doc.contact.headline || undefined,
    summary: doc.summary || undefined,
    location: doc.contact.location || undefined,
    experiences: doc.experiences.map((exp) => {
      const cleanTechs = sanitizeSkillList(exp.technologies || []);
      return {
        company: exp.company,
        role: exp.role,
        period: exp.period,
        location: exp.location || undefined,
        parallelRoleLabel: exp.parallelRoleLabel || undefined,
        summary: exp.summary || undefined,
        bullets: dedupeBullets(exp.bullets),
        technologies:
          doc.showTechnologiesPerRole && cleanTechs.length > 0
            ? cleanTechs
            : undefined,
      };
    }),
    skills: sanitizedFlatSkills,
    ...(sanitizedSkillGroups && sanitizedSkillGroups.length > 0
      ? { skillGroups: sanitizedSkillGroups }
      : {}),
    certifications: doc.certifications.map((c) =>
      [c.name, c.issuer, c.date].filter(Boolean).join(" — ")
    ),
    education: doc.education.map((e) =>
      [e.degree, e.institution, e.year].filter(Boolean).join(" — ")
    ),
    languages: doc.languages.map((l) =>
      [l.language, l.level].filter(Boolean).join(" (") + (l.level ? ")" : "")
    ),
  };
}

function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Deterministic client-side fingerprint to detect when the CV draft/selection
 * or the offer text/requirements changed after the last AI validation.
 */
export function computeCvValidationFingerprint(params: {
  doc: CvExportDocument;
  offer: Pick<
    JobOffer,
    "description" | "rawInput" | "summary" | "role" | "company" | "location" | "modality" | "requirements"
  >;
  uiLanguage: string;
}): string {
  const snapshot = buildCvValidationSnapshotFromDocument(params.doc);
  const payload = JSON.stringify({
    snapshot,
    offerText: params.offer.description || params.offer.rawInput || params.offer.summary || "",
    role: params.offer.role || "",
    company: params.offer.company || "",
    location: params.offer.location || "",
    modality: params.offer.modality || "",
    requirements: (params.offer.requirements || []).map((r) => `${r.priority}:${r.label}`),
    uiLanguage: params.uiLanguage === "en" ? "en" : "es",
  });
  return `fp_${fnv1aHash(payload)}_${payload.length}`;
}

export async function validateCvAgainstOfferWithAi(params: {
  cvDocument: CvExportDocument;
  offer: JobOffer;
  uiLanguage: string;
}): Promise<ValidateCvAgainstOfferResponse> {
  const endpoint = resolveOfferEndpoint(
    "validateCvAgainstOffer",
    "/api/offers/validate-cv"
  );
  const cvSnapshot = buildCvValidationSnapshotFromDocument(params.cvDocument);
  const offerText =
    params.offer.description || params.offer.rawInput || params.offer.summary || "";
  const clientFingerprint = computeCvValidationFingerprint({
    doc: params.cvDocument,
    offer: params.offer,
    uiLanguage: params.uiLanguage,
  });

  const response = await postOfferAiEndpoint<ValidateCvAgainstOfferResponse>(
    endpoint,
    {
      cvSnapshot,
      offerText,
      offerRole: params.offer.role || "",
      offerCompany: params.offer.company || "",
      offerLocation: params.offer.location || "",
      offerModality: params.offer.modality || "",
      requirements: params.offer.requirements || [],
      uiLanguage: params.uiLanguage === "en" ? "en" : "es",
    },
    "No se pudo validar el CV contra la oferta en este momento."
  );

  return {
    ...response,
    validation: {
      ...response.validation,
      snapshotHash: clientFingerprint,
    },
  };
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
