import {
  JobOffer,
  OfferEntitlementSummary,
  OfferPlanTier,
} from "../../../types/offer";

export const MAX_FREE_FOCUSED_OFFERS = 3;

export interface EvaluateEntitlementsInput {
  plan?: OfferPlanTier | null;
  offers: JobOffer[];
  targetOfferId?: string;
}

export interface OfferEntitlementEvaluation extends OfferEntitlementSummary {
  activeCuratedCount: number;
  canLaunchFocusedExportForOffer: boolean;
  reason?: string;
}

export function hasCustomTailoredSelection(offer: JobOffer): boolean {
  if (offer.tailoredSelection) {
    return Boolean(
      offer.tailoredSelection.selectedLogIds?.length ||
        offer.tailoredSelection.selectedExperienceIds?.length ||
        offer.tailoredSelection.highlightedSkillNames?.length
    );
  }
  if (offer.tailoredCv) {
    return Boolean(
      offer.tailoredCv.selectedLogIds?.length ||
        offer.tailoredCv.selectedExperienceIds?.length ||
        offer.tailoredCv.highlightedSkills?.length
    );
  }
  return false;
}

export function getOfferEntitlements({
  plan,
  offers,
  targetOfferId,
}: EvaluateEntitlementsInput): OfferEntitlementEvaluation {
  const resolvedPlan: OfferPlanTier = plan === "pro" ? "pro" : "free";
  const activeCuratedOffers = offers.filter(
    (o) => o.status !== "archived" && hasCustomTailoredSelection(o)
  );
  const activeCuratedCount = activeCuratedOffers.length;

  if (resolvedPlan === "pro") {
    return {
      plan: "pro",
      canCreateOffer: true,
      canReadGaps: true,
      canEditRequirements: true,
      canExportBaseCv: true,
      canUseAdvancedTemplates: true,
      canUseDocxExport: true,
      focusedExportsLimit: null,
      isGracefulDowngrade: false,
      activeCuratedCount,
      canLaunchFocusedExportForOffer: true,
    };
  }

  const isOverFocusedQuota = activeCuratedCount > MAX_FREE_FOCUSED_OFFERS;
  const targetAlreadyInTopSlots = Boolean(
    targetOfferId &&
      activeCuratedOffers
        .slice(0, MAX_FREE_FOCUSED_OFFERS)
        .some((o) => o.id === targetOfferId)
  );

  const canLaunchFocusedExportForOffer =
    !targetOfferId ||
    targetAlreadyInTopSlots ||
    activeCuratedCount < MAX_FREE_FOCUSED_OFFERS;

  const downgradeNotice = isOverFocusedQuota
    ? `Conservas ${activeCuratedCount} curadurías previas intactas y todas tus brechas visibles (límite activo Free: ${MAX_FREE_FOCUSED_OFFERS}). Archiva alguna o actualiza a Pro para habilitar nuevas versiones enfocadas sin perder datos.`
    : undefined;

  const reason = !canLaunchFocusedExportForOffer
    ? `Alcanzaste el límite de ${MAX_FREE_FOCUSED_OFFERS} versiones enfocadas activas en Free. Puedes seguir creando ofertas, leyendo brechas y exportando tu CV base, o archivar una oferta curada.`
    : undefined;

  return {
    plan: "free",
    canCreateOffer: true,
    canReadGaps: true,
    canEditRequirements: true,
    canExportBaseCv: true,
    canUseAdvancedTemplates: false,
    canUseDocxExport: true,
    focusedExportsLimit: MAX_FREE_FOCUSED_OFFERS,
    isGracefulDowngrade: isOverFocusedQuota,
    downgradeNotice,
    activeCuratedCount,
    canLaunchFocusedExportForOffer,
    reason,
  };
}
