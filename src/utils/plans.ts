import plansCatalogJson from "../../plans.json";
import type { SubscriptionStatus } from "../types";

export interface DegradationAction {
  action: "grace_period" | "downgrade" | "read_only" | "ignore";
  gracePeriodDays?: number;
  fallbackPlanId: string;
}

export type AiKeyTier = "free" | "paid";

export interface PlanDisplayPricing {
  currency: "EUR";
  monthlyAmount: number;
  yearlyAmount: number;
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

export const PLAN_DISPLAY_PRICING: Record<string, PlanDisplayPricing> = {
  free: {
    currency: "EUR",
    monthlyAmount: 0,
    yearlyAmount: 0,
  },
  pro: {
    currency: "EUR",
    monthlyAmount: 9,
    yearlyAmount: 90,
  },
  power: {
    currency: "EUR",
    monthlyAmount: 39,
    yearlyAmount: 390,
  },
};

export function getPlanDisplayPricing(planId?: string | null): PlanDisplayPricing {
  const defaultId = PLANS_CATALOG.defaultPlanId || "free";
  if (planId && PLAN_DISPLAY_PRICING[planId]) {
    return PLAN_DISPLAY_PRICING[planId];
  }
  return PLAN_DISPLAY_PRICING[defaultId];
}

export function formatPlanAmount(amount: number, currency = "EUR"): string {
  const symbol = currency === "EUR" ? "€" : currency;
  return `${amount} ${symbol}`;
}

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
 * Resolves the user's effective plan at runtime based on override, stored plan,
 * subscriptionStatus, and degradationPolicy from plans.json.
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
