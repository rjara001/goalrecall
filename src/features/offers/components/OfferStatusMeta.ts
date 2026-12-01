import { JobOfferStatus, OfferModality } from "../../../types/offer";

export const OFFER_STATUS_LABELS_ES: Record<JobOfferStatus, string> = {
  saved: "Guardada",
  applied: "Enviada",
  interviewing: "En entrevistas",
  advanced: "Avanzada",
  rejected: "Rechazada",
  archived: "Archivada",
  offered: "Avanzada",
  accepted: "Avanzada",
};

export const OFFER_STATUS_LABELS_EN: Record<JobOfferStatus, string> = {
  saved: "Saved",
  applied: "Sent",
  interviewing: "Interviewing",
  advanced: "Advanced",
  rejected: "Rejected",
  archived: "Archived",
  offered: "Advanced",
  accepted: "Advanced",
};

export function getOfferStatusLabel(status: JobOfferStatus, lang: string): string {
  return lang === "en" ? OFFER_STATUS_LABELS_EN[status] : OFFER_STATUS_LABELS_ES[status];
}

export const ALL_OFFER_STATUSES: JobOfferStatus[] = [
  "saved",
  "applied",
  "interviewing",
  "advanced",
  "rejected",
  "archived",
];

export const OFFER_MODALITIES: OfferModality[] = [
  "100% Remoto",
  "Híbrido",
  "Presencial",
];
