import React, { useState } from "react";
import { Plus, Search } from "lucide-react";
import { JobOffer, JobOfferStatus } from "../../../types/offer";
import { getOfferDisplayTitle } from "../services/offerParser";
import { OfferSortOrder } from "../services/offerSorting";
import { getOfferStatusLabel } from "./OfferStatusMeta";
import { canDeleteOffer } from "../services/offerSelection";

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
  onDeleteOffer: (id: string) => Promise<void> | void;
  isDeleting?: boolean;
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
  onDeleteOffer,
  isDeleting = false,
  language,
}) => {
  const isEn = language === "en";
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [deletingOfferId, setDeletingOfferId] = useState<string | null>(null);

  const handleConfirmDelete = async (e: React.MouseEvent, offerId: string) => {
    e.stopPropagation();
    if (isDeleting || deletingOfferId) return;
    setDeletingOfferId(offerId);
    try {
      await onDeleteOffer(offerId);
      setConfirmingDeleteId(null);
    } catch {
      // El error se muestra en OffersWorkspace
    } finally {
      setDeletingOfferId(null);
    }
  };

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
            const allowDelete = canDeleteOffer(offer);
            const isConfirming = allowDelete && confirmingDeleteId === offer.id;
            const isRowDeleting = deletingOfferId === offer.id;
            const isBusy = isDeleting || Boolean(deletingOfferId);
            const { primaryTitle } = getOfferDisplayTitle(offer);

            if (isConfirming) {
              return (
                <div
                  key={offer.id}
                  className={`c-offer-mini ${isSelected ? "active" : ""}`}
                >
                  <span className="truncate text-[11.5px] text-text-2">
                    {primaryTitle}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => void handleConfirmDelete(e, offer.id)}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-bad/15 text-bad hover:bg-bad/25 transition-colors cursor-pointer border-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isRowDeleting
                        ? isEn
                          ? "..."
                          : "..."
                        : isEn
                          ? "Delete"
                          : "Eliminar"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmingDeleteId(null);
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono text-text-2 hover:text-text hover:bg-surface-2 transition-colors cursor-pointer bg-transparent border-0 disabled:opacity-50"
                    >
                      {isEn ? "Cancel" : "Cancelar"}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={offer.id}
                className={`c-offer-mini ${isSelected ? "active" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectOffer(offer.id)}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer text-inherit font-inherit"
                >
                  <span className="truncate">{primaryTitle}</span>
                  <span className={`c-status-pill ${getOfferStatusPillClass(offer.status)}`}>
                    {getOfferStatusLabel(offer.status, language)}
                  </span>
                </button>
                {allowDelete && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmingDeleteId(offer.id);
                    }}
                    aria-label={isEn ? "Delete offer" : "Eliminar oferta"}
                    title={isEn ? "Delete offer" : "Eliminar oferta"}
                    className="shrink-0 w-5 h-5 inline-flex items-center justify-center rounded text-[13px] leading-none text-text-muted hover:text-bad hover:bg-bad/10 transition-colors cursor-pointer bg-transparent border-0 p-0 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
