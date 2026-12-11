import * as crypto from "crypto";
import * as admin from "firebase-admin";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { Request } from "firebase-functions/v2/https";

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";

const RATE_LIMIT_COLLECTION = "authEmailRateLimits";
const WINDOW_MS = 15 * 60 * 1000;
const VERIFY_COOLDOWN_MS = 60 * 1000;
const MAX_EMAIL_PER_WINDOW = 3;
const MAX_RESET_IP_PER_WINDOW = 25;
const TTL_MS = 24 * 60 * 60 * 1000;

export class RateLimitError extends Error {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("RATE_LIMITED");
    this.name = "RateLimitError";
    this.retryAfterSeconds = Math.max(1, retryAfterSeconds);
  }
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  return (
    clean === "::1" ||
    clean.startsWith("127.") ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean) ||
    clean.startsWith("fc") ||
    clean.startsWith("fd") ||
    clean.startsWith("fe80:")
  );
}

/**
 * Extracts the client IP without trusting spoofable leading entries in X-Forwarded-For.
 * On Cloud Run / Firebase Hosting, the load balancer appends the true client IP at the end.
 */
export function extractClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    for (let i = parts.length - 1; i >= 0; i--) {
      if (!isPrivateOrLoopbackIp(parts[i])) {
        return parts[i];
      }
    }
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return (req.ip || req.socket?.remoteAddress || "unknown").trim();
}

async function consumeBucket(params: {
  bucketId: string;
  maxRequests: number;
  windowMs: number;
  cooldownMs?: number;
}): Promise<void> {
  const db = getFirestore(admin.app(), FIRESTORE_DATABASE_ID);
  const docRef = db.collection(RATE_LIMIT_COLLECTION).doc(params.bucketId);
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() : undefined;

    const prevWindowStart = typeof data?.windowStart === "number" ? data.windowStart : 0;
    const prevCount = typeof data?.count === "number" ? data.count : 0;
    const prevLastSentAt = typeof data?.lastSentAt === "number" ? data.lastSentAt : 0;

    if (params.cooldownMs && prevLastSentAt > 0) {
      const elapsedSinceLast = now - prevLastSentAt;
      if (elapsedSinceLast < params.cooldownMs) {
        const retryAfter = Math.ceil((params.cooldownMs - elapsedSinceLast) / 1000);
        throw new RateLimitError(retryAfter);
      }
    }

    const inCurrentWindow = prevWindowStart > 0 && now - prevWindowStart < params.windowMs;
    const nextWindowStart = inCurrentWindow ? prevWindowStart : now;
    const nextCount = inCurrentWindow ? prevCount + 1 : 1;

    if (nextCount > params.maxRequests) {
      const retryAfter = Math.ceil((nextWindowStart + params.windowMs - now) / 1000);
      throw new RateLimitError(retryAfter);
    }

    tx.set(
      docRef,
      {
        count: nextCount,
        windowStart: nextWindowStart,
        lastSentAt: now,
        updatedAt: now,
        expiresAt: Timestamp.fromMillis(now + TTL_MS),
      },
      { merge: true }
    );
  });
}

export async function checkVerifyEmailRateLimit(email: string): Promise<void> {
  const emailKey = `verify_email_${sha256(`verifyEmail:${email.trim().toLowerCase()}`)}`;
  await consumeBucket({
    bucketId: emailKey,
    maxRequests: MAX_EMAIL_PER_WINDOW,
    windowMs: WINDOW_MS,
    cooldownMs: VERIFY_COOLDOWN_MS,
  });
}

export async function checkResetPasswordRateLimit(email: string, clientIp: string): Promise<void> {
  const ipKey = `reset_ip_${sha256(`resetPassword:ip:${clientIp}`)}`;
  await consumeBucket({
    bucketId: ipKey,
    maxRequests: MAX_RESET_IP_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  const emailKey = `reset_email_${sha256(`resetPassword:email:${email.trim().toLowerCase()}`)}`;
  await consumeBucket({
    bucketId: emailKey,
    maxRequests: MAX_EMAIL_PER_WINDOW,
    windowMs: WINDOW_MS,
  });
}
