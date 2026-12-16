import React from "react";
import { RefreshCw } from "lucide-react";
import { OfferParserQuota } from "../../../types/offer";
import {
  formatCompactTokenCount,
  isOfferQuotaExhausted,
  isOfferQuotaNearLimit,
} from "../services/offerAiParser";

export interface OfferQuotaBadgeProps {
  quota: OfferParserQuota;
  language?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  compact?: boolean;
  className?: string;
}

export const OfferQuotaBadge: React.FC<OfferQuotaBadgeProps> = ({
  quota,
  language = "es",
  onRefresh,
  isRefreshing = false,
  compact = false,
  className = "",
}) => {
  const isEn = language === "en";
  const exhausted = isOfferQuotaExhausted(quota);
  const nearLimit = isOfferQuotaNearLimit(quota);

  const hasTokens =
    typeof quota.tokensUsed === "number" && typeof quota.tokenCap === "number";

  const fmt = new Intl.NumberFormat(isEn ? "en-US" : "es-ES");
  const fullTooltip = hasTokens
    ? isEn
      ? `Monthly AI quota: ${quota.used}/${quota.limit} analyses (${quota.remaining} left) · ${fmt.format(quota.tokensUsed as number)}/${fmt.format(quota.tokenCap as number)} tokens`
      : `Cuota mensual de IA: ${quota.used}/${quota.limit} procesamientos (${quota.remaining} disponibles) · ${fmt.format(quota.tokensUsed as number)}/${fmt.format(quota.tokenCap as number)} tokens`
    : isEn
      ? `Monthly AI quota: ${quota.used}/${quota.limit} analyses (${quota.remaining} left)`
      : `Cuota mensual de IA: ${quota.used}/${quota.limit} procesamientos (${quota.remaining} disponibles)`;

  const toneClass = exhausted
    ? "bg-accent-subtle border-border-strong text-accent"
    : nearLimit
      ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
      : "bg-canvas border-border text-text-secondary";

  const tokenLabel = hasTokens
    ? `${formatCompactTokenCount(quota.tokensUsed as number)}/${formatCompactTokenCount(quota.tokenCap as number)} tok`
    : null;

  return (
    <div
      title={fullTooltip}
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] border font-mono text-[11.5px] tabular-nums ${toneClass} ${className}`}
    >
      <span className="font-semibold">IA</span>
      <span>
        {quota.used}/{quota.limit}
        {!compact && (isEn ? " runs" : " usos")}
      </span>
      {tokenLabel && (
        <>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>{tokenLabel}</span>
        </>
      )}
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label={isEn ? "Refresh AI quota" : "Actualizar cuota de IA"}
          title={isEn ? "Refresh AI quota" : "Actualizar cuota de IA"}
          className="ml-0.5 p-0.5 rounded hover:bg-elevated/80 text-current transition-colors disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`}
          />
        </button>
      )}
    </div>
  );
};
