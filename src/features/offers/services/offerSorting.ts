import { JobOffer } from "../../../types";

export type OfferSortOrder = "newest" | "oldest";

/**
 * Resolves a finite numeric timestamp for sorting an offer by creation date,
 * falling back to updatedAt or 0 when legacy documents lack createdAt.
 */
export function getOfferCreatedTimestamp(
  offer: Pick<JobOffer, "createdAt" | "updatedAt">
): number {
  if (typeof offer.createdAt === "number" && Number.isFinite(offer.createdAt)) {
    return offer.createdAt;
  }
  if (typeof offer.updatedAt === "number" && Number.isFinite(offer.updatedAt)) {
    return offer.updatedAt;
  }
  return 0;
}

/**
 * Returns a new array of offers sorted by creation timestamp without mutating input.
 */
export function sortOffersByCreatedAt<
  T extends Pick<JobOffer, "id" | "createdAt" | "updatedAt">,
>(offers: readonly T[], order: OfferSortOrder = "newest"): T[] {
  const direction = order === "oldest" ? 1 : -1;

  return [...offers].sort((a, b) => {
    const createdDiff =
      getOfferCreatedTimestamp(a) - getOfferCreatedTimestamp(b);
    if (createdDiff !== 0) {
      return createdDiff * direction;
    }

    const updatedA =
      typeof a.updatedAt === "number" && Number.isFinite(a.updatedAt)
        ? a.updatedAt
        : 0;
    const updatedB =
      typeof b.updatedAt === "number" && Number.isFinite(b.updatedAt)
        ? b.updatedAt
        : 0;
    if (updatedA !== updatedB) {
      return (updatedA - updatedB) * direction;
    }

    return a.id.localeCompare(b.id);
  });
}

/**
 * Formats an offer creation timestamp for compact metadata display in the sidebar.
 */
export function formatOfferCreatedDate(
  timestamp: number | undefined,
  language: string
): string | null {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) {
    return null;
  }

  try {
    const locale = language === "en" ? "en-US" : "es-ES";
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return null;
  }
}
