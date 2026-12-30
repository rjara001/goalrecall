import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Info, AlertTriangle, Lock, Loader2 } from "lucide-react";
import { BrandLogo } from "./components/BrandLogo";
import { Navbar } from "./components/Navbar";
import { WorkspaceSidebar } from "./components/WorkspaceSidebar";
import { WorkspaceTopBar } from "./components/WorkspaceTopBar";
import { LandingPage } from "./components/LandingPage";
import { TimelineView } from "./components/TimelineView";
import { InboxView } from "./components/InboxView";
import { DocumentationView } from "./components/DocumentationView";
import { PublicDeck } from "./components/PublicDeck";
import { FeaturesView } from "./components/FeaturesView";
import { OffersView } from "./components/OffersView";
import { ConsistencyAuditView } from "./components/ConsistencyAuditView";
import { ParallelTimelineView } from "./components/ParallelTimelineView";
import { AppModals } from "./components/AppModals";
import { ProUpgradeModal } from "./components/ProUpgradeModal";
import { AppFooter } from "./components/AppFooter";
import { MyfeedinWidget } from "./components/MyfeedinWidget";
import { saveProWaitlistEmailFirestore } from "./utils/firestore/repository";
import { formatFirestoreUiError } from "./utils/firestore/errors";
import { useI18n } from "./i18n";
import { APP_VERSION as FALLBACK_APP_VERSION } from "./constants/version";
import { useToast } from "./hooks/useToast";
import { ActiveView, useAppRouting } from "./hooks/useAppRouting";
import { useAppModals } from "./hooks/useAppModals";
import { useWorkspaceData } from "./hooks/useWorkspaceData";
import { useBilling } from "./hooks/useBilling";
import { AuditEntityRef, Product } from "./types";
import {
  computeAuditSummaryStats,
  runConsistencyAudit,
} from "./utils/consistencyAudit";

export type { ActiveView };

declare const APP_VERSION: string | undefined;
const currentAppVersion = typeof APP_VERSION !== "undefined" ? APP_VERSION : FALLBACK_APP_VERSION;

export default function App() {
  const { t, language } = useI18n();
  const { toast, showToast } = useToast();
  const routing = useAppRouting();
  const modals = useAppModals();

  const handleAuthenticatedNavigate = useCallback(() => {
    routing.setActiveView("quarters");
  }, [routing.setActiveView]);

  const handleLoggedOutNavigate = useCallback(() => {
    routing.setActiveView("landing");
    routing.setActiveQuartersTab("timeline");
    modals.resetAllModals();
  }, [routing.setActiveView, routing.setActiveQuartersTab, modals.resetAllModals]);

  const workspace = useWorkspaceData({
    showToast,
    onAuthenticatedNavigate: handleAuthenticatedNavigate,
    onLoggedOutNavigate: handleLoggedOutNavigate,
    shouldRedirectLandingToQuarters: routing.shouldRedirectLandingToQuarters,
  });

  const billing = useBilling(workspace.user, workspace.setUser);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planProEmail, setPlanProEmail] = useState("");
  const [planProEmailSaved, setPlanProEmailSaved] = useState(false);
  const [planProEmailError, setPlanProEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace.user?.email && !planProEmail) {
      setPlanProEmail(workspace.user.email);
    }
  }, [workspace.user?.email, planProEmail]);

  useEffect(() => {
    if (billing.checkoutSuccessBanner) {
      showToast("¡Suscripción completada! Actualizando tu plan Pro...", "success");
      billing.dismissCheckoutSuccessBanner();
    }
  }, [billing.checkoutSuccessBanner, billing.dismissCheckoutSuccessBanner, showToast]);

  useEffect(() => {
    if (billing.billingError) {
      showToast(billing.billingError, "error");
      billing.clearBillingError();
    }
  }, [billing.billingError, billing.clearBillingError, showToast]);

  const handleGoToQuartersTimeline = () => {
    if (!workspace.user) {
      modals.setIsAuthOpen(true);
    } else {
      routing.handleNavigateView("quarters");
      routing.setActiveQuartersTab("timeline");
    }
  };

  const hasOpenModal =
    modals.isQuickLogOpen ||
    modals.isCvUploadOpen ||
    modals.isPasteBulletsOpen ||
    modals.isExperienceModalOpen ||
    modals.isProductModalOpen ||
    modals.isCertificationModalOpen ||
    modals.isCareerGoalModalOpen ||
    modals.isAuthOpen ||
    modals.isSettingsOpen ||
    modals.isAvatarModalOpen ||
    modals.isShareModalOpen ||
    modals.isCvExportOpen ||
    Boolean(modals.historyTarget) ||
    Boolean(modals.diffModalState);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const useWorkspaceShell = Boolean(
    workspace.user && routing.activeView !== "landing" && !routing.sharedDeck
  );

  const navigateWithShell = useCallback(
    (view: ActiveView) => {
      routing.setUsernameLookupError(null);
      routing.handleNavigateView(view);
      setIsMobileSidebarOpen(false);
    },
    [routing]
  );

  const openQuickLogFromChrome = useCallback(() => {
    modals.setEditingLog(null);
    modals.setIsQuickLogOpen(true);
  }, [modals]);

  const auditIssuesCount = useMemo(() => {
    if (!workspace.user) return 0;
    const findings = runConsistencyAudit({
      user: workspace.user,
      experiences: workspace.experiences,
      deletedExperiences: workspace.deletedExperiences,
      logs: workspace.logs,
      deletedLogs: workspace.deletedLogs,
      products: workspace.products,
      certifications: workspace.certifications,
      careerGoals: workspace.careerGoals,
      jobOffers: workspace.jobOffers,
      storedCv: workspace.storedCv,
    });
    return computeAuditSummaryStats(findings, workspace.auditDismissals).totalActive;
  }, [
    workspace.user,
    workspace.experiences,
    workspace.deletedExperiences,
    workspace.logs,
    workspace.deletedLogs,
    workspace.products,
    workspace.certifications,
    workspace.careerGoals,
    workspace.jobOffers,
    workspace.storedCv,
    workspace.auditDismissals,
  ]);

  const handleNavigateAuditEntity = useCallback(
    (entity: AuditEntityRef) => {
      switch (entity.kind) {
        case "log": {
          const log = workspace.logs.find((l) => l.id === entity.id);
          if (log) {
            modals.openEditLog(log, { focus: "dates" });
          } else {
            showToast("Ese logro ya no está activo en la bitácora.", "info");
          }
          break;
        }
        case "experience": {
          const exp = workspace.experiences.find((e) => e.id === entity.id);
          if (exp) {
            modals.openEditExperience(exp);
          } else {
            showToast("Esa experiencia ya no está activa en tu trayectoria.", "info");
          }
          break;
        }
        case "product": {
          const prod = workspace.products.find((p) => p.id === entity.id);
          if (prod) {
            modals.openEditProduct(prod);
          } else {
            showToast("Ese producto ya no se encuentra registrado.", "info");
          }
          break;
        }
        case "certification": {
          const cert = workspace.certifications.find((c) => c.id === entity.id);
          if (cert) {
            modals.openEditCertification(cert);
          } else {
            showToast("Esa certificación ya no se encuentra registrada.", "info");
          }
          break;
        }
        case "career_goal": {
          const goal = workspace.careerGoals.find((g) => g.id === entity.id);
          if (goal) {
            modals.openEditCareerGoal(goal);
          } else {
            showToast("Esa meta profesional ya no se encuentra registrada.", "info");
          }
          break;
        }
        case "profile":
          modals.setIsSettingsOpen(true);
          break;
        case "cv":
          modals.setIsCvUploadOpen(true);
          break;
      }
    },
    [
      workspace.logs,
      workspace.experiences,
      workspace.products,
      workspace.certifications,
      workspace.careerGoals,
      modals,
      showToast,
    ]
  );

  return (
    <div
      className={`min-h-screen bg-canvas text-text-primary selection:bg-accent-subtle selection:text-accent ${
        useWorkspaceShell ? "flex" : "flex flex-col"
      }`}
    >
      {useWorkspaceShell && workspace.user ? (
        <WorkspaceSidebar
          activeView={routing.activeView}
          onNavigateView={navigateWithShell}
          activeQuartersTab={routing.activeQuartersTab}
          onSelectQuartersTab={routing.setActiveQuartersTab}
          user={workspace.user}
          offersCount={workspace.jobOffers.length}
          qaEntriesCount={workspace.qaBank.length}
          auditIssuesCount={auditIssuesCount}
          publicLogsCount={workspace.publicLogsCount}
          onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
          onOpenCvExport={() => modals.openCvExport()}
          onOpenShareModal={() => modals.setIsShareModalOpen(true)}
          onOpenSettings={() => modals.setIsSettingsOpen(true)}
          onOpenAvatarModal={() => modals.setIsAvatarModalOpen(true)}
          onOpenProfile={() => modals.setIsAuthOpen(true)}
          onOpenPlans={() => setIsPlanModalOpen(true)}
          onOpenBillingPortal={billing.openBillingPortal}
          onLogout={workspace.handleLogout}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />
      ) : (
        <Navbar
          activeView={routing.activeView}
          setActiveView={navigateWithShell}
          activeQuartersTab={routing.activeQuartersTab}
          setActiveQuartersTab={routing.setActiveQuartersTab}
          onOpenQuickLog={openQuickLogFromChrome}
          onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
          onOpenCvExport={() => modals.openCvExport()}
          onOpenAuth={() => modals.setIsAuthOpen(true)}
          onOpenSettings={() => modals.setIsSettingsOpen(true)}
          onOpenShareModal={() => modals.setIsShareModalOpen(true)}
          onOpenAvatarModal={() => modals.setIsAvatarModalOpen(true)}
          onOpenPlans={() => setIsPlanModalOpen(true)}
          onLogout={workspace.handleLogout}
          user={workspace.user}
          unreadInboxCount={workspace.unreadInboxCount}
          publicLogsCount={workspace.publicLogsCount}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {useWorkspaceShell && (
          <WorkspaceTopBar
            activeView={routing.activeView}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            onOpenQuickLog={openQuickLogFromChrome}
            onOpenShareModal={() => modals.setIsShareModalOpen(true)}
          />
        )}

      <main
        className={`flex-1 w-full mx-auto ${
          routing.activeView === "features" || routing.activeView === "docs"
            ? "px-0 py-0 max-w-none"
            : useWorkspaceShell
              ? "max-w-none px-4 sm:px-6 lg:px-8 py-5"
              : "max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6"
        }`}
      >
        {routing.activeView === "landing" && (
          <LandingPage
            onOpenAuth={() => modals.setIsAuthOpen(true)}
            onEnterQuarters={handleGoToQuartersTimeline}
            onEnterPublicDeck={() => routing.handleNavigateView("public")}
            onOpenDocs={() => routing.handleNavigateView("docs")}
            onOpenQuickLog={() => {
              modals.setEditingLog(null);
              modals.setIsQuickLogOpen(true);
            }}
            onOpenFeatures={() => routing.handleNavigateView("features")}
            user={workspace.user}
            logsCount={workspace.logs.length}
          />
        )}

        {routing.activeView === "quarters" &&
          (!workspace.isAuthReady || workspace.isHydrating ? (
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="font-heading text-[18px] font-semibold text-text-primary">Sincronizando tu Bóveda Privada...</h3>
              <p className="text-[13px] text-text-secondary">
                Verificando tu sesión y cargando tus registros...
              </p>
            </div>
          ) : !workspace.user ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">{t.app.privateSpaceProtected}</h3>
                <p className="text-text-secondary text-[14px]">{t.app.privateSpaceDesc}</p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => modals.setIsAuthOpen(true)}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  {t.app.signInToAccess}
                </button>
                <button
                  onClick={() => routing.handleNavigateView("landing")}
                  className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  {t.app.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <div>
              {routing.activeQuartersTab === "timeline" && (
                <TimelineView
                  logs={workspace.logs}
                  deletedLogs={workspace.deletedLogs}
                  experiences={workspace.experiences}
                  deletedExperiences={workspace.deletedExperiences}
                  products={workspace.products}
                  certifications={workspace.certifications}
                  careerGoals={workspace.careerGoals}
                  onRestoreDeletedLog={workspace.handleRestoreDeletedLog}
                  onRestoreDeletedExperience={workspace.handleRestoreDeletedExperience}
                  onPermanentDeleteLog={workspace.handlePermanentDeleteLog}
                  onPermanentDeleteExperience={workspace.handlePermanentDeleteExperience}
                  onTogglePublic={workspace.handleTogglePublic}
                  onToggleIncludeInCv={workspace.handleToggleIncludeInCv}
                  onReorderLogs={workspace.handleReorderLogs}
                  onEditLog={modals.openEditLog}
                  onOpenLogHistory={modals.openLogHistory}
                  onDeleteLog={workspace.handleDeleteLog}
                  onDuplicateLog={workspace.handleDuplicateLog}
                  onOpenQuickLog={() => modals.openQuickLog()}
                  onOpenPasteBullets={() => modals.setIsPasteBulletsOpen(true)}
                  onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
                  onOpenCvExport={() => modals.openCvExport()}
                  onAddExperience={modals.openAddExperience}
                  onEditExperience={modals.openEditExperience}
                  onOpenExperienceHistory={(exp) =>
                    modals.openExperienceHistory(exp, workspace.logs)
                  }
                  onDeleteExperience={workspace.handleDeleteExperience}
                  onImportExperienceJson={workspace.handleImportExperienceJson}
                  jsonEditorResetNonce={modals.jsonEditorResetNonce}
                  onAddLogToExperience={(expId) => modals.openQuickLog(expId)}
                  onExtractBulletToLog={workspace.handleExtractBulletToLog}
                  onExtractAllBulletsForExperience={workspace.handleExtractAllBulletsForExperience}
                  onOpenNewProduct={modals.openNewProduct}
                  onEditProduct={modals.openEditProduct}
                  onDeleteProduct={workspace.handleDeleteProduct}
                  onToggleProductPublic={workspace.handleToggleProductPublic}
                  onOpenNewCertification={() => modals.openNewCertification()}
                  onEditCertification={modals.openEditCertification}
                  onDeleteCertification={workspace.handleDeleteCertification}
                  onToggleCertificationPublic={workspace.handleToggleCertificationPublic}
                  onOpenNewCareerGoal={modals.openNewCareerGoal}
                  onEditCareerGoal={modals.openEditCareerGoal}
                  onDeleteCareerGoal={workspace.handleDeleteCareerGoal}
                  onSetCareerGoalStatus={workspace.handleSetCareerGoalStatus}
                  onToggleCareerGoalActionItem={workspace.handleToggleCareerGoalActionItem}
                  onConvertGoalToCertification={(goal) =>
                    modals.openNewCertification({
                      name: goal.title,
                      issueDate:
                        goal.achievedDate?.substring(0, 7) ||
                        new Date().toISOString().substring(0, 7),
                      summary: goal.whyImportant || goal.notes,
                      sourceGoalId: goal.id,
                    })
                  }
                  onConvertGoalToLog={(goal) =>
                    modals.openQuickLog(
                      undefined,
                      `${goal.title}${goal.whyImportant ? ` — ${goal.whyImportant}` : ""}`
                    )
                  }
                />
              )}

              {routing.activeQuartersTab === "inbox" && (
                <InboxView
                  messages={workspace.inbox}
                  userProfile={workspace.user}
                  onMarkRead={workspace.handleMarkMessageRead}
                  onDeleteMessage={workspace.handleDeleteMessage}
                  onIngestSuggestions={workspace.handleIngestIntegrationSuggestions}
                  onConvertSuggestionToLog={(msg) =>
                    modals.openQuickLog(undefined, undefined, {
                      draft: msg.achievementDraft,
                      sourceInboxId: msg.id,
                    })
                  }
                  onQuickSaveSuggestion={workspace.handleQuickConvertInboxSuggestion}
                />
              )}

              {routing.activeQuartersTab === "docs" && (
                <DocumentationView
                  onOpenQuickLog={() => modals.openQuickLog()}
                  onGoToTimeline={() => routing.setActiveQuartersTab("timeline")}
                  onGoToPublicDeck={() => routing.handleNavigateView("public")}
                  onBackToLanding={() => routing.handleNavigateView("landing")}
                  onOpenAuth={() => modals.setIsAuthOpen(true)}
                  onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
                  onOpenCvExport={() => modals.openCvExport()}
                  onGoToOffers={() => routing.handleNavigateView("offers")}
                  onGoToQaBank={() => routing.handleNavigateView("qa_bank")}
                  user={workspace.user}
                />
              )}

              {routing.activeQuartersTab === "offers" && (
                <OffersView
                  offers={workspace.jobOffers}
                  logs={workspace.logs}
                  experiences={workspace.experiences}
                  certifications={workspace.certifications}
                  storedCv={workspace.storedCv}
                  user={workspace.user}
                  onSaveOffer={workspace.handleSaveJobOffer}
                  onPatchOffer={workspace.handlePatchJobOffer}
                  onAddOffer={workspace.handleAddJobOffer}
                  onDeleteOffer={workspace.handleDeleteJobOffer}
                  onOpenQuickLog={() => modals.openQuickLog()}
                  onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
                  onOpenCvExport={(offer) => modals.openCvExport(offer)}
                  qaEntries={workspace.qaBank}
                  onCreateQaEntry={workspace.handleCreateQaEntry}
                  onUpdateQaEntry={workspace.handleUpdateQaEntry}
                  onDeleteQaEntry={workspace.handleDeleteQaEntry}
                  onIncrementQaUsage={workspace.handleIncrementQaUsage}
                />
              )}
            </div>
          ))}

        {routing.activeView === "public" &&
          (routing.isLoadingPublicUser ? (
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto animate-pulse">
                <span className="text-[16px] font-medium font-mono">/u/</span>
              </div>
              <h3 className="font-heading text-[18px] font-semibold text-text-primary">Cargando vitrina pública...</h3>
              <p className="text-[13px] text-text-secondary">
                Verificando logros y credenciales técnicas del usuario.
              </p>
            </div>
          ) : routing.usernameLookupError ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">Vitrina No Encontrada</h3>
                <p className="text-text-secondary text-[14px] leading-relaxed">
                  {routing.usernameLookupError} Es posible que el enlace no esté escrito correctamente
                  o que el usuario aún no haya publicado contenido.
                </p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => {
                    routing.setUsernameLookupError(null);
                    routing.handleNavigateView("landing");
                  }}
                  className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  Ir al Inicio
                </button>
                {workspace.user ? (
                  <button
                    onClick={() => {
                      routing.setUsernameLookupError(null);
                      routing.handleNavigateView("quarters");
                    }}
                    className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                  >
                    Ir a Mi Bitácora
                  </button>
                ) : (
                  <button
                    onClick={() => modals.setIsAuthOpen(true)}
                    className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                  >
                    Iniciar Sesión
                  </button>
                )}
              </div>
            </div>
          ) : !routing.sharedDeck && !workspace.user ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <BrandLogo className="w-14 h-14 rounded-[12px] border border-border mx-auto shadow-sm" />
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">Tu Vitrina Pública te espera</h3>
                <p className="text-text-secondary text-[14px] leading-relaxed">
                  Inicia sesión con Google para previsualizar y publicar tu vitrina pública, o abre un enlace{" "}
                  <span className="font-mono text-[12px] text-accent">/u/handle</span> de un perfil publicado.
                </p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => modals.setIsAuthOpen(true)}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  {t.app.signInToAccess}
                </button>
                <button
                  onClick={() => routing.handleNavigateView("landing")}
                  className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  {t.app.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <PublicDeck
              logs={routing.sharedDeck ? routing.sharedDeck.logs : workspace.logs}
              products={routing.sharedDeck ? routing.sharedDeck.products : workspace.products}
              certifications={
                routing.sharedDeck
                  ? routing.sharedDeck.certifications || []
                  : workspace.certifications
              }
              userProfile={
                (routing.sharedDeck ? routing.sharedDeck.userProfile : workspace.user)!
              }
              onBackToLanding={routing.clearSharedDeckAndGoHome}
              onOpenAuth={() => modals.setIsAuthOpen(true)}
              isVisitorPreview={Boolean(routing.sharedDeck || !workspace.user)}
              isOwner={Boolean(
                !routing.sharedDeck && workspace.user && !workspace.user.isDemoUser
              )}
              onOpenNewProduct={modals.openNewProduct}
              onEditProduct={modals.openEditProduct}
              onDeleteProduct={workspace.handleDeleteProduct}
              onToggleProductPublic={workspace.handleToggleProductPublic}
              onOpenNewCertification={() => modals.openNewCertification()}
              onEditCertification={modals.openEditCertification}
              onDeleteCertification={workspace.handleDeleteCertification}
              onToggleCertificationPublic={workspace.handleToggleCertificationPublic}
            />
          ))}

        {routing.activeView === "features" && (
          <FeaturesView
            onBackToLanding={() => routing.handleNavigateView("landing")}
            onGoToQuarters={handleGoToQuartersTimeline}
            onOpenQuickLog={() => {
              modals.setEditingLog(null);
              modals.setIsQuickLogOpen(true);
            }}
            onOpenAuth={() => modals.setIsAuthOpen(true)}
            onGoToDocs={() => routing.handleNavigateView("docs")}
            user={workspace.user}
            embeddedInWorkspace={useWorkspaceShell}
          />
        )}

        {routing.activeView === "docs" && (
          <DocumentationView
            onOpenQuickLog={() => modals.openQuickLog()}
            onGoToTimeline={handleGoToQuartersTimeline}
            onGoToPublicDeck={() => routing.handleNavigateView("public")}
            onBackToLanding={() => routing.handleNavigateView("landing")}
            onOpenAuth={() => modals.setIsAuthOpen(true)}
            onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
            onOpenCvExport={() => modals.openCvExport()}
            onGoToOffers={() => routing.handleNavigateView("offers")}
            onGoToQaBank={() => routing.handleNavigateView("qa_bank")}
            user={workspace.user}
          />
        )}

        {(routing.activeView === "offers" || routing.activeView === "qa_bank") && (
          !workspace.isAuthReady || workspace.isHydrating ? (
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="font-heading text-[18px] font-semibold text-text-primary">Sincronizando tu Bóveda Privada...</h3>
              <p className="text-[13px] text-text-secondary">
                Verificando tu sesión y cargando tus registros...
              </p>
            </div>
          ) : !workspace.user ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">{t.app.privateSpaceProtected}</h3>
                <p className="text-text-secondary text-[14px]">{t.app.privateSpaceDesc}</p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => modals.setIsAuthOpen(true)}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  {t.app.signInToAccess}
                </button>
                <button
                  onClick={() => routing.handleNavigateView("landing")}
                  className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  {t.app.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <OffersView
              offers={workspace.jobOffers}
              logs={workspace.logs}
              experiences={workspace.experiences}
              certifications={workspace.certifications}
              storedCv={workspace.storedCv}
              user={workspace.user}
              onSaveOffer={workspace.handleSaveJobOffer}
              onPatchOffer={workspace.handlePatchJobOffer}
              onAddOffer={workspace.handleAddJobOffer}
              onDeleteOffer={workspace.handleDeleteJobOffer}
              onOpenQuickLog={() => modals.openQuickLog()}
              onOpenCvUpload={() => modals.setIsCvUploadOpen(true)}
              onOpenCvExport={(offer) => modals.openCvExport(offer)}
              qaEntries={workspace.qaBank}
              onCreateQaEntry={workspace.handleCreateQaEntry}
              onUpdateQaEntry={workspace.handleUpdateQaEntry}
              onDeleteQaEntry={workspace.handleDeleteQaEntry}
              onIncrementQaUsage={workspace.handleIncrementQaUsage}
              workspaceSection={routing.activeView === "qa_bank" ? "qa_bank" : "offers"}
              onChangeWorkspaceSection={(section) =>
                routing.handleNavigateView(section === "qa_bank" ? "qa_bank" : "offers")
              }
            />
          )
        )}

        {routing.activeView === "timeline" && (
          !workspace.isAuthReady || workspace.isHydrating ? (
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="font-heading text-[18px] font-semibold text-text-primary">Sincronizando tu Bóveda Privada...</h3>
              <p className="text-[13px] text-text-secondary">
                Verificando tu sesión y cargando tus registros...
              </p>
            </div>
          ) : !workspace.user ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">{t.app.privateSpaceProtected}</h3>
                <p className="text-text-secondary text-[14px]">{t.app.privateSpaceDesc}</p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => modals.setIsAuthOpen(true)}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  {t.app.signInToAccess}
                </button>
                <button
                  onClick={() => routing.handleNavigateView("landing")}
                  className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  {t.app.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <ParallelTimelineView
              experiences={workspace.experiences}
              projects={workspace.products}
              achievements={workspace.logs}
              language={language}
              onAddExperience={modals.openAddExperience}
              onOpenQuickLog={() => modals.openQuickLog()}
              onEditItem={(item) => {
                if (item.kind === "experience") {
                  modals.openEditExperience(item.experience, { focus: "dates" });
                } else if (item.kind === "achievement") {
                  modals.openEditLog(item.achievement, { focus: "dates" });
                } else if (
                  item.kind === "project" &&
                  item.project.source &&
                  "imageUrl" in item.project.source
                ) {
                  modals.openEditProduct(item.project.source as Product);
                }
              }}
            />
          )
        )}

        {routing.activeView === "audit" && (
          !workspace.isAuthReady || workspace.isHydrating ? (
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="font-heading text-[18px] font-semibold text-text-primary">Sincronizando tu Bóveda Privada...</h3>
              <p className="text-[13px] text-text-secondary">
                Verificando tu sesión y cargando tus registros...
              </p>
            </div>
          ) : !workspace.user ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-6">
              <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border flex items-center justify-center text-accent mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-[22px] font-semibold text-text-primary">{t.app.privateSpaceProtected}</h3>
                <p className="text-text-secondary text-[14px]">{t.app.privateSpaceDesc}</p>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => modals.setIsAuthOpen(true)}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors shadow-sm"
                >
                  {t.app.signInToAccess}
                </button>
                <button
                  onClick={() => routing.handleNavigateView("landing")}
                  className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  {t.app.backToHome}
                </button>
              </div>
            </div>
          ) : (
            <ConsistencyAuditView
              user={workspace.user}
              experiences={workspace.experiences}
              deletedExperiences={workspace.deletedExperiences}
              logs={workspace.logs}
              deletedLogs={workspace.deletedLogs}
              products={workspace.products}
              certifications={workspace.certifications}
              careerGoals={workspace.careerGoals}
              jobOffers={workspace.jobOffers}
              storedCv={workspace.storedCv}
              dismissals={workspace.auditDismissals}
              auditAiQuota={workspace.auditAiQuota}
              onDismissFinding={workspace.handleDismissAuditFinding}
              onRestoreDismissal={workspace.handleRestoreAuditDismissal}
              onApplyQuickFix={workspace.handleApplyAuditQuickFix}
              onRecordAuditAiUsage={workspace.handleRecordAuditAiUsage}
              onNavigateEntity={handleNavigateAuditEntity}
            />
          )
        )}
      </main>

      <AppModals
        user={workspace.user}
        logs={workspace.logs}
        deletedLogs={workspace.deletedLogs}
        experiences={workspace.experiences}
        deletedExperiences={workspace.deletedExperiences}
        inbox={workspace.inbox}
        jobOffers={workspace.jobOffers}
        products={workspace.products}
        certifications={workspace.certifications}
        careerGoals={workspace.careerGoals}
        aiQuota={workspace.aiQuota}
        onAiQuotaUpdated={workspace.setAiQuota}
        isQuickLogOpen={modals.isQuickLogOpen}
        editingLog={modals.editingLog}
        logFocusTarget={modals.logFocusTarget}
        restoredLogDraft={modals.restoredLogDraft}
        onOpenLogHistory={modals.openLogHistory}
        initialExperienceIdForLog={modals.initialExperienceIdForLog}
        initialBulletTextForLog={modals.initialBulletTextForLog}
        initialDraftForLog={modals.initialDraftForLog}
        onCloseQuickLog={modals.closeQuickLog}
        onSaveLog={async (entryData, revisionSource) => {
          const wasEditing = await workspace.handleSaveLog(
            entryData,
            modals.editingLog,
            modals.sourceInboxMessageIdForLog,
            revisionSource
          );
          if (wasEditing) {
            modals.setEditingLog(null);
            modals.setRestoredLogDraft(null);
          }
        }}
        onDeleteLog={workspace.handleDeleteLog}
        onCreateQuickExperience={workspace.handleCreateQuickExperience}
        isExperienceModalOpen={modals.isExperienceModalOpen}
        editingExperience={modals.editingExperience}
        experienceFocusTarget={modals.experienceFocusTarget}
        restoredExperienceDraft={modals.restoredExperienceDraft}
        onOpenExperienceHistory={(exp) =>
          modals.openExperienceHistory(exp, workspace.logs)
        }
        onCloseExperienceModal={modals.closeExperienceModal}
        onSaveExperience={(expData, newLogBulletsToCreate, editedLogs, revisionSource) =>
          workspace.handleSaveExperience(
            expData,
            newLogBulletsToCreate,
            editedLogs,
            revisionSource
          )
        }
        historyTarget={modals.historyTarget}
        onCloseHistory={modals.closeHistory}
        onRecoverDeletedHistoryTarget={async (target) => {
          if (target.entityType === "log") {
            await workspace.handleRestoreDeletedLog(target.entityId);
          } else {
            await workspace.handleRestoreDeletedExperience(target.entityId);
          }
        }}
        diffModalState={modals.diffModalState}
        onOpenDiffModal={modals.openDiffModal}
        onCloseDiffModal={modals.closeDiffModal}
        onRestoreRevision={async (rev) => {
          let nextLogs = workspace.logs;
          let nextExps = workspace.experiences;
          try {
            if (
              rev.entityType === "log" &&
              workspace.deletedLogs.some((l) => l.id === rev.parentId)
            ) {
              const restored = await workspace.handleRestoreDeletedLog(rev.parentId);
              if (restored) {
                nextLogs = [restored, ...nextLogs.filter((l) => l.id !== restored.id)];
              }
            } else if (
              rev.entityType === "experience" &&
              workspace.deletedExperiences.some((e) => e.id === rev.parentId)
            ) {
              const restored = await workspace.handleRestoreDeletedExperience(rev.parentId);
              if (restored) {
                nextExps = [restored, ...nextExps.filter((e) => e.id !== restored.id)];
              }
            }
          } catch {
            return;
          }
          modals.restoreRevision(rev, nextLogs, nextExps);
        }}
        onSyncRevisionUpdatesCount={workspace.handleSyncRevisionUpdatesCount}
        isCvUploadOpen={modals.isCvUploadOpen}
        onCloseCvUpload={() => modals.setIsCvUploadOpen(false)}
        onCvSaved={workspace.handleCvAppliedState}
        onImportBatchLogs={workspace.handleImportBatchLogs}
        onUpdateProfile={workspace.handleUpdateProfile}
        isPasteBulletsOpen={modals.isPasteBulletsOpen}
        onClosePasteBullets={() => modals.setIsPasteBulletsOpen(false)}
        onOpenCvModal={() => modals.setIsCvUploadOpen(true)}
        isAuthOpen={modals.isAuthOpen}
        onCloseAuth={() => modals.setIsAuthOpen(false)}
        onLogin={workspace.handleLoginWithFirebaseUser}
        onLogout={workspace.handleLogout}
        onOpenAvatarModal={() => modals.setIsAvatarModalOpen(true)}
        isSettingsOpen={modals.isSettingsOpen}
        onCloseSettings={() => modals.setIsSettingsOpen(false)}
        onImportBackupData={workspace.handleImportBackupData}
        isAvatarModalOpen={modals.isAvatarModalOpen}
        onCloseAvatarModal={() => modals.setIsAvatarModalOpen(false)}
        onSaveAvatar={workspace.handleUpdateAvatar}
        isShareModalOpen={modals.isShareModalOpen}
        onCloseShareModal={() => modals.setIsShareModalOpen(false)}
        isProductModalOpen={modals.isProductModalOpen}
        editingProduct={modals.editingProduct}
        onCloseProductModal={modals.closeProductModal}
        onSaveProduct={(productData) =>
          workspace.handleSaveProduct(productData, Boolean(modals.editingProduct))
        }
        isCertificationModalOpen={modals.isCertificationModalOpen}
        editingCertification={modals.editingCertification}
        certificationPrefill={modals.certificationPrefill}
        onCloseCertificationModal={modals.closeCertificationModal}
        onSaveCertification={async (certData, sourceGoalId) => {
          await workspace.handleSaveCertification(
            certData,
            Boolean(modals.editingCertification),
            sourceGoalId
          );
        }}
        isCareerGoalModalOpen={modals.isCareerGoalModalOpen}
        editingCareerGoal={modals.editingCareerGoal}
        onCloseCareerGoalModal={modals.closeCareerGoalModal}
        onSaveCareerGoal={(goalData) =>
          workspace.handleSaveCareerGoal(goalData, Boolean(modals.editingCareerGoal))
        }
        storedCv={workspace.storedCv}
        isCvExportOpen={modals.isCvExportOpen}
        cvExportOffer={modals.cvExportOffer}
        onCloseCvExport={modals.closeCvExport}
        onExportToast={showToast}
      />

      <ProUpgradeModal
        isOpen={isPlanModalOpen}
        onClose={() => {
          setIsPlanModalOpen(false);
          setPlanProEmailSaved(false);
          setPlanProEmailError(null);
        }}
        proEmail={planProEmail}
        onProEmailChange={setPlanProEmail}
        proEmailSaved={planProEmailSaved}
        proEmailError={planProEmailError}
        onSaveProEmail={async (email) => {
          if (!email || !email.includes("@")) return;
          setPlanProEmailError(null);
          try {
            await saveProWaitlistEmailFirestore(email);
            setPlanProEmailSaved(true);
          } catch (err) {
            setPlanProEmailError(
              formatFirestoreUiError(
                err,
                "No se pudo registrar tu correo. Intenta de nuevo."
              )
            );
          }
        }}
        onUpgradeToPro={async () => {
          await billing.startCheckout("", "pro", "monthly");
        }}
        onOpenBillingPortal={billing.openBillingPortal}
        onRequireAuth={() => modals.setIsAuthOpen(true)}
        billingState={billing}
        user={workspace.user}
        language={language}
      />

      {toast && (
        <div
          className={`fixed bottom-20 right-6 z-[80] isolate flex items-center gap-2.5 px-4 py-3 rounded-[9px] border shadow-lg animate-in slide-in-from-bottom-4 duration-200 ${
            toast.type === "error"
              ? "bg-accent-subtle border-border-strong text-text-primary"
              : "bg-elevated border-border text-text-primary"
          }`}
          role={toast.type === "error" ? "alert" : "status"}
        >
          {toast.type === "success" && <Check className="w-4 h-4 text-accent" />}
          {toast.type === "info" && <Info className="w-4 h-4 text-accent" />}
          {toast.type === "warning" && <AlertTriangle className="w-4 h-4 text-accent" />}
          {toast.type === "error" && <AlertTriangle className="w-4 h-4 text-accent" />}
          <span className="text-[13px] font-medium">{toast.message}</span>
        </div>
      )}

      <AppFooter
        appVersion={currentAppVersion}
        user={workspace.user}
        fullWidth={useWorkspaceShell}
        onNavigateView={routing.handleNavigateView}
        onOpenAuth={() => modals.setIsAuthOpen(true)}
        onOpenSettings={() => modals.setIsSettingsOpen(true)}
        onSelectQuartersTab={routing.setActiveQuartersTab}
      />
      </div>

      <MyfeedinWidget
        user={workspace.user}
        showcaseSlug={routing.activeView === "public" ? routing.publicShowcaseSlug : null}
        isHidden={hasOpenModal}
      />
    </div>
  );
}
