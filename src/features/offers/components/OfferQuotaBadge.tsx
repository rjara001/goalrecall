import React from "react";
import { RefreshCw } from "lucide-react";
import { OfferParserQuota } from "../../../types/offer";
import {
  isOfferQuotaExhausted,
  isOfferQuotaNearLimit,
  resolveQuotaExceededBy,
} from "../services/offerAiParser";

export interface OfferQuotaBadgeProps {
  quota: OfferParserQuota;
  language?: string;
  onOpenDetails?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  compact?: boolean;
  className?: string;
}

export const OfferQuotaBadge: React.FC<OfferQuotaBadgeProps> = ({
  quota,
  language = "es",
  onOpenDetails,
  onRefresh,
  isRefreshing = false,
  compact = false,
  className = "",
}) => {
  const isEn = language === "en";
  const exhausted = isOfferQuotaExhausted(quota);
  const nearLimit = isOfferQuotaNearLimit(quota);
  const exceededBy = resolveQuotaExceededBy(quota);

  const fullTooltip =
    exceededBy === "tokens"
      ? isEn
        ? `Monthly AI capacity reached (${quota.used}/${quota.limit} analyses used). Click for details.`
        : `Capacidad mensual de IA alcanzada (${quota.used}/${quota.limit} usos). Haz clic para ver el detalle.`
      : isEn
        ? `Monthly AI quota: ${quota.used}/${quota.limit} analyses (${quota.remaining} left). Click for details.`
        : `Cuota mensual de IA: ${quota.used}/${quota.limit} usos (${quota.remaining} disponibles). Haz clic para ver el detalle.`;

  const toneClass = exhausted
    ? "bg-accent-subtle border-border-strong text-accent"
    : nearLimit
      ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
      : "bg-canvas border-border text-text-secondary";

  const labelText =
    exceededBy === "tokens"
      ? isEn
        ? "Cap reached"
        : "Tope alcanzado"
      : compact
        ? `${quota.used}/${quota.limit}`
        : isEn
          ? `${quota.used}/${quota.limit} uses`
          : `${quota.used}/${quota.limit} usos`;

  return (
    <div
      title={fullTooltip}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border font-mono text-[11.5px] tabular-nums transition-colors ${
        onOpenDetails ? "hover:border-border-strong" : ""
      } ${toneClass} ${className}`}
    >
      {onOpenDetails ? (
        <button
          type="button"
          onClick={onOpenDetails}
          className="inline-flex items-center gap-1.5 text-current hover:opacity-90 cursor-pointer focus:outline-none"
          aria-label={
            isEn ? "Open monthly AI quota details" : "Abrir detalle de cuota mensual de IA"
          }
        >
          <span className="font-semibold">IA</span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>{labelText}</span>
        </button>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <span className="font-semibold">IA</span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>{labelText}</span>
        </span>
      )}

      {onRefresh && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRefresh();
          }}
          disabled={isRefreshing}
          aria-label={isEn ? "Refresh AI quota" : "Actualizar cuota de IA"}
          title={isEn ? "Refresh AI quota" : "Actualizar cuota de IA"}
          className="ml-0.5 p-0.5 rounded hover:bg-elevated/80 text-current transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`}
          />
        </button>
      )}
    </div>
  );
};
