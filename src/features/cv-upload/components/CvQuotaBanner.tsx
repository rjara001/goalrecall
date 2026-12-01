import React from "react";
import { Crown, Sparkles, Zap } from "lucide-react";
import { MAX_FREE_MONTHLY_AI_USES } from "../../../utils/storage";

interface CvQuotaBannerProps {
  aiUsageCount: number;
  onRunLocalExtractor: () => void;
  onShowProModal: () => void;
}

export const CvQuotaBanner: React.FC<CvQuotaBannerProps> = ({
  aiUsageCount,
  onRunLocalExtractor,
  onShowProModal,
}) => {
  return (
    <div className="p-5 rounded-[9px] bg-panel border border-border-strong shadow-md space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center flex-shrink-0 text-accent">
          <Zap className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-heading text-[16px] font-semibold text-text-primary">
              Límite mensual de extracciones con IA alcanzado ({aiUsageCount}/{MAX_FREE_MONTHLY_AI_USES})
            </h4>
            <span className="font-mono text-[12px] px-[9px] py-[3px] rounded-full bg-elevated text-text-secondary border border-border font-medium">
              Cuenta Gratuita
            </span>
          </div>
          <p className="text-[13px] text-text-primary leading-[1.5]">
            Para asegurar que tu cuenta permanezca <strong>siempre 100% gratuita y sin costo ($0.00)</strong>, las extracciones con IA tienen un límite de 3 usos al mes (se renueva automáticamente el primer día de cada mes).
          </p>
          <p className="text-[13px] text-text-secondary">
            ¡No te preocupes! Puedes procesar tu documento inmediatamente con nuestro motor local sin IA a costo cero, o unirte a la lista del Plan Pro.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border">
        <button
          type="button"
          onClick={onRunLocalExtractor}
          className="px-4 py-2.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Procesar con Extractor Local ($0.00)</span>
        </button>

        <button
          type="button"
          onClick={onShowProModal}
          className="px-4 py-2.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Crown className="w-4 h-4 text-accent" />
          <span>Desbloquear Ilimitado (Plan Pro)</span>
        </button>
      </div>
    </div>
  );
};
