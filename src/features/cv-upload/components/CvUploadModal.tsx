import React from "react";
import { AlertTriangle, Loader2, RotateCcw, Save, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { AiUsageRecord, UserProfile, WorkExperience } from "../../../types";
import { useI18n } from "../../../i18n";
import { MAX_FREE_MONTHLY_AI_USES } from "../../../utils/storage";
import { ProUpgradeModal } from "../../../components/ProUpgradeModal";
import {
  deriveBillingState,
  openBillingPortalSession,
  startCheckoutSession,
} from "../../../services/billingService";
import { getPlanDefinition, getPlanQuotas } from "../../../utils/plans";
import { useOfferAiQuota } from "../../offers/hooks/useOfferAiQuota";
import { CvSavedResult, useCvUpload } from "../hooks/useCvUpload";
import { CvDropzone } from "./CvDropzone";
import { CvProcessingState } from "./CvProcessingState";
import { CvCompletenessBar } from "./CvCompletenessBar";
import { CvPendingTab } from "./CvPendingTab";
import { CvRadiographyTab } from "./CvRadiographyTab";
import { CvBulletsTab } from "./CvBulletsTab";
import { CvPendingFieldEditor } from "./CvPendingFieldEditor";

export interface CvUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingExperiences?: WorkExperience[];
  currentUser?: UserProfile | null;
  aiQuota?: AiUsageRecord | null;
  onAiQuotaUpdated?: (quota: AiUsageRecord) => void;
  onCvSaved: (result: CvSavedResult) => Promise<void> | void;
}

export const CvUploadModal: React.FC<CvUploadModalProps> = ({
  isOpen,
  onClose,
  existingExperiences = [],
  currentUser,
  aiQuota,
  onAiQuotaUpdated,
  onCvSaved,
}) => {
  const { t } = useI18n();
  const billingState = deriveBillingState(currentUser);
  const activePlanDef = getPlanDefinition(billingState.effectivePlan);
  const planMonthlyLimit =
    getPlanQuotas(billingState.effectivePlan).monthlyUses ?? MAX_FREE_MONTHLY_AI_USES;
  const { quota: monthlyAiQuota } = useOfferAiQuota({ loadOnMount: isOpen });
  const state = useCvUpload({
    isOpen,
    onClose,
    existingExperiences,
    currentUser,
    aiQuota,
    onAiQuotaUpdated,
    onCvSaved,
  });

  if (!isOpen) return null;

  const isProcessing = state.phase === "processing";
  const showUpload =
    (state.phase === "upload" || state.phase === "quota_exceeded") &&
    !state.extractedCv;
  const showReview = state.phase === "review" && state.extractedCv !== null;

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-3 sm:p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-6xl xl:max-w-[1360px] bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-[20px] leading-[1.2] tracking-[-0.01em] font-semibold text-text-primary">
                  {t.cv.modalTitle}
                </h3>
                <span className="font-mono text-[12px] font-medium px-[9px] py-[3px] rounded-full bg-elevated text-text-secondary border border-border flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-accent" />
                  {t.publicDeck.verifiedBadge}
                </span>
                <button
                  type="button"
                  disabled={state.isSaving}
                  onClick={() => state.setShowProModal(true)}
                  className="font-mono text-[12px] font-medium px-[9px] py-[3px] rounded-full bg-elevated hover:bg-accent-subtle text-text-secondary hover:text-text-primary border border-border-strong flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  title="Detalles de cuota y plan"
                >
                  <Zap
                    className={`w-3 h-3 ${
                      monthlyAiQuota.used >= (monthlyAiQuota.limit || planMonthlyLimit)
                        ? "text-accent"
                        : "text-text-secondary"
                    }`}
                  />
                  <span>
                    {monthlyAiQuota.used} / {monthlyAiQuota.limit || planMonthlyLimit} AI
                  </span>
                  {billingState.effectivePlan === "free" && (
                    <span className="text-accent font-semibold underline ml-0.5">
                      {activePlanDef.displayName}
                    </span>
                  )}
                </button>
              </div>
              <p className="text-[13px] text-text-secondary">{t.cv.modalSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {state.extractedCv && (
              <button
                type="button"
                disabled={state.isSaving}
                onClick={state.resetState}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Cargar otro documento"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nuevo Archivo</span>
              </button>
            )}
            <button
              type="button"
              disabled={state.isSaving}
              onClick={onClose}
              className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {showUpload && (
            <CvDropzone
              activeTab={state.activeTab}
              onTabChange={state.setActiveTab}
              isDragging={state.isDragging}
              onDraggingChange={state.setIsDragging}
              pastedCvText={state.pastedCvText}
              onPastedTextChange={state.setPastedCvText}
              onFileSelect={state.handleFileSelect}
              onPasteText={state.handlePasteText}
              onLoadSamplePdf={state.handleLoadSamplePdf}
              onLoadSampleText={state.handleLoadSampleText}
              isLoadingSamplePdf={state.isLoadingSamplePdf}
              quotaExhausted={state.phase === "quota_exceeded"}
              aiUsageCount={state.aiUsage.count}
              errorMessage={state.errorMessage}
              canFallbackLocally={state.canFallbackLocally}
              onRunLocalExtractor={state.handleRunLocalExtractor}
              onShowProModal={() => state.setShowProModal(true)}
            />
          )}

          {isProcessing && (
            <CvProcessingState processingStep={state.processingStep} />
          )}

          {showReview && state.extractedCv && (
            <div className="space-y-6">
              {state.saveError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-text-primary">
                        Error al guardar
                      </p>
                      <p className="text-text-secondary mt-0.5">{state.saveError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void state.handleSaveAndApply()}
                    disabled={state.isSaving}
                    className="px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Reintentar guardado
                  </button>
                </div>
              )}

              <CvCompletenessBar
                completenessScore={state.completenessScore}
                pendingCount={state.pendingFields.length}
                bulletsCount={state.extractedBullets.length}
                reviewTab={state.reviewTab}
                onReviewTabChange={state.setReviewTab}
                fallbackNotice={state.fallbackNotice}
              />

              {state.reviewTab === "pending" && (
                <CvPendingTab
                  pendingFields={state.pendingFields}
                  onOpenFillPending={state.handleOpenFillPending}
                />
              )}

              {state.reviewTab === "radiography" && (
                <CvRadiographyTab
                  extractedCv={state.extractedCv}
                  onUpdateContactField={state.handleUpdateContactField}
                  onUpdateSummary={state.handleUpdateSummary}
                />
              )}

              {state.reviewTab === "bullets" && (
                <CvBulletsTab
                  extractedBullets={state.extractedBullets}
                  onToggleSelectBullet={state.toggleSelectBullet}
                  onToggleSelectAll={state.toggleSelectAll}
                  onRemoveBullet={state.removeBullet}
                />
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border bg-panel flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="font-mono text-[12px] text-text-secondary flex items-center gap-2">
            {state.extractedCv && (
              <span>
                Auditoría: <strong>{state.completenessScore}%</strong> ·{" "}
                {state.pendingFields.length} pendientes
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              disabled={state.isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[13px] font-semibold text-text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Cerrar
            </button>
            {state.extractedCv && (
              <button
                type="button"
                disabled={state.isSaving}
                onClick={() => void state.handleSaveAndApply()}
                className="px-5 py-2 rounded-[6px] bg-accent hover:bg-accent-hover disabled:opacity-70 text-accent-text font-semibold text-[13px] transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
              >
                {state.isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Guardando cambios...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Guardar CV y Aplicar a mi Bitácora / Perfil
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <CvPendingFieldEditor
        activeFieldEditing={state.activeFieldEditing}
        quickFieldValue={state.quickFieldValue}
        onQuickFieldValueChange={state.setQuickFieldValue}
        onSave={state.handleSaveFilledField}
        onClose={() => state.setActiveFieldEditing(null)}
      />

      <ProUpgradeModal
        isOpen={state.showProModal}
        onClose={() => {
          state.setShowProModal(false);
          state.setProEmailSaved(false);
        }}
        proEmail={state.proEmail}
        onProEmailChange={state.setProEmail}
        proEmailSaved={state.proEmailSaved}
        proEmailError={state.proEmailError}
        onSaveProEmail={state.handleSaveProEmail}
        billingState={billingState}
        onOpenBillingPortal={async (targetPriceId) => {
          const origin =
            typeof window !== "undefined" ? window.location.origin : undefined;
          await openBillingPortalSession(
            targetPriceId
              ? {
                  targetPriceId,
                  ...(origin ? { returnUrl: `${origin}/?session=success` } : {}),
                }
              : undefined
          );
        }}
        onUpgradeToPro={async () => {
          await startCheckoutSession({ tier: "pro" });
        }}
      />
    </div>
  );
};
