import * as admin from "firebase-admin";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { Resend } from "resend";
import {
  AuthEmailType,
  buildAuthEmailTemplateVariables,
  normalizeEmailLocale,
} from "./i18n";
import {
  checkResetPasswordRateLimit,
  checkVerifyEmailRateLimit,
  extractClientIp,
  RateLimitError,
} from "./rateLimit";
import { renderAuthEmail } from "./templates";

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

const resendApiKey = defineSecret("RESEND_API_KEY");

const DEFAULT_CONTINUE_URL = "https://goalrecall.com/";
const DEFAULT_FROM_EMAIL = "GoalRecall <noreply@goalrecall.com>";
const DEFAULT_RESEND_TEMPLATE_AUTH_ID = "email-verification";
const ALLOWED_PRODUCTION_ORIGINS = new Set<string>([
  "https://goalrecall.com",
  "https://www.goalrecall.com",
  "https://goalrecall-bb4d0.web.app",
  "https://goalrecall-bb4d0.firebaseapp.com",
]);

function isEmulatorRuntime(): boolean {
  return process.env.FUNCTIONS_EMULATOR === "true";
}

function resolveSafeContinueUrl(rawUrl?: unknown): string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return DEFAULT_CONTINUE_URL;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    if (ALLOWED_PRODUCTION_ORIGINS.has(parsed.origin)) {
      return parsed.toString();
    }
    if (
      isEmulatorRuntime() &&
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.toString();
    }
  } catch {
    // Invalid URL falls back to default
  }

  return DEFAULT_CONTINUE_URL;
}

function normalizeActionLinkDomain(actionLink: string): string {
  if (isEmulatorRuntime()) {
    return actionLink;
  }

  const parsed = new URL(actionLink);
  parsed.protocol = "https:";
  parsed.host = "goalrecall.com";
  return parsed.toString();
}

function isValidEmailFormat(email: string): boolean {
  if (email.length < 3 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getResendApiKey(): string {
  try {
    const secretVal = resendApiKey.value();
    if (typeof secretVal === "string" && secretVal.trim()) {
      return secretVal.trim();
    }
  } catch {
    // Fallback to process.env in local emulator or test environments
  }
  return (process.env.RESEND_API_KEY || "").trim();
}

export const sendAuthEmail = onRequest(
  {
    cors: true,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
    secrets: [resendApiKey],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
      return;
    }

    const body = (req.body || {}) as {
      type?: unknown;
      email?: unknown;
      locale?: unknown;
      continueUrl?: unknown;
    };

    const emailType = body.type;
    if (emailType !== "verifyEmail" && emailType !== "resetPassword") {
      res.status(400).json({ error: "INVALID_EMAIL_TYPE" });
      return;
    }

    const locale = normalizeEmailLocale(body.locale);
    const safeContinueUrl = resolveSafeContinueUrl(body.continueUrl);
    const typedEmailType: AuthEmailType = emailType;

    let targetEmail = "";
    let displayName: string | undefined;
    let rawActionLink = "";

    try {
      if (typedEmailType === "verifyEmail") {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          res.status(401).json({ error: "UNAUTHORIZED" });
          return;
        }

        const idToken = authHeader.split("Bearer ")[1].trim();
        let decoded: admin.auth.DecodedIdToken;
        try {
          decoded = await admin.auth().verifyIdToken(idToken);
        } catch {
          res.status(401).json({ error: "INVALID_TOKEN" });
          return;
        }

        if (!decoded.email || !isValidEmailFormat(decoded.email)) {
          res.status(400).json({ error: "MISSING_USER_EMAIL" });
          return;
        }

        if (decoded.email_verified === true) {
          res.status(200).json({ ok: true, alreadyVerified: true });
          return;
        }

        targetEmail = decoded.email.trim().toLowerCase();
        displayName = typeof decoded.name === "string" ? decoded.name : undefined;

        await checkVerifyEmailRateLimit(targetEmail);

        rawActionLink = await admin.auth().generateEmailVerificationLink(targetEmail, {
          url: safeContinueUrl,
          handleCodeInApp: false,
        });
      } else {
        const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!isValidEmailFormat(rawEmail)) {
          res.status(400).json({ error: "INVALID_EMAIL" });
          return;
        }

        targetEmail = rawEmail;
        const clientIp = extractClientIp(req);
        await checkResetPasswordRateLimit(targetEmail, clientIp);

        try {
          rawActionLink = await admin.auth().generatePasswordResetLink(targetEmail, {
            url: safeContinueUrl,
            handleCodeInApp: false,
          });
        } catch (err: unknown) {
          const authErr = err as { code?: string; message?: string };
          const isMissingOobLinkForEnumerationProtection =
            authErr?.code === "auth/internal-error" &&
            typeof authErr?.message === "string" &&
            authErr.message.includes("Unable to create the email action link");

          if (authErr?.code === "auth/user-not-found" || isMissingOobLinkForEnumerationProtection) {
            // Anti-enumeration: return identical 200 response without revealing account existence
            res.status(200).json({ ok: true });
            return;
          }
          throw err;
        }
      }
    } catch (err: unknown) {
      if (err instanceof RateLimitError) {
        res.status(429).json({
          error: "RATE_LIMITED",
          retryAfterSeconds: err.retryAfterSeconds,
        });
        return;
      }
      console.error("[sendAuthEmail] Failed to prepare auth link:", err);
      res.status(500).json({ error: "AUTH_LINK_GENERATION_FAILED" });
      return;
    }

    const actionLink = normalizeActionLinkDomain(rawActionLink);
    const variables = buildAuthEmailTemplateVariables({
      type: typedEmailType,
      locale,
      actionLink,
      displayName,
    });

    const apiKey = getResendApiKey();
    if (!apiKey) {
      if (isEmulatorRuntime()) {
        const rendered = renderAuthEmail({
          type: typedEmailType,
          locale,
          actionLink,
          displayName,
        });
        console.info("[sendAuthEmail] Emulator fallback (no RESEND_API_KEY configured):", {
          type: typedEmailType,
          to: targetEmail,
          locale,
          subject: rendered.subject,
          actionLink,
          text: rendered.text,
        });
        res.status(200).json({ ok: true, emulated: true });
        return;
      }

      console.error("[sendAuthEmail] RESEND_API_KEY is missing in production.");
      res.status(503).json({ error: "EMAIL_SERVICE_UNCONFIGURED" });
      return;
    }

    const fromEmail = (process.env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL).trim();
    const templateId =
      (process.env.RESEND_TEMPLATE_AUTH_ID || DEFAULT_RESEND_TEMPLATE_AUTH_ID).trim() ||
      DEFAULT_RESEND_TEMPLATE_AUTH_ID;
    const resend = new Resend(apiKey);
    const { error: resendError } = await resend.emails.send({
      from: fromEmail,
      to: [targetEmail],
      subject: variables.SUBJECT,
      template: {
        id: templateId,
        variables,
      },
    });

    if (resendError) {
      console.error("[sendAuthEmail] Resend delivery failed:", resendError);
      res.status(502).json({ error: "EMAIL_DELIVERY_FAILED" });
      return;
    }

    res.status(200).json({ ok: true });
  }
);
