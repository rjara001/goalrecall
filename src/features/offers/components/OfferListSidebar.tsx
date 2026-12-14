import React from "react";
import { Plus, Search } from "lucide-react";
import { JobOffer, JobOfferStatus } from "../../../types/offer";
import { getOfferDisplayTitle } from "../services/offerParser";
import { OfferSortOrder } from "../services/offerSorting";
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

function getOfferStatusPillClass(status: JobOfferStatus): string {
  switch (status) {
    case "advanced":
    case "offered":
    case "accepted":
    case "saved":
      return "ok";
    case "interviewing":
    case "applied":
      return "warn";
    case "rejected":
      return "bad";
    case "archived":
    default:
      return "neutral";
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
    <div className="c-side-card">
      <div className="c-side-title">
        <span>
          {isEn ? "Tracked offers" : "Ofertas registradas"} · {offers.length}
        </span>
        <button
          type="button"
          onClick={onOpenNewOffer}
          className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-accent hover:text-accent-hover cursor-pointer bg-transparent border-0 p-0 normal-case tracking-normal"
        >
          <Plus className="w-3 h-3" />
          <span>{isEn ? "New" : "Nueva"}</span>
        </button>
      </div>

      {/* Buscador y filtro compacto */}
      <div className="flex items-center gap-1.5 mb-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3 h-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder={isEn ? "Filter..." : "Buscar..."}
            className="c-input w-full pl-6 py-1 text-[11.5px]"
          />
        </div>
        <select
          aria-label={isEn ? "Filter by status" : "Filtrar por estado"}
          value={statusFilter}
          onChange={(e) =>
            onChangeStatusFilter(e.target.value as "all" | JobOfferStatus)
          }
          className="px-1.5 py-1 rounded-[6px] bg-canvas border border-border font-mono text-[10.5px] text-text-2 focus:outline-none focus:border-border-strong"
        >
          {filterTabs.map((tab) => (
            <option key={tab.id} value={tab.id}>
              {tab.label}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-[340px] overflow-y-auto">
        {filteredOffers.length === 0 ? (
          <p className="text-[12px] text-text-2 py-3 text-center">
            {isEn ? "No offers match this filter." : "No hay ofertas en esta vista."}
          </p>
        ) : (
          filteredOffers.map((offer) => {
            const isSelected = offer.id === selectedOfferId;
            const { primaryTitle } = getOfferDisplayTitle(offer);
            return (
              <button
                key={offer.id}
                type="button"
                onClick={() => onSelectOffer(offer.id)}
                className={`c-offer-mini ${isSelected ? "active" : ""}`}
              >
                <span className="truncate">{primaryTitle}</span>
                <span className={`c-status-pill ${getOfferStatusPillClass(offer.status)}`}>
                  {getOfferStatusLabel(offer.status, language)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
