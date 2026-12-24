import React from "react";
import {
  BookOpen,
  Briefcase,
  Camera,
  ChevronRight,
  Crown,
  Download,
  Eye,
  FileUp,
  GitBranch,
  Home,
  Layers,
  LogOut,
  MessageSquareText,
  Settings as SettingsIcon,
  Share2,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  X,
} from "lucide-react";
import { UserProfile } from "../types";
import { resolveAvatarUrl } from "../utils/storage/keys";
import { ActiveView, QuartersTab } from "../hooks/useAppRouting";
import { SupportedLanguage, LanguageSelector, useI18n } from "../i18n";
import { deriveBillingState } from "../services/billingService";
import { getPlanDefinition } from "../utils/plans";
import { BrandLogo } from "./BrandLogo";

interface SidebarExtraLabels {
  privateWorkspace: string;
  publicPresence: string;
  guidesAndSystem: string;
  timeline: string;
  qaBank: string;
  validator: string;
  exportCv: string;
  shareShowcase: string;
  closeNav: string;
  editProfile: string;
  planPrefix: string;
  planChipTitle: string;
  planCancelingTag: string;
}

const SIDEBAR_LABELS: Record<SupportedLanguage, SidebarExtraLabels> = {
  es: {
    privateWorkspace: "Espacio privado",
    publicPresence: "Presencia pública",
    guidesAndSystem: "Guías y sistema",
    timeline: "Línea de Tiempo",
    qaBank: "Banco Q&A",
    validator: "Validador",
    exportCv: "Exportar CV",
    shareShowcase: "Compartir enlace",
    closeNav: "Cerrar menú",
    editProfile: "Editar perfil (nombre, título, ubicación)",
    planPrefix: "Plan",
    planChipTitle: "Ver plan y facturación",
    planCancelingTag: "Cancela",
  },
  en: {
    privateWorkspace: "Private workspace",
    publicPresence: "Public presence",
    guidesAndSystem: "Guides & system",
    timeline: "Timeline",
    qaBank: "Q&A Bank",
    validator: "Validator",
    exportCv: "Export CV",
    shareShowcase: "Share link",
    closeNav: "Close navigation",
    editProfile: "Edit profile (name, title, location)",
    planPrefix: "Plan",
    planChipTitle: "View plan & billing",
    planCancelingTag: "Cancels",
  },
  pt: {
    privateWorkspace: "Espaço privado",
    publicPresence: "Presença pública",
    guidesAndSystem: "Guias e sistema",
    timeline: "Linha do Tempo",
    qaBank: "Banco Q&A",
    validator: "Validador",
    exportCv: "Exportar CV",
    shareShowcase: "Compartilhar link",
    closeNav: "Fechar menu",
    editProfile: "Editar perfil (nome, cargo, localização)",
    planPrefix: "Plano",
    planChipTitle: "Ver plano e cobrança",
    planCancelingTag: "Cancela",
  },
  fr: {
    privateWorkspace: "Espace privé",
    publicPresence: "Présence publique",
    guidesAndSystem: "Guides et système",
    timeline: "Chronologie",
    qaBank: "Banque Q&A",
    validator: "Validateur",
    exportCv: "Exporter le CV",
    shareShowcase: "Partager le lien",
    closeNav: "Fermer le menu",
    editProfile: "Modifier le profil (nom, titre, localisation)",
    planPrefix: "Offre",
    planChipTitle: "Voir l'offre et la facturation",
    planCancelingTag: "Annulé",
  },
  de: {
    privateWorkspace: "Privater Bereich",
    publicPresence: "Öffentliche Präsenz",
    guidesAndSystem: "Hilfe & System",
    timeline: "Zeitachse",
    qaBank: "Q&A-Datenbank",
    validator: "Validator",
    exportCv: "CV exportieren",
    shareShowcase: "Link teilen",
    closeNav: "Menü schließen",
    editProfile: "Profil bearbeiten (Name, Titel, Standort)",
    planPrefix: "Tarif",
    planChipTitle: "Tarif & Abrechnung ansehen",
    planCancelingTag: "Endet",
  },
  ja: {
    privateWorkspace: "プライベート空間",
    publicPresence: "公開プロフィール",
    guidesAndSystem: "ガイドとシステム",
    timeline: "タイムライン",
    qaBank: "Q&Aバンク",
    validator: "整合性チェック",
    exportCv: "履歴書を出力",
    shareShowcase: "リンクを共有",
    closeNav: "メニューを閉じる",
    editProfile: "プロフィールを編集（氏名・肩書き・所在地）",
    planPrefix: "プラン",
    planChipTitle: "プランと請求を表示",
    planCancelingTag: "解約予定",
  },
};

export interface WorkspaceSidebarProps {
  activeView: ActiveView;
  onNavigateView: (view: ActiveView) => void;
  activeQuartersTab: QuartersTab;
  onSelectQuartersTab: (tab: QuartersTab) => void;
  user: UserProfile;
  offersCount: number;
  qaEntriesCount: number;
  auditIssuesCount: number;
  publicLogsCount: number;
  onOpenCvUpload: () => void;
  onOpenCvExport: () => void;
  onOpenShareModal: () => void;
  onOpenSettings: () => void;
  onOpenAvatarModal: () => void;
  onOpenProfile: () => void;
  onOpenPlans?: () => void;
  onOpenBillingPortal?: () => Promise<void>;
  onLogout: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeView,
  onNavigateView,
  activeQuartersTab,
  onSelectQuartersTab,
  user,
  offersCount,
  qaEntriesCount,
  auditIssuesCount,
  publicLogsCount,
  onOpenCvUpload,
  onOpenCvExport,
  onOpenShareModal,
  onOpenSettings,
  onOpenAvatarModal,
  onOpenProfile,
  onOpenPlans,
  onOpenBillingPortal,
  onLogout,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { t, language } = useI18n();
  const labels = SIDEBAR_LABELS[language] || SIDEBAR_LABELS.es;
  const billingState = deriveBillingState(user);
  const activePlanDef = getPlanDefinition(billingState.effectivePlan);
  const isPaidPlan = activePlanDef.planId !== "free";
  const canManagePortal = Boolean(
    isPaidPlan && billingState.hasActiveCustomer && onOpenBillingPortal
  );
  const canOpenPlanActions = Boolean(onOpenPlans || canManagePortal);

  const navigateAndClose = (fn: () => void) => {
    fn();
    onCloseMobile();
  };

  const handlePlanClick = () => {
    if (onOpenPlans) {
      navigateAndClose(onOpenPlans);
    } else if (canManagePortal && onOpenBillingPortal) {
      navigateAndClose(() => {
        void onOpenBillingPortal().catch(() => {});
      });
    }
  };

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap text-left ${
      isActive
        ? "bg-accent-subtle text-accent"
        : "text-text-secondary hover:text-text-primary hover:bg-canvas/70"
    }`;

  const renderSidebarContent = (showCloseButton: boolean) => (
    <div className="h-full flex flex-col bg-panel border-r border-border">
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() =>
              navigateAndClose(() => {
                onNavigateView("quarters");
                onSelectQuartersTab("timeline");
              })
            }
            className="flex items-center gap-2.5 text-left group min-w-0"
          >
            <BrandLogo className="w-8 h-8 rounded-[6px] border border-border group-hover:border-border-strong transition-colors shrink-0" />
            <span className="font-heading font-semibold tracking-[-0.02em] text-[16px] text-text-primary group-hover:text-accent transition-colors truncate">
              Goal Recall
            </span>
          </button>
          <button
            type="button"
            onClick={handlePlanClick}
            title={labels.planChipTitle}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border font-mono text-[11px] tracking-[0.02em] shrink-0 transition-colors cursor-pointer ${
              isPaidPlan
                ? "bg-accent-subtle border-border-strong text-accent font-semibold hover:bg-accent/15"
                : "bg-elevated border-border text-text-secondary font-medium hover:border-border-strong hover:text-text-primary"
            }`}
          >
            {isPaidPlan && <Crown className="w-2.5 h-2.5" />}
            <span>{activePlanDef.displayName}</span>
          </button>
        </div>

        {showCloseButton && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={labels.closeNav}
            className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {/* Group 1: Private Workspace */}
        <div className="space-y-1">
          <p className="px-3 pb-1 font-mono font-medium text-[12px] uppercase tracking-[0.08em] text-text-secondary">
            {labels.privateWorkspace}
          </p>

          <button
            type="button"
            onClick={() =>
              navigateAndClose(() => {
                onNavigateView("quarters");
                onSelectQuartersTab("timeline");
              })
            }
            className={navItemClass(
              activeView === "quarters" && activeQuartersTab === "timeline"
            )}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  activeView === "quarters" && activeQuartersTab === "timeline"
                    ? "text-accent"
                    : "text-text-secondary"
                }`}
              />
              <span className="truncate">{t.nav.logbook}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("timeline"))}
            className={navItemClass(activeView === "timeline")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <GitBranch
                className={`w-4 h-4 shrink-0 ${
                  activeView === "timeline" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{labels.timeline}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("offers"))}
            className={navItemClass(activeView === "offers")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Briefcase
                className={`w-4 h-4 shrink-0 ${
                  activeView === "offers" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{t.nav.offers}</span>
            </span>
            <span
              className={`font-mono text-[12px] tabular-nums shrink-0 ${
                activeView === "offers" ? "text-accent" : "text-text-secondary"
              }`}
            >
              {offersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("qa_bank"))}
            className={navItemClass(activeView === "qa_bank")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MessageSquareText
                className={`w-4 h-4 shrink-0 ${
                  activeView === "qa_bank" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{labels.qaBank}</span>
            </span>
            <span
              className={`font-mono text-[12px] tabular-nums shrink-0 ${
                activeView === "qa_bank" ? "text-accent" : "text-text-secondary"
              }`}
            >
              {qaEntriesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("audit"))}
            className={navItemClass(activeView === "audit")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert
                className={`w-4 h-4 shrink-0 ${
                  activeView === "audit" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{labels.validator}</span>
            </span>
            <span
              className={`font-mono text-[12px] tabular-nums shrink-0 ${
                activeView === "audit"
                  ? "text-accent"
                  : auditIssuesCount > 0
                    ? "text-warning-fg"
                    : "text-text-secondary"
              }`}
            >
              {auditIssuesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(onOpenCvUpload)}
            className={navItemClass(false)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileUp className="w-4 h-4 shrink-0 text-text-secondary" />
              <span className="truncate">{t.nav.importCv}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(onOpenCvExport)}
            className={navItemClass(false)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Download className="w-4 h-4 shrink-0 text-text-secondary" />
              <span className="truncate">{labels.exportCv}</span>
            </span>
          </button>
        </div>

        {/* Group 2: Public Presence */}
        <div className="space-y-1 pt-2 border-t border-border">
          <p className="px-3 pb-1 font-mono font-medium text-[12px] uppercase tracking-[0.08em] text-text-secondary">
            {labels.publicPresence}
          </p>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("public"))}
            className={navItemClass(activeView === "public")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Eye
                className={`w-4 h-4 shrink-0 ${
                  activeView === "public" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{t.nav.publicShowcase}</span>
            </span>
            <span
              className={`font-mono text-[12px] tabular-nums shrink-0 ${
                activeView === "public" ? "text-accent" : "text-text-secondary"
              }`}
            >
              {publicLogsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(onOpenShareModal)}
            className={navItemClass(false)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Share2 className="w-4 h-4 shrink-0 text-text-secondary" />
              <span className="truncate">{labels.shareShowcase}</span>
            </span>
          </button>
        </div>

        {/* Group 3: Guides & System */}
        <div className="space-y-1 pt-2 border-t border-border">
          <p className="px-3 pb-1 font-mono font-medium text-[12px] uppercase tracking-[0.08em] text-text-secondary">
            {labels.guidesAndSystem}
          </p>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("docs"))}
            className={navItemClass(activeView === "docs")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <BookOpen
                className={`w-4 h-4 shrink-0 ${
                  activeView === "docs" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{t.nav.docs}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("features"))}
            className={navItemClass(activeView === "features")}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Layers
                className={`w-4 h-4 shrink-0 ${
                  activeView === "features" ? "text-accent" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{t.nav.featuresGuide}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(() => onNavigateView("landing"))}
            className={navItemClass(false)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Home className="w-4 h-4 shrink-0 text-text-secondary" />
              <span className="truncate">{t.nav.viewPublicLanding}</span>
            </span>
          </button>
        </div>
      </nav>

      {/* Bottom Account & Utilities */}
      <div className="border-t border-border p-3 space-y-2.5 shrink-0 bg-panel">
        <div className="flex items-center justify-between gap-2 px-1">
          <LanguageSelector menuPlacement="top-left" />
          <button
            type="button"
            onClick={() => navigateAndClose(onOpenSettings)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[12px] font-medium text-text-secondary hover:text-text-primary hover:bg-canvas/70 transition-colors whitespace-nowrap shrink-0"
            title={t.nav.settingsDesc}
          >
            <SettingsIcon className="w-3.5 h-3.5" />
            <span>{t.nav.settings}</span>
          </button>
        </div>

        {canOpenPlanActions ? (
          <button
            type="button"
            onClick={handlePlanClick}
            title={labels.planChipTitle}
            className="group w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] bg-canvas/70 border border-border hover:border-border-strong hover:bg-accent-subtle text-[12px] transition-colors cursor-pointer text-left"
          >
            <span className="font-mono text-text-secondary flex items-center gap-1.5 min-w-0 truncate">
              {isPaidPlan && <Crown className="w-3 h-3 text-accent shrink-0" />}
              <span className="truncate">
                {labels.planPrefix}:{" "}
                <strong className="text-accent font-semibold group-hover:underline">
                  {activePlanDef.displayName}
                </strong>
                {isPaidPlan && billingState.cancelAtPeriodEnd && (
                  <span className="ml-1.5 text-[10px] font-medium text-text-secondary">
                    · {labels.planCancelingTag}
                  </span>
                )}
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-text-secondary group-hover:text-accent shrink-0 transition-colors" />
          </button>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-canvas/70 border border-border text-[12px] font-mono text-text-secondary min-w-0 truncate">
            {isPaidPlan && <Crown className="w-3 h-3 text-accent shrink-0" />}
            <span className="truncate">
              {labels.planPrefix}:{" "}
              <strong className="text-text-primary font-semibold">
                {activePlanDef.displayName}
              </strong>
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 p-2 rounded-[9px] bg-canvas border border-border">
          <button
            type="button"
            onClick={() => navigateAndClose(onOpenAvatarModal)}
            className="relative group shrink-0"
            title={t.nav.changeAvatar}
            aria-label={t.nav.changeAvatar}
          >
            <img
              src={resolveAvatarUrl(user.avatar)}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-[6px] object-cover border border-border group-hover:border-border-strong transition-colors"
            />
            <span className="sr-only">{t.nav.changeAvatar}</span>
            <span className="hidden group-hover:flex absolute inset-0 rounded-[6px] bg-[#2B1810]/55 items-center justify-center text-accent-text">
              <Camera className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(onOpenProfile)}
            className="group min-w-0 flex-1 flex items-center gap-1.5 text-left px-1.5 py-1 -my-1 rounded-[6px] hover:bg-accent-subtle transition-colors"
            title={labels.editProfile}
            aria-label={labels.editProfile}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-text-primary truncate leading-tight">
                {user.name}
              </span>
              <span className="block font-mono text-[12px] text-text-secondary truncate leading-tight mt-0.5">
                {user.email || user.title || t.nav.guest}
              </span>
            </span>
            <UserCog className="w-3.5 h-3.5 shrink-0 text-text-secondary group-hover:text-accent transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose(onLogout)}
            className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors shrink-0"
            title={t.nav.signOut}
            aria-label={t.nav.signOut}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen z-30 isolate">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#2B1810]/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-lg">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
