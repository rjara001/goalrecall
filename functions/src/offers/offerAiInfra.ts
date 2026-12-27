import { createHash } from "node:crypto";
import { Request, Response } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import * as admin from "firebase-admin";
import { DocumentReference, FieldValue, Firestore } from "firebase-admin/firestore";
import {
  CvAlignmentGapType,
  CvAlignmentObservation,
  CvFormatObservation,
  CvFormatObservationCategory,
  CvValidationExperienceInput,
  CvValidationSeverity,
  CvValidationSnapshotInput,
  OfferAlignmentGap,
  OfferAlignmentMatch,
  OfferAlignmentPartial,
  OfferCvValidationResult,
  OfferEvidenceRef,
  OfferHonestAlignment,
  OfferParserQuota,
  OfferRequirementInput,
  ParsedJobOffer,
  VaultMatchSummary,
} from "./offerSchema";

import {
  AiKeyResolution,
  getDefaultPlanId,
  getPlanQuotas,
  resolveAiApiKeyForPlan,
  resolveEffectivePlan,
} from "../billing/plans";

export const geminiApiKeyFree = defineSecret("GEMINI_API_KEY_FREE");
export const geminiApiKeyPaid = defineSecret("GEMINI_API_KEY_PAID");
export const AI_KEY_SECRETS = [geminiApiKeyFree, geminiApiKeyPaid];

export const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";

export const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const MIN_AI_TAILORED_SUMMARY_CHARS = 20;
export const MAX_AI_TAILORED_SUMMARY_CHARS = 800;

export interface ResolvedQuotaLimits {
  effectivePlan: string;
  monthlyParseLimit: number;
  monthlyTokenCap: number;
}

export async function resolveUserPlanQuotaLimits(
  db: Firestore,
  uid: string
): Promise<ResolvedQuotaLimits> {
  const defaultPlanId = getDefaultPlanId();
  let effectivePlan = defaultPlanId;
  try {
    const userSnap = await db.collection("users").doc(uid).get();
    if (userSnap.exists) {
      effectivePlan = resolveEffectivePlan(userSnap.data());
    }
  } catch (err) {
    console.warn("[offerAiInfra] Could not read user plan, falling back to default:", err);
  }
  const quotas = getPlanQuotas(effectivePlan);
  return {
    effectivePlan,
    monthlyParseLimit: quotas.monthlyUses ?? Number.MAX_SAFE_INTEGER,
    monthlyTokenCap: quotas.technicalTokenCap ?? Number.MAX_SAFE_INTEGER,
  };
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://goalrecall.com",
  "https://www.goalrecall.com",
  "https://goalrecall-bb4d0.web.app",
  "https://goalrecall-bb4d0.firebaseapp.com",
];

export function resolveAllowedOrigins(): (string | RegExp)[] {
  const extra = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const origins: (string | RegExp)[] = [...DEFAULT_ALLOWED_ORIGINS, ...extra];
  if (process.env.FUNCTIONS_EMULATOR === "true") {
    origins.push(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/);
  }
  return origins;
}

export function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
}

export function resolveGeminiApiKeyForPlan(
  effectivePlan?: string | null,
  env: Record<string, string | undefined> = process.env
): AiKeyResolution {
  const resolution = resolveAiApiKeyForPlan(effectivePlan, env);
  console.info("[offerAiInfra] Resolved AI key", {
    effectivePlan: effectivePlan || getDefaultPlanId(),
    aiKeyTier: resolution.keyTier,
    source: resolution.source,
    keySuffix: resolution.keySuffix || "none",
  });
  return resolution;
}

export function resolveGeminiApiKey(): string {
  return resolveGeminiApiKeyForPlan(getDefaultPlanId()).apiKey;
}

export function isGeminiRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    const str = String(err || "").toUpperCase();
    return str.includes("429") || str.includes("RESOURCE_EXHAUSTED") || str.includes("RATE_LIMIT");
  }
  const maybeErr = err as { status?: number; code?: number | string; message?: string };
  if (maybeErr.status === 429 || maybeErr.code === 429) return true;
  const upper = `${maybeErr.code || ""} ${maybeErr.message || ""}`.toUpperCase();
  return (
    upper.includes("RESOURCE_EXHAUSTED") ||
    upper.includes("RATE_LIMIT") ||
    upper.includes("RATE LIMIT") ||
    upper.includes("QUOTA") ||
    upper.includes("429")
  );
}

export function getCurrentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

export function buildQuotaSummary(
  used: number,
  limit: number,
  tokensUsed = 0,
  tokenCap = getPlanQuotas(getDefaultPlanId()).technicalTokenCap ?? 75_000
): OfferParserQuota {
  const safeUsed = Math.max(0, Math.trunc(used));
  const safeLimit = Math.max(1, Math.trunc(limit));
  const safeTokensUsed = Math.max(0, Math.trunc(tokensUsed));
  const safeTokenCap = Math.max(1, Math.trunc(tokenCap));
  const requestsExceeded = safeUsed >= safeLimit;
  const tokensExceeded = safeTokensUsed >= safeTokenCap;
  const exceededBy =
    requestsExceeded && tokensExceeded
      ? "both"
      : requestsExceeded
        ? "requests"
        : tokensExceeded
          ? "tokens"
          : undefined;

  return {
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    tokensUsed: safeTokensUsed,
    tokenCap: safeTokenCap,
    tokensRemaining: Math.max(0, safeTokenCap - safeTokensUsed),
    ...(exceededBy ? { exceededBy } : {}),
  };
}

export function formatBackendQuotaExceededMessage(quota: OfferParserQuota): string {
  const used = quota.used;
  const limit = quota.limit;
  const tokensUsed = quota.tokensUsed ?? 0;
  const tokenCap = quota.tokenCap ?? (getPlanQuotas(getDefaultPlanId()).technicalTokenCap ?? 75_000);
  if (quota.exceededBy === "both") {
    return `Has alcanzado el límite mensual de procesamientos (${used}/${limit}) y de tokens (${tokensUsed.toLocaleString("es-ES")}/${tokenCap.toLocaleString("es-ES")}).`;
  }
  if (quota.exceededBy === "tokens") {
    return `Has alcanzado el tope mensual de tokens de IA (${tokensUsed.toLocaleString("es-ES")}/${tokenCap.toLocaleString("es-ES")} tokens; ${quota.remaining} procesamientos restantes).`;
  }
  return `Has alcanzado el límite mensual de procesamientos disponibles (${used}/${limit}).`;
}

export async function verifyOfferRequestAuth(
  req: Request,
  res: Response
): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Acceso no autorizado. Se requiere iniciar sesión.",
    });
    return null;
  }

  const idToken = authHeader.split("Bearer ")[1].trim();
  let uid = "";
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    uid = decoded.uid;
  } catch {
    res.status(401).json({
      error: "Token de autenticación inválido o expirado.",
    });
    return null;
  }

  const appCheckHeader = req.headers["x-firebase-appcheck"];
  const appCheckToken =
    typeof appCheckHeader === "string" ? appCheckHeader.trim() : "";
  if (appCheckToken) {
    try {
      await admin.appCheck().verifyToken(appCheckToken);
    } catch {
      res.status(401).json({ error: "Token de App Check inválido." });
      return null;
    }
  } else if (process.env.ENFORCE_APP_CHECK === "true") {
    res.status(401).json({ error: "Se requiere verificación de App Check." });
    return null;
  }

  return uid;
}

export async function readCurrentQuotaSummary(
  usageRef: DocumentReference,
  monthlyParseLimit: number,
  monthlyTokenCap: number
): Promise<OfferParserQuota> {
  const usageSnap = await usageRef.get();
  const usageData = usageSnap.data();
  const used =
    typeof usageData?.offerParsesUsed === "number"
      ? usageData.offerParsesUsed
      : 0;
  const tokensUsed =
    typeof usageData?.totalTokensUsed === "number"
      ? usageData.totalTokensUsed
      : 0;
  return buildQuotaSummary(used, monthlyParseLimit, tokensUsed, monthlyTokenCap);
}

export interface QuotaCheckResult {
  exceeded: boolean;
  quota: OfferParserQuota;
}

export async function preCheckMonthlyQuota(
  usageRef: DocumentReference,
  monthlyParseLimit: number,
  monthlyTokenCap: number
): Promise<QuotaCheckResult> {
  const preUsageSnap = await usageRef.get();
  const preData = preUsageSnap.data();
  const preUsed =
    typeof preData?.offerParsesUsed === "number" ? preData.offerParsesUsed : 0;
  const preTokens =
    typeof preData?.totalTokensUsed === "number" ? preData.totalTokensUsed : 0;

  const exceeded = preUsed >= monthlyParseLimit || preTokens >= monthlyTokenCap;
  return {
    exceeded,
    quota: buildQuotaSummary(preUsed, monthlyParseLimit, preTokens, monthlyTokenCap),
  };
}

export async function consumeMonthlyQuota(params: {
  db: Firestore;
  usageRef: DocumentReference;
  period: string;
  monthlyParseLimit: number;
  monthlyTokenCap: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}): Promise<OfferParserQuota> {
  const {
    db,
    usageRef,
    period,
    monthlyParseLimit,
    monthlyTokenCap,
    promptTokens,
    outputTokens,
    totalTokens,
  } = params;

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(usageRef);
    const data = snap.data();
    const currentUsed =
      typeof data?.offerParsesUsed === "number" ? data.offerParsesUsed : 0;
    const currentTokens =
      typeof data?.totalTokensUsed === "number" ? data.totalTokensUsed : 0;

    if (currentUsed >= monthlyParseLimit || currentTokens >= monthlyTokenCap) {
      throw new Error("MONTHLY_QUOTA_EXCEEDED");
    }

    if (!snap.exists) {
      tx.set(usageRef, {
        period,
        offerParsesUsed: 1,
        offerParsesLimit: monthlyParseLimit,
        promptTokensUsed: promptTokens,
        outputTokensUsed: outputTokens,
        totalTokensUsed: totalTokens,
        monthlyTokenCap: monthlyTokenCap,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      tx.update(usageRef, {
        offerParsesUsed: FieldValue.increment(1),
        promptTokensUsed: FieldValue.increment(promptTokens),
        outputTokensUsed: FieldValue.increment(outputTokens),
        totalTokensUsed: FieldValue.increment(totalTokens),
        offerParsesLimit: monthlyParseLimit,
        monthlyTokenCap: monthlyTokenCap,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return buildQuotaSummary(
      currentUsed + 1,
      monthlyParseLimit,
      currentTokens + totalTokens,
      monthlyTokenCap
    );
  });
}

function normalizeSafeStr(val: unknown, safetyMaxLen?: number): string {
  if (typeof val !== "string") return "";
  // Strip invisible/control characters (preserve \n and \t), then trim.
  const cleaned = val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, "")
    .trim();
  if (!safetyMaxLen || cleaned.length <= safetyMaxLen) return cleaned;
  // Extreme safety guard: never cut mid-word if avoidable.
  const slice = cleaned.slice(0, safetyMaxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return lastSpace > safetyMaxLen * 0.7 ? slice.slice(0, lastSpace).trim() : slice.trim();
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export function sanitizeVaultMatchSummary(raw: unknown): VaultMatchSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const skills = Array.isArray(obj.skills)
    ? obj.skills
        .filter((s): s is string => typeof s === "string")
        .map((s) => normalizeSafeStr(s, 120))
        .filter(Boolean)
        .slice(0, 250)
    : [];

  const experiences = Array.isArray(obj.experiences)
    ? obj.experiences
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
        .map((e) => ({
          id: clampStr(e.id, 128),
          company: normalizeSafeStr(e.company, 160),
          role: normalizeSafeStr(e.role, 160),
          startDate: clampStr(e.startDate, 32),
          ...(clampStr(e.endDate, 32) ? { endDate: clampStr(e.endDate, 32) } : {}),
          ...(typeof e.isCurrent === "boolean" ? { isCurrent: e.isCurrent } : {}),
          ...(normalizeSafeStr(e.summary, 800) ? { summary: normalizeSafeStr(e.summary, 800) } : {}),
        }))
        .filter((e) => e.id && (e.role || e.company))
        .slice(0, 40)
    : [];

  const logs = Array.isArray(obj.logs)
    ? obj.logs
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === "object"))
        .map((l) => ({
          id: clampStr(l.id, 128),
          ...(clampStr(l.experienceId, 128)
            ? { experienceId: clampStr(l.experienceId, 128) }
            : {}),
          title: normalizeSafeStr(l.title, 320),
          impact: normalizeSafeStr(l.impact, 480),
          tags: Array.isArray(l.tags)
            ? l.tags
                .filter((t): t is string => typeof t === "string")
                .map((t) => normalizeSafeStr(t, 60))
                .filter(Boolean)
                .slice(0, 15)
            : [],
          category: normalizeSafeStr(l.category, 80),
        }))
        .filter((l) => l.id && (l.title || l.impact))
        .slice(0, 150)
    : [];

  const certifications = Array.isArray(obj.certifications)
    ? obj.certifications
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
        .map((c) => ({
          id: clampStr(c.id, 128),
          name: normalizeSafeStr(c.name, 180),
          issuer: normalizeSafeStr(c.issuer, 140),
          ...(clampStr(c.date, 32) ? { date: clampStr(c.date, 32) } : {}),
        }))
        .filter((c) => c.id && c.name)
        .slice(0, 50)
    : [];

  const cvSummary = normalizeSafeStr(obj.cvSummary, 1500) || undefined;
  const languages = Array.isArray(obj.languages)
    ? obj.languages
        .filter((l): l is string => typeof l === "string")
        .map((l) => normalizeSafeStr(l, 80))
        .filter(Boolean)
        .slice(0, 20)
    : undefined;

  return {
    skills,
    experiences,
    logs,
    certifications,
    ...(cvSummary ? { cvSummary } : {}),
    ...(languages && languages.length > 0 ? { languages } : {}),
  };
}

export function normalizeRequirementsInput(raw: unknown): OfferRequirementInput[] {
  if (!Array.isArray(raw)) return [];
  const out: OfferRequirementInput[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = clampStr(obj.label, 160);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const id = clampStr(obj.id, 128) || `req-${out.length + 1}`;
    const priority = obj.priority === "nice_to_have" ? "nice_to_have" : "must_have";
    out.push({
      id,
      label,
      ...(clampStr(obj.normalizedKey, 160)
        ? { normalizedKey: clampStr(obj.normalizedKey, 160) }
        : {}),
      priority,
      ...(clampStr(obj.category, 60) ? { category: clampStr(obj.category, 60) } : {}),
      source: obj.source === "manual" ? "manual" : "auto",
    });
    if (out.length >= 60) break;
  }
  return out;
}

export function buildRequirementsFromParsedOfferBackend(
  offer: ParsedJobOffer
): OfferRequirementInput[] {
  const items: OfferRequirementInput[] = [];
  const seen = new Set<string>();
  const push = (label: string, priority: "must_have" | "nice_to_have", category: string) => {
    const clean = label.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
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
  for (const tech of offer.stack.core) push(tech, "must_have", "stack");
  for (const tech of offer.stack.aiTools) push(tech, "must_have", "tooling");
  for (const tech of offer.stack.niceToHave) push(tech, "nice_to_have", "stack");
  return items;
}

export function computeCompositeHash(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(payload), "utf8")
    .digest("hex");
}

export function hasVaultEvidence(vault: VaultMatchSummary): boolean {
  return (
    vault.experiences.length > 0 ||
    vault.logs.length > 0 ||
    vault.skills.length > 0 ||
    vault.certifications.length > 0 ||
    Boolean(vault.cvSummary && vault.cvSummary.trim().length > 0)
  );
}

/**
 * Sanitizes and enforces concise ATS bounds (2-4 sentences, <= 800 chars) on AI tailoredSummary.
 * Returns undefined if the vault has zero verified evidence or the text is empty/invalid.
 */
export function normalizeTailoredSummary(
  raw: unknown,
  vault: VaultMatchSummary
): string | undefined {
  if (!hasVaultEvidence(vault)) return undefined;
  if (typeof raw !== "string") return undefined;

  let cleaned = raw.replace(/\s+/g, " ").trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  if (cleaned.length < MIN_AI_TAILORED_SUMMARY_CHARS) {
    return undefined;
  }

  if (cleaned.length <= MAX_AI_TAILORED_SUMMARY_CHARS) {
    return cleaned;
  }

  const windowSlice = cleaned.slice(0, MAX_AI_TAILORED_SUMMARY_CHARS);
  const sentenceEndMatch = Math.max(
    windowSlice.lastIndexOf(". "),
    windowSlice.lastIndexOf(".\u00A0"),
    windowSlice.endsWith(".") ? windowSlice.length - 1 : -1
  );
  if (sentenceEndMatch >= 320) {
    return windowSlice.slice(0, sentenceEndMatch + 1).trim();
  }

  const lastSpace = windowSlice.lastIndexOf(" ");
  const cut =
    lastSpace >= 320
      ? windowSlice.slice(0, lastSpace).trim().replace(/[,;:\-]+$/, "")
      : windowSlice.slice(0, MAX_AI_TAILORED_SUMMARY_CHARS - 1).trim();

  return cut.endsWith(".") ? cut : `${cut}.`;
}

function validateEvidenceList(
  rawList: unknown,
  vault: VaultMatchSummary
): OfferEvidenceRef[] {
  if (!Array.isArray(rawList)) return [];

  const expById = new Map(vault.experiences.map((e) => [e.id, e]));
  const logById = new Map(vault.logs.map((l) => [l.id, l]));
  const certById = new Map(vault.certifications.map((c) => [c.id, c]));
  const skillsLower = vault.skills.map((s) => s.toLowerCase());
  const hasCvContext = Boolean(
    vault.cvSummary || (vault.languages && vault.languages.length > 0)
  );

  const valid: OfferEvidenceRef[] = [];
  const seenKeys = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const kind = obj.kind;
    const rawId = clampStr(obj.id, 128);
    const rawLabel = clampStr(obj.label, 200);

    if (kind === "experience") {
      const exp = rawId ? expById.get(rawId) : undefined;
      if (!exp) continue;
      const key = `experience:${exp.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      valid.push({
        kind: "experience",
        id: exp.id,
        label: rawLabel || `${exp.role} @ ${exp.company}`.trim(),
      });
    } else if (kind === "log") {
      const log = rawId ? logById.get(rawId) : undefined;
      if (!log) continue;
      const key = `log:${log.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      valid.push({
        kind: "log",
        id: log.id,
        label: rawLabel || log.title,
      });
    } else if (kind === "certification") {
      const cert = rawId ? certById.get(rawId) : undefined;
      if (!cert) continue;
      const key = `certification:${cert.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      valid.push({
        kind: "certification",
        id: cert.id,
        label: rawLabel || `${cert.name} (${cert.issuer})`,
      });
    } else if (kind === "skill") {
      if (!rawLabel || skillsLower.length === 0) continue;
      const lower = rawLabel.toLowerCase();
      const matchesSkill = skillsLower.some(
        (s) => s === lower || s.includes(lower) || lower.includes(s)
      );
      if (!matchesSkill) continue;
      const key = `skill:${lower}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      valid.push({
        kind: "skill",
        label: rawLabel,
      });
    } else if (kind === "cv") {
      if (!hasCvContext || !rawLabel) continue;
      const key = `cv:${rawLabel.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      valid.push({
        kind: "cv",
        label: rawLabel,
      });
    }

    if (valid.length >= 6) break;
  }

  return valid;
}

/**
 * Normalizes and validates LLM alignment output against the actual vaultSummary.
 * Any evidence referencing non-existent experience/log/certification IDs is stripped;
 * matched/partial claims without valid evidence are downgraded to gap.
 */
export function normalizeAndValidateAlignment(
  rawAlignment: unknown,
  requirements: OfferRequirementInput[],
  vault: VaultMatchSummary
): OfferHonestAlignment {
  const obj = (
    rawAlignment && typeof rawAlignment === "object" ? rawAlignment : {}
  ) as Record<string, unknown>;

  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const reqByLabelLower = new Map(
    requirements.map((r) => [r.label.trim().toLowerCase(), r])
  );

  const resolveReq = (rawId: unknown, rawLabel: unknown, fallbackIdx: number) => {
    const idStr = clampStr(rawId, 128);
    const labelStr = clampStr(rawLabel, 160);
    const byId = idStr ? reqById.get(idStr) : undefined;
    if (byId) return byId;
    const byLabel = labelStr ? reqByLabelLower.get(labelStr.toLowerCase()) : undefined;
    if (byLabel) return byLabel;
    return {
      id: idStr || `req-${fallbackIdx + 1}`,
      label: labelStr || `Requirement ${fallbackIdx + 1}`,
      priority: "must_have" as const,
    };
  };

  const matched: OfferAlignmentMatch[] = [];
  const partial: OfferAlignmentPartial[] = [];
  const gap: OfferAlignmentGap[] = [];
  const seenReqKeys = new Set<string>();

  const rawMatched = Array.isArray(obj.matched) ? obj.matched : [];
  rawMatched.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const m = item as Record<string, unknown>;
    const req = resolveReq(m.requirementId, m.requirementLabel, idx);
    const key = req.label.toLowerCase();
    if (seenReqKeys.has(key)) return;
    seenReqKeys.add(key);

    const priority = m.priority === "nice_to_have" ? "nice_to_have" : req.priority;
    const evidence = validateEvidenceList(m.matchedVia, vault);
    if (evidence.length === 0) {
      gap.push({
        requirementId: req.id,
        requirementLabel: req.label,
        priority,
        reason:
          "Sin evidencia verificada en tu bóveda para respaldar este requisito.",
      });
      return;
    }

    matched.push({
      requirementId: req.id,
      requirementLabel: req.label,
      priority,
      matchedVia: evidence,
      explanation:
        clampStr(m.explanation, 400) ||
        "Respaldado por evidencia verificada en tu historial.",
    });
  });

  const rawPartial = Array.isArray(obj.partial) ? obj.partial : [];
  rawPartial.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const p = item as Record<string, unknown>;
    const req = resolveReq(p.requirementId, p.requirementLabel, idx);
    const key = req.label.toLowerCase();
    if (seenReqKeys.has(key)) return;
    seenReqKeys.add(key);

    const priority = p.priority === "nice_to_have" ? "nice_to_have" : req.priority;
    const evidence = validateEvidenceList(p.transferableVia, vault);
    if (evidence.length === 0) {
      gap.push({
        requirementId: req.id,
        requirementLabel: req.label,
        priority,
        reason:
          clampStr(p.residualGap, 300) ||
          "Sin evidencia transferible verificada en tu bóveda.",
      });
      return;
    }

    partial.push({
      requirementId: req.id,
      requirementLabel: req.label,
      priority,
      transferableVia: evidence,
      reason:
        clampStr(p.reason, 400) ||
        "Experiencia relacionada o transferible detectada.",
      residualGap:
        clampStr(p.residualGap, 300) ||
        "No consta dominio directo idéntico al requisito.",
    });
  });

  const rawGap = Array.isArray(obj.gap) ? obj.gap : [];
  rawGap.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const g = item as Record<string, unknown>;
    const req = resolveReq(g.requirementId, g.requirementLabel, idx);
    const key = req.label.toLowerCase();
    if (seenReqKeys.has(key)) return;
    seenReqKeys.add(key);

    const priority = g.priority === "nice_to_have" ? "nice_to_have" : req.priority;
    gap.push({
      requirementId: req.id,
      requirementLabel: req.label,
      priority,
      reason:
        clampStr(g.reason, 300) ||
        "Sin evidencia directa ni transferible en tu bóveda actual.",
    });
  });

  // Ensure any input requirement omitted by the LLM is accounted for as gap
  for (const req of requirements) {
    const key = req.label.trim().toLowerCase();
    if (!seenReqKeys.has(key)) {
      seenReqKeys.add(key);
      gap.push({
        requirementId: req.id,
        requirementLabel: req.label,
        priority: req.priority,
        reason: "Sin evidencia directa en tu bóveda actual.",
      });
    }
  }

  return {
    evaluatedAt: Date.now(),
    matched,
    partial,
    gap,
    counts: {
      matched: matched.length,
      partial: partial.length,
      gap: gap.length,
      total: matched.length + partial.length + gap.length,
    },
  };
}

const VALID_CV_SEVERITIES = new Set<CvValidationSeverity>(["critical", "warning", "info"]);
const VALID_CV_FORMAT_CATEGORIES = new Set<CvFormatObservationCategory>([
  "formatting",
  "truncation",
  "duplication",
  "chronology",
  "language_mix",
  "role_clarity",
  "ats_conciseness",
]);

const CV_SKILL_PREFIX_REGEX =
  /^(?:tech\s*stack|stack|lenguajes(?:\s+de\s+programaci[oó]n)?|languages?|frameworks?(?:\s*(?:&|y|\/)\s*librer[ií]as)?|libraries|librer[ií]as|herramientas|tools?(?:\s*(?:&|\/)\s*cloud)?|cloud(?:\s*(?:&|\/)\s*devops)?|devops|metodolog[ií]as|methodologies|skills?|habilidades(?:\s+t[eé]cnicas)?|backend|frontend|full[\s-]?stack|database|databases|bases?\s+de\s+datos|testing|qa|ai|ml|infra(?:estructura)?)\s*:\s*/i;
const CV_DURATION_ANNOTATION_REGEX =
  /\(\s*\d+\+?\s*(?:yrs?|years?|a[nñ]os?|mos?|months?|meses?)\s*\)/gi;
const CV_PURE_DURATION_REGEX =
  /^\(?\s*\d+\+?\s*(?:yrs?|years?|a[nñ]os?|mos?|months?|meses?)\s*\)?$/i;
const CV_INVALID_SKILL_LABEL_REGEX =
  /^(?:tech\s*stack|stack|skills?|habilidades|lenguajes|herramientas|tools?|n\/a|none|ninguno|other|otros|etc\.?)$/i;
const CV_SINGLE_CHAR_SKILLS = new Set(["C", "R", "c", "r"]);

function stripSkillDecorationsForValidation(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}]/gu, " ")
    .replace(/^[•●○▪■◆\-*–—›]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isInvalidSkillTokenForValidation(token: string): boolean {
  if (!token) return true;
  if (token.length === 1 && !CV_SINGLE_CHAR_SKILLS.has(token)) return true;
  if (token.length > 55) return true;
  if (/(?:\.\.\.|…)$/.test(token)) return true;
  if (/^[\s.,;:!?()[\]{}\-–—/\\+*_#@]+$/.test(token)) return true;
  if (/^\d+$/.test(token)) return true;
  if (CV_PURE_DURATION_REGEX.test(token)) return true;
  if (CV_INVALID_SKILL_LABEL_REGEX.test(token)) return true;
  return false;
}

function normalizeSkillTokensForValidation(raw: string): string[] {
  let text = stripSkillDecorationsForValidation(raw);
  if (!text) return [];
  for (let i = 0; i < 3; i++) {
    const next = text.replace(CV_SKILL_PREFIX_REGEX, "").trim();
    if (next === text) break;
    text = next;
  }
  text = text.replace(CV_DURATION_ANNOTATION_REGEX, "").replace(/\s+/g, " ").trim();
  if (!text || isInvalidSkillTokenForValidation(text)) return [];

  const openCount = (text.match(/\(/g) || []).length;
  const closeCount = (text.match(/\)/g) || []).length;
  let parts: string[];
  if (openCount === closeCount) {
    const cleaned = text.replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
    parts = cleaned ? [cleaned] : [];
  } else if (text.startsWith("(") && closeCount === 0) {
    parts = [text.slice(1).trim()].filter(Boolean);
  } else if (text.endsWith(")") && openCount === 0) {
    parts = [text.slice(0, -1).trim()].filter(Boolean);
  } else if (openCount > closeCount) {
    const idx = text.lastIndexOf("(");
    if (idx > 0) {
      parts = [
        text.slice(0, idx).trim(),
        text.slice(idx + 1).replace(/\)+$/, "").trim(),
      ].filter(Boolean);
    } else {
      parts = [text.replace(/[()]/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean);
    }
  } else {
    parts = [text.replace(/[()]/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean);
  }

  const out: string[] = [];
  for (const part of parts) {
    let clean = stripSkillDecorationsForValidation(part)
      .replace(/^[:;,.\s]+|[:;,.\s]+$/g, "")
      .trim();
    clean = clean.replace(CV_SKILL_PREFIX_REGEX, "").trim();
    clean = clean.replace(CV_DURATION_ANNOTATION_REGEX, "").replace(/\s+/g, " ").trim();
    if (!isInvalidSkillTokenForValidation(clean)) {
      out.push(clean);
    }
  }
  return out;
}

function sanitizeSkillListForValidation(val: unknown, maxItems: number): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    const raw = normalizeSafeStr(item, 160);
    if (!raw) continue;
    for (const token of normalizeSkillTokensForValidation(raw)) {
      const key = token.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(token);
        if (out.length >= maxItems) return out;
      }
    }
  }
  return out;
}

function normalizeBulletKeyForValidation(text: string): string {
  return text
    .replace(/^[•●○▪■◆\-*–—›\d.)>]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function sanitizeBulletsForValidation(val: unknown, maxItems: number): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    const clean = normalizeSafeStr(item, 4000);
    if (!clean) continue;
    if (/(?:\.\.\.|…)$/.test(clean.trim())) continue;
    const key = normalizeBulletKeyForValidation(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeCvSnapshotForValidation(
  raw: unknown
): CvValidationSnapshotInput | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const language: "es" | "en" = obj.language === "en" ? "en" : "es";
  const headline = normalizeSafeStr(obj.headline, 400) || undefined;
  const summary = normalizeSafeStr(obj.summary, 12000) || undefined;
  const location = normalizeSafeStr(obj.location, 240) || undefined;

  const rawExps = Array.isArray(obj.experiences) ? obj.experiences : [];
  const experiences: CvValidationExperienceInput[] = [];
  for (const item of rawExps.slice(0, 30)) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    const company = normalizeSafeStr(e.company, 240);
    const role = normalizeSafeStr(e.role, 240);
    const period = normalizeSafeStr(e.period, 120);
    if (!company && !role) continue;
    const bullets = sanitizeBulletsForValidation(e.bullets, 30);
    const technologies = sanitizeSkillListForValidation(e.technologies, 50);

    experiences.push({
      company: company || "Sin empresa",
      role: role || "Sin rol",
      period: period || "",
      location: normalizeSafeStr(e.location, 160) || undefined,
      parallelRoleLabel: normalizeSafeStr(e.parallelRoleLabel, 160) || undefined,
      summary: normalizeSafeStr(e.summary, 4000) || undefined,
      bullets,
      technologies: technologies.length > 0 ? technologies : undefined,
    });
  }

  const cleanList = (val: unknown, maxItems: number, safetyMaxLen: number): string[] =>
    Array.isArray(val)
      ? val
          .map((x) => normalizeSafeStr(x, safetyMaxLen))
          .filter(Boolean)
          .slice(0, maxItems)
      : [];

  const skills = sanitizeSkillListForValidation(obj.skills, 250);
  const skillGroups = Array.isArray(obj.skillGroups)
    ? obj.skillGroups
        .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === "object"))
        .map((g) => ({
          category: normalizeSafeStr(g.category, 120),
          items: sanitizeSkillListForValidation(g.items, 150),
        }))
        .filter((g) => g.category && g.items.length > 0)
        .slice(0, 20)
    : undefined;
  const certifications = cleanList(obj.certifications, 40, 240);
  const education = cleanList(obj.education, 20, 240);
  const languages = cleanList(obj.languages, 20, 120);

  if (!summary && experiences.length === 0 && skills.length === 0) {
    return null;
  }

  return {
    language,
    headline,
    summary,
    location,
    experiences,
    skills,
    ...(skillGroups && skillGroups.length > 0 ? { skillGroups } : {}),
    certifications,
    education,
    languages,
  };
}

function normalizeAlignmentBucket(
  rawList: unknown,
  kind: CvAlignmentGapType,
  maxItems: number
): CvAlignmentObservation[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const out: CvAlignmentObservation[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const requirementOrAspect = clampStr(r.requirementOrAspect, 160);
    const observation = clampStr(r.observation, 400);
    const action = clampStr(r.action, 350);
    if (!requirementOrAspect || !observation || !action) continue;

    const dedupeKey = `${kind}:${requirementOrAspect.toLowerCase()}:${observation.slice(0, 40).toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const severity: CvValidationSeverity = VALID_CV_SEVERITIES.has(
      r.severity as CvValidationSeverity
    )
      ? (r.severity as CvValidationSeverity)
      : kind === "hard_filter" || kind === "experience_gap"
        ? "warning"
        : "info";

    const evidenceRaw = clampStr(r.evidenceInCv, 220);

    out.push({
      id: `${kind}_${out.length + 1}`,
      kind,
      severity,
      requirementOrAspect,
      evidenceInCv: evidenceRaw || null,
      observation,
      action,
    });

    if (out.length >= maxItems) break;
  }

  return out;
}

export function normalizeAndValidateCvValidation(
  raw: unknown,
  options: { cvLanguage: "es" | "en"; snapshotHash: string }
): OfferCvValidationResult {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawFormat = (
    obj.formatAndStyle && typeof obj.formatAndStyle === "object"
      ? obj.formatAndStyle
      : {}
  ) as Record<string, unknown>;
  const rawAlignment = (
    obj.offerAlignment && typeof obj.offerAlignment === "object"
      ? obj.offerAlignment
      : {}
  ) as Record<string, unknown>;

  const rawFormatObs = Array.isArray(rawFormat.observations)
    ? rawFormat.observations
    : [];
  const seenFormat = new Set<string>();
  const formatObservations: CvFormatObservation[] = [];

  for (const item of rawFormatObs) {
    if (!item || typeof item !== "object") continue;
    const f = item as Record<string, unknown>;
    const location = clampStr(f.location, 120);
    const issue = clampStr(f.issue, 350);
    const suggestion = clampStr(f.suggestion, 350);
    if (!location || !issue || !suggestion) continue;

    const category: CvFormatObservationCategory = VALID_CV_FORMAT_CATEGORIES.has(
      f.category as CvFormatObservationCategory
    )
      ? (f.category as CvFormatObservationCategory)
      : "formatting";

    const severity: CvValidationSeverity = VALID_CV_SEVERITIES.has(
      f.severity as CvValidationSeverity
    )
      ? (f.severity as CvValidationSeverity)
      : "warning";

    const dedupeKey = `${category}:${location.toLowerCase()}:${issue.slice(0, 40).toLowerCase()}`;
    if (seenFormat.has(dedupeKey)) continue;
    seenFormat.add(dedupeKey);

    formatObservations.push({
      id: `fmt_${formatObservations.length + 1}`,
      category,
      severity,
      location,
      issue,
      suggestion,
    });

    if (formatObservations.length >= 8) break;
  }

  const formatSummary =
    clampStr(rawFormat.summary, 500) ||
    (options.cvLanguage === "en"
      ? "Format and structure review completed."
      : "Revisión de formato y estructura completada.");

  const alignmentSummary =
    clampStr(rawAlignment.summary, 500) ||
    (options.cvLanguage === "en"
      ? "Offer alignment review completed."
      : "Revisión de ajuste a la oferta completada.");

  return {
    evaluatedAt: Date.now(),
    cvLanguage: options.cvLanguage,
    snapshotHash: options.snapshotHash,
    formatAndStyle: {
      summary: formatSummary,
      observations: formatObservations,
    },
    offerAlignment: {
      summary: alignmentSummary,
      strengths: normalizeAlignmentBucket(rawAlignment.strengths, "strength", 6),
      narrativeGaps: normalizeAlignmentBucket(
        rawAlignment.narrativeGaps,
        "narrative_gap",
        6
      ),
      experienceGaps: normalizeAlignmentBucket(
        rawAlignment.experienceGaps,
        "experience_gap",
        6
      ),
      hardFilters: normalizeAlignmentBucket(rawAlignment.hardFilters, "hard_filter", 5),
    },
  };
}
