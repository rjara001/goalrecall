import React from "react";
import { Menu, Plus, Share2 } from "lucide-react";
import { ActiveView } from "../hooks/useAppRouting";
import { SupportedLanguage, useI18n } from "../i18n";

interface TopBarLabels {
  openNav: string;
  timelineTitle: string;
  qaBankTitle: string;
  validatorTitle: string;
  privateScope: string;
  publicScope: string;
  guidesScope: string;
  shareAction: string;
}

const TOPBAR_LABELS: Record<SupportedLanguage, TopBarLabels> = {
  es: {
    openNav: "Abrir menú de navegación",
    timelineTitle: "Línea de Tiempo",
    qaBankTitle: "Banco Q&A",
    validatorTitle: "Validador de Consistencia",
    privateScope: "Bóveda privada",
    publicScope: "Vista pública",
    guidesScope: "Guía de referencia",
    shareAction: "Compartir",
  },
  en: {
    openNav: "Open navigation menu",
    timelineTitle: "Career Timeline",
    qaBankTitle: "Q&A Bank",
    validatorTitle: "Consistency Validator",
    privateScope: "Private vault",
    publicScope: "Public showcase",
    guidesScope: "Reference guide",
    shareAction: "Share",
  },
  pt: {
    openNav: "Abrir menu de navegação",
    timelineTitle: "Linha do Tempo",
    qaBankTitle: "Banco Q&A",
    validatorTitle: "Validador de Consistência",
    privateScope: "Cofre privado",
    publicScope: "Vitrine pública",
    guidesScope: "Guia de referência",
    shareAction: "Compartilhar",
  },
  fr: {
    openNav: "Ouvrir le menu de navigation",
    timelineTitle: "Chronologie",
    qaBankTitle: "Banque Q&A",
    validatorTitle: "Validateur de Cohérence",
    privateScope: "Coffre privé",
    publicScope: "Vitrine publique",
    guidesScope: "Guide de référence",
    shareAction: "Partager",
  },
  de: {
    openNav: "Navigationsmenü öffnen",
    timelineTitle: "Zeitachse",
    qaBankTitle: "Q&A-Datenbank",
    validatorTitle: "Konsistenz-Validator",
    privateScope: "Privater Tresor",
    publicScope: "Öffentliche Ansicht",
    guidesScope: "Referenzhandbuch",
    shareAction: "Teilen",
  },
  ja: {
    openNav: "ナビゲーションを開く",
    timelineTitle: "タイムライン",
    qaBankTitle: "Q&Aバンク",
    validatorTitle: "整合性チェック",
    privateScope: "プライベート保管庫",
    publicScope: "公開プロフィール",
    guidesScope: "リファレンス",
    shareAction: "共有",
  },
};

export interface WorkspaceTopBarProps {
  activeView: ActiveView;
  onOpenMobileMenu: () => void;
  onOpenQuickLog: () => void;
  onOpenShareModal?: () => void;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  activeView,
  onOpenMobileMenu,
  onOpenQuickLog,
  onOpenShareModal,
}) => {
  const { t, language } = useI18n();
  const labels = TOPBAR_LABELS[language] || TOPBAR_LABELS.es;

  const getContextMeta = () => {
    switch (activeView) {
      case "timeline":
        return { title: labels.timelineTitle, scope: labels.privateScope };
      case "offers":
        return { title: t.nav.offers, scope: labels.privateScope };
      case "qa_bank":
        return { title: labels.qaBankTitle, scope: labels.privateScope };
      case "audit":
        return { title: labels.validatorTitle, scope: labels.privateScope };
      case "public":
        return { title: t.nav.publicShowcase, scope: labels.publicScope };
      case "docs":
        return { title: t.nav.docs, scope: labels.guidesScope };
      case "features":
        return { title: t.nav.featuresGuide, scope: labels.guidesScope };
      default:
        return { title: t.nav.logbook, scope: labels.privateScope };
    }
  };

  const { title, scope } = getContextMeta();

  return (
    <header className="sticky top-0 z-30 h-14 bg-canvas/95 backdrop-blur-xs border-b border-border px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={labels.openNav}
          className="lg:hidden p-2 -ml-1 rounded-[6px] border border-border bg-panel text-text-primary hover:bg-accent-subtle transition-colors shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="font-heading font-semibold text-[16px] text-text-primary truncate">
            {title}
          </span>
          <span className="text-text-muted hidden sm:inline shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline font-mono text-[12px] text-text-secondary whitespace-nowrap shrink-0">
            {scope}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {activeView === "public" && onOpenShareModal && (
          <button
            type="button"
            onClick={onOpenShareModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5 text-text-secondary" />
            <span>{labels.shareAction}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenQuickLog}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-colors whitespace-nowrap shrink-0"
          title={`${t.nav.newLog} (⌘K / Ctrl+K)`}
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{t.nav.newLog}</span>
          <kbd className="hidden md:inline-block font-mono text-[12px] bg-elevated/20 text-accent-text px-1.5 py-0.5 rounded-[4px] font-medium">
            ⌘K
          </kbd>
        </button>
      </div>
    </header>
  );
};
