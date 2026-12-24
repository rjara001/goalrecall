import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CreditCard,
  Crown,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import type { UserProfile } from "../../types";
import { useI18n } from "../../i18n";
import { LANDING_SECTIONS } from "../../i18n/landingLocales";
import {
  formatPlanAmount,
  getPlanDefinition,
  getPlanDisplayPricing,
  getPlanEntitlements,
  getPlanQuotas,
} from "../../utils/plans";
import {
  deriveBillingState,
  openBillingPortalSession,
  resolveFrontendStripePriceId,
  startCheckoutSession,
} from "../../services/billingService";

interface LandingPricingSectionProps {
  id?: string;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onEnterQuarters: () => void;
}

type PaidPlanId = "pro" | "power";

export const LandingPricingSection: React.FC<LandingPricingSectionProps> = ({
  id = "pricing",
  user,
  onOpenAuth,
  onEnterQuarters,
}) => {
  const { language } = useI18n();
  const isEn = language === "en";
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;
  const p = ls.pricing;

  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [loadingPlan, setLoadingPlan] = useState<PaidPlanId | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [billingErrorPlan, setBillingErrorPlan] = useState<PaidPlanId | null>(null);

  const freePlan = getPlanDefinition("free");
  const proPlan = getPlanDefinition("pro");
  const powerPlan = getPlanDefinition("power");

  const freeQuotas = getPlanQuotas("free");
  const proQuotas = getPlanQuotas("pro");
  const powerQuotas = getPlanQuotas("power");

  const freeEntitlements = getPlanEntitlements("free");
  const proEntitlements = getPlanEntitlements("pro");
  const powerEntitlements = getPlanEntitlements("power");

  const freePricing = getPlanDisplayPricing("free");
  const proPricing = getPlanDisplayPricing("pro");
  const powerPricing = getPlanDisplayPricing("power");

  const billingState = deriveBillingState(user);
  const isAuthenticated = Boolean(user);
  const isPaidEffective =
    isAuthenticated &&
    (billingState.effectivePlan === "pro" || billingState.effectivePlan === "power");
  const canOpenPortal =
    isAuthenticated &&
    billingState.hasActiveCustomer &&
    (isPaidEffective || billingState.isPastDue);
  const isFreeCurrent = isAuthenticated && !isPaidEffective;

  const cycleUnitLabel =
    billingCycle === "yearly" ? (isEn ? "/ yr" : "/ año") : isEn ? "/ mo" : "/ mes";

  const getSelectedPriceId = (planId: PaidPlanId): string | null => {
    const monthlyId = resolveFrontendStripePriceId("monthly", planId);
    const yearlyId = resolveFrontendStripePriceId("yearly", planId);
    return billingCycle === "yearly"
      ? yearlyId || monthlyId
      : monthlyId || yearlyId;
  };

  const buildPlanFeatures = (
    quotas: ReturnType<typeof getPlanQuotas>,
    entitlements: Record<string, boolean>
  ): string[] => {
    const items: string[] = [
      p.featureVaultAndShowcase,
      p.quotaMonthlyAi(quotas.monthlyUses),
      p.quotaTokenCap(quotas.technicalTokenCap),
    ];

    if (typeof quotas.rateLimitPerMinute === "number") {
      items.push(p.quotaRateLimit(quotas.rateLimitPerMinute));
    }

    items.push(p.quotaMaxOffers(quotas.resourceLimits?.maxOffers ?? null));
    items.push(p.quotaMaxExperiences(quotas.resourceLimits?.maxExperiences ?? null));

    if (
      entitlements.aiOfferParse ||
      entitlements.aiOfferMatch ||
      entitlements.aiCvValidation
    ) {
      items.push(p.featureOfferAiSuite);
    }

    if (entitlements.unlimitedAiQuota) {
      items.push(p.featureExpandedAiQuota);
    }

    if (entitlements.prioritySupport) {
      items.push(p.featurePrioritySupport);
    }

    return items;
  };

  const freeFeatures = buildPlanFeatures(freeQuotas, freeEntitlements);
  const proFeatures = buildPlanFeatures(proQuotas, proEntitlements);
  const powerFeatures = buildPlanFeatures(powerQuotas, powerEntitlements);

  const handleFreeAction = () => {
    setBillingError(null);
    setBillingErrorPlan(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    onEnterQuarters();
  };

  const handlePaidPlanAction = async (planId: PaidPlanId) => {
    setBillingError(null);
    setBillingErrorPlan(null);
    const selectedPriceId = getSelectedPriceId(planId);

    if (!user) {
      onOpenAuth();
      return;
    }

    if (canOpenPortal) {
      setLoadingPlan(planId);
      try {
        await openBillingPortalSession();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg === "UNAUTHENTICATED") {
          setBillingError(p.unauthenticatedSaved);
          setBillingErrorPlan(planId);
          onOpenAuth();
        } else {
          setBillingError(msg || p.checkoutErrorFallback);
          setBillingErrorPlan(planId);
        }
      } finally {
        setLoadingPlan(null);
      }
      return;
    }

    if (billingState.effectivePlan === planId) {
      onEnterQuarters();
      return;
    }

    setLoadingPlan(planId);
    try {
      await startCheckoutSession({
        priceId: selectedPriceId || undefined,
        tier: planId,
        billingCycle,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "UNAUTHENTICATED") {
        onOpenAuth();
      } else if (msg === "STRIPE_PRICE_ID_NOT_CONFIGURED") {
        setBillingError(p.stripeNotConfigured);
        setBillingErrorPlan(planId);
      } else {
        setBillingError(msg || p.checkoutErrorFallback);
        setBillingErrorPlan(planId);
      }
    } finally {
      setLoadingPlan(null);
    }
  };

  const getPaidCtaLabel = (planId: PaidPlanId): string => {
    if (loadingPlan === planId) return p.proRedirecting;
    if (canOpenPortal) return p.proCtaManage;
    if (isAuthenticated && billingState.effectivePlan === planId) {
      return p.proCtaActiveLogbook;
    }
    if (planId === "power") {
      return isAuthenticated
        ? isEn
          ? "Upgrade to Power"
          : "Actualizar a Power"
        : isEn
          ? "Choose Power Plan"
          : "Elegir Plan Power";
    }
    return isAuthenticated ? p.proCtaUpgrade : p.proCtaGuest;
  };

  return (
    <section id={id} className="space-y-8 pt-6 scroll-mt-24">
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
          {p.badge}
        </span>
        <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
          {p.title}
        </h2>
        <p className="text-[14px] text-text-secondary leading-[1.5]">
          {p.subtitle}
        </p>

        <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-panel border border-border mt-2">
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer ${
              billingCycle === "monthly"
                ? "bg-accent text-accent-text shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {p.monthly}
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer ${
              billingCycle === "yearly"
                ? "bg-accent text-accent-text shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {p.yearly}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
        {/* Free Plan Card */}
        <div className="bg-panel border border-border rounded-[12px] p-6 sm:p-7 flex flex-col justify-between shadow-sm space-y-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-text-secondary" />
                  <h3 className="font-heading text-[20px] font-semibold text-text-primary">
                    {freePlan.displayName}
                  </h3>
                </div>
                <p className="text-[13px] text-text-secondary leading-[1.5]">
                  {p.freeTagline}
                </p>
              </div>
              {isFreeCurrent && (
                <span className="shrink-0 text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-canvas border border-border text-text-primary">
                  {p.freeCurrentBadge}
                </span>
              )}
            </div>

            <div className="pt-3 border-t border-border flex items-baseline justify-between gap-2">
              <div>
                <span className="font-heading text-[28px] font-semibold text-text-primary">
                  {formatPlanAmount(
                    billingCycle === "yearly"
                      ? freePricing.yearlyAmount
                      : freePricing.monthlyAmount,
                    freePricing.currency
                  )}
                </span>
                <span className="text-[12px] text-text-secondary ml-1">
                  {cycleUnitLabel}
                </span>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-text-secondary">
                {p.freeBillingLabel}
              </span>
            </div>

            <ul className="space-y-2.5 text-[13px] text-text-secondary">
              {freeFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <span className="leading-[1.45]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={handleFreeAction}
            className="w-full py-2.5 px-4 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{user ? p.freeCtaAuth : p.freeCtaGuest}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pro Plan Card */}
        <div className="bg-panel border-2 border-accent/60 rounded-[12px] p-6 sm:p-7 flex flex-col justify-between shadow-md space-y-6 relative">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-[7px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
                    <Crown className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading text-[20px] font-semibold text-text-primary">
                    {proPlan.displayName}
                  </h3>
                </div>
                <p className="text-[13px] text-text-secondary leading-[1.5]">
                  {p.proTagline}
                </p>
              </div>

              {isAuthenticated && billingState.effectivePlan === "pro" ? (
                <span className="shrink-0 text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-accent-subtle border border-border-strong text-accent">
                  {billingState.isPastDue ? p.pastDueBadge : p.proCurrentBadge}
                </span>
              ) : (
                <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-accent text-accent-text">
                  <Sparkles className="w-3 h-3" />
                  {p.proBadge}
                </span>
              )}
            </div>

            <div className="pt-3 border-t border-border flex items-baseline justify-between gap-2">
              <div>
                <span className="font-heading text-[28px] font-semibold text-text-primary">
                  {formatPlanAmount(
                    billingCycle === "yearly"
                      ? proPricing.yearlyAmount
                      : proPricing.monthlyAmount,
                    proPricing.currency
                  )}
                </span>
                <span className="text-[12px] text-text-secondary ml-1">
                  {cycleUnitLabel}
                </span>
              </div>
              <span className="font-mono text-[12px] text-text-secondary">
                {p.quotaMonthlyAi(proQuotas.monthlyUses)}
              </span>
            </div>

            <ul className="space-y-2.5 text-[13px] text-text-primary">
              {proFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <span className="leading-[1.45]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            {billingError && billingErrorPlan === "pro" && (
              <div
                role="alert"
                className="p-2.5 rounded-[8px] bg-elevated border border-border-strong text-[12px] text-text-primary flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{billingError}</span>
              </div>
            )}
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => handlePaidPlanAction("pro")}
              className="w-full py-2.5 px-4 rounded-[6px] bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-text font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              {loadingPlan === "pro" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : canOpenPortal ? (
                <CreditCard className="w-4 h-4" />
              ) : (
                <Crown className="w-4 h-4" />
              )}
              <span>{getPaidCtaLabel("pro")}</span>
              {loadingPlan !== "pro" && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Power Plan Card */}
        <div className="bg-panel border border-border-strong rounded-[12px] p-6 sm:p-7 flex flex-col justify-between shadow-sm space-y-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-[7px] bg-elevated border border-border-strong flex items-center justify-center text-accent">
                    <Zap className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading text-[20px] font-semibold text-text-primary">
                    {powerPlan.displayName}
                  </h3>
                </div>
                <p className="text-[13px] text-text-secondary leading-[1.5]">
                  {isEn
                    ? "High-volume AI capacity for intensive job searches and multi-role tailoring."
                    : "Alta capacidad de IA para búsquedas intensivas y adaptación multi-rol."}
                </p>
              </div>

              {isAuthenticated && billingState.effectivePlan === "power" ? (
                <span className="shrink-0 text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-accent-subtle border border-border-strong text-accent">
                  {billingState.isPastDue ? p.pastDueBadge : p.proCurrentBadge}
                </span>
              ) : (
                <span className="shrink-0 text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-elevated border border-border text-text-secondary">
                  {isEn ? "High Volume" : "Alto Volumen"}
                </span>
              )}
            </div>

            <div className="pt-3 border-t border-border flex items-baseline justify-between gap-2">
              <div>
                <span className="font-heading text-[28px] font-semibold text-text-primary">
                  {formatPlanAmount(
                    billingCycle === "yearly"
                      ? powerPricing.yearlyAmount
                      : powerPricing.monthlyAmount,
                    powerPricing.currency
                  )}
                </span>
                <span className="text-[12px] text-text-secondary ml-1">
                  {cycleUnitLabel}
                </span>
              </div>
              <span className="font-mono text-[12px] text-text-secondary">
                {p.quotaMonthlyAi(powerQuotas.monthlyUses)}
              </span>
            </div>

            <ul className="space-y-2.5 text-[13px] text-text-primary">
              {powerFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <span className="leading-[1.45]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            {billingError && billingErrorPlan === "power" && (
              <div
                role="alert"
                className="p-2.5 rounded-[8px] bg-elevated border border-border-strong text-[12px] text-text-primary flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{billingError}</span>
              </div>
            )}
            <button
              type="button"
              disabled={loadingPlan !== null}
              onClick={() => handlePaidPlanAction("power")}
              className="w-full py-2.5 px-4 rounded-[6px] bg-elevated hover:bg-accent-subtle disabled:opacity-60 border border-border-strong text-text-primary font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loadingPlan === "power" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : canOpenPortal ? (
                <CreditCard className="w-4 h-4" />
              ) : (
                <Zap className="w-4 h-4 text-accent" />
              )}
              <span>{getPaidCtaLabel("power")}</span>
              {loadingPlan !== "power" && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {(billingError ||
        (isAuthenticated && billingState.isPastDue) ||
        (isPaidEffective && billingState.cancelAtPeriodEnd)) && (
        <div className="max-w-3xl mx-auto space-y-2">
          {isAuthenticated && billingState.isPastDue && (
            <div className="p-3 rounded-[8px] bg-elevated border border-border-strong text-[12px] text-text-primary flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{p.pastDueWarning}</span>
            </div>
          )}

          {isPaidEffective && billingState.cancelAtPeriodEnd && (
            <div className="p-3 rounded-[8px] bg-canvas border border-border text-[12px] text-text-secondary">
              {p.cancelAtPeriodEndNote}
            </div>
          )}

          {billingError && (
            <div className="p-3 rounded-[8px] bg-elevated border border-border-strong text-[12px] text-text-primary">
              {billingError}
            </div>
          )}
        </div>
      )}

      <p className="text-center text-[12px] font-mono text-text-secondary max-w-2xl mx-auto">
        {p.billingNote}
      </p>
    </section>
  );
};
