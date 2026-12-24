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

async function syncSubscriptionToUserDoc(
  userRef: admin.firestore.DocumentReference,
  sub: Stripe.Subscription,
  customerId: string | undefined
): Promise<void> {
  const status = sub.status as SubscriptionStatus;
  const stripePriceId = sub.items?.data?.[0]?.price?.id || null;
  const resolvedTier = stripePriceId
    ? resolveTierFromPriceId(stripePriceId) || sub.metadata?.tier || "pro"
    : sub.metadata?.tier || "pro";
  const periodEndTs = unixSecondsToTimestamp(extractSubscriptionPeriodEnd(sub));
  const isScheduledCancel = Boolean(sub.cancel_at_period_end || sub.cancel_at);

  const updatePayload: Record<string, unknown> = {
    stripeCustomerId: customerId || null,
    stripeSubscriptionId: sub.id,
    ...(stripePriceId ? { stripePriceId } : {}),
    subscriptionStatus: status,
    cancelAtPeriodEnd: status === "canceled" ? false : isScheduledCancel,
    ...(periodEndTs ? { currentPeriodEnd: periodEndTs } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (status === "active" || status === "trialing") {
    updatePayload.plan = resolvedTier;
    updatePayload.paymentFailedAt = null;
  } else if (status === "canceled") {
    updatePayload.plan = getDefaultPlanId();
  }

  await userRef.set(updatePayload, { merge: true });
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
          await syncSubscriptionToUserDoc(userRef, sub, customerId);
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
          let stripePriceId: string | null = null;
          let resolvedTier: string | null = null;
          const lines = invoice.lines?.data || [];
          for (const line of lines) {
            const candidatePriceId =
              (line as unknown as { price?: { id?: string } })?.price?.id ||
              (line as unknown as { pricing?: { price_details?: { price?: string } } })
                ?.pricing?.price_details?.price ||
              null;
            if (candidatePriceId) {
              const tier = resolveTierFromPriceId(candidatePriceId);
              if (tier) {
                stripePriceId = candidatePriceId;
                resolvedTier = tier;
                break;
              }
            }
          }

          await userRef.set(
            {
              ...(resolvedTier ? { plan: resolvedTier } : {}),
              ...(stripePriceId ? { stripePriceId } : {}),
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

      let resolvedCustomerId = existingCustomerId;
      if (!resolvedCustomerId && customerEmail) {
        const existingCustomers = await stripe.customers.list({
          email: customerEmail,
          limit: 1,
        });
        if (existingCustomers.data[0]) {
          resolvedCustomerId = existingCustomers.data[0].id;
        } else {
          const createdCustomer = await stripe.customers.create({
            email: customerEmail,
            metadata: { userId: uid },
          });
          resolvedCustomerId = createdCustomer.id;
        }
        await db.collection("users").doc(uid).set(
          {
            stripeCustomerId: resolvedCustomerId,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: requestedPriceId, quantity: 1 }],
        ...(resolvedCustomerId
          ? { customer: resolvedCustomerId }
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
      const { returnUrl, targetPriceId } = (req.body || {}) as {
        returnUrl?: string;
        targetPriceId?: string;
      };
      if (!isAllowedRedirectUrl(returnUrl)) {
        res.status(400).json({ error: "returnUrl no permitida." });
        return;
      }

      const requestedTargetPriceId =
        typeof targetPriceId === "string" ? targetPriceId.trim() : "";
      if (requestedTargetPriceId) {
        const allowedPrices = getAllowedStripePriceIds();
        if (
          !allowedPrices.includes(requestedTargetPriceId) ||
          !resolveTierFromPriceId(requestedTargetPriceId)
        ) {
          res.status(400).json({ error: "targetPriceId inválido o no configurado." });
          return;
        }
      }

      const db = getFirestore(FIRESTORE_DATABASE_ID);
      const userSnap = await db.collection("users").doc(uid).get();
      const userData = userSnap.data() || {};
      const customerId = userData.stripeCustomerId;

      if (typeof customerId !== "string" || !customerId.trim()) {
        res.status(400).json({ error: "No active Stripe customer" });
        return;
      }

      const stripe = resolveStripeClient();
      let flowData: Stripe.BillingPortal.SessionCreateParams.FlowData | undefined;

      if (requestedTargetPriceId) {
        const subIdFromDoc =
          typeof userData.stripeSubscriptionId === "string"
            ? userData.stripeSubscriptionId.trim()
            : "";
        let activeSub: Stripe.Subscription | null = null;

        if (subIdFromDoc) {
          try {
            const retrieved = await stripe.subscriptions.retrieve(subIdFromDoc);
            if (retrieved.status === "active" || retrieved.status === "trialing") {
              activeSub = retrieved;
            }
          } catch {
            // Fall back to listing active subscriptions for customer
          }
        }

        if (!activeSub) {
          const list = await stripe.subscriptions.list({
            customer: customerId.trim(),
            status: "active",
            limit: 1,
          });
          activeSub = list.data[0] ?? null;
        }

        const itemId = activeSub?.items?.data?.[0]?.id;
        if (activeSub && itemId) {
          flowData = {
            type: "subscription_update_confirm",
            subscription_update_confirm: {
              subscription: activeSub.id,
              items: [
                {
                  id: itemId,
                  price: requestedTargetPriceId,
                  quantity: 1,
                },
              ],
            },
            after_completion: {
              type: "redirect",
              redirect: {
                return_url: returnUrl,
              },
            },
          };
        }
      }

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: customerId.trim(),
        return_url: returnUrl,
        ...(flowData ? { flow_data: flowData } : {}),
      });

      res.status(200).json({ url: portalSession.url });
    } catch (err) {
      console.error("[stripeBillingPortal] Error:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      const isMissingPortalConfig =
        rawMessage.toLowerCase().includes("configuration") &&
        rawMessage.toLowerCase().includes("portal");
      res.status(isMissingPortalConfig ? 503 : 500).json({
        error: isMissingPortalConfig
          ? "El portal de facturación de Stripe no está activado en este entorno (actívalo en Stripe Dashboard > Billing > Customer Portal)."
          : "No se pudo abrir el portal de suscripción.",
      });
    }
  }
);

export const stripeSyncSubscription = onRequest(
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
      const { sessionId } = (req.body || {}) as { sessionId?: string };
      const requestedSessionId =
        typeof sessionId === "string" ? sessionId.trim() : "";

      const db = getFirestore(FIRESTORE_DATABASE_ID);
      const userRef = db.collection("users").doc(uid);
      const userSnap = await userRef.get();
      const userData = userSnap.data() || {};
      const stripe = resolveStripeClient();

      let customerId =
        typeof userData.stripeCustomerId === "string"
          ? userData.stripeCustomerId.trim()
          : "";

      if (requestedSessionId) {
        try {
          const checkoutSession = await stripe.checkout.sessions.retrieve(
            requestedSessionId
          );
          const sessionOwner =
            checkoutSession.metadata?.userId ||
            checkoutSession.client_reference_id;
          if (sessionOwner === uid) {
            const sessionCustomer =
              typeof checkoutSession.customer === "string"
                ? checkoutSession.customer
                : checkoutSession.customer?.id;
            if (sessionCustomer) {
              customerId = sessionCustomer;
            }
            const sessionSubId =
              typeof checkoutSession.subscription === "string"
                ? checkoutSession.subscription
                : checkoutSession.subscription?.id;
            if (sessionSubId) {
              const sub = await stripe.subscriptions.retrieve(sessionSubId);
              await syncSubscriptionToUserDoc(
                userRef,
                sub,
                customerId || undefined
              );
              res.status(200).json({
                synced: true,
                subscriptionStatus: sub.status,
                cancelAtPeriodEnd: Boolean(
                  sub.cancel_at_period_end || sub.cancel_at
                ),
              });
              return;
            }
          }
        } catch (sessionErr) {
          console.warn(
            "[stripeSyncSubscription] Could not retrieve checkout session:",
            sessionErr
          );
        }
      }

      if (!customerId) {
        const authUser = await admin.auth().getUser(uid);
        const email =
          authUser.email ||
          (typeof userData.email === "string" ? userData.email : undefined);
        if (email) {
          const customers = await stripe.customers.list({ email, limit: 5 });
          for (const cust of customers.data) {
            const subs = await stripe.subscriptions.list({
              customer: cust.id,
              status: "all",
              limit: 3,
            });
            if (subs.data.length > 0) {
              customerId = cust.id;
              break;
            }
          }
        }
      }

      if (!customerId) {
        res.status(200).json({ synced: false, reason: "no_customer" });
        return;
      }

      const list = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 5,
      });

      const sub =
        list.data.find(
          (item) => item.status === "active" || item.status === "trialing"
        ) ||
        list.data.find((item) => item.status === "past_due") ||
        list.data[0] ||
        null;

      if (sub) {
        await syncSubscriptionToUserDoc(userRef, sub, customerId);
        res.status(200).json({
          synced: true,
          subscriptionStatus: sub.status,
          cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end || sub.cancel_at),
        });
        return;
      }

      await userRef.set(
        {
          plan: getDefaultPlanId(),
          subscriptionStatus: "canceled",
          cancelAtPeriodEnd: false,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      res.status(200).json({
        synced: true,
        subscriptionStatus: "canceled",
        cancelAtPeriodEnd: false,
      });
    } catch (err) {
      console.error("[stripeSyncSubscription] Error:", err);
      res.status(500).json({ error: "No se pudo sincronizar la suscripción." });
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
