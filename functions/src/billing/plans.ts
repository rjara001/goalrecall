import plansCatalogJson from "../plans.json";

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface DegradationAction {
  action: "grace_period" | "downgrade" | "read_only" | "ignore";
  gracePeriodDays?: number;
  fallbackPlanId: string;
}

export type AiKeyTier = "free" | "paid";

export type AiKeySource =
  | "GEMINI_API_KEY_FREE"
  | "GEMINI_API_KEY_PAID"
  | "GEMINI_API_KEY"
  | "none";

export interface AiKeyResolution {
  apiKey: string;
  keyTier: AiKeyTier;
  source: AiKeySource;
  keySuffix: string;
}

export interface PlanDefinition {
  planId: string;
  displayName: string;
  isPaid?: boolean;
  aiKeyTier?: AiKeyTier;
  stripePriceIds: {
    monthly: string | null;
    yearly: string | null;
  };
  quotas: {
    monthlyUses: number | null;
    technicalTokenCap: number | null;
    rateLimitPerMinute?: number;
    resourceLimits: Record<string, number | null>;
  };
  entitlements: Record<string, boolean>;
  degradationPolicy: {
    onPastDue: DegradationAction;
    onCanceled: DegradationAction;
    onUnpaid: DegradationAction;
    onIncompleteExpired: DegradationAction;
  };
}

export interface PlansCatalog {
  version: string;
  defaultPlanId: string;
  plans: Record<string, PlanDefinition>;
}

export interface EffectivePlanInput {
  plan?: string | null;
  tier?: string | null;
  planOverride?: string | null;
  subscriptionStatus?: SubscriptionStatus | string | null;
  cancelAtPeriodEnd?: boolean;
  currentPeriodEnd?: unknown;
  paymentFailedAt?: unknown;
}

export const PLANS_CATALOG = plansCatalogJson as PlansCatalog;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toMillis(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (val && typeof val === "object") {
    const maybeTs = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === "function") return maybeTs.toMillis();
    if (typeof maybeTs.seconds === "number") return maybeTs.seconds * 1000;
  }
  return null;
}

export function getDefaultPlanId(): string {
  return PLANS_CATALOG.defaultPlanId || "free";
}

export function getPlanDefinition(planId?: string | null): PlanDefinition {
  const defaultId = getDefaultPlanId();
  if (planId && PLANS_CATALOG.plans[planId]) {
    return PLANS_CATALOG.plans[planId];
  }
  return PLANS_CATALOG.plans[defaultId];
}

export function getPlanQuotas(planId?: string | null): PlanDefinition["quotas"] {
  return getPlanDefinition(planId).quotas;
}

export function getPlanEntitlements(planId?: string | null): Record<string, boolean> {
  return getPlanDefinition(planId).entitlements;
}

/**
 * Resolves a Stripe price ID against plans.json and process.env price ID variables.
 */
export function resolveTierFromPriceId(
  priceId: string,
  env: Record<string, string | undefined> = process.env
): string | null {
  const trimmed = priceId.trim();
  if (!trimmed) return null;

  for (const plan of Object.values(PLANS_CATALOG.plans)) {
    for (const ref of [plan.stripePriceIds.monthly, plan.stripePriceIds.yearly]) {
      if (!ref) continue;
      if (ref === trimmed) return plan.planId;
      const envVal = env[ref]?.trim();
      if (envVal && envVal === trimmed) return plan.planId;
    }
  }
  return null;
}

export function getAllowedStripePriceIds(
  env: Record<string, string | undefined> = process.env
): string[] {
  const ids = new Set<string>();
  for (const plan of Object.values(PLANS_CATALOG.plans)) {
    for (const ref of [plan.stripePriceIds.monthly, plan.stripePriceIds.yearly]) {
      if (!ref) continue;
      const resolved = ref.startsWith("price_") ? ref : env[ref]?.trim();
      if (resolved) ids.add(resolved);
    }
  }
  return Array.from(ids);
}

/**
 * Resolves the effective plan in runtime based on planOverride, plan,
 * subscriptionStatus and degradationPolicy from plans.json.
 */
export function resolveEffectivePlan(
  billing?: EffectivePlanInput | null,
  nowMs: number = Date.now()
): string {
  const defaultPlanId = getDefaultPlanId();
  if (!billing) return defaultPlanId;

  const override = billing.planOverride;
  if (override && PLANS_CATALOG.plans[override]) {
    return override;
  }

  const rawPlan = billing.plan || billing.tier || defaultPlanId;
  const planDef = PLANS_CATALOG.plans[rawPlan];
  if (!planDef || !planDef.isPaid) {
    return defaultPlanId;
  }

  const status = billing.subscriptionStatus;
  if (!status || status === "active" || status === "trialing") {
    return planDef.planId;
  }

  const policy = planDef.degradationPolicy;
  if (status === "canceled") {
    return policy.onCanceled.fallbackPlanId || defaultPlanId;
  }
  if (status === "unpaid") {
    return policy.onUnpaid.fallbackPlanId || defaultPlanId;
  }
  if (status === "incomplete_expired") {
    return policy.onIncompleteExpired.fallbackPlanId || defaultPlanId;
  }
  if (status === "past_due") {
    const pastDuePolicy = policy.onPastDue;
    if (pastDuePolicy.action === "grace_period") {
      const graceDays = pastDuePolicy.gracePeriodDays ?? 0;
      const failedAtMs = toMillis(billing.paymentFailedAt);
      if (failedAtMs === null || nowMs - failedAtMs <= graceDays * MS_PER_DAY) {
        return planDef.planId;
      }
    }
    return pastDuePolicy.fallbackPlanId || defaultPlanId;
  }

  if (status === "incomplete" || status === "paused") {
    return defaultPlanId;
  }

  return planDef.planId;
}

function sanitizeKeyValue(raw: string | undefined): string {
  let apiKey = typeof raw === "string" ? raw.trim() : "";
  if (
    (apiKey.startsWith('"') && apiKey.endsWith('"')) ||
    (apiKey.startsWith("'") && apiKey.endsWith("'"))
  ) {
    apiKey = apiKey.slice(1, -1).trim();
  }
  if (!apiKey || apiKey.toUpperCase() === "MY_GEMINI_API_KEY") {
    return "";
  }
  return apiKey;
}

export function getPlanAiKeyTier(planId?: string | null): AiKeyTier {
  if (!planId || !PLANS_CATALOG.plans[planId]) {
    return "free";
  }
  const plan = PLANS_CATALOG.plans[planId];
  return plan.aiKeyTier ?? (plan.isPaid ? "paid" : "free");
}

/**
 * Resolves the Gemini API key for an effective plan without EVER falling back
 * from FREE -> PAID. Legacy GEMINI_API_KEY is only allowed in local/emulator/test.
 */
export function resolveAiApiKeyForPlan(
  effectivePlan?: string | null,
  env: Record<string, string | undefined> = process.env
): AiKeyResolution {
  const keyTier = getPlanAiKeyTier(effectivePlan);
  const isLocalOrTest =
    env.FUNCTIONS_EMULATOR === "true" || env.NODE_ENV === "test";

  const tierEnvName: "GEMINI_API_KEY_FREE" | "GEMINI_API_KEY_PAID" =
    keyTier === "free" ? "GEMINI_API_KEY_FREE" : "GEMINI_API_KEY_PAID";
  const tierKey = sanitizeKeyValue(env[tierEnvName]);
  if (tierKey) {
    return {
      apiKey: tierKey,
      keyTier,
      source: tierEnvName,
      keySuffix: tierKey.slice(-4),
    };
  }

  if (isLocalOrTest) {
    const legacyKey = sanitizeKeyValue(env.GEMINI_API_KEY);
    if (legacyKey) {
      return {
        apiKey: legacyKey,
        keyTier,
        source: "GEMINI_API_KEY",
        keySuffix: legacyKey.slice(-4),
      };
    }
  }

  return {
    apiKey: "",
    keyTier,
    source: "none",
    keySuffix: "",
  };
}
