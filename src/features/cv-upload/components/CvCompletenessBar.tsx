import React from "react";
import { CheckCircle2, FileText, Info, ListTodo, Sparkles } from "lucide-react";
import { CvFallbackReason } from "../../../types";

interface CvCompletenessBarProps {
  completenessScore: number;
  pendingCount: number;
  bulletsCount: number;
  reviewTab: "radiography" | "pending" | "bullets";
  onReviewTabChange: (tab: "radiography" | "pending" | "bullets") => void;
  fallbackNotice?: CvFallbackReason | null;
}

const FALLBACK_LABELS: Record<CvFallbackReason, string> = {
  unauthenticated: "Inicia sesión para habilitar extracción asistida por IA; procesado localmente con éxito.",
  timeout: "El servicio de IA tardó más de lo esperado; procesado automáticamente con el extractor local.",
  network: "Servicio en línea no disponible temporalmente; procesado automáticamente con el lector local.",
  server_error: "Servicio de IA temporalmente no disponible; procesado automáticamente con el extractor local.",
  forced_local: "Procesado localmente a costo $0.00.",
};

export const CvCompletenessBar: React.FC<CvCompletenessBarProps> = ({
  completenessScore,
  pendingCount,
  bulletsCount,
  reviewTab,
  onReviewTabChange,
  fallbackNotice,
}) => {
  return (
    <div className="space-y-3">
      {fallbackNotice && (
        <div className="px-3.5 py-2.5 rounded-[9px] bg-panel border border-border text-[13px] text-text-secondary flex items-center gap-2">
          <Info className="w-4 h-4 text-accent shrink-0" />
          <span>{FALLBACK_LABELS[fallbackNotice]}</span>
        </div>
      )}

      <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                Completitud del CV Extraído
              </span>
              <span className="font-mono text-[12px] font-medium px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border text-accent">
                {completenessScore}% Identificado
              </span>
            </div>
            <div className="w-full sm:w-72 h-2.5 bg-canvas rounded-full overflow-hidden border border-border">
              <div
                className="h-full bg-accent transition-all duration-500"
                style={{ width: `${completenessScore}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {pendingCount > 0 ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-elevated border border-border text-text-primary text-[13px]">
                <ListTodo className="w-4 h-4 text-accent" />
                <span>
                  <strong>{pendingCount} campos</strong> pendientes por rellenar
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-elevated border border-border text-text-primary text-[13px]">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                <span>¡CV Completo al 100%!</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => onReviewTabChange("pending")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
              reviewTab === "pending"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
            }`}
          >
            <ListTodo className="w-3.5 h-3.5" />
            Lista de Pendientes ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => onReviewTabChange("radiography")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
              reviewTab === "radiography"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Radiografía Completa del CV
          </button>
          <button
            type="button"
            onClick={() => onReviewTabChange("bullets")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
              reviewTab === "bullets"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Viñetas para la Bitácora ({bulletsCount})
          </button>
        </div>
      </div>
    </div>
  );
};
