import React from "react";
import { Check } from "lucide-react";

export type OfferFlowStepNumber = 1 | 2 | 3 | 4;

export interface OfferFlowStepperProps {
  activeStep: OfferFlowStepNumber;
  onSelectStep: (step: OfferFlowStepNumber) => void;
  hasOffer: boolean;
  hasOverrides: boolean;
  isEn?: boolean;
}

const STEPS: Array<{
  num: OfferFlowStepNumber;
  labelEs: string;
  labelEn: string;
}> = [
  { num: 1, labelEs: "Oferta", labelEn: "Offer" },
  { num: 2, labelEs: "Intersección", labelEn: "Intersection" },
  { num: 3, labelEs: "Re-redactar", labelEn: "Refine" },
  { num: 4, labelEs: "Salida", labelEn: "Export" },
];

export const OfferFlowStepper: React.FC<OfferFlowStepperProps> = ({
  activeStep,
  onSelectStep,
  hasOffer,
  hasOverrides,
  isEn = false,
}) => {
  return (
    <nav
      aria-label={isEn ? "Offer to CV progress" : "Progreso de Oferta a CV"}
      className="flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-[10px] bg-surface border border-border"
    >
      {STEPS.map((step, idx) => {
        const isActive = activeStep === step.num;
        const isCompleted =
          (step.num === 1 && hasOffer) ||
          (step.num === 2 && hasOffer && activeStep > 2) ||
          (step.num === 3 && hasOverrides && activeStep > 3);

        return (
          <React.Fragment key={step.num}>
            <button
              type="button"
              onClick={() => onSelectStep(step.num)}
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? "bg-accent text-accent-text shadow-sm"
                  : isCompleted
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                    : "text-text-secondary hover:bg-elevated hover:text-text-primary"
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-semibold ${
                  isActive
                    ? "bg-black/15 text-accent-text"
                    : isCompleted
                      ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                      : "bg-elevated text-text-secondary border border-border"
                }`}
              >
                {isCompleted && !isActive ? (
                  <Check className="w-3 h-3" />
                ) : (
                  step.num
                )}
              </span>
              <span>{isEn ? step.labelEn : step.labelEs}</span>
            </button>

            {idx < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className="text-text-muted text-[11px] select-none hidden sm:inline"
              >
                →
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
