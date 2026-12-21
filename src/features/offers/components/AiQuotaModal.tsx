import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Crown,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { BillingState, OfferParserQuota, UserProfile } from "../../../types";
import { ProUpgradeModal } from "../../../components/ProUpgradeModal";
import {
  openBillingPortalSession,
  startCheckoutSession,
} from "../../../services/billingService";
import { saveProWaitlistEmailFirestore } from "../../../utils/firestore/repository";
import { formatFirestoreUiError } from "../../../utils/firestore/errors";
import { AiQuotaModalContext } from "../hooks/useOfferAiQuota";
import {
  isOfferQuotaExhausted,
  isOfferQuotaNearLimit,
  resolveQuotaExceededBy,
} from "../services/offerAiParser";

export interface AiQuotaModalProps {
  isOpen: boolean;
  onClose: () => void;
  quota: OfferParserQuota;
  context?: AiQuotaModalContext;
  userPlan?: UserProfile["plan"];
  billingState?: BillingState;
  userEmail?: string | null;
  language?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onUseFreeLocalMatch?: () => void;
  onBuyExtraAttempts?: () => void;
  onManageSubscription?: () => Promise<void>;
}

function getCurrentPeriodAndResetLabel(isEn: boolean): {
  period: string;
  resetLabel: string;
} {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-indexed
  const period = now.toISOString().slice(0, 7);
  const nextReset = new Date(Date.UTC(year, month + 1, 1));
  const resetFormatter = new Intl.DateTimeFormat(isEn ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return {
    period,
    resetLabel: resetFormatter.format(nextReset),
  };
}

export const AiQuotaModal: React.FC<AiQuotaModalProps> = ({
  isOpen,
  onClose,
  quota,
  context = "overview",
  userPlan = "free",
  billingState,
  userEmail = "",
  language = "es",
  onRefresh,
  isRefreshing = false,
  onUseFreeLocalMatch,
  onBuyExtraAttempts,
  onManageSubscription,
}) => {
  const isEn = language === "en";
  const effectivePlan = billingState?.effectivePlan || userPlan;
  const isProCustomer =
    effectivePlan === "pro" ||
    (Boolean(billingState?.hasActiveCustomer) && billingState?.effectivePlan !== "free");
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const exhausted = isOfferQuotaExhausted(quota);
  const nearLimit = isOfferQuotaNearLimit(quota);
  const exceededBy = resolveQuotaExceededBy(quota);
  const isCapacityCut = exceededBy === "tokens" || exceededBy === "both";

  const [showTechnicalDetail, setShowTechnicalDetail] = useState(isCapacityCut);
  const [showProModal, setShowProModal] = useState(false);
  const [proEmail, setProEmail] = useState(userEmail || "");
  const [proEmailSaved, setProEmailSaved] = useState(false);
  const [proEmailError, setProEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowTechnicalDetail(isCapacityCut);
      if (userEmail && !proEmail) {
        setProEmail(userEmail);
      }
    }
  }, [isOpen, isCapacityCut, userEmail, proEmail]);

  if (!isOpen && !showProModal) return null;

  const { period, resetLabel } = getCurrentPeriodAndResetLabel(isEn);
  const fmt = new Intl.NumberFormat(isEn ? "en-US" : "es-ES");
  const usagePct =
    quota.limit > 0
      ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
      : 0;

  const hasTokens =
    typeof quota.tokensUsed === "number" && typeof quota.tokenCap === "number";
  const tokenPct =
    hasTokens && (quota.tokenCap as number) > 0
      ? Math.min(
          100,
          Math.round(((quota.tokensUsed as number) / (quota.tokenCap as number)) * 100)
        )
      : 0;

  const handleSaveProEmail = async (email: string) => {
    if (!email || !email.includes("@")) return;
    setProEmailError(null);
    try {
      await saveProWaitlistEmailFirestore(email);
      setProEmailSaved(true);
    } catch (err) {
      setProEmailError(
        formatFirestoreUiError(
          err,
          isEn
            ? "Could not save your email. Please sign in and try again."
            : "No se pudo registrar tu correo. Inicia sesión e intenta de nuevo."
        )
      );
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-[65] isolate flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-quota-modal-title"
            className="w-full max-w-lg bg-canvas border border-border rounded-[12px] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Sparkles className="w-4 h-4 text-accent shrink-0" />
                  <h3
                    id="ai-quota-modal-title"
                    className="font-heading text-[16px] font-semibold text-text-primary"
                  >
                    {isEn ? "Monthly AI Quota" : "Cuota mensual de IA"}
                  </h3>
                  <span className="px-2 py-0.5 rounded-[5px] bg-elevated border border-border font-mono text-[11px] uppercase tracking-[0.04em] text-text-secondary">
                    {userPlan === "pro" ? "Plan Pro" : "Plan Free"}
                  </span>
                </div>
                <p className="font-mono text-[11.5px] text-text-muted">
                  {isEn
                    ? `Period ${period} · Resets ${resetLabel} (UTC)`
                    : `Periodo ${period} · Se reinicia el ${resetLabel} (UTC)`}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onRefresh && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={isRefreshing}
                    title={isEn ? "Refresh quota" : "Actualizar cuota"}
                    aria-label={isEn ? "Refresh quota" : "Actualizar cuota"}
                    className="p-1.5 rounded-[6px] border border-border text-text-secondary hover:text-text-primary hover:border-border-strong transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={isEn ? "Close" : "Cerrar"}
                  className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              {/* Alert / Blocked Banner */}
              {(exhausted || nearLimit) && (
                <div
                  className={`p-3.5 rounded-[8px] border text-[12.5px] leading-[1.45] flex items-start gap-2.5 ${
                    exhausted
                      ? "bg-accent-subtle border-border-strong text-text-primary"
                      : "bg-amber-500/10 border-amber-500/30 text-text-primary"
                  }`}
                >
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      exhausted ? "text-accent" : "text-amber-300"
                    }`}
                  />
                  <div className="space-y-1">
                    {isCapacityCut ? (
                      <>
                        <p className="font-semibold">
                          {isEn
                            ? "Monthly AI processing capacity reached"
                            : "Capacidad mensual de IA alcanzada por volumen de texto"}
                        </p>
                        <p className="text-text-secondary">
                          {isEn
                            ? `Although ${quota.remaining} of ${quota.limit} analyses remain in your counter, the monthly text-volume protection cap was reached.`
                            : `Aunque aún te queden ${quota.remaining} de ${quota.limit} usos en el contador, se alcanzó el tope mensual de capacidad por volumen de texto.`}
                        </p>
                      </>
                    ) : exhausted ? (
                      <>
                        <p className="font-semibold">
                          {isEn
                            ? `Monthly limit reached (${quota.used}/${quota.limit} uses)`
                            : `Agotaste tus ${quota.limit} usos de IA de este mes`}
                        </p>
                        <p className="text-text-secondary">
                          {context === "match"
                            ? isEn
                              ? "You can run the free local deterministic match or upgrade your plan."
                              : "Puedes ejecutar el match local determinista gratis o ampliar tu plan."
                            : isEn
                              ? "You can continue editing manually or upgrade your plan for more capacity."
                              : "Puedes seguir editando manualmente o ampliar tu plan para tener más capacidad."}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold">
                          {isEn
                            ? "You are close to your monthly AI limit"
                            : "Estás cerca de tu límite mensual de IA"}
                        </p>
                        <p className="text-text-secondary">
                          {isEn
                            ? `${quota.remaining} of ${quota.limit} uses left this month.`
                            : `Te quedan ${quota.remaining} de ${quota.limit} usos este mes.`}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Primary Meter: Uses */}
              <div className="p-3.5 rounded-[8px] bg-panel border border-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-text-primary">
                    {isEn ? "Monthly AI uses" : "Usos de IA este mes"}
                  </span>
                  <span className="font-mono text-[12.5px] font-semibold tabular-nums text-text-primary">
                    {quota.used} / {quota.limit}{" "}
                    <span className="font-normal text-text-muted">
                      ({quota.remaining} {isEn ? "left" : "disponibles"})
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-canvas border border-border overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      quota.remaining === 0
                        ? "bg-accent"
                        : nearLimit
                          ? "bg-amber-400"
                          : "bg-accent"
                    }`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
                <p className="text-[11.5px] text-text-muted">
                  {isEn
                    ? "Shared across: Parse offer, AI Match, and CV Audit."
                    : "Compartidos entre: Analizar oferta, Match con IA y Validar CV."}
                </p>
              </div>

              {/* Technical Capacity Detail (collapsible, auto-open if capacity cut) */}
              {hasTokens && (
                <div className="rounded-[8px] border border-border bg-panel/60">
                  <button
                    type="button"
                    onClick={() => setShowTechnicalDetail((prev) => !prev)}
                    className="w-full px-3.5 py-2 flex items-center justify-between text-[12px] text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    <span>
                      {isEn
                        ? "Technical capacity detail"
                        : "Detalle técnico de capacidad"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      {tokenPct}%
                      {showTechnicalDetail ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                  {showTechnicalDetail && (
                    <div className="px-3.5 pb-3 pt-1 border-t border-border/70 space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-[11.5px] text-text-secondary tabular-nums">
                        <span>{isEn ? "Monthly token guardrail" : "Tope mensual de tokens"}</span>
                        <span>
                          {fmt.format(quota.tokensUsed as number)} /{" "}
                          {fmt.format(quota.tokenCap as number)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-canvas border border-border overflow-hidden">
                        <div
                          className={`h-full ${isCapacityCut ? "bg-accent" : "bg-text-secondary"}`}
                          style={{ width: `${tokenPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* How it works */}
              <div className="text-[12px] text-text-secondary space-y-1 px-0.5">
                <p className="font-semibold text-text-primary text-[12px]">
                  {isEn ? "Good to know" : "Cómo funciona"}
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>
                    {isEn
                      ? "Cached results cost 0 uses."
                      : "Resultados cargados desde caché consumen 0 usos."}
                  </li>
                  <li>
                    {isEn
                      ? "If quota runs out, manual editing and local deterministic matching remain free."
                      : "Si se agota, la edición manual y el Match local determinista siguen gratis."}
                  </li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-border bg-panel/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="c-btn text-[12.5px]"
                >
                  {isEn ? "Close" : "Cerrar"}
                </button>
                {exhausted && context === "match" && onUseFreeLocalMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onUseFreeLocalMatch();
                    }}
                    className="c-btn text-[12.5px]"
                  >
                    {isEn ? "Use free local match" : "Usar Match local (gratis)"}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {onBuyExtraAttempts && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBuyExtraAttempts();
                    }}
                    className="c-btn text-[12.5px]"
                  >
                    {isEn ? "Buy extra uses" : "Comprar más usos"}
                  </button>
                )}
                {(isProCustomer && billingState?.hasActiveCustomer) && (
                  <button
                    type="button"
                    disabled={isOpeningPortal}
                    onClick={async () => {
                      setIsOpeningPortal(true);
                      try {
                        if (onManageSubscription) {
                          await onManageSubscription();
                        } else {
                          await openBillingPortalSession();
                        }
                      } finally {
                        setIsOpeningPortal(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-panel hover:bg-accent-subtle border border-border-strong text-text-primary text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {isOpeningPortal
                        ? isEn
                          ? "Opening..."
                          : "Abriendo..."
                        : isEn
                          ? "Manage subscription"
                          : "Gestionar suscripción"}
                    </span>
                  </button>
                )}
                {!isProCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setProEmailSaved(false);
                      setProEmailError(null);
                      setShowProModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[12.5px] font-semibold transition-colors cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{isEn ? "Upgrade to Pro" : "Subir a Plan Pro"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ProUpgradeModal
        isOpen={showProModal}
        onClose={() => {
          setShowProModal(false);
          setProEmailSaved(false);
        }}
        proEmail={proEmail}
        onProEmailChange={setProEmail}
        proEmailSaved={proEmailSaved}
        proEmailError={proEmailError}
        onSaveProEmail={handleSaveProEmail}
        billingState={billingState}
        language={language}
        onUpgradeToPro={async () => {
          await startCheckoutSession({ tier: "pro" });
        }}
        onOpenBillingPortal={onManageSubscription}
      />
    </>
  );
};
