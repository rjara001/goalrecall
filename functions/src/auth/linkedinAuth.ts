import * as admin from "firebase-admin";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

const linkedinClientId = defineSecret("LINKEDIN_CLIENT_ID");
const linkedinClientSecret = defineSecret("LINKEDIN_CLIENT_SECRET");

const LINKEDIN_AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const LINKEDIN_TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const LINKEDIN_USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const LINKEDIN_CALLBACK_PATH = "/auth/linkedin/callback";

const ALLOWED_PRODUCTION_ORIGINS = new Set<string>([
  "https://goalrecall.com",
  "https://www.goalrecall.com",
  "https://goalrecall-bb4d0.web.app",
  "https://goalrecall-bb4d0.firebaseapp.com",
]);

function isEmulatorRuntime(): boolean {
  return process.env.FUNCTIONS_EMULATOR === "true";
}

function getSecretValue(
  secret: ReturnType<typeof defineSecret>,
  envName: string
): string {
  try {
    const val = secret.value();
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  } catch {
    // Fallback to process.env in local emulator or test environments
  }
  return (process.env[envName] || "").trim();
}

function resolveSafeRedirectUri(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.pathname !== LINKEDIN_CALLBACK_PATH) {
      return null;
    }
    if (ALLOWED_PRODUCTION_ORIGINS.has(parsed.origin)) {
      return `${parsed.origin}${LINKEDIN_CALLBACK_PATH}`;
    }
    if (
      isEmulatorRuntime() &&
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return `${parsed.origin}${LINKEDIN_CALLBACK_PATH}`;
    }
  } catch {
    return null;
  }

  return null;
}

function isValidEmailFormat(email: string): boolean {
  if (email.length < 3 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhotoUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

interface LinkedInTokenResponse {
  access_token?: string;
  error?: string;
}

interface LinkedInUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

export const linkedinAuth = onRequest(
  {
    cors: true,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
    secrets: [linkedinClientId, linkedinClientSecret],
  },
  async (req, res) => {
    const path = (req.path || "").replace(/\/+$/, "");

    if (path.endsWith("/start")) {
      if (req.method !== "POST" && req.method !== "GET") {
        res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
        return;
      }

      const state =
        typeof req.body?.state === "string"
          ? req.body.state.trim()
          : typeof req.query?.state === "string"
            ? req.query.state.trim()
            : "";
      const rawRedirectUri =
        req.body?.redirectUri ?? req.query?.redirectUri;
      const safeRedirectUri = resolveSafeRedirectUri(rawRedirectUri);

      if (!state || state.length > 256) {
        res.status(400).json({ error: "INVALID_OAUTH_STATE" });
        return;
      }
      if (!safeRedirectUri) {
        res.status(400).json({ error: "INVALID_REDIRECT_URI" });
        return;
      }

      const clientId = getSecretValue(linkedinClientId, "LINKEDIN_CLIENT_ID");
      if (!clientId) {
        console.error("[linkedinAuth] LINKEDIN_CLIENT_ID is not configured.");
        res.status(503).json({ error: "LINKEDIN_AUTH_UNCONFIGURED" });
        return;
      }

      const authUrl = new URL(LINKEDIN_AUTHORIZE_URL);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("client_id", clientId);
      authUrl.searchParams.set("redirect_uri", safeRedirectUri);
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("scope", "openid profile email");

      res.status(200).json({ authorizeUrl: authUrl.toString() });
      return;
    }

    if (path.endsWith("/callback") || path.endsWith("/exchange")) {
      if (req.method !== "POST") {
        res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
        return;
      }

      const body = (req.body || {}) as {
        code?: unknown;
        redirectUri?: unknown;
      };

      const code = typeof body.code === "string" ? body.code.trim() : "";
      const safeRedirectUri = resolveSafeRedirectUri(body.redirectUri);

      if (!code) {
        res.status(400).json({ error: "MISSING_AUTHORIZATION_CODE" });
        return;
      }
      if (!safeRedirectUri) {
        res.status(400).json({ error: "INVALID_REDIRECT_URI" });
        return;
      }

      const clientId = getSecretValue(linkedinClientId, "LINKEDIN_CLIENT_ID");
      const clientSecret = getSecretValue(
        linkedinClientSecret,
        "LINKEDIN_CLIENT_SECRET"
      );
      if (!clientId || !clientSecret) {
        console.error(
          "[linkedinAuth] LinkedIn OAuth secrets are not configured."
        );
        res.status(503).json({ error: "LINKEDIN_AUTH_UNCONFIGURED" });
        return;
      }

      try {
        const tokenParams = new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: safeRedirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        });

        const tokenRes = await fetch(LINKEDIN_TOKEN_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: tokenParams.toString(),
        });

        const tokenData = (await tokenRes
          .json()
          .catch(() => ({}))) as LinkedInTokenResponse;

        if (!tokenRes.ok || !tokenData.access_token) {
          console.warn(
            `[linkedinAuth] Token exchange failed with HTTP ${tokenRes.status}`,
            tokenData.error ? `(${tokenData.error})` : ""
          );
          res.status(401).json({
            error: "LINKEDIN_TOKEN_EXCHANGE_FAILED",
          });
          return;
        }

        const userInfoRes = await fetch(LINKEDIN_USERINFO_URL, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        });

        if (!userInfoRes.ok) {
          console.warn(
            `[linkedinAuth] LinkedIn userinfo failed with HTTP ${userInfoRes.status}`
          );
          res.status(502).json({ error: "LINKEDIN_USERINFO_FAILED" });
          return;
        }

        const userInfo = (await userInfoRes
          .json()
          .catch(() => ({}))) as LinkedInUserInfoResponse;

        const email =
          typeof userInfo.email === "string"
            ? userInfo.email.trim().toLowerCase()
            : "";

        if (!isValidEmailFormat(email)) {
          res.status(400).json({ error: "LINKEDIN_EMAIL_MISSING" });
          return;
        }

        const emailVerified = userInfo.email_verified !== false;
        const displayName =
          typeof userInfo.name === "string" && userInfo.name.trim()
            ? userInfo.name.trim()
            : [userInfo.given_name, userInfo.family_name]
                .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
                .join(" ")
                .trim();
        const photoURL = isValidPhotoUrl(userInfo.picture)
          ? userInfo.picture.trim()
          : undefined;

        let userRecord: admin.auth.UserRecord;
        try {
          userRecord = await admin.auth().getUserByEmail(email);
          const updates: admin.auth.UpdateRequest = {};
          if (!userRecord.emailVerified && emailVerified) {
            updates.emailVerified = true;
          }
          if (!userRecord.displayName && displayName) {
            updates.displayName = displayName;
          }
          if (!userRecord.photoURL && photoURL) {
            updates.photoURL = photoURL;
          }
          if (Object.keys(updates).length > 0) {
            userRecord = await admin.auth().updateUser(userRecord.uid, updates);
          }
        } catch (err: unknown) {
          const authErr = err as { code?: string };
          if (authErr?.code !== "auth/user-not-found") {
            throw err;
          }
          userRecord = await admin.auth().createUser({
            email,
            emailVerified,
            displayName: displayName || undefined,
            photoURL,
          });
        }

        const customToken = await admin.auth().createCustomToken(userRecord.uid, {
          authProvider: "linkedin",
        });

        res.status(200).json({ customToken });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error("[linkedinAuth] Unexpected OAuth error:", message);
        res.status(500).json({ error: "LINKEDIN_AUTH_FAILED" });
      }
      return;
    }

    res.status(404).json({ error: "NOT_FOUND" });
  }
);
