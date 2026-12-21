import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI } from "@google/genai";
import * as dotenv from "dotenv";
import { cleanOfferText } from "./textCleaner";
import {
  OFFER_CV_VALIDATE_RESPONSE_SCHEMA,
  OFFER_CV_VALIDATE_SCHEMA_VERSION,
  OfferCvValidationResult,
  OfferParserQuota,
} from "./offerSchema";
import {
  AI_KEY_SECRETS,
  CACHE_TTL_MS,
  computeCompositeHash,
  consumeMonthlyQuota,
  DEFAULT_MODEL,
  FIRESTORE_DATABASE_ID,
  formatBackendQuotaExceededMessage,
  getCurrentPeriodKey,
  isGeminiRateLimitError,
  normalizeAndValidateCvValidation,
  normalizeRequirementsInput,
  preCheckMonthlyQuota,
  readCurrentQuotaSummary,
  resolveAllowedOrigins,
  resolveGeminiApiKeyForPlan,
  resolveUserPlanQuotaLimits,
  sanitizeCvSnapshotForValidation,
  verifyOfferRequestAuth,
} from "./offerAiInfra";

dotenv.config();

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

export const VALIDATE_CV_SYSTEM_INSTRUCTION = `Audit a candidate's tailored CV_SNAPSHOT against the target JOB_OFFER (OFFER_TEXT and OFFER_REQUIREMENTS) and return concrete, actionable observations in TWO separate fronts.

STRICT GROUNDING & ZERO HALLUCINATION RULES:
- Base EVERY observation EXCLUSIVELY on CV_SNAPSHOT, JOB_OFFER, and TODAY_DATE.
- NEVER invent experiences, metrics, languages, locations, visas, or offer requirements not present in the input.
- Write all summaries, issues, observations, and actions in the language indicated by UI_LANGUAGE ("es" -> Spanish, "en" -> English). Keep exact quotes/locations as they appear in CV_SNAPSHOT.
- Be concrete and specific (cite exact company/role/bullet/skill/requirement). Avoid generic platitudes.

FRONT 1 — formatAndStyle (Format, structure, and style of CV_SNAPSHOT):
- Inspect for:
  1. formatting / truncation: duplicated bullets, bullets truncated with "...", unclosed parentheses or cut-off lists in skills/summaries, broken punctuation.
  2. duplication: excessive repetition of the same technology or generic filler phrases.
  3. chronology / role_clarity:
     - Use TODAY_DATE (YYYY-MM-DD) as the authoritative current date. Only flag a date as future if it is strictly after TODAY_DATE. Never treat dates on or before TODAY_DATE as future dates.
     - Verify reverse chronological order across CV_SNAPSHOT.experiences (current/most recent roles first, older roles below). Flag out-of-order entries as "chronology".
     - Respect legitimate parallel roles: if an experience has "parallelRoleLabel" set or clearly represents a parallel track (e.g., consulting, advisory, teaching, independent product/project alongside primary employment), do NOT flag it as an invalid overlap or conflicting "Actualidad"/"Present". Only flag unexplained overlapping full-time roles or missing parallel context.
     - Flag mixing languages within the same section or unclear distinction between primary employment, consulting, and personal products when parallel context is missing.
  4. ats_conciseness: clarity, conciseness, and scannability for human recruiters and ATS.
- Return at most 8 high-signal observations. If none apply in a category, do not invent issues.

FRONT 2 — offerAlignment (Deep profile fit & narrative alignment beyond keywords):
- Evaluate substantive fit against JOB_OFFER:
  1. strengths (max 6): What genuinely weighs in favor of the candidate for this specific role/context.
  2. narrativeGaps (max 6): Experience/evidence that ALREADY EXISTS in CV_SNAPSHOT, but whose framing/emphasis is missing or weak for this offer (e.g., customer-facing focus, handling ambiguous problems, end-to-end delivery vs. internal-only architecture). Clearly state what exists in CV_SNAPSHOT and how to reframe it.
     - SEVERITY CALIBRATION FOR narrativeGaps:
       * "warning": ONLY when a CORE / must-have requirement of JOB_OFFER has weak or buried framing in CV_SNAPSHOT that could cause a recruiter to overlook central fit.
       * "info": Secondary reframing, optional emphasis, or nice-to-have keyword alignment (e.g., mentioning TDD, specific cloud/tooling phrasing when equivalent experience is already clear).
       * Return [] (empty array) if the candidate's narrative and evidence already align solidly with JOB_OFFER. NEVER invent filler narrativeGaps just to populate the list.
  3. experienceGaps (max 6): Real missing experience, domain, or stack depth required by JOB_OFFER with NO evidence in CV_SNAPSHOT. Do NOT confuse this with narrativeGaps.
  4. hardFilters (max 5): Concrete eligibility/filter risks (language proficiency, location/relocation, work authorization/visa, required years of experience, work modality). Only flag if explicitly relevant between JOB_OFFER and CV_SNAPSHOT.`;

export function buildValidateCvPromptPayload(params: {
  uiLanguage: "es" | "en";
  todayDate?: string;
  offerRole?: string;
  offerCompany?: string;
  offerLocation?: string;
  offerModality?: string;
  requirements: { label: string; priority: string; category?: string }[];
  offerText: string;
  cvSnapshot: ReturnType<typeof sanitizeCvSnapshotForValidation>;
}) {
  return {
    UI_LANGUAGE: params.uiLanguage,
    TODAY_DATE: params.todayDate || new Date().toISOString().slice(0, 10),
    JOB_OFFER: {
      role: params.offerRole || undefined,
      company: params.offerCompany || undefined,
      location: params.offerLocation || undefined,
      modality: params.offerModality || undefined,
      requirements: params.requirements.map((r) => ({
        label: r.label,
        priority: r.priority,
        category: r.category,
      })),
      offerText: params.offerText,
    },
    CV_SNAPSHOT: params.cvSnapshot,
  };
}

export const validateCvAgainstOffer = onRequest(
  {
    cors: resolveAllowedOrigins(),
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 45,
    memory: "256MiB",
    secrets: AI_KEY_SECRETS,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: `Método ${req.method} no permitido.` });
      return;
    }

    const uid = await verifyOfferRequestAuth(req, res);
    if (!uid) return;

    const cvSnapshot = sanitizeCvSnapshotForValidation(req.body?.cvSnapshot);
    if (!cvSnapshot) {
      res.status(400).json({
        error: "Debes proporcionar un CV generado o seleccionado válido para validar.",
      });
      return;
    }

    const rawOfferText =
      typeof req.body?.offerText === "string" ? req.body.offerText : "";
    const cleanedOffer = cleanOfferText(rawOfferText);
    const requirements = normalizeRequirementsInput(req.body?.requirements);

    if (cleanedOffer.cleanedText.length < 40 && requirements.length === 0) {
      res.status(400).json({
        error:
          "La oferta necesita al menos una descripción o requisitos definidos para validar el CV.",
      });
      return;
    }

    const offerRole =
      typeof req.body?.offerRole === "string" ? req.body.offerRole.trim().slice(0, 140) : "";
    const offerCompany =
      typeof req.body?.offerCompany === "string"
        ? req.body.offerCompany.trim().slice(0, 140)
        : "";
    const offerLocation =
      typeof req.body?.offerLocation === "string"
        ? req.body.offerLocation.trim().slice(0, 120)
        : "";
    const offerModality =
      typeof req.body?.offerModality === "string"
        ? req.body.offerModality.trim().slice(0, 60)
        : "";
    const uiLanguage: "es" | "en" = req.body?.uiLanguage === "en" ? "en" : "es";

    const snapshotHash = computeCompositeHash({
      cvSnapshot,
      offerText: cleanedOffer.cleanedText,
      offerRole,
      offerCompany,
      offerLocation,
      offerModality,
      requirements,
    });

    const cacheHash = computeCompositeHash({
      snapshotHash,
      uiLanguage,
      schemaVersion: OFFER_CV_VALIDATE_SCHEMA_VERSION,
    });

    const modelName = (process.env.OFFER_PARSER_MODEL || DEFAULT_MODEL).trim();
    const db = getFirestore(FIRESTORE_DATABASE_ID);
    const { effectivePlan, monthlyParseLimit: monthlyLimit, monthlyTokenCap } =
      await resolveUserPlanQuotaLimits(db, uid);
    const periodKey = getCurrentPeriodKey();
    const usageRef = db
      .collection("users")
      .doc(uid)
      .collection("usage")
      .doc(periodKey);
    const cacheRef = db.collection("parsedOfferCache").doc(`cvval_${cacheHash}`);

    // Cache lookup (0 tokens, no quota consumed)
    try {
      const cacheSnap = await cacheRef.get();
      if (cacheSnap.exists) {
        const cacheData = cacheSnap.data();
        const expiresAt =
          typeof cacheData?.expiresAt === "number" ? cacheData.expiresAt : 0;
        if (expiresAt > Date.now() && cacheData?.validation) {
          const quota: OfferParserQuota = await readCurrentQuotaSummary(
            usageRef,
            monthlyLimit,
            monthlyTokenCap
          );
          res.status(200).json({
            validation: cacheData.validation as OfferCvValidationResult,
            quota,
            cached: true,
            usage: {
              model: modelName,
              cached: true,
              promptTokens: 0,
              outputTokens: 0,
              totalTokens: 0,
            },
          });
          return;
        }
      }
    } catch (cacheReadErr) {
      console.warn("[validateCvAgainstOffer] Cache read failed, continuing:", cacheReadErr);
    }

    // Monthly quota pre-check
    try {
      const preCheck = await preCheckMonthlyQuota(usageRef, monthlyLimit, monthlyTokenCap);
      if (preCheck.exceeded) {
        res.status(429).json({
          error: formatBackendQuotaExceededMessage(preCheck.quota),
          code: "MONTHLY_QUOTA_EXCEEDED",
          quota: preCheck.quota,
        });
        return;
      }
    } catch (preCheckErr) {
      console.error("[validateCvAgainstOffer] Quota pre-check failed:", preCheckErr);
      res.status(500).json({
        error: "No se pudo verificar tu cuota mensual. Inténtalo de nuevo.",
      });
      return;
    }

    const { apiKey, keyTier } = resolveGeminiApiKeyForPlan(effectivePlan);
    if (!apiKey) {
      res.status(keyTier === "free" ? 429 : 503).json({
        code: keyTier === "free" ? "AI_RATE_LIMITED" : "GEMINI_API_KEY_MISSING",
        error:
          keyTier === "free"
            ? "La cuota gratuita de IA está temporalmente saturada. Espera unos minutos o actualiza a Pro/Power."
            : "El servicio de validación de CV con IA no está configurado.",
      });
      return;
    }

    const promptPayload = buildValidateCvPromptPayload({
      uiLanguage,
      offerRole,
      offerCompany,
      offerLocation,
      offerModality,
      requirements,
      offerText: cleanedOffer.cleanedText,
      cvSnapshot,
    });

    let validation: OfferCvValidationResult;
    let promptTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: modelName,
        contents: JSON.stringify(promptPayload),
        config: {
          systemInstruction: VALIDATE_CV_SYSTEM_INSTRUCTION,
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: OFFER_CV_VALIDATE_RESPONSE_SCHEMA,
        },
      });

      const usageMeta = response.usageMetadata;
      promptTokens =
        typeof usageMeta?.promptTokenCount === "number" ? usageMeta.promptTokenCount : 0;
      outputTokens =
        typeof usageMeta?.candidatesTokenCount === "number"
          ? usageMeta.candidatesTokenCount
          : 0;
      totalTokens =
        typeof usageMeta?.totalTokenCount === "number"
          ? usageMeta.totalTokenCount
          : promptTokens + outputTokens;

      const rawText = (response.text || "").trim();
      if (!rawText) {
        throw new Error("EMPTY_LLM_RESPONSE");
      }

      const rawJson = JSON.parse(rawText);
      validation = normalizeAndValidateCvValidation(rawJson, {
        cvLanguage: cvSnapshot.language,
        snapshotHash,
      });
    } catch (llmErr) {
      console.error("[validateCvAgainstOffer] LLM validation failed:", llmErr);
      if (isGeminiRateLimitError(llmErr)) {
        res.status(429).json({
          code: "AI_RATE_LIMITED",
          error:
            keyTier === "free"
              ? "Se alcanzó el límite temporal del plan gratuito. Espera unos instantes o actualiza a Pro/Power."
              : "Límite temporal de peticiones de IA alcanzado. Reintenta en unos segundos.",
        });
        return;
      }
      res.status(502).json({
        error:
          "No pudimos validar el CV contra la oferta en este momento. Inténtalo de nuevo.",
      });
      return;
    }

    let quotaSummary: OfferParserQuota;
    try {
      quotaSummary = await consumeMonthlyQuota({
        db,
        usageRef,
        period: periodKey,
        monthlyParseLimit: monthlyLimit,
        monthlyTokenCap,
        promptTokens,
        outputTokens,
        totalTokens,
      });
    } catch (txErr) {
      if (txErr instanceof Error && txErr.message === "MONTHLY_QUOTA_EXCEEDED") {
        const latestQuota = await readCurrentQuotaSummary(
          usageRef,
          monthlyLimit,
          monthlyTokenCap
        );
        res.status(429).json({
          code: "MONTHLY_QUOTA_EXCEEDED",
          error: formatBackendQuotaExceededMessage(latestQuota),
          quota: latestQuota,
        });
        return;
      }
      console.error("[validateCvAgainstOffer] Usage transaction failed:", txErr);
      quotaSummary = await readCurrentQuotaSummary(
        usageRef,
        monthlyLimit,
        monthlyTokenCap
      );
    }

    try {
      await cacheRef.set({
        hash: cacheHash,
        schemaVersion: OFFER_CV_VALIDATE_SCHEMA_VERSION,
        model: modelName,
        validation,
        createdAt: Date.now(),
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
    } catch (cacheWriteErr) {
      console.warn("[validateCvAgainstOffer] Cache write failed:", cacheWriteErr);
    }

    res.status(200).json({
      validation,
      quota: quotaSummary,
      cached: false,
      usage: {
        model: modelName,
        cached: false,
        promptTokens,
        outputTokens,
        totalTokens,
      },
    });
  }
);
