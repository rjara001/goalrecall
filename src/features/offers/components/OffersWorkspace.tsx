import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, ExternalLink, Plus } from "lucide-react";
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
  OfferRequirementItem,
  OfferTailoredSelection,
} from "../../../types/offer";
import {
  CreateQaEntryInput,
  QaEntry,
  UpdateQaEntryInput,
} from "../../../types/qaBank";
import { useI18n } from "../../../i18n";
import { evaluateOfferAlignment, VaultContext } from "../services/honestAlignmentEngine";
import { getOfferEntitlements } from "../services/offerEntitlements";
import { getOfferDisplayTitle, parseOfferInput } from "../services/offerParser";
import { OfferSortOrder, sortOffersByCreatedAt } from "../services/offerSorting";
import { OfferHonestReviewPanel } from "./OfferHonestReviewPanel";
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
  onSaveOffer: (offer: JobOffer) => Promise<void> | void;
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
  const [isBusy, setIsBusy] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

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

  const entitlements = useMemo(
    () =>
      getOfferEntitlements({
        plan: user?.plan,
        offers,
        targetOfferId: currentOffer?.id,
      }),
    [user?.plan, offers, currentOffer?.id]
  );

  const handleCreateOffer = async (
    payload: Omit<JobOffer, "id" | "createdAt" | "updatedAt">
  ) => {
    setWorkspaceError(null);
    await onAddOffer(payload);
    setStatusFilter("all");
    setActiveTab("honest_review");
  };

  const handleStatusChange = async (nextStatus: JobOfferStatus) => {
    if (!currentOffer || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await onSaveOffer({
        ...currentOffer,
        status: nextStatus,
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Error al actualizar estado.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleRecalculateAlignment = async () => {
    if (!currentOffer || !computedForCurrent || isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      const reqsToUse =
        currentOffer.requirements !== undefined
          ? currentOffer.requirements
          : computedForCurrent.requirements;
      const { alignment, suggestedSelection } = evaluateOfferAlignment(
        reqsToUse,
        vault,
        currentOffer
      );
      await onSaveOffer({
        ...currentOffer,
        schemaVersion: 2,
        requirements: reqsToUse,
        honestAlignment: alignment,
        tailoredSelection: draftSelection || suggestedSelection,
      });
      setIsSelectionDirty(false);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo recalcular.");
    } finally {
      setIsBusy(false);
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
      await onSaveOffer({
        ...currentOffer,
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
      await onSaveOffer({
        ...currentOffer,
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

  const handleSaveMetadata = async (updated: JobOffer) => {
    if (isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await onSaveOffer({
        ...updated,
        schemaVersion: 2,
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo actualizar la oferta.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (offerId: string) => {
    if (isBusy) return;
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await onDeleteOffer(offerId);
      setSelectedOfferId("");
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "No se pudo eliminar la oferta.");
    } finally {
      setIsBusy(false);
    }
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
          <div className="a-viewport">
            {/* Barra superior (.a-bar) */}
            <div className="a-bar">
              <div className="a-selector">
                <span className="dot" aria-hidden="true" />
                <span className="title">
                  {headerTitle
                    ? `${headerTitle.primaryTitle}${
                        currentOffer?.company ? ` · ${currentOffer.company}` : ""
                      }`
                    : isEn
                      ? "No offers yet"
                      : "Sin ofertas"}
                </span>
                <span className="chev">
                  ▾ {offers.length}{" "}
                  {isEn
                    ? offers.length === 1
                      ? "offer"
                      : "offers"
                    : offers.length === 1
                      ? "oferta"
                      : "ofertas"}
                </span>
                {offers.length > 0 && (
                  <select
                    aria-label={isEn ? "Select active offer" : "Seleccionar oferta activa"}
                    value={currentOffer?.id || ""}
                    onChange={(e) => setSelectedOfferId(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  >
                    {sortOffersByCreatedAt(offers, sortOrder).map((o) => {
                      const t = getOfferDisplayTitle(o);
                      return (
                        <option key={o.id} value={o.id}>
                          {t.primaryTitle}
                          {o.company ? ` · ${o.company}` : ""}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              {computedForCurrent && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="a-chip ok">
                    {computedForCurrent.alignment.counts.matched}{" "}
                    {isEn ? "in history" : "en tu historial"}
                  </span>
                  <span className="a-chip warn">
                    {computedForCurrent.alignment.counts.partial}{" "}
                    {isEn
                      ? "close"
                      : computedForCurrent.alignment.counts.partial === 1
                        ? "cercano"
                        : "cercanos"}
                  </span>
                  <span className="a-chip bad">
                    {computedForCurrent.alignment.counts.gap}{" "}
                    {isEn
                      ? "missing"
                      : computedForCurrent.alignment.counts.gap === 1
                        ? "te falta"
                        : "te faltan"}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="a-btn primary ml-auto inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? "New offer" : "Nueva oferta"}</span>
              </button>
            </div>

            {/* Aviso de Plan Free (.a-notice) */}
            {entitlements.isGracefulDowngrade &&
              entitlements.downgradeNotice &&
              !isNoticeDismissed && (
                <div className="a-notice">
                  <span>
                    <b>{isEn ? "Free Plan:" : "Plan Free:"}</b>{" "}
                    {entitlements.downgradeNotice}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsNoticeDismissed(true)}
                    className="a-btn ghost shrink-0"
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

            {/* Cuerpo en Grid de 2 columnas (.a-body: 300px 1fr) */}
            <div className="a-body">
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
                language={language}
              />

              <main className="a-detail">
                {currentOffer && computedForCurrent && headerTitle ? (
                  <>
                    {/* Cabecera de detalle (.a-detail-head) */}
                    <div className="a-detail-head">
                      <div className="min-w-0">
                        <h1 className="a-detail-title">{headerTitle.primaryTitle}</h1>
                        <div className="a-detail-sub flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          {currentOffer.company && <b>{currentOffer.company}</b>}
                          {currentOffer.company &&
                            (currentOffer.modality || currentOffer.location) && (
                              <span aria-hidden="true">·</span>
                            )}
                          {currentOffer.modality && <span>{currentOffer.modality}</span>}
                          {currentOffer.modality && currentOffer.location && (
                            <span aria-hidden="true">·</span>
                          )}
                          {currentOffer.location && <span>{currentOffer.location}</span>}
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
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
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

                        {onOpenCvExport && (
                          <button
                            type="button"
                            onClick={() => handleOpenCanonicalExport(true)}
                            className="a-btn"
                          >
                            {isEn ? "Export CV" : "Exportar CV"}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4 Pestañas (.a-tabs) */}
                    <div className="a-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "honest_review"}
                        onClick={() => setActiveTab("honest_review")}
                        className={`a-tab ${activeTab === "honest_review" ? "active" : ""}`}
                      >
                        {isEn ? "Requirements analysis" : "Análisis de requisitos"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "cv_selection"}
                        onClick={() => setActiveTab("cv_selection")}
                        className={`a-tab ${activeTab === "cv_selection" ? "active" : ""}`}
                      >
                        {isEn ? "CV Selection" : "Selección de CV"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "details"}
                        onClick={() => setActiveTab("details")}
                        className={`a-tab ${activeTab === "details" ? "active" : ""}`}
                      >
                        {isEn ? "Details & Notes" : "Ficha y notas"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "qa"}
                        onClick={() => setActiveTab("qa")}
                        className={`a-tab ${activeTab === "qa" ? "active" : ""}`}
                      >
                        {isEn ? "Questions (Q&A)" : "Preguntas (Q&A)"}
                      </button>
                    </div>

                    {/* Contenido de pestaña */}
                    <div>
                      {activeTab === "honest_review" && (
                        <OfferHonestReviewPanel
                          offer={currentOffer}
                          alignment={computedForCurrent.alignment}
                          requirements={computedForCurrent.requirements}
                          onRecalculate={handleRecalculateAlignment}
                          onUpdateRequirements={handleUpdateRequirements}
                          isBusy={isBusy}
                          language={language}
                        />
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
                    </div>
                  </>
                ) : (
                  <div className="border border-border rounded-[9px] bg-[#FFFBF8] p-10 text-center space-y-4">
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
                      className="a-btn primary inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {isEn ? "Add first offer" : "Agregar primera oferta"}
                      </span>
                    </button>
                  </div>
                )}
              </main>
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
    </div>
  );
};
