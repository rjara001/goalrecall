import React from "react";
import { CheckCircle2, ListTodo, Plus } from "lucide-react";
import { CvPendingField } from "../../../types";

interface CvPendingTabProps {
  pendingFields: CvPendingField[];
  onOpenFillPending: (field: CvPendingField) => void;
}

export const CvPendingTab: React.FC<CvPendingTabProps> = ({
  pendingFields,
  onOpenFillPending,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-heading text-[16px] font-semibold text-text-primary flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-accent" />
            Campos que no fue posible identificar en tu CV
          </h4>
          <p className="text-[13px] text-text-secondary">
            La herramienta identificó todo lo posible de forma verídica. Aquí tienes la lista de lo que
            falta rellenar: puedes completarlo ahora mismo con un clic o dejarlo para después.
          </p>
        </div>
      </div>

      {pendingFields.length === 0 ? (
        <div className="p-8 text-center rounded-[9px] bg-panel border border-border">
          <CheckCircle2 className="w-12 h-12 text-accent mx-auto mb-2" />
          <h5 className="font-heading text-[16px] font-semibold text-text-primary">¡No hay campos pendientes!</h5>
          <p className="text-[13px] text-text-secondary max-w-md mx-auto mt-1">
            Tu CV contenía toda la información estándar requerida (contacto, titular, experiencias,
            habilidades, educación, certificaciones e idiomas).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {pendingFields.map((field) => (
            <div
              key={field.id}
              className="p-4 rounded-[9px] bg-panel border border-border hover:border-border-strong transition-colors flex flex-col justify-between gap-3 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-heading text-[15px] font-semibold text-text-primary flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-accent" />
                    {field.label}
                  </span>
                  <span
                    className={`font-mono text-[12px] uppercase tracking-[0.04em] px-[9px] py-[3px] rounded-full ${
                      field.severity === "high"
                        ? "bg-accent-subtle text-accent border border-border-strong"
                        : "bg-elevated text-text-secondary border border-border"
                    }`}
                  >
                    {field.severity === "high" ? "Recomendado" : "Opcional"}
                  </span>
                </div>
                <p className="text-[13px] text-text-secondary">{field.description}</p>
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                <span className="font-mono text-[12px] text-text-muted truncate max-w-[200px]">
                  {field.suggestedPrompt}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenFillPending(field)}
                  className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong text-[13px] font-semibold transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-accent" />
                  Rellenar ahora
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
