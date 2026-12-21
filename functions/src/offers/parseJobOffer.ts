import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI } from "@google/genai";
import * as dotenv from "dotenv";
import { cleanOfferText, computeOfferHash } from "./textCleaner";
import {
  normalizeParsedOffer,
  OFFER_PARSE_AND_MATCH_RESPONSE_SCHEMA,
  OFFER_PARSE_AND_MATCH_SCHEMA_VERSION,
  OFFER_RESPONSE_SCHEMA,
  OFFER_SCHEMA_VERSION,
  OfferHonestAlignment,
  OfferParserQuota,
  ParsedJobOffer,
} from "./offerSchema";
import {
  AI_KEY_SECRETS,
  buildRequirementsFromParsedOfferBackend,
  CACHE_TTL_MS,
  computeCompositeHash,
  consumeMonthlyQuota,
  DEFAULT_MODEL,
  FIRESTORE_DATABASE_ID,
  formatBackendQuotaExceededMessage,
  getCurrentPeriodKey,
  isGeminiRateLimitError,
  normalizeAndValidateAlignment,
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

const PARSE_ONLY_SYSTEM_INSTRUCTION = `Extract structured facts from the job posting into the JSON schema.
Rules:
- Extract ONLY facts explicitly present in the text. Never invent dates, salaries, companies, or requirements.
- If a field is missing or unclear, return null (or "unknown" / empty array as required by schema).
- Resolve relative dates (e.g. "hace 3 días", "2 days ago") to YYYY-MM-DD ONLY if capturedAt is provided; otherwise null.
- Keep list items concise (max 3-5 words per item).
- For workMode: always classify as "remote" if full remote work is an available option (including "remote or hybrid" / "remote/office"); use "hybrid" only when partial on-site attendance is required.
- redFlags: max 4 concise items only if genuinely present (e.g. ambiguous hybrid/onsite, unpaid trial, legacy stack without plan).`;

const PARSE_AND_MATCH_SYSTEM_INSTRUCTION = `${PARSE_ONLY_SYSTEM_INSTRUCTION}

Additionally, evaluate semantic multilingual alignment between the extracted offer stack/requirements (core, aiTools, niceToHave) and the candidate's VAULT_SUMMARY:
- Match across languages (e.g. Spanish <-> English) and genuine technical equivalents (e.g. "K8s" <-> "Kubernetes", "PostgreSQL" <-> "Postgres").
- ZERO HALLUCINATION RULE: Only cite evidence that exists in VAULT_SUMMARY.
  - For kind="experience": MUST use an exact "id" from VAULT_SUMMARY.experiences.
  - For kind="log": MUST use an exact "id" from VAULT_SUMMARY.logs.
  - For kind="certification": MUST use an exact "id" from VAULT_SUMMARY.certifications.
  - For kind="skill": MUST match a skill present in VAULT_SUMMARY.skills.
  - For kind="cv": ONLY if VAULT_SUMMARY.cvSummary or VAULT_SUMMARY.languages supports it.
- Classify each requirement into:
  - matched: direct verified evidence in VAULT_SUMMARY.
  - partial: transferable or adjacent experience, explaining residualGap honestly.
  - gap: no direct or transferable evidence in VAULT_SUMMARY.
- Keep explanations concise (1-2 sentences, in the offer's or Spanish user language).

Additionally, generate "tailoredSummary" (a concise ATS-ready Professional Summary / Profile Introduction tailored to this offer):
- Length & style: STRICTLY 2 to 4 concise sentences (target 450-700 characters, NEVER exceed 800 characters). Single paragraph, neutral ATS professional tone (avoid first-person pronouns like "Yo" or "I", emojis, bullet lists, or greetings).
- Language: Write in the primary language of the job posting (if ambiguous, use the language of VAULT_SUMMARY).
- Content: Highlight ONLY verified roles, domains, matched/transferable stack, certifications, and real measurable impacts present in VAULT_SUMMARY that best align with the offer's role and requirements.
- STRICT ZERO HALLUCINATION RULE: NEVER claim gap technologies, unverified years of experience, companies, degrees, certifications, or metrics that do not explicitly exist in VAULT_SUMMARY. If VAULT_SUMMARY has no relevant evidence at all, return null.`;

function normalizeCapturedAt(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

export const parseJobOffer = onRequest(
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

    // 2. Layer 1: Deterministic text cleaning & validation (0 tokens)
    const rawText = typeof req.body?.rawText === "string" ? req.body.rawText : "";
    const capturedAt = normalizeCapturedAt(req.body?.capturedAt);
    const vaultSummary = sanitizeVaultMatchSummary(req.body?.vaultSummary);
    const isParseAndMatch = Boolean(vaultSummary);

    const cleaned = cleanOfferText(rawText);
    if (cleaned.isTooShort) {
      res.status(400).json({
        code: "OFFER_TEXT_TOO_SHORT",
        error:
          "El texto de la oferta es demasiado corto. Pega al menos 80 caracteres útiles.",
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

    const schemaVersion = isParseAndMatch
      ? OFFER_PARSE_AND_MATCH_SCHEMA_VERSION
      : OFFER_SCHEMA_VERSION;
    const hash = isParseAndMatch
      ? computeCompositeHash({
          mode: "parse_and_match",
          schemaVersion,
          cleanedText: cleaned.cleanedText,
          vaultSummary,
        })
      : computeOfferHash(cleaned.cleanedText, OFFER_SCHEMA_VERSION);

    // 3. Layer 2: SHA-256 cache lookup (0 tokens, 0 quota consumed)
    const cacheRef = db.collection("parsedOfferCache").doc(hash);
    try {
      const cacheSnap = await cacheRef.get();
      if (cacheSnap.exists) {
        const cacheData = cacheSnap.data();
        const expiresAt =
          typeof cacheData?.expiresAt === "number" ? cacheData.expiresAt : 0;
        if (
          cacheData?.schemaVersion === schemaVersion &&
          expiresAt > Date.now() &&
          cacheData?.offer &&
          (!isParseAndMatch || cacheData?.alignment)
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

          const cachedTailoredSummary =
            isParseAndMatch && vaultSummary
              ? normalizeTailoredSummary(cacheData.tailoredSummary, vaultSummary)
              : undefined;

          res.status(200).json({
            offer: normalizeParsedOffer(cacheData.offer),
            ...(isParseAndMatch && cacheData.alignment
              ? { alignment: cacheData.alignment as OfferHonestAlignment }
              : {}),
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
      console.warn("[parseJobOffer] Cache read failed, continuing:", cacheReadErr);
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
          error: `${formatBackendQuotaExceededMessage(preCheck.quota)} Puedes seguir cargando la oferta manualmente.`,
          quota: preCheck.quota,
        });
        return;
      }
    } catch (preCheckErr) {
      console.error("[parseJobOffer] Quota pre-check failed:", preCheckErr);
      res.status(500).json({ error: "No se pudo verificar la cuota mensual." });
      return;
    }

    // 5. Layer 3: Structured Outputs extraction (+ optional match) via @google/genai
    const { apiKey, keyTier } = resolveGeminiApiKeyForPlan(effectivePlan);
    if (!apiKey) {
      res.status(keyTier === "free" ? 429 : 503).json({
        code: keyTier === "free" ? "AI_RATE_LIMITED" : "GEMINI_API_KEY_MISSING",
        error:
          keyTier === "free"
            ? "La cuota gratuita de IA está temporalmente saturada. Espera unos minutos, completa los campos manualmente o actualiza a Pro/Power."
            : "El servicio de análisis con IA no está configurado. Puedes completar los campos manualmente.",
      });
      return;
    }

    const modelName =
      (process.env.OFFER_PARSER_MODEL || "").trim() || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });

    const baseOfferPrompt = capturedAt
      ? `capturedAt: ${capturedAt}\n\n${cleaned.cleanedText}`
      : cleaned.cleanedText;

    const userPrompt = isParseAndMatch
      ? `${baseOfferPrompt}\n\nVAULT_SUMMARY:\n${JSON.stringify(vaultSummary)}`
      : baseOfferPrompt;

    let parsedOffer: ParsedJobOffer;
    let alignment: OfferHonestAlignment | undefined;
    let tailoredSummary: string | undefined;
    let promptTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config: {
          systemInstruction: isParseAndMatch
            ? PARSE_AND_MATCH_SYSTEM_INSTRUCTION
            : PARSE_ONLY_SYSTEM_INSTRUCTION,
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: isParseAndMatch
            ? OFFER_PARSE_AND_MATCH_RESPONSE_SCHEMA
            : OFFER_RESPONSE_SCHEMA,
        },
      });

      const rawJson = (response.text || "").trim();
      if (!rawJson) {
        throw new Error("EMPTY_LLM_RESPONSE");
      }

      const parsedJson = JSON.parse(rawJson) as Record<string, unknown>;
      if (isParseAndMatch && vaultSummary) {
        parsedOffer = normalizeParsedOffer(parsedJson.offer);
        const extractedReqs = buildRequirementsFromParsedOfferBackend(parsedOffer);
        alignment = normalizeAndValidateAlignment(
          parsedJson.alignment,
          extractedReqs,
          vaultSummary
        );
        tailoredSummary = normalizeTailoredSummary(
          parsedJson.tailoredSummary,
          vaultSummary
        );
      } else {
        parsedOffer = normalizeParsedOffer(parsedJson);
      }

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
      console.error("[parseJobOffer] LLM extraction failed:", llmErr);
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
        code: "LLM_EXTRACTION_FAILED",
        error:
          "No se pudo analizar la oferta automáticamente. Puedes completar los campos manualmente.",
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
          error: `${formatBackendQuotaExceededMessage(latestQuota)} Puedes seguir cargando la oferta manualmente.`,
          quota: latestQuota,
        });
        return;
      }
      console.error("[parseJobOffer] Usage transaction failed:", txErr);
      res.status(500).json({ error: "Error al registrar el procesamiento." });
      return;
    }

    // 7. Store in SHA-256 cache (best-effort)
    const now = Date.now();
    try {
      await cacheRef.set({
        schemaVersion,
        model: modelName,
        offer: parsedOffer,
        ...(alignment ? { alignment } : {}),
        ...(tailoredSummary ? { tailoredSummary } : {}),
        createdAt: now,
        expiresAt: now + CACHE_TTL_MS,
      });
    } catch (cacheWriteErr) {
      console.warn("[parseJobOffer] Cache write failed:", cacheWriteErr);
    }

    res.status(200).json({
      offer: parsedOffer,
      ...(alignment ? { alignment } : {}),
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
