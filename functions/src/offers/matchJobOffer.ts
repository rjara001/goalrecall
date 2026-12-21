import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI } from "@google/genai";
import * as dotenv from "dotenv";
import {
  OFFER_MATCH_RESPONSE_SCHEMA,
  OFFER_MATCH_SCHEMA_VERSION,
  OfferHonestAlignment,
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
  normalizeAndValidateAlignment,
  normalizeRequirementsInput,
  normalizeTailoredSummary,
  preCheckMonthlyQuota,
  readCurrentQuotaSummary,
  resolveAllowedOrigins,
  resolveGeminiApiKeyForPlan,
  resolveUserPlanQuotaLimits,
  sanitizeVaultMatchSummary,
  verifyOfferRequestAuth,
} from "./offerAiInfra";

dotenv.config();

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

const MATCH_ONLY_SYSTEM_INSTRUCTION = `Evaluate honest multilingual semantic alignment between the provided OFFER_REQUIREMENTS and the candidate's VAULT_SUMMARY.
Rules:
- Match across languages (e.g. Spanish <-> English) and genuine technical equivalents (e.g. "K8s" <-> "Kubernetes", "PostgreSQL" <-> "Postgres", "CI/CD" <-> "GitHub Actions").
- ZERO HALLUCINATION RULE: Only cite evidence that exists in VAULT_SUMMARY.
  - For kind="experience": MUST use an exact "id" from VAULT_SUMMARY.experiences.
  - For kind="log": MUST use an exact "id" from VAULT_SUMMARY.logs.
  - For kind="certification": MUST use an exact "id" from VAULT_SUMMARY.certifications.
  - For kind="skill": MUST match a skill present in VAULT_SUMMARY.skills.
  - For kind="cv": ONLY if VAULT_SUMMARY.cvSummary or VAULT_SUMMARY.languages supports it.
- Classify EVERY requirement from OFFER_REQUIREMENTS (preserving its requirementId and requirementLabel) into:
  - matched: direct verified evidence in VAULT_SUMMARY.
  - partial: transferable or adjacent experience, explaining residualGap honestly.
  - gap: no direct or transferable evidence in VAULT_SUMMARY.
- Keep explanations concise (1-2 sentences).

Additionally, generate "tailoredSummary" (a concise ATS-ready Professional Summary / Profile Introduction tailored to this offer):
- Length & style: STRICTLY 2 to 4 concise sentences (target 450-700 characters, NEVER exceed 800 characters). Single paragraph, neutral ATS professional tone (avoid first-person pronouns like "Yo" or "I", emojis, bullet lists, or greetings).
- Language: Write in the primary language of OFFER_ROLE / OFFER_SUMMARY / OFFER_REQUIREMENTS (if ambiguous, use the language of VAULT_SUMMARY).
- Content: Highlight ONLY verified roles, domains, matched/transferable stack, certifications, and real measurable impacts present in VAULT_SUMMARY that best align with the offer's role and requirements.
- STRICT ZERO HALLUCINATION RULE: NEVER claim gap technologies, unverified years of experience, companies, degrees, certifications, or metrics that do not explicitly exist in VAULT_SUMMARY. If VAULT_SUMMARY has no relevant evidence at all, return null.`;

export const matchJobOffer = onRequest(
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

    // 1. Mandatory Firebase Auth verification
    const uid = await verifyOfferRequestAuth(req, res);
    if (!uid) return;

    // 2. Validate inputs (0 tokens)
    const requirements = normalizeRequirementsInput(req.body?.requirements);
    const vaultSummary = sanitizeVaultMatchSummary(req.body?.vaultSummary);
    const offerRole =
      typeof req.body?.offerRole === "string"
        ? req.body.offerRole.trim().slice(0, 160)
        : "";
    const offerSummary =
      typeof req.body?.offerSummary === "string"
        ? req.body.offerSummary.trim().slice(0, 600)
        : "";

    if (!vaultSummary) {
      res.status(400).json({
        code: "INVALID_VAULT_SUMMARY",
        error: "Se requiere el resumen de tu bóveda para ejecutar el match.",
      });
      return;
    }

    if (requirements.length === 0) {
      res.status(400).json({
        code: "NO_REQUIREMENTS",
        error: "La oferta no tiene requisitos definidos para evaluar.",
      });
      return;
    }

    const db = getFirestore(admin.app(), FIRESTORE_DATABASE_ID);
    const period = getCurrentPeriodKey();
    const { effectivePlan, monthlyParseLimit, monthlyTokenCap } = await resolveUserPlanQuotaLimits(db, uid);

    const usageRef = db
      .collection("users")
      .doc(uid)
      .collection("usage")
      .doc(period);

    // 3. Layer 2: SHA-256 cache lookup (0 tokens, 0 quota consumed)
    const hash = computeCompositeHash({
      mode: "match",
      schemaVersion: OFFER_MATCH_SCHEMA_VERSION,
      offerRole,
      offerSummary,
      requirements: requirements.map((r) => ({
        id: r.id,
        label: r.label,
        priority: r.priority,
      })),
      vaultSummary,
    });
    const cacheRef = db.collection("parsedOfferCache").doc(hash);

    try {
      const cacheSnap = await cacheRef.get();
      if (cacheSnap.exists) {
        const cacheData = cacheSnap.data();
        const expiresAt =
          typeof cacheData?.expiresAt === "number" ? cacheData.expiresAt : 0;
        if (
          cacheData?.schemaVersion === OFFER_MATCH_SCHEMA_VERSION &&
          expiresAt > Date.now() &&
          cacheData?.alignment
        ) {
          const quota = await readCurrentQuotaSummary(
            usageRef,
            monthlyParseLimit,
            monthlyTokenCap
          );
          const cachedModel =
            typeof cacheData.model === "string" && cacheData.model.trim()
              ? cacheData.model.trim()
              : DEFAULT_MODEL;

          const cachedTailoredSummary = normalizeTailoredSummary(
            cacheData.tailoredSummary,
            vaultSummary
          );

          res.status(200).json({
            alignment: {
              ...(cacheData.alignment as OfferHonestAlignment),
              evaluatedAt: Date.now(),
            },
            ...(cachedTailoredSummary ? { tailoredSummary: cachedTailoredSummary } : {}),
            quota,
            cached: true,
            usage: {
              model: cachedModel,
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
      console.warn("[matchJobOffer] Cache read failed, continuing:", cacheReadErr);
    }

    // 4. Pre-check quota before calling LLM
    try {
      const preCheck = await preCheckMonthlyQuota(
        usageRef,
        monthlyParseLimit,
        monthlyTokenCap
      );
      if (preCheck.exceeded) {
        res.status(429).json({
          code: "MONTHLY_QUOTA_EXCEEDED",
          error: `${formatBackendQuotaExceededMessage(preCheck.quota)} Puedes usar el match determinista local sin costo.`,
          quota: preCheck.quota,
        });
        return;
      }
    } catch (preCheckErr) {
      console.error("[matchJobOffer] Quota pre-check failed:", preCheckErr);
      res.status(500).json({ error: "No se pudo verificar la cuota mensual." });
      return;
    }

    // 5. Layer 3: Gemini Structured Outputs semantic match
    const { apiKey, keyTier } = resolveGeminiApiKeyForPlan(effectivePlan);
    if (!apiKey) {
      res.status(keyTier === "free" ? 429 : 503).json({
        code: keyTier === "free" ? "AI_RATE_LIMITED" : "GEMINI_API_KEY_MISSING",
        error:
          keyTier === "free"
            ? "La cuota gratuita de IA está temporalmente saturada. Puedes usar el match local o actualizar a Pro/Power."
            : "El servicio de match con IA no está configurado.",
      });
      return;
    }

    const modelName =
      (process.env.OFFER_PARSER_MODEL || "").trim() || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });

    const userPrompt = [
      offerRole ? `OFFER_ROLE: ${offerRole}` : "",
      offerSummary ? `OFFER_SUMMARY: ${offerSummary}` : "",
      `OFFER_REQUIREMENTS:\n${JSON.stringify(
        requirements.map((r) => ({
          requirementId: r.id,
          requirementLabel: r.label,
          priority: r.priority,
        }))
      )}`,
      `VAULT_SUMMARY:\n${JSON.stringify(vaultSummary)}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    let alignment: OfferHonestAlignment;
    let tailoredSummary: string | undefined;
    let promptTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config: {
          systemInstruction: MATCH_ONLY_SYSTEM_INSTRUCTION,
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: OFFER_MATCH_RESPONSE_SCHEMA,
        },
      });

      const rawJson = (response.text || "").trim();
      if (!rawJson) {
        throw new Error("EMPTY_LLM_RESPONSE");
      }

      const parsedJson = JSON.parse(rawJson) as Record<string, unknown>;
      alignment = normalizeAndValidateAlignment(
        parsedJson.alignment ?? parsedJson,
        requirements,
        vaultSummary
      );
      tailoredSummary = normalizeTailoredSummary(
        parsedJson.tailoredSummary,
        vaultSummary
      );

      const meta = response.usageMetadata;
      promptTokens =
        typeof meta?.promptTokenCount === "number" ? meta.promptTokenCount : 0;
      outputTokens =
        typeof meta?.candidatesTokenCount === "number"
          ? meta.candidatesTokenCount
          : 0;
      totalTokens =
        typeof meta?.totalTokenCount === "number"
          ? meta.totalTokenCount
          : promptTokens + outputTokens;
    } catch (llmErr) {
      console.error("[matchJobOffer] LLM match failed:", llmErr);
      if (isGeminiRateLimitError(llmErr)) {
        res.status(429).json({
          code: "AI_RATE_LIMITED",
          error:
            keyTier === "free"
              ? "Se alcanzó el límite temporal del plan gratuito. Usa el match local o actualiza a Pro/Power."
              : "Límite temporal de peticiones de IA alcanzado. Reintenta en unos segundos.",
        });
        return;
      }
      res.status(502).json({
        code: "LLM_MATCH_FAILED",
        error:
          "No se pudo ejecutar el match semántico con IA. Puedes usar el motor local.",
      });
      return;
    }

    // 6. Layer 4: Atomic quota & token audit update in Firestore (1 unit per LLM call)
    let updatedQuota: OfferParserQuota;
    try {
      updatedQuota = await consumeMonthlyQuota({
        db,
        usageRef,
        period,
        monthlyParseLimit,
        monthlyTokenCap,
        promptTokens,
        outputTokens,
        totalTokens,
      });
    } catch (txErr) {
      if (txErr instanceof Error && txErr.message === "MONTHLY_QUOTA_EXCEEDED") {
        const latestQuota = await readCurrentQuotaSummary(
          usageRef,
          monthlyParseLimit,
          monthlyTokenCap
        );
        res.status(429).json({
          code: "MONTHLY_QUOTA_EXCEEDED",
          error: `${formatBackendQuotaExceededMessage(latestQuota)} Puedes usar el match determinista local sin costo.`,
          quota: latestQuota,
        });
        return;
      }
      console.error("[matchJobOffer] Usage transaction failed:", txErr);
      res.status(500).json({ error: "Error al registrar el procesamiento." });
      return;
    }

    // 7. Store in SHA-256 cache (best-effort)
    const now = Date.now();
    try {
      await cacheRef.set({
        schemaVersion: OFFER_MATCH_SCHEMA_VERSION,
        model: modelName,
        alignment,
        ...(tailoredSummary ? { tailoredSummary } : {}),
        createdAt: now,
        expiresAt: now + CACHE_TTL_MS,
      });
    } catch (cacheWriteErr) {
      console.warn("[matchJobOffer] Cache write failed:", cacheWriteErr);
    }

    res.status(200).json({
      alignment,
      ...(tailoredSummary ? { tailoredSummary } : {}),
      quota: updatedQuota,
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
