import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  Info,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import {
  CvAlignmentObservation,
  CvFormatObservation,
  CvFormatObservationCategory,
  CvValidationSeverity,
  OfferCvValidationResult,
} from "../../../types/offer";

export interface OfferCvValidationPanelProps {
  validation: OfferCvValidationResult | null | undefined;
  isStale: boolean;
  isBusy: boolean;
  canValidate: boolean;
  disabledReason?: string;
  errorMessage?: string | null;
  onRunValidation: () => void;
  language: string;
  compact?: boolean;
  scopeNote?: string;
}

const SEVERITY_STYLE: Record<
  CvValidationSeverity,
  { badgeBg: string; badgeText: string; border: string; labelEs: string; labelEn: string }
> = {
  critical: {
    badgeBg: "rgba(239, 68, 68, 0.14)",
    badgeText: "#ef4444",
    border: "rgba(239, 68, 68, 0.35)",
    labelEs: "Crítico",
    labelEn: "Critical",
  },
  warning: {
    badgeBg: "rgba(245, 158, 11, 0.14)",
    badgeText: "#d97706",
    border: "rgba(245, 158, 11, 0.35)",
    labelEs: "Atención",
    labelEn: "Warning",
  },
  info: {
    badgeBg: "rgba(59, 130, 246, 0.14)",
    badgeText: "#2563eb",
    border: "rgba(59, 130, 246, 0.28)",
    labelEs: "Nota",
    labelEn: "Info",
  },
};

const FORMAT_CATEGORY_LABEL: Record<
  CvFormatObservationCategory,
  { es: string; en: string }
> = {
  formatting: { es: "Formato / puntuación", en: "Formatting" },
  truncation: { es: "Texto truncado / cortado", en: "Truncated text" },
  duplication: { es: "Duplicación / repetición", en: "Duplication" },
  chronology: { es: "Cronología / solapamiento", en: "Chronology" },
  language_mix: { es: "Mezcla de idiomas", en: "Language mix" },
  role_clarity: { es: "Claridad de rol", en: "Role clarity" },
  ats_conciseness: { es: "Claridad y concisión ATS", en: "ATS conciseness" },
};

export const OfferCvValidationPanel: React.FC<OfferCvValidationPanelProps> = ({
  validation,
  isStale,
  isBusy,
  canValidate,
  disabledReason,
  errorMessage,
  onRunValidation,
  language,
  compact = false,
  scopeNote,
}) => {
  const isEn = language === "en";

  const renderFormatCard = (obs: CvFormatObservation) => {
    const sev = SEVERITY_STYLE[obs.severity] || SEVERITY_STYLE.warning;
    const cat = FORMAT_CATEGORY_LABEL[obs.category] || FORMAT_CATEGORY_LABEL.formatting;
    return (
      <div
        key={obs.id}
        className="rounded-lg p-3 border text-xs space-y-1.5"
        style={{
          borderColor: sev.border,
          backgroundColor: "var(--bg-surface, rgba(255,255,255,0.03))",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="px-1.5 py-0.5 rounded font-semibold text-[10px] uppercase tracking-wide"
              style={{ backgroundColor: sev.badgeBg, color: sev.badgeText }}
            >
              {isEn ? sev.labelEn : sev.labelEs}
            </span>
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-border"
              style={{ color: "var(--text-secondary)" }}
            >
              {isEn ? cat.en : cat.es}
            </span>
          </div>
          <span
            className="text-[11px] font-mono"
            style={{ color: "var(--text-muted)" }}
          >
            {obs.location}
          </span>
        </div>
        <p className="font-medium" style={{ color: "var(--text-primary)" }}>
          {obs.issue}
        </p>
        <p style={{ color: "var(--text-secondary)" }}>
          <span className="font-semibold">
            {isEn ? "Action: " : "Acción: "}
          </span>
          {obs.suggestion}
        </p>
      </div>
    );
  };

  const renderAlignmentCard = (obs: CvAlignmentObservation, accentColor: string) => {
    const sev = SEVERITY_STYLE[obs.severity] || SEVERITY_STYLE.info;
    return (
      <div
        key={obs.id}
        className="rounded-lg p-3 border text-xs space-y-1.5"
        style={{
          borderColor: "var(--border-subtle, rgba(148,163,184,0.25))",
          borderLeftWidth: "3px",
          borderLeftColor: accentColor,
          backgroundColor: "var(--bg-surface, rgba(255,255,255,0.03))",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
            {obs.requirementOrAspect}
          </span>
          <span
            className="px-1.5 py-0.5 rounded font-semibold text-[10px] uppercase tracking-wide"
            style={{ backgroundColor: sev.badgeBg, color: sev.badgeText }}
          >
            {isEn ? sev.labelEn : sev.labelEs}
          </span>
        </div>
        {obs.evidenceInCv && (
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            <span className="font-semibold">
              {isEn ? "In your CV: " : "En tu CV: "}
            </span>
            {obs.evidenceInCv}
          </p>
        )}
        <p style={{ color: "var(--text-secondary)" }}>{obs.observation}</p>
        <p style={{ color: "var(--text-primary)" }}>
          <span className="font-semibold">
            {isEn ? "Recommended action: " : "Acción recomendada: "}
          </span>
          {obs.action}
        </p>
      </div>
    );
  };

  const renderAlignmentSection = (
    title: string,
    subtitle: string,
    items: CvAlignmentObservation[],
    accentColor: string,
    emptyLabel: string
  ) => (
    <div className="space-y-2">
      <div>
        <h5
          className="text-xs font-semibold flex items-center gap-1.5"
          style={{ color: "var(--text-primary)" }}
        >
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          {title} ({items.length})
        </h5>
        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
          {subtitle}
        </p>
      </div>
      {items.length === 0 ? (
        <p
          className="text-[11px] italic px-2 py-1.5 rounded border border-dashed border-border"
          style={{ color: "var(--text-muted)" }}
        >
          {emptyLabel}
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => renderAlignmentCard(item, accentColor))}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`rounded-xl border border-border ${compact ? "p-3.5 space-y-3.5" : "p-4 space-y-4"}`}
      style={{ backgroundColor: "var(--bg-elevated, rgba(15,23,42,0.03))" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h4
              className="text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              {isEn
                ? "AI CV Audit against Offer"
                : "Validación IA del CV contra la oferta"}
            </h4>
          </div>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {isEn
              ? "Audits the exact CV snapshot you will export on two fronts: format/style and deep offer alignment."
              : "Audita el snapshot exacto del CV que vas a exportar en dos frentes: formato/estilo y encaje de fondo con la oferta."}
          </p>
        </div>

        <button
          type="button"
          onClick={onRunValidation}
          disabled={isBusy || !canValidate}
          title={!canValidate ? disabledReason : undefined}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity disabled:opacity-50"
          style={{
            backgroundColor: "var(--accent-primary, #2563eb)",
            color: "#ffffff",
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`} />
          {isBusy
            ? isEn
              ? "Auditing..."
              : "Validando..."
            : validation
              ? isEn
                ? "Re-audit CV"
                : "Re-validar CV"
              : isEn
                ? "Audit CV vs Offer"
                : "Validar CV con IA"}
        </button>
      </div>

      {!canValidate && disabledReason && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {disabledReason}
        </p>
      )}

      {errorMessage && (
        <div
          className="rounded-lg p-2.5 text-xs border flex items-start gap-2"
          style={{
            borderColor: "rgba(239, 68, 68, 0.4)",
            backgroundColor: "rgba(239, 68, 68, 0.08)",
            color: "#ef4444",
          }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {scopeNote && (
        <div
          className="rounded-lg p-2.5 text-xs border flex items-start gap-2"
          style={{
            borderColor: "rgba(59, 130, 246, 0.3)",
            backgroundColor: "rgba(59, 130, 246, 0.08)",
            color: "var(--text-secondary)",
          }}
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
          <span>{scopeNote}</span>
        </div>
      )}

      {validation && isStale && (
        <div
          className="rounded-lg p-2.5 text-xs border flex items-start gap-2"
          style={{
            borderColor: "rgba(245, 158, 11, 0.45)",
            backgroundColor: "rgba(245, 158, 11, 0.1)",
            color: "#d97706",
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {isEn
              ? "Outdated relative to your current changes: you edited the CV selection/draft or the offer after this audit. Re-audit to confirm."
              : "Desactualizado respecto a los cambios actuales: editaste la selección/borrador del CV o la oferta después de esta validación. Vuelve a validar para confirmar."}
          </span>
        </div>
      )}

      {validation && (
        <div className="space-y-5 pt-1">
          {/* Frente 1: formatAndStyle */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
              <div className="flex items-center gap-1.5">
                <FileWarning className="w-4 h-4 text-amber-500" />
                <h5
                  className="text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--text-primary)" }}
                >
                  {isEn
                    ? "1. Format, structure & style"
                    : "1. Formato, estructura y estilo"}
                </h5>
              </div>
              <span
                className="text-[11px] font-mono"
                style={{ color: "var(--text-muted)" }}
              >
                {validation.formatAndStyle.observations.length}{" "}
                {isEn ? "findings" : "hallazgos"}
              </span>
            </div>

            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {validation.formatAndStyle.summary}
            </p>

            {validation.formatAndStyle.observations.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 py-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isEn
                    ? "No formatting, truncation, chronology, or language-mix issues detected."
                    : "No se detectaron problemas de formato, truncado, cronología ni mezcla de idiomas."}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {validation.formatAndStyle.observations.map(renderFormatCard)}
              </div>
            )}
          </section>

          {/* Frente 2: offerAlignment */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
              <div className="flex items-center gap-1.5">
                <Target className="w-4 h-4 text-blue-500" />
                <h5
                  className="text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--text-primary)" }}
                >
                  {isEn
                    ? "2. Offer alignment & substantive fit"
                    : "2. Ajuste a la oferta y encaje de fondo"}
                </h5>
              </div>
            </div>

            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {validation.offerAlignment.summary}
            </p>

            <div className="space-y-4">
              {renderAlignmentSection(
                isEn ? "What weighs in your favor" : "Qué pesa a favor",
                isEn
                  ? "Verified strengths in your CV that directly support this role."
                  : "Fortalezas verificadas en tu CV que respaldan directamente este rol.",
                validation.offerAlignment.strengths,
                "#10b981",
                isEn
                  ? "No specific strengths highlighted."
                  : "Sin fortalezas específicas destacadas."
              )}

              {renderAlignmentSection(
                isEn
                  ? "Narrative / framing gaps (fixable in CV)"
                  : "Brechas de redacción / enfoque (corregibles en el CV)",
                isEn
                  ? "You already have this experience, but the current wording hides or under-emphasizes what the offer seeks."
                  : "Ya cuentas con esta experiencia, pero la redacción actual oculta o enfatiza poco el enfoque que pide la oferta.",
                validation.offerAlignment.narrativeGaps,
                "#f59e0b",
                isEn
                  ? "No narrative framing gaps detected."
                  : "No se detectaron brechas de redacción o enfoque."
              )}

              {renderAlignmentSection(
                isEn
                  ? "Real experience gaps"
                  : "Brechas reales de experiencia",
                isEn
                  ? "Requirements with no backing evidence in the current CV."
                  : "Requisitos sin evidencia respaldada en el CV actual.",
                validation.offerAlignment.experienceGaps,
                "#ef4444",
                isEn
                  ? "No real experience gaps flagged."
                  : "No se identificaron brechas reales de experiencia."
              )}

              {renderAlignmentSection(
                isEn
                  ? "Hard filters & eligibility"
                  : "Filtros duros y elegibilidad",
                isEn
                  ? "Language, location/relocation, visa, years of experience, or work modality."
                  : "Idioma, ubicación/reubicación, visa, años de experiencia o modalidad.",
                validation.offerAlignment.hardFilters,
                "#8b5cf6",
                isEn
                  ? "No hard-filter risks detected."
                  : "No se detectaron riesgos en filtros duros."
              )}
            </div>
          </section>

          <div
            className="text-[11px] font-mono pt-1 border-t border-border flex justify-between"
            style={{ color: "var(--text-muted)" }}
          >
            <span>
              {isEn ? "Audited:" : "Validado:"}{" "}
              {new Date(validation.evaluatedAt).toLocaleString()}
            </span>
            <span>CV: {validation.cvLanguage.toUpperCase()}</span>
          </div>
        </div>
      )}
    </div>
  );
};
