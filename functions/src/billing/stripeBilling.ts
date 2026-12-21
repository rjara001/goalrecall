import { onRequest, Request, Response } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { FieldValue, Firestore, getFirestore, Timestamp } from "firebase-admin/firestore";
import * as dotenv from "dotenv";
import Stripe from "stripe";
import {
  FIRESTORE_DATABASE_ID,
  resolveAllowedOrigins,
  verifyOfferRequestAuth,
} from "../offers/offerAiInfra";
import {
  getAllowedStripePriceIds,
  getDefaultPlanId,
  resolveEffectivePlan,
  resolveTierFromPriceId,
  SubscriptionStatus,
} from "./plans";

dotenv.config();

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

export function resolveStripeClient(): Stripe {
  const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY_MISSING");
  }
  return new Stripe(secretKey);
}

export function resolveWebhookSecret(
  env: Record<string, string | undefined> = process.env
): string {
  const isLocal = env.FUNCTIONS_EMULATOR === "true";
  const localSecret = (env.STRIPE_WEBHOOK_SECRET_LOCAL || "").trim();
  const prodSecret = (env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (isLocal && localSecret) return localSecret;
  return prodSecret || localSecret;
}

export function isAllowedRedirectUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  const allowedOrigins = resolveAllowedOrigins();
  return allowedOrigins.some((entry) =>
    typeof entry === "string"
      ? entry === parsed.origin
      : entry.test(parsed.origin)
  );
}

function unixSecondsToTimestamp(seconds?: number | null): Timestamp | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return Timestamp.fromMillis(Math.trunc(seconds * 1000));
}

function extractSubscriptionPeriodEnd(sub: Stripe.Subscription): number | null {
  const itemPeriodEnd = sub.items?.data?.[0]?.current_period_end;
  if (typeof itemPeriodEnd === "number" && Number.isFinite(itemPeriodEnd)) {
    return itemPeriodEnd;
  }
  const legacyPeriodEnd = (sub as unknown as { current_period_end?: number })
    .current_period_end;
  return typeof legacyPeriodEnd === "number" && Number.isFinite(legacyPeriodEnd)
    ? legacyPeriodEnd
    : null;
}

async function resolveUserDocRefByCustomerOrMeta(
  db: Firestore,
  userIdHint: string | undefined,
  customerId: string | undefined
): Promise<admin.firestore.DocumentReference | null> {
  if (userIdHint && userIdHint.trim()) {
    return db.collection("users").doc(userIdHint.trim());
  }
  if (customerId && customerId.trim()) {
    const snap = await db
      .collection("users")
      .where("stripeCustomerId", "==", customerId.trim())
      .limit(1)
      .get();
    if (!snap.empty) {
      return snap.docs[0].ref;
    }
  }
  return null;
}

export interface ProcessStripeEventDeps {
  db: Firestore;
  stripe?: Stripe;
}

export interface ProcessStripeEventResult {
  received: boolean;
  duplicate?: boolean;
  event: string;
}

/**
 * Processes a verified Stripe event with atomic idempotency in `stripeEvents/{event.id}`.
 */
export async function processStripeEvent(
  event: Stripe.Event,
  deps: ProcessStripeEventDeps
): Promise<ProcessStripeEventResult> {
  const { db, stripe } = deps;
  const eventRef = db.collection("stripeEvents").doc(event.id);

  const alreadyProcessed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(eventRef);
    if (snap.exists && snap.data()?.status === "processed") {
      return true;
    }
    tx.set(
      eventRef,
      {
        eventId: event.id,
        type: event.type,
        status: "processing",
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return false;
  });

  if (alreadyProcessed) {
    return { received: true, duplicate: true, event: event.type };
  }

  let targetUserId: string | null = null;

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId || session.client_reference_id || undefined;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;

        const userRef = await resolveUserDocRefByCustomerOrMeta(
          db,
          userId,
          customerId
        );
        if (userRef) {
          targetUserId = userRef.id;
          let tier = session.metadata?.tier || "pro";
          let status: SubscriptionStatus =
            session.payment_status === "paid" || session.payment_status === "no_payment_required"
              ? "active"
              : "incomplete";
          let periodEndTs: Timestamp | null = null;
          let stripePriceId: string | null = null;

          if (stripe && subscriptionId) {
            try {
              const sub = await stripe.subscriptions.retrieve(subscriptionId);
              status = sub.status as SubscriptionStatus;
              stripePriceId = sub.items?.data?.[0]?.price?.id || null;
              if (stripePriceId) {
                tier = resolveTierFromPriceId(stripePriceId) || tier;
              }
              periodEndTs = unixSecondsToTimestamp(extractSubscriptionPeriodEnd(sub));
            } catch (subErr) {
              console.warn("[stripeWebhook] Could not retrieve subscription:", subErr);
            }
          }

          await userRef.set(
            {
              plan: tier,
              stripeCustomerId: customerId || null,
              stripeSubscriptionId: subscriptionId || null,
              ...(stripePriceId ? { stripePriceId } : {}),
              subscriptionStatus: status,
              cancelAtPeriodEnd: false,
              ...(periodEndTs ? { currentPeriodEnd: periodEndTs } : {}),
              paymentFailedAt: null,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        const userRef = await resolveUserDocRefByCustomerOrMeta(
          db,
          sub.metadata?.userId,
          customerId
        );
        if (userRef) {
          targetUserId = userRef.id;
          const status = sub.status as SubscriptionStatus;
          const stripePriceId = sub.items?.data?.[0]?.price?.id || null;
          const resolvedTier = stripePriceId
            ? resolveTierFromPriceId(stripePriceId) || sub.metadata?.tier || "pro"
            : sub.metadata?.tier || "pro";
          const periodEndTs = unixSecondsToTimestamp(
            extractSubscriptionPeriodEnd(sub)
          );

          const updatePayload: Record<string, unknown> = {
            stripeCustomerId: customerId || null,
            stripeSubscriptionId: sub.id,
            ...(stripePriceId ? { stripePriceId } : {}),
            subscriptionStatus: status,
            cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            ...(periodEndTs ? { currentPeriodEnd: periodEndTs } : {}),
            updatedAt: FieldValue.serverTimestamp(),
          };

          if (status === "active" || status === "trialing") {
            updatePayload.plan = resolvedTier;
            updatePayload.paymentFailedAt = null;
          }

          await userRef.set(updatePayload, { merge: true });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        const userRef = await resolveUserDocRefByCustomerOrMeta(
          db,
          sub.metadata?.userId,
          customerId
        );
        if (userRef) {
          targetUserId = userRef.id;
          await userRef.set(
            {
              plan: getDefaultPlanId(),
              subscriptionStatus: "canceled",
              cancelAtPeriodEnd: false,
              stripeSubscriptionId: sub.id,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id;
        const userRef = await resolveUserDocRefByCustomerOrMeta(
          db,
          undefined,
          customerId
        );
        if (userRef) {
          targetUserId = userRef.id;
          await userRef.set(
            {
              subscriptionStatus: "past_due",
              paymentFailedAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id;
        const userRef = await resolveUserDocRefByCustomerOrMeta(
          db,
          undefined,
          customerId
        );
        if (userRef) {
          targetUserId = userRef.id;
          await userRef.set(
            {
              subscriptionStatus: "active",
              paymentFailedAt: null,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
        break;
      }

      default:
        break;
    }

    await eventRef.set(
      {
        status: "processed",
        userId: targetUserId,
        processedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { received: true, event: event.type };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown webhook error";
    await eventRef.set(
      {
        status: "failed",
        userId: targetUserId,
        error: message,
      },
      { merge: true }
    );
    throw err;
  }
}

export const stripeCheckoutSession = onRequest(
  {
    cors: resolveAllowedOrigins(),
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req: Request, res: Response) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const uid = await verifyOfferRequestAuth(req, res);
    if (!uid) return;

    try {
      const { priceId, successUrl, cancelUrl } = (req.body || {}) as {
        priceId?: string;
        successUrl?: string;
        cancelUrl?: string;
      };

      const requestedPriceId = typeof priceId === "string" ? priceId.trim() : "";
      const allowedPrices = getAllowedStripePriceIds();
      if (!requestedPriceId || !allowedPrices.includes(requestedPriceId)) {
        res.status(400).json({ error: "priceId inválido o no configurado." });
        return;
      }

      if (!isAllowedRedirectUrl(successUrl) || !isAllowedRedirectUrl(cancelUrl)) {
        res.status(400).json({ error: "URL de redirección no permitida." });
        return;
      }

      const resolvedTier = resolveTierFromPriceId(requestedPriceId);
      if (!resolvedTier) {
        res.status(400).json({ error: "No se pudo resolver el plan para ese precio." });
        return;
      }

      const db = getFirestore(FIRESTORE_DATABASE_ID);
      const userSnap = await db.collection("users").doc(uid).get();
      const userData = userSnap.data() || {};

      const existingCustomerId =
        typeof userData.stripeCustomerId === "string" && userData.stripeCustomerId.trim()
          ? userData.stripeCustomerId.trim()
          : undefined;
      const existingStatus = userData.subscriptionStatus as SubscriptionStatus | undefined;

      // Prevent duplicate active subscriptions
      if (
        existingCustomerId &&
        (existingStatus === "active" || existingStatus === "trialing") &&
        resolveEffectivePlan(userData) !== getDefaultPlanId()
      ) {
        res.status(409).json({
          code: "SUBSCRIPTION_ALREADY_ACTIVE",
          error: "Ya tienes una suscripción activa. Usa el portal de facturación para gestionarla.",
        });
        return;
      }

      const stripe = resolveStripeClient();
      const authUser = await admin.auth().getUser(uid);
      const customerEmail = authUser.email || (typeof userData.email === "string" ? userData.email : undefined);

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: requestedPriceId, quantity: 1 }],
        ...(existingCustomerId
          ? { customer: existingCustomerId }
          : customerEmail
            ? { customer_email: customerEmail }
            : {}),
        client_reference_id: uid,
        allow_promotion_codes: true,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          userId: uid,
          tier: resolvedTier,
        },
        subscription_data: {
          metadata: {
            userId: uid,
            tier: resolvedTier,
          },
        },
      });

      res.status(200).json({ sessionId: session.id, url: session.url });
    } catch (err) {
      console.error("[stripeCheckoutSession] Error:", err);
      const message =
        err instanceof Error && err.message === "STRIPE_SECRET_KEY_MISSING"
          ? "El servicio de pagos no está configurado."
          : "No se pudo iniciar la sesión de pago.";
      const status =
        err instanceof Error && err.message === "STRIPE_SECRET_KEY_MISSING" ? 503 : 500;
      res.status(status).json({ error: message });
    }
  }
);

export const stripeBillingPortal = onRequest(
  {
    cors: resolveAllowedOrigins(),
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req: Request, res: Response) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const uid = await verifyOfferRequestAuth(req, res);
    if (!uid) return;

    try {
      const { returnUrl } = (req.body || {}) as { returnUrl?: string };
      if (!isAllowedRedirectUrl(returnUrl)) {
        res.status(400).json({ error: "returnUrl no permitida." });
        return;
      }

      const db = getFirestore(FIRESTORE_DATABASE_ID);
      const userSnap = await db.collection("users").doc(uid).get();
      const customerId = userSnap.data()?.stripeCustomerId;

      if (typeof customerId !== "string" || !customerId.trim()) {
        res.status(400).json({ error: "No active Stripe customer" });
        return;
      }

      const stripe = resolveStripeClient();
      const portalSession = await stripe.billingPortal.sessions.create({
        customer: customerId.trim(),
        return_url: returnUrl,
      });

      res.status(200).json({ url: portalSession.url });
    } catch (err) {
      console.error("[stripeBillingPortal] Error:", err);
      res.status(500).json({ error: "No se pudo abrir el portal de suscripción." });
    }
  }
);

export const stripeWebhook = onRequest(
  {
    cors: false,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req: Request, res: Response) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const sigHeader = req.headers["stripe-signature"];
    const sig = typeof sigHeader === "string" ? sigHeader : "";
    const webhookSecret = resolveWebhookSecret();

    if (!sig || !webhookSecret) {
      res.status(400).json({ error: "Missing stripe-signature or webhook secret" });
      return;
    }

    let event: Stripe.Event;
    let stripe: Stripe;
    try {
      stripe = resolveStripeClient();
      const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
      if (!rawBody) {
        res.status(400).json({ error: "Missing rawBody for signature verification" });
        return;
      }
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch (err) {
      console.warn("[stripeWebhook] Signature verification failed:", err);
      res.status(400).json({ error: "Invalid Stripe signature" });
      return;
    }

    try {
      const db = getFirestore(FIRESTORE_DATABASE_ID);
      const result = await processStripeEvent(event, { db, stripe });
      res.status(200).json(result);
    } catch (err) {
      console.error("[stripeWebhook] Event processing failed:", err);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  }
);
