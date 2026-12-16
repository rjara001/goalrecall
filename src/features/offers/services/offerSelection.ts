import { JobOffer } from "../../../types/offer";

/**
 * Offers in "applied" ("Enviada") status cannot be deleted.
 */
export function canDeleteOffer(offer: Pick<JobOffer, "status">): boolean {
  return offer.status !== "applied";
}

export interface ResolveSelectedOfferAfterDeleteParams {
  deletedOfferId: string;
  activeOfferId: string;
  filteredOffers: JobOffer[];
  allOffers: JobOffer[];
}

/**
 * Resolves which offer ID should remain selected after deleting an offer.
 * Preserves the active selection if a different offer was deleted; otherwise
 * picks the next available offer in the filtered list (or all offers) or "".
 */
export function resolveSelectedOfferAfterDelete({
  deletedOfferId,
  activeOfferId,
  filteredOffers,
  allOffers,
}: ResolveSelectedOfferAfterDeleteParams): string {
  if (activeOfferId && activeOfferId !== deletedOfferId) {
    return activeOfferId;
  }

  const deletedIndexInFiltered = filteredOffers.findIndex(
    (o) => o.id === deletedOfferId
  );
  const remainingFiltered = filteredOffers.filter(
    (o) => o.id !== deletedOfferId
  );

  if (remainingFiltered.length > 0) {
    if (deletedIndexInFiltered >= 0) {
      const nextOffer =
        remainingFiltered[deletedIndexInFiltered] ??
        remainingFiltered[deletedIndexInFiltered - 1];
      if (nextOffer) return nextOffer.id;
    }
    return remainingFiltered[0].id;
  }

  const remainingAll = allOffers.filter((o) => o.id !== deletedOfferId);
  return remainingAll[0]?.id ?? "";
}
