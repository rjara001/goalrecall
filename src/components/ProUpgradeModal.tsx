import React, { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, CreditCard, Crown, Sparkles, X } from "lucide-react";
import type { BillingState, UserProfile } from "../types";
import { useI18n, type SupportedLanguage } from "../i18n";
import { PRO_UPGRADE_LOCALES } from "../i18n/proUpgradeLocales";
import {
  formatPlanAmount,
  getPlanDefinition,
  getPlanDisplayPricing,
  getPlanQuotas,
} from "../utils/plans";
import {
  type BillingCycle,
  deriveBillingState,
  openBillingPortalSession,
  type PaidPlanId,
  resolveFrontendStripePriceId,
  startCheckoutSession,
} from "../services/billingService";

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  proEmail: string;
  onProEmailChange: (email: string) => void;
  proEmailSaved: boolean;
  proEmailError?: string | null;
  onSaveProEmail: (email: string) => Promise<void> | void;
  onUpgradeToPro?: () => Promise<void>;
  onOpenBillingPortal?: (targetPriceId?: string) => Promise<void>;
  onRequireAuth?: () => void;
  initialPlan?: PaidPlanId;
  initialBillingCycle?: BillingCycle;
  initialError?: string | null;
  isExternalUpgrading?: boolean;
  billingState?: BillingState;
  user?: UserProfile | null;
  language?: string;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  proEmail,
  onProEmailChange,
  proEmailSaved,
  proEmailError,
  onSaveProEmail,
  onUpgradeToPro,
  onOpenBillingPortal,
  onRequireAuth,
  initialPlan,
  initialBillingCycle,
  initialError,
  isExternalUpgrading = false,
  billingState,
  user,
  language,
}) => {
  const { language: ctxLanguage } = useI18n();
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const resolvedBillingState = useMemo(
    () => billingState ?? deriveBillingState(user),
    [billingState, user]
  );
  const effectivePlan = resolvedBillingState.effectivePlan;
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(initialPlan || "pro");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialBillingCycle || "monthly"
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(initialError || null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPlan) {
      setSelectedPlan(initialPlan);
    } else if (effectivePlan === "power") {
      setSelectedPlan("power");
    } else if (effectivePlan === "pro") {
      setSelectedPlan("power");
    } else {
      setSelectedPlan("pro");
    }
    if (initialBillingCycle) setBillingCycle(initialBillingCycle);
  }, [isOpen, initialPlan, initialBillingCycle, effectivePlan]);

  useEffect(() => {
    if (!isOpen) return;
    setCheckoutError(initialError ?? null);
  }, [isOpen, initialError]);

  if (!isOpen) return null;

  const resolvedLang = ((language || ctxLanguage || "es") in PRO_UPGRADE_LOCALES
    ? language || ctxLanguage || "es"
    : "es") as SupportedLanguage;
  const copy = PRO_UPGRADE_LOCALES[resolvedLang];

  const freeQuotas = getPlanQuotas("free");
  const proQuotas = getPlanQuotas("pro");
  const powerQuotas = getPlanQuotas("power");
  const proPricing = getPlanDisplayPricing("pro");
  const powerPricing = getPlanDisplayPricing("power");
  const selectedPlanDef = getPlanDefinition(selectedPlan);
  const selectedQuotas = selectedPlan === "power" ? powerQuotas : proQuotas;
  const selectedPricing = selectedPlan === "power" ? powerPricing : proPricing;
  const selectedMonthlyUses = selectedQuotas.monthlyUses ?? 144;
  const freeMonthlyUses = freeQuotas.monthlyUses ?? 15;
  const displayedAmount =
    billingCycle === "yearly"
      ? selectedPricing.yearlyAmount
      : selectedPricing.monthlyAmount;

  const monthlyPriceId = resolveFrontendStripePriceId("monthly", selectedPlan);
  const yearlyPriceId = resolveFrontendStripePriceId("yearly", selectedPlan);
  const selectedPriceId =
    billingCycle === "yearly" && yearlyPriceId
      ? yearlyPriceId
      : monthlyPriceId || yearlyPriceId;

  const isStripeActive = Boolean(
    selectedPriceId ||
      resolveFrontendStripePriceId("monthly", "pro") ||
      resolveFrontendStripePriceId("yearly", "pro") ||
      resolveFrontendStripePriceId("monthly", "power") ||
      resolveFrontendStripePriceId("yearly", "power")
  );

  const isPaidPlan = effectivePlan === "pro" || effectivePlan === "power";
  const isAlreadyPaid =
    Boolean(resolvedBillingState.hasActiveCustomer) && isPaidPlan;
  const isSwitchingPlan = isAlreadyPaid && selectedPlan !== effectivePlan;
  const activePlanDef = getPlanDefinition(effectivePlan);

  const formattedPeriodEnd = (() => {
    if (!resolvedBillingState.currentPeriodEnd) return null;
    const date = new Date(resolvedBillingState.currentPeriodEnd);
    if (Number.isNaN(date.getTime())) return null;
    try {
      return new Intl.DateTimeFormat(resolvedLang, { dateStyle: "medium" }).format(date);
    } catch {
      return date.toLocaleDateString();
    }
  })();

  const subscriptionStatusText = (() => {
    if (!isPaidPlan) return null;
    if (resolvedBillingState.isPastDue) return copy.statusPastDue;
    if (resolvedBillingState.cancelAtPeriodEnd) {
      return formattedPeriodEnd
        ? copy.statusCancelsOn(formattedPeriodEnd)
        : copy.statusCancelsAtPeriodEnd;
    }
    return formattedPeriodEnd
      ? copy.statusRenewsOn(formattedPeriodEnd)
      : copy.statusActive;
  })();

  const features = [
    {
      title: copy.featureMonthlyUsesTitle(selectedMonthlyUses),
      detail: copy.featureMonthlyUsesDetail(freeMonthlyUses),
    },
    {
      title: copy.featureTailoredCvTitle,
      detail: copy.featureTailoredCvDetail,
    },
    {
      title: copy.featureStarCoachTitle,
      detail: copy.featureStarCoachDetail,
    },
    {
      title: copy.featureQaBankTitle,
      detail: copy.featureQaBankDetail,
    },
  ];

  const handleCheckout = async () => {
    setCheckoutError(null);
    setIsUpgrading(true);
    try {
      if (isAlreadyPaid) {
        const targetPriceId = isSwitchingPlan ? selectedPriceId || undefined : undefined;
        const origin =
          typeof window !== "undefined" ? window.location.origin : "https://goalrecall.com";
        if (onOpenBillingPortal) {
          await onOpenBillingPortal(targetPriceId);
        } else {
          await openBillingPortalSession(
            targetPriceId
              ? { targetPriceId, returnUrl: `${origin}/?session=success` }
              : undefined
          );
        }
        return;
      }

      if (onUpgradeToPro && selectedPlan === "pro" && billingCycle === "monthly") {
        await onUpgradeToPro();
      } else {
        await startCheckoutSession({
          priceId: selectedPriceId || undefined,
          tier: selectedPlan,
          billingCycle,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "UNAUTHENTICATED") {
        if (onRequireAuth) {
          onClose();
          onRequireAuth();
          return;
        }
        setCheckoutError(copy.errUnauthenticated);
      } else if (msg === "STRIPE_PRICE_ID_NOT_CONFIGURED") {
        setCheckoutError(copy.errNotConfigured);
      } else {
        console.error("[ProUpgradeModal] Checkout failed:", err);
        const isDev = Boolean(import.meta.env?.DEV);
        setCheckoutError(
          isDev && msg ? `${copy.errGeneric} (${msg})` : copy.errGeneric
        );
      }
    } finally {
      setIsUpgrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-lg bg-canvas border border-border rounded-[12px] p-6 shadow-lg space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                  {copy.title}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border font-mono text-[11px] font-semibold ${
                    isPaidPlan
                      ? "bg-accent-subtle border-border-strong text-accent"
                      : "bg-panel border-border text-text-secondary"
                  }`}
                >
                  {isPaidPlan && <Crown className="w-2.5 h-2.5" />}
                  {copy.currentPlanBadge(activePlanDef.displayName)}
                </span>
              </div>
              <p className="text-[12px] text-text-secondary mt-0.5">
                {subscriptionStatusText || copy.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="text-text-secondary hover:text-text-primary p-1.5 rounded-[6px] hover:bg-accent-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-[9px] bg-panel border border-border space-y-2 text-[13px]">
            <div className="font-semibold text-text-primary flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              {copy.includedHeading(selectedPlanDef.displayName)}
            </div>
            <ul className="space-y-1.5 text-text-secondary text-[13px]">
              {features.map((f) => (
                <li key={f.title} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-accent flex-shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-text-primary">{f.title}</strong> {f.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            {(["pro", "power"] as const).map((planId) => {
              const planDef = getPlanDefinition(planId);
              const planPricing = getPlanDisplayPricing(planId);
              const planQuotas = getPlanQuotas(planId);
              const amount =
                billingCycle === "yearly"
                  ? planPricing.yearlyAmount
                  : planPricing.monthlyAmount;
              const isSelected = selectedPlan === planId;
              const isCurrentPlan = isPaidPlan && effectivePlan === planId;
              return (
                <button
                  key={planId}
                  type="button"
                  onClick={() => setSelectedPlan(planId)}
                  className={`p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "border-accent bg-accent-subtle"
                      : "border-border bg-panel hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-text-primary">
                    <span className="inline-flex items-center gap-1">
                      {planDef.displayName}
                      {isCurrentPlan && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                      )}
                    </span>
                    <span>{formatPlanAmount(amount, planPricing.currency)}</span>
                  </div>
                  <div className="text-[11px] text-text-secondary mt-0.5">
                    {copy.planUsesPerMonth(planQuotas.monthlyUses ?? 0)}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 p-1 rounded-[8px] bg-panel border border-border text-[12px]">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`flex-1 py-1.5 rounded-[6px] font-medium transition-colors cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-accent text-accent-text"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {copy.monthly}
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`flex-1 py-1.5 rounded-[6px] font-medium transition-colors cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-accent text-accent-text"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {copy.yearly}
            </button>
          </div>

          {checkoutError && (
            <div
              role="alert"
              className="p-2.5 rounded-[6px] bg-elevated border border-border-strong text-text-primary text-[12px]"
            >
              {checkoutError}
            </div>
          )}

          {(selectedPriceId || onUpgradeToPro || isAlreadyPaid) && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleCheckout}
                disabled={isUpgrading || isExternalUpgrading}
                className="w-full py-2.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAlreadyPaid && !isSwitchingPlan ? (
                  <CreditCard className="w-4 h-4" />
                ) : (
                  <Crown className="w-4 h-4" />
                )}
                {isUpgrading || isExternalUpgrading
                  ? copy.redirecting
                  : isAlreadyPaid && !isSwitchingPlan
                    ? copy.manageSubscription
                    : isAlreadyPaid && effectivePlan === "power"
                      ? copy.switchPlanCta(
                          selectedPlanDef.displayName,
                          formatPlanAmount(displayedAmount, selectedPricing.currency)
                        )
                      : copy.upgradeCta(
                          selectedPlanDef.displayName,
                          formatPlanAmount(displayedAmount, selectedPricing.currency)
                        )}
              </button>
              {isSwitchingPlan && (
                <button
                  type="button"
                  disabled={isUpgrading || isExternalUpgrading}
                  onClick={() => {
                    setCheckoutError(null);
                    setIsUpgrading(true);
                    const run = onOpenBillingPortal
                      ? onOpenBillingPortal()
                      : openBillingPortalSession();
                    void run
                      .catch((err) => {
                        const msg = err instanceof Error ? err.message : "";
                        setCheckoutError(msg || copy.errGeneric);
                      })
                      .finally(() => setIsUpgrading(false));
                  }}
                  className="w-full py-2 rounded-[6px] border border-border bg-panel hover:border-border-strong text-text-secondary hover:text-text-primary font-medium text-[12px] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copy.manageSubscription}
                </button>
              )}
            </div>
          )}

          {!isStripeActive && !isAlreadyPaid && (
            <div className="p-4 rounded-[9px] bg-panel border border-border-strong space-y-3">
              <div className="text-[13px] text-text-primary">
                <p className="font-semibold mb-0.5">{copy.waitlistTitle}</p>
                <p className="text-[12px] text-text-secondary">{copy.waitlistDesc}</p>
              </div>
              {proEmailError && (
                <div className="p-2.5 rounded-[6px] bg-elevated border border-border-strong text-text-primary text-[12px]">
                  {proEmailError}
                </div>
              )}
              {proEmailSaved ? (
                <div className="p-3 rounded-[6px] bg-elevated border border-border text-text-primary text-[13px] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-accent flex-shrink-0" />
                  <span>{copy.waitlistSaved}</span>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsSavingEmail(true);
                    try {
                      await onSaveProEmail(proEmail);
                    } finally {
                      setIsSavingEmail(false);
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="email"
                    required
                    value={proEmail}
                    onChange={(e) => onProEmailChange(e.target.value)}
                    placeholder={copy.waitlistPlaceholder}
                    className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                  />
                  <button
                    type="submit"
                    disabled={isSavingEmail}
                    className="px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text font-semibold text-[13px] transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    {isSavingEmail ? copy.waitlistSaving : copy.waitlistSubmit}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
          <span className="text-[12px] text-text-secondary">
            {isPaidPlan ? copy.paidFooterNote : copy.footerNote}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[6px] text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong transition-colors cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      </div>
    </div>
  );
};
