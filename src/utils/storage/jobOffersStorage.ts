import { JobOffer } from "../../types";
import { workspaceState } from "./workspaceState";

/**
 * Legacy compatibility facade for backup export/import.
 * Offers are persisted exclusively in Firestore (/users/{uid}/offers/{offerId})
 * with zero mock seeds and zero localStorage dependency.
 */
export const INITIAL_JOB_OFFERS: JobOffer[] = [];

export const getStoredJobOffers = (): JobOffer[] => {
  return workspaceState.jobOffers;
};

export const saveJobOffers = (offers: JobOffer[]): void => {
  workspaceState.jobOffers = offers;
};
