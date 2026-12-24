import { auth } from "../firebase";
import type { BillingState, UserProfile } from "../types";
import { getDefaultPlanId, getPlanDefinition, resolveEffectivePlan } from "../utils/plans";

export type PaidPlanId = "pro" | "power";
export type BillingCycle = "monthly" | "yearly";

function resolveBillingEndpoint(fnName: string, apiPath: string): string {
  const customBase =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_FUNCTIONS_URL as string | undefined)
      : undefined;
  if (customBase && customBase.trim()) {
    return `${customBase.trim().replace(/\/+$/, "")}/${fnName}`;
  }
  return apiPath;
}

export function resolveFrontendStripePriceId(
  cycle: "monthly" | "yearly" = "monthly",
  planId = "pro"
): string | null {
  const plan = getPlanDefinition(planId);
  const envKey = plan.stripePriceIds[cycle];
  if (!envKey) return null;
  if (envKey.startsWith("price_")) return envKey;

  const viteKey = `VITE_${envKey}`;
  const envVal =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env[viteKey] as string | undefined)
      : undefined;
  return envVal && envVal.trim() ? envVal.trim() : null;
}

export function deriveBillingState(user?: UserProfile | null): BillingState {
  const defaultPlan = getDefaultPlanId();
  return {
    tier: user?.plan || defaultPlan,
    effectivePlan: resolveEffectivePlan(user),
    subscriptionStatus: user?.subscriptionStatus ?? null,
    cancelAtPeriodEnd: Boolean(user?.cancelAtPeriodEnd),
    currentPeriodEnd:
      typeof user?.currentPeriodEnd === "number"
        ? new Date(user.currentPeriodEnd).toISOString()
        : null,
    hasActiveCustomer: Boolean(user?.stripeCustomerId),
    isPastDue: user?.subscriptionStatus === "past_due",
  };
}

interface BillingApiPayload {
  url?: string;
  error?: string;
  code?: string;
}

async function parseBillingResponse(
  response: Response,
  endpoint: string,
  fallbackMessage: string
): Promise<BillingApiPayload> {
  const data = (await response.json().catch(() => null)) as BillingApiPayload | null;

  if (!response.ok) {
    const message =
      data && typeof data.error === "string" && data.error.trim()
        ? data.error
        : `${fallbackMessage} (HTTP ${response.status} en ${endpoint})`;
    const err = new Error(message) as Error & { code?: string };
    err.code = data?.code;
    throw err;
  }

  return data ?? {};
}

export async function startCheckoutSession(params: {
  priceId?: string;
  tier?: string;
  billingCycle?: BillingCycle;
  successUrl?: string;
  cancelUrl?: string;
}): Promise<string | null> {
  const tier: PaidPlanId = params.tier === "power" ? "power" : "pro";
  const billingCycle: BillingCycle =
    params.billingCycle === "yearly" ? "yearly" : "monthly";
  const fallbackCycle: BillingCycle =
    billingCycle === "yearly" ? "monthly" : "yearly";
  const priceId =
    params.priceId?.trim() ||
    resolveFrontendStripePriceId(billingCycle, tier) ||
    resolveFrontendStripePriceId(fallbackCycle, tier) ||
    "";

  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!priceId) {
    throw new Error("STRIPE_PRICE_ID_NOT_CONFIGURED");
  }

  const idToken = await currentUser.getIdToken();
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://goalrecall.com";
  const endpoint = resolveBillingEndpoint(
    "stripeCheckoutSession",
    "/api/stripe/checkout-session"
  );

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      priceId,
      tier,
      successUrl:
        params.successUrl ||
        `${origin}/?session=success&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: params.cancelUrl || `${origin}/?session=canceled`,
    }),
  });

  const data = await parseBillingResponse(
    response,
    endpoint,
    "No se pudo iniciar el checkout."
  );

  if (data.url && typeof window !== "undefined") {
    window.location.href = data.url;
    return data.url;
  }
  return null;
}

export async function openBillingPortalSession(
  params?: string | { returnUrl?: string; targetPriceId?: string }
): Promise<string | null> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error("UNAUTHENTICATED");
  }

  const returnUrl =
    typeof params === "string" ? params : params?.returnUrl;
  const targetPriceId =
    typeof params === "string" ? undefined : params?.targetPriceId?.trim();

  const idToken = await currentUser.getIdToken();
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://goalrecall.com";
  const endpoint = resolveBillingEndpoint(
    "stripeBillingPortal",
    "/api/stripe/manage-subscription"
  );

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      returnUrl: returnUrl || `${origin}/?portal=return`,
      ...(targetPriceId ? { targetPriceId } : {}),
    }),
  });

  const data = await parseBillingResponse(
    response,
    endpoint,
    "No se pudo abrir el portal de facturación."
  );

  if (data.url && typeof window !== "undefined") {
    window.location.href = data.url;
    return data.url;
  }
  return null;
}

export async function syncBillingSubscription(
  sessionId?: string
): Promise<boolean> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return false;

  const idToken = await currentUser.getIdToken();
  const endpoint = resolveBillingEndpoint(
    "stripeSyncSubscription",
    "/api/stripe/sync-subscription"
  );

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(sessionId ? { sessionId } : {}),
  });

  if (!response.ok) return false;
  const data = (await response.json().catch(() => null)) as { synced?: boolean } | null;
  return Boolean(data?.synced);
}
