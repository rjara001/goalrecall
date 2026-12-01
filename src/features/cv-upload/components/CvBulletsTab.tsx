import React from "react";
import { CheckSquare, Sparkles, Square, Trash2 } from "lucide-react";
import { ExtractedBullet } from "../../../types";

interface CvBulletsTabProps {
  extractedBullets: ExtractedBullet[];
  onToggleSelectBullet: (id: string) => void;
  onToggleSelectAll: (select: boolean) => void;
  onRemoveBullet: (id: string) => void;
}

export const CvBulletsTab: React.FC<CvBulletsTabProps> = ({
  extractedBullets,
  onToggleSelectBullet,
  onToggleSelectAll,
  onRemoveBullet,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-heading text-[16px] font-semibold text-text-primary flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" />
            Logros extraídos listos para importar a tu Bitácora
          </h4>
          <p className="text-[13px] text-text-secondary">
            Selecciona los logros que deseas agregar a tu Bóveda Privada (podrás publicarlos en tu
            Vitrina Pública o dejarlos confidenciales).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleSelectAll(true)}
            className="px-2.5 py-1 text-[13px] text-accent hover:text-accent-hover font-semibold cursor-pointer"
          >
            Marcar Todos
          </button>
          <button
            type="button"
            onClick={() => onToggleSelectAll(false)}
            className="px-2.5 py-1 text-[13px] text-text-secondary hover:text-text-primary font-semibold cursor-pointer"
          >
            Desmarcar
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {extractedBullets.map((bullet) => (
          <div
            key={bullet.id}
            className={`p-4 rounded-[9px] border transition-colors ${
              bullet.selected
                ? "bg-panel border-border-strong shadow-sm"
                : "bg-canvas border-border opacity-60"
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleSelectBullet(bullet.id)}
                className="mt-0.5 text-accent hover:text-accent-hover cursor-pointer"
              >
                {bullet.selected ? (
                  <CheckSquare className="w-5 h-5 text-accent" />
                ) : (
                  <Square className="w-5 h-5 text-text-muted" />
                )}
              </button>

              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-heading text-[14px] font-semibold text-text-primary">{bullet.client}</span>
                    <span className="font-mono text-[12px] text-accent">/ {bullet.project}</span>
                  </div>
                  <span className="text-[12px] font-mono px-2 py-0.5 rounded-[4px] bg-elevated text-text-secondary border border-border">
                    {bullet.category}
                  </span>
                </div>

                <p className="text-[14px] text-text-primary leading-[1.5]">{bullet.title}</p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {bullet.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[12px] font-mono text-text-secondary bg-elevated border border-border px-1.5 py-0.5 rounded-[4px]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRemoveBullet(bullet.id)}
                className="text-text-secondary hover:text-accent p-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
