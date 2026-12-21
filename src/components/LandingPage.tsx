import React from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { UserProfile } from "../types";
import { useI18n } from "../i18n";
import { LANDING_SECTIONS } from "../i18n/landingLocales";
import { LandingHeroPlayground } from "./landing/LandingHeroPlayground";
import { LandingCapabilitiesSection } from "./landing/LandingCapabilitiesSection";
import { LandingFirstMateAndWorkflow } from "./landing/LandingFirstMateAndWorkflow";
import { LandingPricingSection } from "./landing/LandingPricingSection";
import { LandingProofAndFooter } from "./landing/LandingProofAndFooter";

interface LandingPageProps {
  onOpenAuth: () => void;
  onEnterQuarters: () => void;
  onEnterPublicDeck: () => void;
  onOpenDocs: () => void;
  onOpenQuickLog?: () => void;
  onOpenFeatures?: () => void;
  user: UserProfile | null;
  logsCount?: number;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onEnterQuarters,
  onEnterPublicDeck,
  onOpenDocs,
  onOpenQuickLog,
  onOpenFeatures,
  user,
  logsCount = 0,
}) => {
  const { language } = useI18n();
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;

  return (
    <div className="space-y-24 max-w-7xl mx-auto pb-24 text-text-primary">
      {user && (
        <div className="bg-panel border border-border rounded-[9px] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-3.5 text-left w-full sm:w-auto">
            <div className="relative">
              <img
                src={user.avatar}
                alt=""
                className="w-10 h-10 rounded-[9px] object-cover border border-border shadow-sm"
              />
              <span className="w-3 h-3 rounded-full bg-accent border-2 border-panel absolute -bottom-0.5 -right-0.5" />
            </div>
            <div>
              <p className="font-heading font-semibold text-text-primary text-[16px] flex items-center gap-2">
                <span>
                  {ls.userBanner.hello}, {user.name}
                </span>
                <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-accent-subtle text-accent">
                  {ls.userBanner.activeSession}
                </span>
              </p>
              <p className="text-[13px] text-text-secondary">{ls.userBanner.backupSummary(logsCount)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              onClick={onEnterQuarters}
              className="w-full sm:w-auto px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {language === "es" ? "Volver a mi Espacio de Trabajo" : "Return to Workspace"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <LandingHeroPlayground
        onOpenAuth={onOpenAuth}
        onEnterQuarters={onEnterQuarters}
        onOpenDocs={onOpenDocs}
        onOpenQuickLog={onOpenQuickLog}
      />

      <LandingCapabilitiesSection
        onOpenQuickLog={onOpenQuickLog}
        onEnterQuarters={onEnterQuarters}
        onEnterPublicDeck={onEnterPublicDeck}
        onOpenFeatures={onOpenFeatures}
      />

      <LandingFirstMateAndWorkflow onEnterPublicDeck={onEnterPublicDeck} />

      <LandingPricingSection
        id="pricing"
        user={user}
        onOpenAuth={onOpenAuth}
        onEnterQuarters={onEnterQuarters}
      />

      <LandingProofAndFooter
        onOpenAuth={onOpenAuth}
        onEnterQuarters={onEnterQuarters}
        onEnterPublicDeck={onEnterPublicDeck}
        onOpenDocs={onOpenDocs}
        onOpenQuickLog={onOpenQuickLog}
      />
    </div>
  );
};
