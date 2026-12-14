import React, { useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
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
  const [showAllMatched, setShowAllMatched] = useState(false);
  const [showAllPartial, setShowAllPartial] = useState(false);
  const [showAllGap, setShowAllGap] = useState(false);
  const [collapsedEvidence, setCollapsedEvidence] = useState<Record<string, boolean>>({});

  const toggleEvidence = (reqId: string) => {
    setCollapsedEvidence((prev) => ({
      ...prev,
      [reqId]: !prev[reqId],
    }));
  };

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

  const matchedVisible = showAllMatched
    ? alignment.matched
    : alignment.matched.slice(0, 3);
  const partialVisible = showAllPartial
    ? alignment.partial
    : alignment.partial.slice(0, 3);
  const gapVisible = showAllGap ? alignment.gap : alignment.gap.slice(0, 3);

  return (
    <div className="space-y-4">
      {/* Grid de 3 KPIs (.a-kpis) */}
      <div className="a-kpis">
        <div className="a-kpi ok">
          <span className="lbl">
            {isEn ? "In your history" : "En tu historial"}
          </span>
          <div className="num">{counts.matched}</div>
          <div className="desc">
            {isEn
              ? "With real evidence to include in your CV"
              : "Con evidencia real para incluir en tu CV"}
          </div>
        </div>

        <div className="a-kpi warn">
          <span className="lbl">
            {isEn ? "Close experience" : "Experiencia cercana"}
          </span>
          <div className="num">{counts.partial}</div>
          <div className="desc">
            {isEn
              ? "Equivalent stack or role, not identical"
              : "Stack o rol equivalente, no idéntico"}
          </div>
        </div>

        <div className="a-kpi bad">
          <span className="lbl">{isEn ? "Missing" : "Te falta"}</span>
          <div className="num">{counts.gap}</div>
          <div className="desc">
            {isEn
              ? "Not in your history (never invented)"
              : "No está en tu historial (nunca se inventará)"}
          </div>
        </div>
      </div>

      {/* Summary & Recalculate */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-secondary">
        <span>{isEn ? summarySentenceEn : summarySentenceEs}</span>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void onRecalculate()}
          className="a-btn inline-flex items-center gap-1.5 disabled:opacity-40"
        >
          <RefreshCw className={`w-3 h-3 ${isBusy ? "animate-spin" : ""}`} />
          <span>{isEn ? "Recalculate" : "Recalcular con tu historial"}</span>
        </button>
      </div>

      {/* Empty requirements calm state */}
      {requirements.length === 0 ? (
        <div className="p-6 rounded-[10px] border border-border bg-[#FFFBF8] text-center space-y-2">
          <p className="text-[13.5px] font-semibold text-text-primary">
            {isEn
              ? "No structured requirements yet"
              : "Aún no hay requisitos registrados para esta oferta"}
          </p>
          <p className="text-[12.5px] text-text-secondary max-w-md mx-auto">
            {isEn
              ? "You can paste more job description text in Details, add specific requirements below, or go straight to CV Selection to prepare a tailored resume."
              : "No pasa nada: puedes guardar y trabajar la oferta tal como está, añadir requisitos específicos abajo si quieres contrastarlos, o ir directo a Selección de CV."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Matched (.a-req-section) */}
          {alignment.matched.length > 0 && (
            <section className="a-req-section">
              <div className="a-req-head">
                <span>
                  ✓{" "}
                  {isEn
                    ? "In your history with real evidence"
                    : "En tu historial con evidencia real"}{" "}
                  ({alignment.matched.length})
                </span>
                {alignment.matched.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMatched((prev) => !prev)}
                    className="font-mono font-normal cursor-pointer bg-transparent border-0 text-current p-0"
                  >
                    {showAllMatched
                      ? isEn
                        ? "Show less ▴"
                        : "Mostrar menos ▴"
                      : isEn
                        ? "Show all ▾"
                        : "Mostrar todos ▾"}
                  </button>
                )}
              </div>
              <div className="a-req-body">
                {matchedVisible.map((item) => {
                  const isHidden = Boolean(collapsedEvidence[item.requirementId]);
                  return (
                    <div key={item.requirementId} className="a-req-item ok">
                      <div className="a-req-top">
                        <span className="a-req-name">{item.requirementLabel}</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="a-req-type"
                          title={
                            isEn
                              ? "Click to toggle Required / Nice to have"
                              : "Clic para cambiar entre Requerido / Deseable"
                          }
                        >
                          {item.priority === "must_have"
                            ? isEn
                              ? "Required"
                              : "Requerido"
                            : isEn
                              ? "Nice to have"
                              : "Deseable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEvidence(item.requirementId)}
                          className="a-req-action"
                        >
                          {isHidden
                            ? isEn
                              ? "show evidence ▾"
                              : "ver evidencia ▾"
                            : isEn
                              ? "hide ▴"
                              : "ocultar ▴"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleRemoveRequirement(item.requirementId)
                          }
                          className="text-text-muted hover:text-accent p-0.5 shrink-0 transition-colors cursor-pointer"
                          aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {!isHidden && (
                        <div className="a-req-evidence">
                          {item.matchedVia.map((ref) => ref.label).join(" · ")}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Partial (.a-req-section) */}
          {alignment.partial.length > 0 && (
            <section className="a-req-section">
              <div className="a-req-head warn">
                <span>
                  ≈ {isEn ? "Close experience" : "Experiencia cercana"} (
                  {alignment.partial.length})
                </span>
                {alignment.partial.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPartial((prev) => !prev)}
                    className="font-mono font-normal cursor-pointer bg-transparent border-0 text-current p-0"
                  >
                    {showAllPartial
                      ? isEn
                        ? "Show less ▴"
                        : "Mostrar menos ▴"
                      : isEn
                        ? "Show all ▾"
                        : "Mostrar todos ▾"}
                  </button>
                )}
              </div>
              <div className="a-req-body">
                {partialVisible.map((item) => {
                  const isHidden = Boolean(collapsedEvidence[item.requirementId]);
                  return (
                    <div key={item.requirementId} className="a-req-item warn">
                      <div className="a-req-top">
                        <span className="a-req-name">{item.requirementLabel}</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="a-req-type"
                        >
                          {item.priority === "must_have"
                            ? isEn
                              ? "Required"
                              : "Requerido"
                            : isEn
                              ? "Nice to have"
                              : "Deseable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEvidence(item.requirementId)}
                          className="a-req-action"
                        >
                          {isHidden
                            ? isEn
                              ? "show evidence ▾"
                              : "ver evidencia ▾"
                            : isEn
                              ? "hide ▴"
                              : "ocultar ▴"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleRemoveRequirement(item.requirementId)
                          }
                          className="text-text-muted hover:text-accent p-0.5 shrink-0 transition-colors cursor-pointer"
                          aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {!isHidden && (
                        <div className="a-req-evidence">
                          {item.reason} (
                          {item.transferableVia.map((r) => r.label).join(", ")})
                          {item.residualGap && (
                            <span className="block font-mono text-[11px] text-text-muted mt-0.5">
                              {isEn ? "Nuance:" : "Matiz:"} {item.residualGap}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Gap (.a-req-section) */}
          {alignment.gap.length > 0 && (
            <section className="a-req-section">
              <div className="a-req-head bad">
                <span>
                  ✕{" "}
                  {isEn
                    ? "Missing from your history"
                    : "Te falta en tu historial"}{" "}
                  ({alignment.gap.length})
                </span>
                {alignment.gap.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllGap((prev) => !prev)}
                    className="font-mono font-normal cursor-pointer bg-transparent border-0 text-current p-0"
                  >
                    {showAllGap
                      ? isEn
                        ? "Show less ▴"
                        : "Mostrar menos ▴"
                      : isEn
                        ? "Show all ▾"
                        : "Mostrar todos ▾"}
                  </button>
                )}
              </div>
              <div className="a-req-body">
                {gapVisible.map((item) => {
                  const isHidden = Boolean(collapsedEvidence[item.requirementId]);
                  return (
                    <div key={item.requirementId} className="a-req-item bad">
                      <div className="a-req-top">
                        <span className="a-req-name">{item.requirementLabel}</span>
                        <button
                          type="button"
                          onClick={() => void handleTogglePriority(item.requirementId)}
                          className="a-req-type"
                        >
                          {item.priority === "must_have"
                            ? isEn
                              ? "Required"
                              : "Requerido"
                            : isEn
                              ? "Nice to have"
                              : "Deseable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEvidence(item.requirementId)}
                          className="a-req-action"
                        >
                          {isHidden
                            ? isEn
                              ? "show detail ▾"
                              : "ver detalle ▾"
                            : isEn
                              ? "hide ▴"
                              : "ocultar ▴"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleRemoveRequirement(item.requirementId)
                          }
                          className="text-text-muted hover:text-accent p-0.5 shrink-0 transition-colors cursor-pointer"
                          aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {!isHidden && (
                        <div className="a-req-evidence">{item.reason}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Bloque inferior: Añadir requisito manualmente */}
      <div className="border border-border rounded-[10px] p-3.5 bg-[#FFFBF8] space-y-2">
        <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-text-muted">
          {isEn ? "Add requirement manually" : "Añadir requisito manualmente"}
        </div>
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
            className="flex-1 min-w-0 px-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
          <select
            value={newReqPriority}
            onChange={(e) =>
              setNewReqPriority(e.target.value as OfferRequirementPriority)
            }
            className="px-2.5 py-1.5 rounded-[6px] bg-elevated border border-border focus:border-border-strong focus:outline-none text-[12px] text-text-primary"
          >
            <option value="must_have">{isEn ? "Required" : "Requerido"}</option>
            <option value="nice_to_have">
              {isEn ? "Nice to have" : "Deseable / Plus"}
            </option>
          </select>
          <button
            type="submit"
            disabled={!newReqLabel.trim() || isBusy}
            className="a-btn primary inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? "Add" : "Añadir"}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
