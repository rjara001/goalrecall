import React from "react";
import { ArrowUpDown, Search } from "lucide-react";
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

function getOfferStatusChipClass(status: JobOfferStatus): string {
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
    <aside className="a-list">
      <div className="a-list-head">
        <span>{isEn ? "Tracked offers" : "Ofertas registradas"}</span>
        <span>{offers.length}</span>
      </div>

      {/* Compact search, status filter & sort */}
      <div className="flex flex-col gap-1.5 mb-1">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder={
              isEn ? "Filter role, company, stack..." : "Buscar cargo, empresa, stack..."
            }
            className="w-full pl-8 pr-2.5 py-1.5 rounded-[7px] bg-elevated border border-border text-[12px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label={isEn ? "Filter by status" : "Filtrar por estado"}
            value={statusFilter}
            onChange={(e) =>
              onChangeStatusFilter(e.target.value as "all" | JobOfferStatus)
            }
            className="flex-1 min-w-0 px-2 py-1 rounded-[6px] bg-elevated border border-border font-mono text-[11px] text-text-secondary focus:outline-none focus:border-border-strong"
          >
            {filterTabs.map((tab) => (
              <option key={tab.id} value={tab.id}>
                {tab.label}
              </option>
            ))}
          </select>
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-elevated border border-border font-mono text-[11px] text-text-secondary hover:text-text-primary hover:border-border-strong transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUpDown className="w-3 h-3 shrink-0" />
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
      </div>

      <div className="flex flex-col gap-2 max-h-[640px] overflow-y-auto p-0.5 -m-0.5">
        {filteredOffers.length === 0 ? (
          <div className="p-5 text-center rounded-[9px] border border-border bg-elevated space-y-2">
            <p className="text-[12.5px] text-text-secondary">
              {isEn ? "No offers match this filter." : "No hay ofertas en esta vista."}
            </p>
            {offers.length === 0 && (
              <button
                type="button"
                onClick={onOpenNewOffer}
                className="a-btn primary"
              >
                {isEn ? "+ New offer" : "+ Nueva oferta"}
              </button>
            )}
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
              secondarySubtitle && !secondarySubtitle.startsWith("http")
                ? secondarySubtitle
                : null,
              offer.modality || null,
              createdLabel,
            ].filter(Boolean);

            return (
              <button
                key={offer.id}
                type="button"
                onClick={() => onSelectOffer(offer.id)}
                className={`a-offer ${isSelected ? "active" : ""}`}
              >
                <div className="row1">
                  <div className="name">{primaryTitle}</div>
                  <span
                    className={`a-chip ${getOfferStatusChipClass(offer.status)} shrink-0`}
                    style={{ fontSize: "9.5px", padding: "2px 7px" }}
                  >
                    {getOfferStatusLabel(offer.status, language)}
                  </span>
                </div>
                {metaParts.length > 0 && (
                  <div className="meta">{metaParts.join(" · ")}</div>
                )}
                {counts && counts.total > 0 ? (
                  <div className="mini">
                    <span className="ok">{counts.matched} ok</span>
                    <span className="warn">
                      {counts.partial} {isEn ? "close" : "cercano"}
                    </span>
                    <span className="bad">
                      {counts.gap}{" "}
                      {isEn ? "missing" : counts.gap === 1 ? "falta" : "faltan"}
                    </span>
                  </div>
                ) : (
                  <div className="mini">
                    <span style={{ color: "var(--text-muted)" }}>
                      {isEn ? "No requirements analyzed" : "Sin requisitos analizados"}
                    </span>
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
