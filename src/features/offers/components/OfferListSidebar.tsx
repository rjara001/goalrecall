import React from "react";
import { ArrowUpDown, Plus, Search } from "lucide-react";
import { JobOffer, JobOfferStatus } from "../../../types/offer";
import { getOfferDisplayTitle } from "../services/offerParser";
import {
  formatOfferCreatedDate,
  getOfferCreatedTimestamp,
  OfferSortOrder,
} from "../services/offerSorting";
import { getOfferStatusLabel } from "./OfferStatusMeta";

export interface OfferListSidebarProps {
  offers: JobOffer[];
  filteredOffers: JobOffer[];
  selectedOfferId: string;
  onSelectOffer: (id: string) => void;
  statusFilter: "all" | JobOfferStatus;
  onChangeStatusFilter: (filter: "all" | JobOfferStatus) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  sortOrder: OfferSortOrder;
  onChangeSortOrder: (order: OfferSortOrder) => void;
  onOpenNewOffer: () => void;
  language: string;
}

function getOfferStatusBadgeClasses(status: JobOfferStatus): string {
  switch (status) {
    case "advanced":
    case "offered":
    case "accepted":
      return "bg-success-bg text-success-fg";
    case "interviewing":
    case "applied":
      return "bg-warning-bg text-warning-fg";
    case "rejected":
      return "bg-danger-bg text-danger-fg";
    case "saved":
    case "archived":
    default:
      return "bg-border text-text-secondary";
  }
}

export const OfferListSidebar: React.FC<OfferListSidebarProps> = ({
  offers,
  filteredOffers,
  selectedOfferId,
  onSelectOffer,
  statusFilter,
  onChangeStatusFilter,
  searchQuery,
  onChangeSearchQuery,
  sortOrder,
  onChangeSortOrder,
  onOpenNewOffer,
  language,
}) => {
  const isEn = language === "en";

  const filterTabs: { id: "all" | JobOfferStatus; label: string }[] = [
    { id: "all", label: isEn ? "All" : "Todas" },
    { id: "saved", label: getOfferStatusLabel("saved", language) },
    { id: "applied", label: getOfferStatusLabel("applied", language) },
    { id: "interviewing", label: getOfferStatusLabel("interviewing", language) },
    { id: "advanced", label: getOfferStatusLabel("advanced", language) },
    { id: "rejected", label: getOfferStatusLabel("rejected", language) },
    { id: "archived", label: getOfferStatusLabel("archived", language) },
  ];

  return (
    <aside className="flex flex-col border border-border rounded-[9px] bg-panel shadow-sm overflow-hidden">
      <div className="p-4 border-b border-border space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              {isEn ? "Job Pipeline" : "Ofertas laborales"}
            </h2>
            <p className="font-mono text-[12px] text-text-secondary tabular-nums mt-0.5">
              {offers.length} {isEn ? "tracked" : offers.length === 1 ? "registrada" : "registradas"}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewOffer}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? "New Offer" : "Nueva oferta"}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder={isEn ? "Filter by role, company, or stack..." : "Buscar por cargo, empresa o stack..."}
              className="w-full pl-8 pr-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeSortOrder(sortOrder === "newest" ? "oldest" : "newest")
            }
            aria-label={
              isEn
                ? "Sort offers by creation date"
                : "Ordenar ofertas por fecha de creación"
            }
            title={
              isEn
                ? sortOrder === "newest"
                  ? "Sorted by newest first (click for oldest first)"
                  : "Sorted by oldest first (click for newest first)"
                : sortOrder === "newest"
                  ? "Orden: más recientes primero (clic para más antiguas)"
                  : "Orden: más antiguas primero (clic para más recientes)"
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-elevated border border-border text-[12px] font-medium text-text-secondary hover:text-text-primary hover:border-border-strong transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
            <span>
              {sortOrder === "newest"
                ? isEn
                  ? "Newest"
                  : "Recientes"
                : isEn
                  ? "Oldest"
                  : "Antiguas"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-accent-subtle text-accent font-semibold"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-border max-h-[620px] overflow-y-auto">
        {filteredOffers.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-[14px] text-text-secondary">
              {isEn ? "No offers match this filter." : "No hay ofertas en esta vista."}
            </p>
          </div>
        ) : (
          filteredOffers.map((offer) => {
            const isSelected = offer.id === selectedOfferId;
            const { primaryTitle, secondarySubtitle } = getOfferDisplayTitle(offer);
            const counts = offer.honestAlignment?.counts;

            const createdLabel = formatOfferCreatedDate(
              getOfferCreatedTimestamp(offer),
              language
            );
            const metaParts = [
              secondarySubtitle && !secondarySubtitle.startsWith("http") ? secondarySubtitle : null,
              offer.modality || null,
              createdLabel,
            ].filter(Boolean);

            return (
              <button
                key={offer.id}
                type="button"
                onClick={() => onSelectOffer(offer.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-accent-subtle"
                    : "hover:bg-accent-subtle/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <span
                    className={`font-heading text-[16px] font-semibold leading-[1.3] truncate ${
                      isSelected ? "text-accent" : "text-text-primary"
                    }`}
                  >
                    {primaryTitle}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] leading-none ${getOfferStatusBadgeClasses(
                      offer.status
                    )}`}
                  >
                    {getOfferStatusLabel(offer.status, language)}
                  </span>
                </div>
                {metaParts.length > 0 && (
                  <div className="mt-1 flex items-center gap-1.5 font-mono text-[12px] text-text-secondary truncate">
                    {metaParts.map((part, idx) => (
                      <React.Fragment key={`${part}-${idx}`}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span className="truncate">{part}</span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {counts && counts.total > 0 ? (
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span className="rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] leading-none bg-success-bg text-success-fg tabular-nums">
                      {counts.matched} {isEn ? "in history" : "en tu historial"}
                    </span>
                    <span className="rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] leading-none bg-warning-bg text-warning-fg tabular-nums">
                      {counts.partial} {isEn ? "close" : counts.partial === 1 ? "cercano" : "cercanos"}
                    </span>
                    <span className="rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] leading-none bg-danger-bg text-danger-fg tabular-nums">
                      {counts.gap} {isEn ? "missing" : counts.gap === 1 ? "te falta" : "te faltan"}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1.5 font-mono text-[12px] text-text-muted">
                    {isEn ? "No requirements analyzed" : "Sin requisitos analizados"}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
