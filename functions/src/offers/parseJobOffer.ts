import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI } from "@google/genai";
import * as dotenv from "dotenv";
import { cleanOfferText, computeOfferHash } from "./textCleaner";
import {
  normalizeParsedOffer,
  OFFER_RESPONSE_SCHEMA,
  OFFER_SCHEMA_VERSION,
  OfferParserQuota,
  ParsedJobOffer,
} from "./offerSchema";

dotenv.config();

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_MONTHLY_PARSE_LIMIT = 15;
const DEFAULT_MONTHLY_TOKEN_CAP = 75_000;

const SYSTEM_INSTRUCTION = `Extract structured facts from the job posting into the JSON schema.
Rules:
- Extract ONLY facts explicitly present in the text. Never invent dates, salaries, companies, or requirements.
- If a field is missing or unclear, return null (or "unknown" / empty array as required by schema).
- Resolve relative dates (e.g. "hace 3 días", "2 days ago") to YYYY-MM-DD ONLY if capturedAt is provided; otherwise null.
- Keep list items concise (max 3-5 words per item).
- For workMode: always classify as "remote" if full remote work is an available option (including "remote or hybrid" / "remote/office"); use "hybrid" only when partial on-site attendance is required.
- redFlags: max 4 concise items only if genuinely present (e.g. ambiguous hybrid/onsite, unpaid trial, legacy stack without plan).`;

const DEFAULT_ALLOWED_ORIGINS = [
  "https://goalrecall.com",
  "https://www.goalrecall.com",
  "https://goalrecall-bb4d0.web.app",
  "https://goalrecall-bb4d0.firebaseapp.com",
];

function resolveAllowedOrigins(): (string | RegExp)[] {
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

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
}

function resolveGeminiApiKey(): string {
  const rawKey = process.env.GEMINI_API_KEY;
  let apiKey = typeof rawKey === "string" ? rawKey.trim() : "";
  if (
    (apiKey.startsWith('"') && apiKey.endsWith('"')) ||
    (apiKey.startsWith("'") && apiKey.endsWith("'"))
  ) {
    apiKey = apiKey.slice(1, -1).trim();
  }
  return apiKey;
}

function getCurrentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function buildQuotaSummary(used: number, limit: number): OfferParserQuota {
  const safeUsed = Math.max(0, Math.trunc(used));
  const safeLimit = Math.max(1, Math.trunc(limit));
  return {
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
  };
}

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
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: `Método ${req.method} no permitido.` });
      return;
    }

    // 1. Mandatory Firebase Auth verification
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        error: "Acceso no autorizado. Se requiere iniciar sesión.",
      });
      return;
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
      return;
    }

    // Optional / configurable App Check verification
    const appCheckHeader = req.headers["x-firebase-appcheck"];
    const appCheckToken =
      typeof appCheckHeader === "string" ? appCheckHeader.trim() : "";
    if (appCheckToken) {
      try {
        await admin.appCheck().verifyToken(appCheckToken);
      } catch {
        res.status(401).json({ error: "Token de App Check inválido." });
        return;
      }
    } else if (process.env.ENFORCE_APP_CHECK === "true") {
      res.status(401).json({ error: "Se requiere verificación de App Check." });
      return;
    }

    // 2. Layer 1: Deterministic text cleaning & validation (0 tokens)
    const rawText = typeof req.body?.rawText === "string" ? req.body.rawText : "";
    const capturedAt = normalizeCapturedAt(req.body?.capturedAt);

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
    const monthlyParseLimit = parsePositiveInt(
      process.env.MONTHLY_OFFER_PARSE_LIMIT,
      DEFAULT_MONTHLY_PARSE_LIMIT
    );
    const monthlyTokenCap = parsePositiveInt(
      process.env.MONTHLY_OFFER_TOKEN_CAP,
      DEFAULT_MONTHLY_TOKEN_CAP
    );

    const usageRef = db
      .collection("users")
      .doc(uid)
      .collection("usage")
      .doc(period);

    // 3. Layer 2: SHA-256 cache lookup (0 tokens, does not consume user quota)
    const hash = computeOfferHash(cleaned.cleanedText, OFFER_SCHEMA_VERSION);
    const cacheRef = db.collection("parsedOfferCache").doc(hash);

    try {
      const cacheSnap = await cacheRef.get();
      if (cacheSnap.exists) {
        const cacheData = cacheSnap.data();
        const expiresAt =
          typeof cacheData?.expiresAt === "number" ? cacheData.expiresAt : 0;
        if (
          cacheData?.schemaVersion === OFFER_SCHEMA_VERSION &&
          expiresAt > Date.now() &&
          cacheData?.offer
        ) {
          const usageSnap = await usageRef.get();
          const usageData = usageSnap.data();
          const used =
            typeof usageData?.offerParsesUsed === "number"
              ? usageData.offerParsesUsed
              : 0;
          const limit =
            typeof usageData?.offerParsesLimit === "number"
              ? usageData.offerParsesLimit
              : monthlyParseLimit;

          res.status(200).json({
            offer: normalizeParsedOffer(cacheData.offer),
            quota: buildQuotaSummary(used, limit),
            cached: true,
          });
          return;
        }
      }
    } catch (cacheReadErr) {
      console.warn("[parseJobOffer] Cache read failed, continuing:", cacheReadErr);
    }

    // 4. Pre-check quota before calling LLM
    try {
      const preUsageSnap = await usageRef.get();
      const preData = preUsageSnap.data();
      const preUsed =
        typeof preData?.offerParsesUsed === "number"
          ? preData.offerParsesUsed
          : 0;
      const preLimit =
        typeof preData?.offerParsesLimit === "number"
          ? preData.offerParsesLimit
          : monthlyParseLimit;
      const preTokens =
        typeof preData?.totalTokensUsed === "number"
          ? preData.totalTokensUsed
          : 0;
      const preTokenCap =
        typeof preData?.monthlyTokenCap === "number"
          ? preData.monthlyTokenCap
          : monthlyTokenCap;

      if (preUsed >= preLimit || preTokens >= preTokenCap) {
        res.status(429).json({
          code: "MONTHLY_QUOTA_EXCEEDED",
          error:
            "Has alcanzado el límite de procesamientos disponibles este mes. Puedes seguir cargando la oferta manualmente.",
          quota: buildQuotaSummary(preUsed, preLimit),
        });
        return;
      }
    } catch (preCheckErr) {
      console.error("[parseJobOffer] Quota pre-check failed:", preCheckErr);
      res.status(500).json({ error: "No se pudo verificar la cuota mensual." });
      return;
    }

    // 5. Layer 3: Structured Outputs extraction via @google/genai
    const apiKey = resolveGeminiApiKey();
    if (!apiKey || apiKey.toUpperCase() === "MY_GEMINI_API_KEY") {
      res.status(503).json({
        code: "GEMINI_API_KEY_MISSING",
        error:
          "El servicio de análisis con IA no está configurado. Puedes completar los campos manualmente.",
      });
      return;
    }

    const modelName =
      (process.env.OFFER_PARSER_MODEL || "").trim() || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });

    const userPrompt = capturedAt
      ? `capturedAt: ${capturedAt}\n\n${cleaned.cleanedText}`
      : cleaned.cleanedText;

    let parsedOffer: ParsedJobOffer;
    let promptTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: OFFER_RESPONSE_SCHEMA,
        },
      });

      const rawJson = (response.text || "").trim();
      if (!rawJson) {
        throw new Error("EMPTY_LLM_RESPONSE");
      }

      parsedOffer = normalizeParsedOffer(JSON.parse(rawJson));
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
      res.status(502).json({
        code: "LLM_EXTRACTION_FAILED",
        error:
          "No se pudo analizar la oferta automáticamente. Puedes completar los campos manualmente.",
      });
      return;
    }

    // 6. Layer 4: Atomic quota & token audit update in Firestore
    let updatedQuota: OfferParserQuota;
    try {
      updatedQuota = await db.runTransaction(async (tx) => {
        const snap = await tx.get(usageRef);
        const data = snap.data();
        const currentUsed =
          typeof data?.offerParsesUsed === "number" ? data.offerParsesUsed : 0;
        const currentLimit =
          typeof data?.offerParsesLimit === "number"
            ? data.offerParsesLimit
            : monthlyParseLimit;
        const currentTokens =
          typeof data?.totalTokensUsed === "number" ? data.totalTokensUsed : 0;
        const currentTokenCap =
          typeof data?.monthlyTokenCap === "number"
            ? data.monthlyTokenCap
            : monthlyTokenCap;

        if (currentUsed >= currentLimit || currentTokens >= currentTokenCap) {
          throw new Error("MONTHLY_QUOTA_EXCEEDED");
        }

        if (!snap.exists) {
          tx.set(usageRef, {
            period,
            offerParsesUsed: 1,
            offerParsesLimit: currentLimit,
            promptTokensUsed: promptTokens,
            outputTokensUsed: outputTokens,
            totalTokensUsed: totalTokens,
            monthlyTokenCap: currentTokenCap,
            updatedAt: FieldValue.serverTimestamp(),
          });
        } else {
          tx.update(usageRef, {
            offerParsesUsed: FieldValue.increment(1),
            promptTokensUsed: FieldValue.increment(promptTokens),
            outputTokensUsed: FieldValue.increment(outputTokens),
            totalTokensUsed: FieldValue.increment(totalTokens),
            offerParsesLimit: currentLimit,
            monthlyTokenCap: currentTokenCap,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }

        return buildQuotaSummary(currentUsed + 1, currentLimit);
      });
    } catch (txErr) {
      if (txErr instanceof Error && txErr.message === "MONTHLY_QUOTA_EXCEEDED") {
        res.status(429).json({
          code: "MONTHLY_QUOTA_EXCEEDED",
          error:
            "Has alcanzado el límite de procesamientos disponibles este mes. Puedes seguir cargando la oferta manualmente.",
          quota: buildQuotaSummary(monthlyParseLimit, monthlyParseLimit),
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
        schemaVersion: OFFER_SCHEMA_VERSION,
        model: modelName,
        offer: parsedOffer,
        createdAt: now,
        expiresAt: now + CACHE_TTL_MS,
      });
    } catch (cacheWriteErr) {
      console.warn("[parseJobOffer] Cache write failed:", cacheWriteErr);
    }

    res.status(200).json({
      offer: parsedOffer,
      quota: updatedQuota,
      cached: false,
    });
  }
);
