import React from "react";
import { UserProfile } from "../types";
import { ActiveView, QuartersTab } from "../hooks/useAppRouting";
import { useI18n } from "../i18n";

export interface AppFooterProps {
  appVersion: string;
  user: UserProfile | null;
  fullWidth?: boolean;
  onNavigateView: (view: ActiveView) => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onSelectQuartersTab: (tab: QuartersTab) => void;
}

export const AppFooter: React.FC<AppFooterProps> = ({
  appVersion,
  user,
  fullWidth = false,
  onNavigateView,
  onOpenAuth,
  onOpenSettings,
  onSelectQuartersTab,
}) => {
  const { t } = useI18n();

  return (
    <footer className="border-t border-border bg-panel py-8 px-4 sm:px-6 lg:px-8 text-center text-[13px] text-text-secondary">
      <div
        className={`${
          fullWidth ? "w-full" : "max-w-[1440px] mx-auto"
        } flex flex-col sm:flex-row items-center justify-between gap-4`}
      >
        <div className="text-left">
          <div className="flex items-center gap-2">
            <p className="font-mono text-[12px] text-text-primary font-medium">
              {t.app.footerTagline}
            </p>
            <span className="font-mono text-[12px] text-text-secondary bg-elevated border border-border px-2 py-0.5 rounded-[9999px] font-medium">
              v{appVersion}
            </span>
          </div>
          <p className="text-[12px] text-text-secondary mt-1">{t.app.footerPrivacy}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <button
            onClick={() => onNavigateView("landing")}
            className="hover:text-accent transition-colors"
          >
            {t.app.navHome}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={() => onNavigateView("features")}
            className="hover:text-accent transition-colors"
          >
            {t.app.navFeatures}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={() => {
              if (!user) onOpenAuth();
              else onNavigateView("offers");
            }}
            className="hover:text-accent transition-colors text-text-primary font-semibold"
          >
            {t.app.navOffers}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={() => onNavigateView("docs")}
            className="hover:text-accent-hover transition-colors font-semibold text-accent"
          >
            {t.app.navDocs}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={() => {
              if (!user) {
                onOpenAuth();
              } else {
                onNavigateView("quarters");
                onSelectQuartersTab("timeline");
              }
            }}
            className="hover:text-accent transition-colors"
          >
            {t.app.navLogbook}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={() => onNavigateView("public")}
            className="hover:text-accent transition-colors"
          >
            {t.app.navShowcase}
          </button>
          <span className="text-text-muted">·</span>
          <button
            onClick={onOpenSettings}
            className="hover:text-accent transition-colors"
          >
            {t.app.navSettings}
          </button>
        </div>
      </div>
    </footer>
  );
};
