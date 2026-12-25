import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, ExternalLink, Loader2, Plus, Sparkles } from "lucide-react";
import {
  ExtractedCvData,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import {
  JobOffer,
  JobOfferStatus,
  OfferParserQuota,
  OfferRequirementItem,
  OfferRequirementPriority,
  OfferTailoredSelection,
} from "../../../types/offer";
import {
  CreateQaEntryInput,
  QaEntry,
  UpdateQaEntryInput,
} from "../../../types/qaBank";
import { useI18n } from "../../../i18n";
import { evaluateOfferAlignment, VaultContext } from "../services/honestAlignmentEngine";
import {
  buildOfferAiUsage,
  buildVaultMatchSummary,
  computeCvValidationFingerprint,
  formatMonthlyQuotaExceededMessage,
  matchJobOfferWithAi,
  OfferAiParseError,
  validateCvAgainstOfferWithAi,
} from "../services/offerAiParser";
import { useOfferAiQuota } from "../hooks/useOfferAiQuota";
import { useBilling } from "../../../hooks/useBilling";
import { AiQuotaModal } from "./AiQuotaModal";
import { OfferQuotaBadge } from "./OfferQuotaBadge";
import { buildCanonicalCvDocumentForOffer } from "../services/offerToCvExportBridge";
import { getOfferEntitlements } from "../services/offerEntitlements";
import {
  createManualRequirement,
  getOfferDisplayTitle,
  parseOfferInput,
} from "../services/offerParser";
import { OfferSortOrder, sortOffersByCreatedAt } from "../services/offerSorting";
import {
  canDeleteOffer,
  resolveSelectedOfferAfterDelete,
} from "../services/offerSelection";
import { OfferHonestReviewPanel } from "./OfferHonestReviewPanel";
import type { JobOfferPatch } from "../../../utils/firestore/sanitizer";
import { OfferIngestModal } from "./OfferIngestModal";
import { OfferListSidebar } from "./OfferListSidebar";
import { OfferMetadataEditor } from "./OfferMetadataEditor";
import { OfferQaTabPanel } from "./OfferQaTabPanel";
import { ALL_OFFER_STATUSES, getOfferStatusLabel } from "./OfferStatusMeta";
import { OfferTailoredSelectionPanel } from "./OfferTailoredSelectionPanel";
import { QaBankGlobalView } from "../../qa-bank/components/QaBankGlobalView";

export interface OffersWorkspaceProps {
  offers: JobOffer[];
  logs: LogEntry[];
  experiences: WorkExperience[];
  certifications?: TechnicalCertification[];
  storedCv?: ExtractedCvData | null;
  user: UserProfile | null;
  onSaveOffer: (
    offer: JobOffer,
    options?: { toastMessage?: string }
  ) => Promise<void> | void;
  onPatchOffer?: (
    offer: JobOffer,
    patch: JobOfferPatch,
    options?: { toastMessage?: string }
  ) => Promise<void> | void;
  onAddOffer: (offer: Omit<JobOffer, "id" | "createdAt" | "updatedAt">) => Promise<void> | void;
  onDeleteOffer: (id: string) => Promise<void> | void;
  onOpenQuickLog: () => void;
  onOpenCvUpload?: () => void;
  onOpenCvExport?: (offer?: JobOffer) => void;
  qaEntries?: QaEntry[];
  onCreateQaEntry?: (input: CreateQaEntryInput) => Promise<QaEntry>;
  onUpdateQaEntry?: (entryId: string, patch: UpdateQaEntryInput) => Promise<QaEntry>;
  onDeleteQaEntry?: (entryId: string) => Promise<void>;
  onIncrementQaUsage?: (entryId: string) => Promise<void>;
  workspaceSection?: "offers" | "qa_bank";
  onChangeWorkspaceSection?: (section: "offers" | "qa_bank") => void;
}

type DetailTab = "honest_review" | "cv_selection" | "details" | "qa";

export const OffersWorkspace: React.FC<OffersWorkspaceProps> = ({
  offers,
  logs,
  experiences,
  certifications = [],
  storedCv = null,
  user,
  onSaveOffer,
  onPatchOffer,
  onAddOffer,
  onDeleteOffer,
  onOpenCvExport,
  qaEntries = [],
  onCreateQaEntry,
  onUpdateQaEntry,
  onDeleteQaEntry,
  onIncrementQaUsage,
  workspaceSection = "offers",
  onChangeWorkspaceSection,
}) => {
  const { language } = useI18n();
  const isEn = language === "en";
  const [internalSection, setInternalSection] = useState<"offers" | "qa_bank">(
    workspaceSection
  );

  useEffect(() => {
    setInternalSection(workspaceSection);
  }, [workspaceSection]);

  const activeSection = onChangeWorkspaceSection
    ? workspaceSection
    : internalSection;
  const setActiveSection = (next: "offers" | "qa_bank") => {
    setInternalSection(next);
    onChangeWorkspaceSection?.(next);
  };

  const [selectedOfferId, setSelectedOfferId] = useState<string>(() => {
    const initialSorted = sortOffersByCreatedAt(offers, "newest");
    return initialSorted.length > 0 ? initialSorted[0].id : "";
  });
  const [statusFilter, setStatusFilter] = useState<"all" | JobOfferStatus>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<OfferSortOrder>("newest");
  const [activeTab, setActiveTab] = useState<DetailTab>("honest_review");
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isNoticeDismissed, setIsNoticeDismissed] = useState(false);
  const [manualReqLabel, setManualReqLabel] = useState("");
  const [manualReqPriority, setManualReqPriority] =
    useState<OfferRequirementPriority>("must_have");
  const [isBusy, setIsBusy] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const {
    quota,
    isExhausted: isQuotaExhausted,
    isRefreshing: isRefreshingQuota,
    refreshQuota: handleRefreshQuota,
    updateQuota,
    isModalOpen: isQuotaModalOpen,
    modalContext: quotaModalContext,
    openQuotaModal,
    closeQuotaModal,
  } = useOfferAiQuota();

  const [draftSelection, setDraftSelection] = useState<OfferTailoredSelection | null>(
    null
  );
  const [isSelectionDirty, setIsSelectionDirty] = useState(false);

  const vault: VaultContext = useMemo(
    () => ({
      user,
      experiences,
      logs,
      certifications,
      storedCv,
    }),
    [user, experiences, logs, certifications, storedCv]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = offers.filter((offer) => {
      if (statusFilter !== "all" && offer.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        offer.role,
        offer.company,
        offer.location,
        offer.description,
        offer.url,
        ...(offer.requirements || []).map((r) => r.label),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
    return sortOffersByCreatedAt(matching, sortOrder);
  }, [offers, statusFilter, searchQuery, sortOrder]);

  const currentOffer = useMemo(() => {
    return (
      offers.find((o) => o.id === selectedOfferId) ||
      filteredOffers[0] ||
      offers[0] ||
      null
    );
  }, [offers, filteredOffers, selectedOfferId]);

  const computedForCurrent = useMemo(() => {
    if (!currentOffer) return null;
    const baseReqs =
      currentOffer.requirements !== undefined
        ? currentOffer.requirements
        : parseOfferInput({
            rawText: currentOffer.rawInput || currentOffer.description,
            url: currentOffer.url,
          }).requirements;

    const evaluated = evaluateOfferAlignment(baseReqs, vault, currentOffer);
    return {
      requirements: baseReqs,
      alignment: currentOffer.honestAlignment || evaluated.alignment,
      defaultSelection: currentOffer.tailoredSelection || evaluated.suggestedSelection,
    };
  }, [currentOffer, vault]);

  useEffect(() => {
    if (!currentOffer || !computedForCurrent) {
      setDraftSelection(null);
      setIsSelectionDirty(false);
      return;
    }
    setDraftSelection(computedForCurrent.defaultSelection);
    setIsSelectionDirty(false);
    setWorkspaceError(null);
  }, [currentOffer?.id]);

  const billing = useBilling(user);

  const entitlements = useMemo(
    () =>
      getOfferEntitlements({
        plan: billing.effectivePlan === "free" ? "free" : "pro",
        offers,
        targetOfferId: currentOffer?.id,
      }),
    [billing.effectivePlan, offers, currentOffer?.id]
  );

  const handleCreateOffer = async (
    payload: Omit<JobOffer, "id" | "createdAt" | "updatedAt">
  ) => {
    setWorkspaceError(null);
    await onAddOffer(payload);
    setStatusFilter("all");
    setActiveTab("honest_review");
  };

  const persistOfferPatch = async (
    offer: JobOffer,
    patch: JobOfferPatch,
    options?: { toastMessage?: string }
  ) => {
    if (onPatchOffer) {
      await onPatchOffer(offer, patch, options);
      return;
    }
    const { tailoredSelectionTargetSummary, ...restPatch } = patch;
    const fallbackOffer: JobOffer = {
      ...offer,
      ...restPatch,
    };
    if ("tailoredSelectionTargetSummary" in patch && !("tailoredSelection" in patch)) {
      const cleaned = tailoredSelectionTargetSummary?.trim() || undefined;
      fallbackOffer.tailoredSelection = {
        ...(offer.tailoredSelection || {
          selectedExperienceIds: [],
          selectedLogIds: [],
          highlightedSkillNames: [],
          updatedAt: Date.now(),
        }),
        targetSummary: cleaned,
        updatedAt: Date.now(),
      };
    }
    await onSaveOffer(fallbackOffer, options);
  };

  const handleStatusChange = async (nextStatus: JobOfferStatus) => {
    if (!currentOffer || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await persistOfferPatch(currentOffer, {
        status: nextStatus,
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Error al actualizar estado.");
    } finally {
      setIsBusy(false);
    }
  };

  const runLocalDeterministicMatch = async (reqsToUse: OfferRequirementItem[]) => {
    if (!currentOffer) return;
    const { alignment, suggestedSelection } = evaluateOfferAlignment(
      reqsToUse,
      vault,
      currentOffer
    );
    await persistOfferPatch(
      currentOffer,
      {
        schemaVersion: 2,
        requirements: reqsToUse,
        honestAlignment: alignment,
        tailoredSelection: draftSelection || suggestedSelection,
      },
      {
        toastMessage: isEn
          ? "History match updated (local engine)"
          : "Match con tu historial actualizado (motor local)",
      }
    );
    setIsSelectionDirty(false);
  };

  const handleRecalculateAlignment = async () => {
    if (!currentOffer || !computedForCurrent || isBusy) return;
    const reqsToUse =
      currentOffer.requirements !== undefined
        ? currentOffer.requirements
        : computedForCurrent.requirements;

    if (reqsToUse.length === 0) {
      setIsBusy(true);
      setWorkspaceError(null);
      try {
        await runLocalDeterministicMatch(reqsToUse);
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (isQuotaExhausted) {
      openQuotaModal("match");
      return;
    }

    setIsBusy(true);
    setWorkspaceError(null);

    try {
      const vaultSummary = buildVaultMatchSummary(vault, {
        offerText: `${currentOffer.role || ""} ${currentOffer.summary || ""} ${currentOffer.description || ""}`,
        requirements: reqsToUse,
      });
      const result = await matchJobOfferWithAi({
        requirements: reqsToUse,
        vaultSummary,
        offerRole: currentOffer.role,
        offerSummary: currentOffer.summary,
      });

      updateQuota(result.quota);
      const { suggestedSelection } = evaluateOfferAlignment(
        reqsToUse,
        vault,
        currentOffer
      );
      const nextAiUsage = buildOfferAiUsage(
        currentOffer.aiUsage,
        result.usage,
        "match"
      );

      await persistOfferPatch(
        currentOffer,
        {
          schemaVersion: 2,
          requirements: reqsToUse,
          honestAlignment: result.alignment,
          ...(result.tailoredSummary !== undefined
            ? { tailoredSummary: result.tailoredSummary }
            : {}),
          tailoredSelection: draftSelection || suggestedSelection,
          aiUsage: nextAiUsage,
        },
        {
          toastMessage: result.cached
            ? isEn
              ? "Match & tailored summary loaded from cache (0 quota used)"
              : "Match y resumen adaptado cargados desde caché (0 cuota consumida)"
            : isEn
              ? "History match & tailored summary regenerated with AI"
              : "Match y resumen adaptado regenerados con IA",
        }
      );
      setIsSelectionDirty(false);
    } catch (err) {
      if (err instanceof OfferAiParseError && err.quota) {
        updateQuota(err.quota);
      }
      if (err instanceof OfferAiParseError && err.code === "MONTHLY_QUOTA_EXCEEDED") {
        openQuotaModal("match");
        return;
      }
      setWorkspaceError(
        err instanceof Error ? err.message : "No se pudo recalcular el match."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const [isValidatingCv, setIsValidatingCv] = useState(false);
  const [cvValidationError, setCvValidationError] = useState<string | null>(null);

  const liveCanonicalCvDoc = useMemo(() => {
    if (!currentOffer) return null;
    const effectiveOffer: JobOffer = draftSelection
      ? { ...currentOffer, tailoredSelection: draftSelection }
      : currentOffer;
    return buildCanonicalCvDocumentForOffer({
      offer: effectiveOffer,
      user,
      experiences,
      logs,
      certifications,
      storedCv,
      language: language === "en" ? "en" : "es",
    });
  }, [currentOffer, draftSelection, user, experiences, logs, certifications, storedCv, language]);

  const currentCvFingerprint = useMemo(() => {
    if (!currentOffer || !liveCanonicalCvDoc) return "";
    return computeCvValidationFingerprint({
      doc: liveCanonicalCvDoc,
      offer: currentOffer,
      uiLanguage: language,
    });
  }, [currentOffer, liveCanonicalCvDoc, language]);

  const isCvValidationStale = Boolean(
    currentOffer?.cvValidation?.snapshotHash &&
      currentCvFingerprint &&
      currentOffer.cvValidation.snapshotHash !== currentCvFingerprint
  );

  const hasEnoughOfferContextForValidation = Boolean(
    currentOffer &&
      ((currentOffer.description || currentOffer.rawInput || currentOffer.summary || "").trim()
        .length >= 40 ||
        (currentOffer.requirements && currentOffer.requirements.length > 0))
  );

  const handleValidateCvAgainstOffer = async () => {
    if (!currentOffer || !liveCanonicalCvDoc || isValidatingCv || isBusy) return;
    if (isQuotaExhausted) {
      openQuotaModal("validate_cv");
      return;
    }
    setIsValidatingCv(true);
    setCvValidationError(null);
    try {
      const result = await validateCvAgainstOfferWithAi({
        cvDocument: liveCanonicalCvDoc,
        offer: currentOffer,
        uiLanguage: language,
      });
      updateQuota(result.quota);
      const nextAiUsage = buildOfferAiUsage(
        currentOffer.aiUsage,
        result.usage,
        "validate_cv"
      );
      await persistOfferPatch(
        currentOffer,
        {
          ...(draftSelection ? { tailoredSelection: draftSelection } : {}),
          cvValidation: result.validation,
          aiUsage: nextAiUsage,
        },
        {
          toastMessage: result.cached
            ? isEn
              ? "CV audit loaded from cache (0 quota used)"
              : "Validación del CV cargada desde caché (0 cuota consumida)"
            : isEn
              ? "CV audit completed with AI"
              : "Validación del CV completada con IA",
        }
      );
      setIsSelectionDirty(false);
    } catch (err) {
      if (err instanceof OfferAiParseError && err.quota) {
        updateQuota(err.quota);
      }
      if (err instanceof OfferAiParseError && err.code === "MONTHLY_QUOTA_EXCEEDED") {
        openQuotaModal("validate_cv");
        setCvValidationError(
          formatMonthlyQuotaExceededMessage({
            quota: err.quota ?? quota,
            fallbackMessage: err.message,
            language,
            context: "validate_cv",
          })
        );
        return;
      }
      setCvValidationError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not audit CV against this offer."
            : "No se pudo validar el CV contra esta oferta."
      );
    } finally {
      setIsValidatingCv(false);
    }
  };

  const handleUpdateRequirements = async (nextRequirements: OfferRequirementItem[]) => {
    if (!currentOffer || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      const { alignment, suggestedSelection } = evaluateOfferAlignment(
        nextRequirements,
        vault,
        currentOffer
      );
      const nextSelection = draftSelection || suggestedSelection;
      await persistOfferPatch(currentOffer, {
        schemaVersion: 2,
        requirements: nextRequirements,
        honestAlignment: alignment,
        tailoredSelection: nextSelection,
      });
      setDraftSelection(nextSelection);
      setIsSelectionDirty(false);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudieron guardar los requisitos.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSelection = async () => {
    if (!currentOffer || !draftSelection || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await persistOfferPatch(currentOffer, {
        schemaVersion: 2,
        tailoredSelection: draftSelection,
      });
      setIsSelectionDirty(false);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo guardar la curaduría.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveTailoredSummary = async (nextTailoredSummary: string) => {
    if (!currentOffer || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      const cleaned = nextTailoredSummary.trim();
      await persistOfferPatch(
        currentOffer,
        {
          schemaVersion: 2,
          tailoredSummary: cleaned || undefined,
        },
        {
          toastMessage: isEn
            ? "Tailored summary draft saved"
            : "Borrador de resumen adaptado guardado",
        }
      );
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "No se pudo guardar el resumen adaptado."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyTailoredSummaryToCv = async (
    summaryToApply: string | undefined
  ) => {
    if (!currentOffer || !computedForCurrent || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      const cleaned = summaryToApply?.trim() || undefined;
      const nextSelection: OfferTailoredSelection = {
        ...(draftSelection || computedForCurrent.defaultSelection),
        targetSummary: cleaned,
        updatedAt: Date.now(),
      };
      const canPatchTargetSummaryOnly =
        Boolean(currentOffer.tailoredSelection) && !isSelectionDirty;

      await persistOfferPatch(
        currentOffer,
        canPatchTargetSummaryOnly
          ? {
              tailoredSelectionTargetSummary: cleaned ?? null,
            }
          : {
              schemaVersion: 2,
              tailoredSelection: nextSelection,
            },
        {
          toastMessage: cleaned
            ? isEn
              ? "Tailored summary applied to this offer's CV"
              : "Resumen adaptado aplicado al CV de esta oferta"
            : isEn
              ? "Restored base profile summary for this offer"
              : "Resumen base restaurado para esta oferta",
        }
      );
      setDraftSelection(nextSelection);
      setIsSelectionDirty(false);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "No se pudo aplicar el resumen al CV."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveMetadata = async (updated: JobOffer) => {
    if (isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      const metadataKeys = [
        "role",
        "company",
        "url",
        "location",
        "publishedAt",
        "salaryRaw",
        "modality",
        "contractType",
        "description",
        "notes",
      ] as const;
      const metadataPatch: JobOfferPatch = {};
      for (const key of metadataKeys) {
        if (!currentOffer || updated[key] !== currentOffer[key]) {
          (metadataPatch as Record<string, unknown>)[key] = updated[key];
        }
      }
      if (Object.keys(metadataPatch).length === 0) {
        return;
      }
      await persistOfferPatch(currentOffer || updated, metadataPatch);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo actualizar la oferta.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (offerId: string) => {
    if (isBusy) return;
    const targetOffer = offers.find((o) => o.id === offerId);
    if (targetOffer && !canDeleteOffer(targetOffer)) {
      setWorkspaceError(
        isEn
          ? "Sent offers cannot be deleted."
          : "No se pueden eliminar ofertas en estado Enviada."
      );
      return;
    }
    setIsBusy(true);
    setWorkspaceError(null);
    const activeId = currentOffer?.id || selectedOfferId;
    try {
      await onDeleteOffer(offerId);
      setSelectedOfferId(
        resolveSelectedOfferAfterDelete({
          deletedOfferId: offerId,
          activeOfferId: activeId,
          filteredOffers,
          allOffers: offers,
        })
      );
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo eliminar la oferta.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddManualRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualReqLabel.trim();
    if (!clean || !computedForCurrent || isBusy) return;
    const item = createManualRequirement(clean, manualReqPriority, "general");
    const currentReqs = computedForCurrent.requirements;
    const deduped = currentReqs.some((r) => r.normalizedKey === item.normalizedKey)
      ? currentReqs
      : [...currentReqs, item];
    setManualReqLabel("");
    await handleUpdateRequirements(deduped);
  };

  const handleOpenCanonicalExport = (focused: boolean) => {
    if (!onOpenCvExport) return;
    if (!focused || !currentOffer) {
      onOpenCvExport(undefined);
      return;
    }
    const offerWithLatestSelection: JobOffer = {
      ...currentOffer,
      tailoredSelection: draftSelection || currentOffer.tailoredSelection,
    };
    onOpenCvExport(offerWithLatestSelection);
  };

  const headerTitle = currentOffer ? getOfferDisplayTitle(currentOffer) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-6">
      {/* Sub-view Switcher: Ofertas | Banco Q&A */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-[9px] bg-panel border border-border shadow-sm w-fit">
          <button
            type="button"
            onClick={() => setActiveSection("offers")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeSection === "offers"
                ? "bg-accent-subtle text-accent"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <span>{isEn ? "Job Offers" : "Ofertas"}</span>
            <span className="font-mono tabular-nums text-[12px] text-text-secondary">
              {offers.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("qa_bank")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeSection === "qa_bank"
                ? "bg-accent-subtle text-accent"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <span>{isEn ? "Q&A Bank" : "Banco Q&A"}</span>
            <span className="font-mono tabular-nums text-[12px] text-text-secondary">
              {qaEntries.length}
            </span>
          </button>
        </div>
      </div>

      {activeSection === "qa_bank" ? (
        <QaBankGlobalView
          entries={qaEntries}
          onCreateEntry={
            onCreateQaEntry ||
            (async () => {
              throw new Error("Q&A Bank handler no disponible.");
            })
          }
          onUpdateEntry={
            onUpdateQaEntry ||
            (async () => {
              throw new Error("Q&A Bank handler no disponible.");
            })
          }
          onDeleteEntry={onDeleteQaEntry || (async () => undefined)}
          onIncrementUsage={onIncrementQaUsage || (async () => undefined)}
          language={language}
        />
      ) : (
        <>
          <div className="c-viewport">
            {/* Cabecera (.c-top) */}
            <div className="c-top">
              <div className="min-w-0">
                <h1 className="c-title">
                  {headerTitle
                    ? `${headerTitle.primaryTitle}${
                        currentOffer?.company ? ` · ${currentOffer.company}` : ""
                      }`
                    : isEn
                      ? "Job Offers & Match"
                      : "Ofertas & Match"}
                </h1>
                <div className="c-sub flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {currentOffer && computedForCurrent ? (
                    <>
                      <span>
                        {isEn
                          ? `${computedForCurrent.alignment.counts.total} requirements detected · ${computedForCurrent.alignment.counts.matched} covered by your history · ${computedForCurrent.alignment.counts.gap} missing · ${computedForCurrent.alignment.counts.partial} close`
                          : `${computedForCurrent.alignment.counts.total} requisitos detectados · ${computedForCurrent.alignment.counts.matched} cubiertos por tu historial · ${computedForCurrent.alignment.counts.gap} ${
                              computedForCurrent.alignment.counts.gap === 1
                                ? "te falta"
                                : "te faltan"
                            } · ${computedForCurrent.alignment.counts.partial} ${
                              computedForCurrent.alignment.counts.partial === 1
                                ? "cercano"
                                : "cercanos"
                            }`}
                      </span>
                      {currentOffer.url && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={currentOffer.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-accent hover:text-accent-hover underline decoration-border-strong"
                          >
                            <span>{isEn ? "Open link" : "Ver enlace"}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </>
                      )}
                    </>
                  ) : (
                    <span>
                      {isEn
                        ? "Add a job offer to start curating requirements against your real history."
                        : "Agrega una oferta laboral para contrastar requisitos con tu historial real."}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <OfferQuotaBadge
                  quota={quota}
                  language={language}
                  onOpenDetails={() => openQuotaModal("overview")}
                  onRefresh={() => void handleRefreshQuota()}
                  isRefreshing={isRefreshingQuota}
                />
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(true)}
                  className="c-btn inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEn ? "New offer" : "Nueva oferta"}</span>
                </button>
                {currentOffer && (
                  <>
                    <label className="sr-only" htmlFor="offer-status-select">
                      {isEn ? "Offer status" : "Estado"}
                    </label>
                    <select
                      id="offer-status-select"
                      disabled={isBusy}
                      value={currentOffer.status}
                      onChange={(e) =>
                        void handleStatusChange(e.target.value as JobOfferStatus)
                      }
                      className="px-2.5 py-1.5 rounded-[6px] bg-elevated border border-border focus:border-border-strong focus:outline-none font-mono text-[11.5px] font-medium text-text-primary"
                    >
                      {ALL_OFFER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {getOfferStatusLabel(st, language)}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {currentOffer && onOpenCvExport && (
                  <button
                    type="button"
                    onClick={() => handleOpenCanonicalExport(true)}
                    className="c-btn"
                  >
                    {isEn ? "Export CV" : "Exportar CV"}
                  </button>
                )}

                {currentOffer && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRecalculateAlignment()}
                    className="c-btn primary inline-flex items-center gap-1.5 disabled:opacity-40"
                    title={
                      isQuotaExhausted
                        ? isEn
                          ? "Monthly AI quota reached — click to see options or run free local match"
                          : "Cuota mensual de IA agotada — haz clic para ver opciones o usar match local gratis"
                        : undefined
                    }
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isEn ? "Match with AI" : "Hacer match con IA"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Aviso de Plan Free (compacto, descartable) */}
            {entitlements.isGracefulDowngrade &&
              entitlements.downgradeNotice &&
              !isNoticeDismissed && (
                <div
                  className="mx-5 mt-3.5 px-3.5 py-2 rounded-[8px] border border-border flex items-center justify-between gap-3 text-[12px]"
                  style={{
                    background: "var(--warning-bg)",
                    color: "var(--text)",
                  }}
                >
                  <span>
                    <b style={{ color: "var(--warning)" }}>
                      {isEn ? "Free Plan:" : "Plan Free:"}
                    </b>{" "}
                    {entitlements.downgradeNotice}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsNoticeDismissed(true)}
                    className="c-btn ghost shrink-0"
                    style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}
                  >
                    {isEn ? "Got it" : "Entendido"}
                  </button>
                </div>
              )}

            {workspaceError && (
              <div
                role="alert"
                className="mx-5 mt-3.5 p-3 rounded-[8px] border border-border-strong bg-accent-subtle text-[13px] text-text-primary flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{workspaceError}</span>
              </div>
            )}

            {/* Cuerpo (.c-body): 1fr | 340px */}
            <div className="c-body">
              <div className="c-main">
                {currentOffer && computedForCurrent && headerTitle ? (
                  <>
                    {/* Pestañas de detalle (.c-tabs) */}
                    <div className="c-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "honest_review"}
                        onClick={() => setActiveTab("honest_review")}
                        className={`c-tab ${activeTab === "honest_review" ? "active" : ""}`}
                      >
                        {isEn ? "Requirements analysis" : "Análisis de requisitos"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "cv_selection"}
                        onClick={() => setActiveTab("cv_selection")}
                        className={`c-tab ${activeTab === "cv_selection" ? "active" : ""}`}
                      >
                        {isEn ? "Tailor CV" : "Adaptar CV"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "details"}
                        onClick={() => setActiveTab("details")}
                        className={`c-tab ${activeTab === "details" ? "active" : ""}`}
                      >
                        {isEn ? "Details & Notes" : "Ficha y notas"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "qa"}
                        onClick={() => setActiveTab("qa")}
                        className={`c-tab ${activeTab === "qa" ? "active" : ""}`}
                      >
                        {isEn ? "Questions (Q&A)" : "Preguntas (Q&A)"}
                      </button>
                    </div>

                    {activeTab === "honest_review" && (
                      <>
                        <OfferHonestReviewPanel
                          offer={currentOffer}
                          alignment={computedForCurrent.alignment}
                          requirements={computedForCurrent.requirements}
                          onRecalculate={handleRecalculateAlignment}
                          onUpdateRequirements={handleUpdateRequirements}
                          onSaveTailoredSummary={handleSaveTailoredSummary}
                          onApplyTailoredSummaryToCv={handleApplyTailoredSummaryToCv}
                          appliedTargetSummary={
                            (draftSelection || computedForCurrent.defaultSelection)
                              .targetSummary
                          }
                          isBusy={isBusy}
                          language={language}
                        />
                        {currentOffer.aiUsage && (
                          <div
                            className="px-5 py-2.5 border-t border-border text-[11px] flex flex-wrap items-center justify-between gap-2"
                            style={{
                              fontFamily: "var(--font-mono)",
                              color: "var(--text-muted)",
                            }}
                          >
                            <span>
                              {currentOffer.aiUsage.cached
                                ? isEn
                                  ? "0 tokens (from cache)"
                                  : "0 tokens (desde caché)"
                                : isEn
                                  ? `${currentOffer.aiUsage.lastTotalTokens} tokens (prompt: ${currentOffer.aiUsage.lastPromptTokens} · output: ${currentOffer.aiUsage.lastOutputTokens}) · offer total: ${currentOffer.aiUsage.cumulativeTokens} tokens`
                                  : `${currentOffer.aiUsage.lastTotalTokens} tokens (prompt: ${currentOffer.aiUsage.lastPromptTokens} · output: ${currentOffer.aiUsage.lastOutputTokens}) · acumulado oferta: ${currentOffer.aiUsage.cumulativeTokens} tokens`}
                            </span>
                            <span>{currentOffer.aiUsage.model}</span>
                          </div>
                        )}
                      </>
                    )}

                    {activeTab === "cv_selection" && draftSelection && (
                      <OfferTailoredSelectionPanel
                        offer={currentOffer}
                        selection={draftSelection}
                        onChangeSelection={(next) => {
                          setDraftSelection(next);
                          setIsSelectionDirty(true);
                        }}
                        onSaveSelection={handleSaveSelection}
                        onOpenCanonicalExport={handleOpenCanonicalExport}
                        user={user}
                        experiences={experiences}
                        logs={logs}
                        certifications={certifications}
                        storedCv={storedCv}
                        entitlements={entitlements}
                        isDirty={isSelectionDirty}
                        isSaving={isBusy}
                        language={language}
                        cvValidation={currentOffer.cvValidation}
                        isCvValidationStale={isCvValidationStale}
                        isValidatingCv={isValidatingCv}
                        cvValidationError={cvValidationError}
                        canValidateCv={hasEnoughOfferContextForValidation}
                        cvValidationDisabledReason={
                          !hasEnoughOfferContextForValidation
                            ? isEn
                              ? "Add offer description or requirements before auditing."
                              : "Añade descripción o requisitos en la oferta antes de validar."
                            : undefined
                        }
                        onValidateCv={handleValidateCvAgainstOffer}
                        cvValidationScopeNote={
                          isSelectionDirty
                            ? isEn
                              ? "You have unsaved draft changes; any saved audit reflects the previous selection until you save or re-audit."
                              : "Hay cambios locales sin guardar en el borrador; la validación guardada corresponde a la selección anterior."
                            : undefined
                        }
                      />
                    )}

                    {activeTab === "details" && (
                      <OfferMetadataEditor
                        offer={currentOffer}
                        onSaveMetadata={handleSaveMetadata}
                        onArchiveOffer={(o) =>
                          handleSaveMetadata({ ...o, status: "archived" })
                        }
                        onDeleteOffer={handleDelete}
                        isBusy={isBusy}
                        language={language}
                      />
                    )}

                    {activeTab === "qa" && (
                      <OfferQaTabPanel
                        offer={currentOffer}
                        qaEntries={qaEntries}
                        onCreateQaEntry={
                          onCreateQaEntry ||
                          (async () => {
                            throw new Error("Q&A Bank handler no disponible.");
                          })
                        }
                        onUpdateQaEntry={
                          onUpdateQaEntry ||
                          (async () => {
                            throw new Error("Q&A Bank handler no disponible.");
                          })
                        }
                        onIncrementQaUsage={
                          onIncrementQaUsage || (async () => undefined)
                        }
                        onOpenGlobalBank={() => setActiveSection("qa_bank")}
                        language={language}
                      />
                    )}
                  </>
                ) : (
                  <div className="c-side-card text-center py-10 space-y-4">
                    <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
                      {isEn
                        ? "No job opportunities saved yet"
                        : "Aún no tienes ofertas registradas"}
                    </h2>
                    <p className="text-[14px] text-text-secondary max-w-md mx-auto leading-[1.5]">
                      {isEn
                        ? "Paste any job description or link to honestly cross-check requirements against your real vault and prepare a focused CV."
                        : "Pega cualquier descripción o enlace de vacante para contrastarla honestamente con tu bóveda real y preparar tu CV enfocado."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsNewModalOpen(true)}
                      className="c-btn primary inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {isEn ? "Add first offer" : "Agregar primera oferta"}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Columna lateral (.c-side) */}
              <aside className="c-side">
                <OfferListSidebar
                  offers={offers}
                  filteredOffers={filteredOffers}
                  selectedOfferId={currentOffer?.id || ""}
                  onSelectOffer={setSelectedOfferId}
                  statusFilter={statusFilter}
                  onChangeStatusFilter={setStatusFilter}
                  searchQuery={searchQuery}
                  onChangeSearchQuery={setSearchQuery}
                  sortOrder={sortOrder}
                  onChangeSortOrder={setSortOrder}
                  onOpenNewOffer={() => setIsNewModalOpen(true)}
                  onDeleteOffer={handleDelete}
                  isDeleting={isBusy}
                  language={language}
                />

                {currentOffer && (
                  <div className="c-side-card">
                    <div className="c-side-title">
                      <span>
                        {isEn
                          ? "Add requirement manually"
                          : "Añadir requisito manualmente"}
                      </span>
                      <select
                        aria-label={isEn ? "Requirement priority" : "Prioridad"}
                        value={manualReqPriority}
                        onChange={(e) =>
                          setManualReqPriority(
                            e.target.value as OfferRequirementPriority
                          )
                        }
                        className="px-1.5 py-0.5 rounded-[4px] bg-canvas border border-border font-mono text-[10px] text-text-2 normal-case tracking-normal focus:outline-none"
                      >
                        <option value="must_have">
                          {isEn ? "Required" : "Requerido"}
                        </option>
                        <option value="nice_to_have">
                          {isEn ? "Nice to have" : "Deseable"}
                        </option>
                      </select>
                    </div>
                    <form onSubmit={handleAddManualRequirement} className="c-input-row">
                      <input
                        type="text"
                        value={manualReqLabel}
                        onChange={(e) => setManualReqLabel(e.target.value)}
                        placeholder={
                          isEn ? "E.g. Java, Kubernetes…" : "Ej. Java, Kubernetes…"
                        }
                        className="c-input"
                      />
                      <button
                        type="submit"
                        disabled={!manualReqLabel.trim() || isBusy}
                        className="c-btn primary disabled:opacity-40"
                        aria-label={isEn ? "Add requirement" : "Añadir requisito"}
                      >
                        +
                      </button>
                    </form>
                    <p
                      className="mt-2 leading-snug"
                      style={{ fontSize: "11px", color: "var(--text-2)" }}
                    >
                      {isEn
                        ? "Manual requirements are cross-checked against your history just like AI-detected ones."
                        : "Los requisitos manuales se cruzan con tu historial igual que los detectados por la IA."}
                    </p>
                  </div>
                )}
              </aside>
            </div>
          </div>

          <OfferIngestModal
            isOpen={isNewModalOpen}
            onClose={() => setIsNewModalOpen(false)}
            vault={vault}
            onCreateOffer={handleCreateOffer}
            language={language}
          />
        </>
      )}

      <AiQuotaModal
        isOpen={isQuotaModalOpen}
        onClose={closeQuotaModal}
        quota={quota}
        context={quotaModalContext}
        userPlan={billing.effectivePlan === "free" ? "free" : "pro"}
        billingState={billing}
        userEmail={user?.email}
        language={language}
        onRefresh={() => void handleRefreshQuota()}
        isRefreshing={isRefreshingQuota}
        onManageSubscription={billing.openBillingPortal}
        onUseFreeLocalMatch={() => {
          if (!currentOffer || !computedForCurrent) return;
          const reqs =
            currentOffer.requirements !== undefined
              ? currentOffer.requirements
              : computedForCurrent.requirements;
          void runLocalDeterministicMatch(reqs);
        }}
      />
    </div>
  );
};
