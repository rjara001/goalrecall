import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Pencil,
} from "lucide-react";
import { JobOffer, SignalIntersectionSummary } from "../../../types";

export interface OfferLensHeaderProps {
  offer: JobOffer;
  intersection: SignalIntersectionSummary;
  onEditOffer: () => void;
  onNewOffer: () => void;
  isEn?: boolean;
}

export const OfferLensHeader: React.FC<OfferLensHeaderProps> = ({
  offer,
  intersection,
  onEditOffer,
  onNewOffer,
  isEn = false,
}) => {
  const [showRawText, setShowRawText] = useState(false);

  return (
    <section
      id="offer-flow-step-1"
      className="rounded-[12px] border border-border bg-surface p-4 space-y-3"
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-accent/15 text-accent text-[11px]">
              1
            </span>
            <span>
              {isEn ? "Offer reading lens" : "Lente de lectura de la oferta"}
            </span>
          </div>

          <h2 className="text-[17px] font-semibold text-text-primary leading-snug">
            {offer.role || (isEn ? "Untitled role" : "Rol sin título")}
            {offer.company ? (
              <span className="text-text-secondary font-normal">
                {" "}
                · {offer.company}
              </span>
            ) : null}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-secondary">
            {offer.location && <span>{offer.location}</span>}
            {offer.modality && <span>· {offer.modality}</span>}
            {offer.url && (
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{isEn ? "View posting" : "Ver publicación"}</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-[7px] bg-elevated border border-border">
            <span className="text-emerald-600 dark:text-emerald-400">
              {intersection.counts.covered}{" "}
              {isEn ? "direct" : "directos"}
            </span>
            <span className="text-text-muted">·</span>
            <span className="text-amber-600 dark:text-amber-400">
              {intersection.counts.adjacent}{" "}
              {isEn ? "adjacent" : "transferibles"}
            </span>
            <span className="text-text-muted">·</span>
            <span className="text-text-muted">
              {intersection.counts.gaps} {isEn ? "gaps" : "brechas"}
            </span>
          </div>

          <button
            type="button"
            onClick={onEditOffer}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[12px] bg-elevated hover:bg-surface border border-border text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>{isEn ? "Edit text" : "Editar texto"}</span>
          </button>

          <button
            type="button"
            onClick={onNewOffer}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[12px] bg-elevated hover:bg-surface border border-border text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
          >
            <span>{isEn ? "Change offer" : "Cambiar oferta"}</span>
          </button>
        </div>
      </div>

      {offer.description && (
        <div className="pt-1 border-t border-border/60">
          <button
            type="button"
            onClick={() => setShowRawText((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {showRawText
                ? isEn
                  ? "Hide offer text"
                  : "Ocultar texto de la oferta"
                : isEn
                  ? "Inspect offer text"
                  : "Ver texto de la oferta"}
            </span>
            {showRawText ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {showRawText && (
            <pre className="mt-2 p-3 rounded-[8px] bg-elevated border border-border text-[12px] text-text-secondary whitespace-pre-wrap font-sans max-h-56 overflow-y-auto">
              {offer.description}
            </pre>
          )}
        </div>
      )}
    </section>
  );
};
