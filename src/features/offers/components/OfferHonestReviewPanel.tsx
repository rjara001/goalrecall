import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  JobOffer,
  OfferHonestAlignment,
  OfferRequirementItem,
  OfferRequirementPriority,
} from "../../../types/offer";
import { createManualRequirement } from "../services/offerParser";

export interface OfferHonestReviewPanelProps {
  offer: JobOffer;
  alignment: OfferHonestAlignment;
  requirements: OfferRequirementItem[];
  onRecalculate: () => Promise<void> | void;
  onUpdateRequirements: (nextRequirements: OfferRequirementItem[]) => Promise<void> | void;
  isBusy: boolean;
  language: string;
}

export const OfferHonestReviewPanel: React.FC<OfferHonestReviewPanelProps> = ({
  alignment,
  requirements,
  onRecalculate,
  onUpdateRequirements,
  isBusy,
  language,
}) => {
  const isEn = language === "en";
  const [newReqLabel, setNewReqLabel] = useState("");
  const [newReqPriority, setNewReqPriority] =
    useState<OfferRequirementPriority>("must_have");

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newReqLabel.trim();
    if (!clean || isBusy) return;
    const item = createManualRequirement(clean, newReqPriority, "general");
    const deduped = requirements.some((r) => r.normalizedKey === item.normalizedKey)
      ? requirements
      : [...requirements, item];
    setNewReqLabel("");
    await onUpdateRequirements(deduped);
  };

  const handleRemoveRequirement = async (reqId: string) => {
    if (isBusy) return;
    await onUpdateRequirements(requirements.filter((r) => r.id !== reqId));
  };

  const handleTogglePriority = async (reqId: string) => {
    if (isBusy) return;
    await onUpdateRequirements(
      requirements.map((r) =>
        r.id === reqId
          ? {
              ...r,
              priority: r.priority === "must_have" ? "nice_to_have" : "must_have",
            }
          : r
      )
    );
  };

  const { counts } = alignment;

  const summarySentenceEs =
    counts.total > 0
      ? `${counts.matched} de ${counts.total} requisitos detectados están respaldados por tu historial${
          counts.gap > 0
            ? ` · ${counts.gap} ${counts.gap === 1 ? "te falta" : "te faltan"}`
            : ""
        }`
      : "Aún no hay requisitos detectados. Pega la descripción o añádelos manualmente abajo.";

  const summarySentenceEn =
    counts.total > 0
      ? `${counts.matched} of ${counts.total} detected requirements are backed by your history${
          counts.gap > 0 ? ` · ${counts.gap} missing` : ""
        }`
      : "No requirements detected yet. Paste the job description or add them manually below.";

  return (
    <div className="space-y-6">
      {/* Header summary bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
            {isEn ? "Requirements overview" : "Resumen frente a tu historial"}
          </h2>
          <p className="text-[14px] text-text-secondary">
            {isEn ? summarySentenceEn : summarySentenceEs}
          </p>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void onRecalculate()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`} />
          <span>{isEn ? "Recalculate" : "Recalcular con tu historial"}</span>
        </button>
      </div>

      {/* Quantitative breakdown strip (tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border border border-border rounded-[9px] bg-canvas shadow-sm">
        <div className="p-4 flex flex-col justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-success-bg text-success-fg">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? "In your history" : "En tu historial"}</span>
            </span>
            <p className="mt-2 text-[22px] font-semibold text-text-primary font-mono tabular-nums">
              {counts.matched}
            </p>
          </div>
          <p className="text-[13px] text-text-secondary leading-snug">
            {isEn
              ? "Backed by real evidence for your CV"
              : "Con evidencia real para incluir en tu CV"}
          </p>
        </div>
        <div className="p-4 flex flex-col justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-warning-bg text-warning-fg">
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? "Close experience" : "Experiencia cercana"}</span>
            </span>
            <p className="mt-2 text-[22px] font-semibold text-text-primary font-mono tabular-nums">
              {counts.partial}
            </p>
          </div>
          <p className="text-[13px] text-text-secondary leading-snug">
            {isEn
              ? "Equivalent stack or role, not identical"
              : "Stack o rol equivalente, no idéntico"}
          </p>
        </div>
        <div className="p-4 flex flex-col justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-danger-bg text-danger-fg">
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? "Missing" : "Te falta"}</span>
            </span>
            <p className="mt-2 text-[22px] font-semibold text-text-primary font-mono tabular-nums">
              {counts.gap}
            </p>
          </div>
          <p className="text-[13px] text-text-secondary leading-snug">
            {isEn
              ? "Not in your history (never invented in your CV)"
              : "No está en tu historial (nunca se inventará en el CV)"}
          </p>
        </div>
      </div>

      {/* Manual requirement adder */}
      <form
        onSubmit={handleAddRequirement}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <input
          type="text"
          value={newReqLabel}
          onChange={(e) => setNewReqLabel(e.target.value)}
          placeholder={
            isEn
              ? "Add a requirement manually (e.g., Java, Kubernetes, English C1)..."
              : "Añadir requisito manualmente (ej. Java, Kubernetes, Inglés C1)..."
          }
          className="flex-1 px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
        />
        <select
          value={newReqPriority}
          onChange={(e) => setNewReqPriority(e.target.value as OfferRequirementPriority)}
          className="px-3 py-2 rounded-[6px] bg-elevated border border-border focus:border-border-strong focus:outline-none text-[13px] text-text-primary"
        >
          <option value="must_have">{isEn ? "Required" : "Requerido"}</option>
          <option value="nice_to_have">{isEn ? "Nice to have" : "Deseable / Plus"}</option>
        </select>
        <button
          type="submit"
          disabled={!newReqLabel.trim() || isBusy}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isEn ? "Add" : "Añadir"}</span>
        </button>
      </form>

      {/* Empty requirements calm state */}
      {requirements.length === 0 ? (
        <div className="p-6 rounded-[9px] border border-border bg-canvas text-center space-y-2">
          <p className="text-[14px] font-semibold text-text-primary">
            {isEn
              ? "No structured requirements yet"
              : "Aún no hay requisitos registrados para esta oferta"}
          </p>
          <p className="text-[14px] text-text-secondary max-w-md mx-auto">
            {isEn
              ? "You can paste more job description text in Details, add specific requirements above, or go straight to CV Selection to prepare a tailored resume."
              : "No pasa nada: puedes guardar y trabajar la oferta tal como está, añadir requisitos específicos arriba si quieres contrastarlos, o ir directo a Selección de CV."}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {alignment.matched.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-success-bg text-success-fg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? "In your history with real evidence" : "En tu historial con evidencia real"} ({alignment.matched.length})
                  </span>
                </span>
              </div>
              <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas">
                {alignment.matched.map((item) => (
                  <div
                    key={item.requirementId}
                    className="p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                          {item.requirementLabel}
                        </span>
                        <span className="text-text-muted" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="font-mono text-[12px] text-text-secondary hover:text-text-primary underline decoration-dotted"
                        >
                          {item.priority === "must_have"
                            ? isEn ? "Required" : "Requerido"
                            : isEn ? "Nice to have" : "Deseable"}
                        </button>
                      </div>
                      <p className="font-mono text-[12px] text-text-secondary">
                        {item.matchedVia.map((ref) => ref.label).join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveRequirement(item.requirementId)}
                      className="text-text-secondary hover:text-accent p-1 shrink-0 transition-colors"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {alignment.partial.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-warning-bg text-warning-fg">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? "Close experience" : "Experiencia cercana"} ({alignment.partial.length})
                  </span>
                </span>
              </div>
              <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas">
                {alignment.partial.map((item) => (
                  <div
                    key={item.requirementId}
                    className="p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                          {item.requirementLabel}
                        </span>
                        <span className="text-text-muted" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="font-mono text-[12px] text-text-secondary hover:text-text-primary underline decoration-dotted"
                        >
                          {item.priority === "must_have"
                            ? isEn ? "Required" : "Requerido"
                            : isEn ? "Nice to have" : "Deseable"}
                        </button>
                      </div>
                      <p className="text-[14px] text-text-primary">
                        {item.reason} ({item.transferableVia.map((r) => r.label).join(", ")})
                      </p>
                      <p className="font-mono text-[12px] text-text-secondary">
                        {isEn ? "Honest nuance:" : "Matiz:"} {item.residualGap}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveRequirement(item.requirementId)}
                      className="text-text-secondary hover:text-accent p-1 shrink-0 transition-colors"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {alignment.gap.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-danger-bg text-danger-fg">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? "Missing from your history" : "Te falta en tu historial"} ({alignment.gap.length})
                  </span>
                </span>
              </div>
              <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas">
                {alignment.gap.map((item) => (
                  <div
                    key={item.requirementId}
                    className="p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                          {item.requirementLabel}
                        </span>
                        <span className="text-text-muted" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="font-mono text-[12px] text-text-secondary hover:text-text-primary underline decoration-dotted"
                        >
                          {item.priority === "must_have"
                            ? isEn ? "Required" : "Requerido"
                            : isEn ? "Nice to have" : "Deseable"}
                        </button>
                      </div>
                      <p className="text-[14px] text-text-secondary">{item.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveRequirement(item.requirementId)}
                      className="text-text-secondary hover:text-accent p-1 shrink-0 transition-colors"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
