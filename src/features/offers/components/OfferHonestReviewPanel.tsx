import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  JobOffer,
  OfferHonestAlignment,
  OfferRequirementItem,
} from "../../../types/offer";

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
  onUpdateRequirements,
  isBusy,
  language,
}) => {
  const isEn = language === "en";
  const [showAllMatched, setShowAllMatched] = useState(false);
  const [expandedChipId, setExpandedChipId] = useState<string | null>(null);

  const handleRemoveRequirement = async (reqId: string) => {
    if (isBusy) return;
    if (expandedChipId === reqId) setExpandedChipId(null);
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

  if (requirements.length === 0) {
    return (
      <div className="c-side-card text-center py-8 space-y-2">
        <p className="text-[13.5px] font-semibold text-text-primary">
          {isEn
            ? "No structured requirements yet"
            : "Aún no hay requisitos registrados para esta oferta"}
        </p>
        <p className="text-[12.5px] text-text-secondary max-w-md mx-auto">
          {isEn
            ? "Add requirements manually from the right panel, paste more job description text in Details, or go straight to CV Selection."
            : "Añade requisitos manualmente desde el panel lateral derecho, pega la descripción en Ficha y notas, o ve directo a Selección de CV."}
        </p>
      </div>
    );
  }

  const selectedMatchedItem =
    !showAllMatched && expandedChipId
      ? alignment.matched.find((m) => m.requirementId === expandedChipId) || null
      : null;

  return (
    <div className="space-y-4">
      {/* Bloque de atención (.c-attention): Te falta + Experiencia cercana */}
      <div className="c-attention">
        <div className="c-attention-card bad">
          <div className="c-attention-title">
            {isEn
              ? `Missing · ${alignment.gap.length} (not in your history)`
              : `Te falta · ${alignment.gap.length} (no aparecen en tu historial)`}
          </div>
          {alignment.gap.length === 0 ? (
            <p className="text-[12px] text-text-secondary">
              {isEn ? "No gaps detected." : "Sin brechas detectadas."}
            </p>
          ) : (
            <div>
              {alignment.gap.map((item) => (
                <div key={item.requirementId} className="c-attention-item">
                  <span className="tech">{item.requirementLabel}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTogglePriority(item.requirementId)}
                      className="note underline decoration-dotted cursor-pointer bg-transparent border-0 p-0"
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
                      onClick={() => void handleRemoveRequirement(item.requirementId)}
                      className="text-text-muted hover:text-accent cursor-pointer bg-transparent border-0 p-0"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="c-attention-card warn">
          <div className="c-attention-title">
            {isEn
              ? `Close experience · ${alignment.partial.length} (interview nuance)`
              : `Experiencia cercana · ${alignment.partial.length} (matiz para entrevista)`}
          </div>
          {alignment.partial.length === 0 ? (
            <p className="text-[12px] text-text-secondary">
              {isEn ? "No partial matches." : "Sin coincidencias parciales."}
            </p>
          ) : (
            <div>
              {alignment.partial.map((item) => (
                <div key={item.requirementId} className="c-attention-item">
                  <div className="min-w-0">
                    <div className="tech">{item.requirementLabel}</div>
                    <div className="note">
                      {item.transferableVia.length > 0
                        ? `${isEn ? "Equivalent:" : "Equivalente:"} ${item.transferableVia
                            .map((r) => r.label)
                            .join(", ")}`
                        : item.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTogglePriority(item.requirementId)}
                      className="note underline decoration-dotted cursor-pointer bg-transparent border-0 p-0"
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
                      onClick={() => void handleRemoveRequirement(item.requirementId)}
                      className="text-text-muted hover:text-accent cursor-pointer bg-transparent border-0 p-0"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Resumen de cubiertos (.c-ok-summary) con chips */}
      <div className="c-ok-summary">
        <div className="c-ok-head">
          <div className="c-ok-title">
            ✓{" "}
            {isEn
              ? `In your history with real evidence · ${alignment.matched.length}`
              : `En tu historial con evidencia real · ${alignment.matched.length}`}
          </div>
          {alignment.matched.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowAllMatched((prev) => !prev);
                setExpandedChipId(null);
              }}
              className="font-mono text-[10.5px] text-text-2 hover:text-text cursor-pointer bg-transparent border-0 p-0"
            >
              {showAllMatched
                ? isEn
                  ? "Collapse ▴"
                  : "Ocultar ▴"
                : isEn
                  ? "Show all ▾"
                  : "Mostrar todos ▾"}
            </button>
          )}
        </div>

        {alignment.matched.length === 0 ? (
          <p className="text-[12px] text-text-secondary">
            {isEn
              ? "No requirements matched your history yet."
              : "Aún no hay requisitos cubiertos por tu historial."}
          </p>
        ) : (
          <>
            <div className="c-chips">
              {alignment.matched.map((item) => {
                const count = item.matchedVia.length;
                const isActive = expandedChipId === item.requirementId && !showAllMatched;
                return (
                  <button
                    key={item.requirementId}
                    type="button"
                    onClick={() =>
                      setExpandedChipId((prev) =>
                        prev === item.requirementId ? null : item.requirementId
                      )
                    }
                    className={`c-chip ${isActive ? "active" : ""}`}
                  >
                    {item.requirementLabel}{" "}
                    <span className="ev">
                      · {count}{" "}
                      {isEn
                        ? count === 1
                          ? "item"
                          : "items"
                        : count === 1
                          ? "logro"
                          : "logros"}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedMatchedItem && (
              <div className="mt-3 pt-3 border-t border-border text-[12px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-text-primary">
                    {selectedMatchedItem.requirementLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleTogglePriority(selectedMatchedItem.requirementId)
                      }
                      className="font-mono text-[11px] text-text-2 underline decoration-dotted cursor-pointer bg-transparent border-0 p-0"
                    >
                      {selectedMatchedItem.priority === "must_have"
                        ? isEn
                          ? "Required"
                          : "Requerido"
                        : isEn
                          ? "Nice to have"
                          : "Deseable"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleRemoveRequirement(selectedMatchedItem.requirementId)
                      }
                      className="text-text-muted hover:text-accent cursor-pointer bg-transparent border-0 p-0"
                      aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-text-2 leading-snug">
                  {selectedMatchedItem.matchedVia.map((r) => r.label).join(" · ")}
                </p>
              </div>
            )}

            {showAllMatched && (
              <div className="mt-3 pt-3 border-t border-border divide-y divide-border">
                {alignment.matched.map((item) => (
                  <div
                    key={item.requirementId}
                    className="py-2 flex items-start justify-between gap-3 text-[12px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-text-primary">
                        {item.requirementLabel}
                      </span>
                      <p className="text-text-2 mt-0.5 leading-snug">
                        {item.matchedVia.map((r) => r.label).join(" · ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleTogglePriority(item.requirementId)}
                        className="font-mono text-[10.5px] text-text-2 underline decoration-dotted cursor-pointer bg-transparent border-0 p-0"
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
                        onClick={() => void handleRemoveRequirement(item.requirementId)}
                        className="text-text-muted hover:text-accent cursor-pointer bg-transparent border-0 p-0"
                        aria-label={isEn ? "Remove requirement" : "Quitar requisito"}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
