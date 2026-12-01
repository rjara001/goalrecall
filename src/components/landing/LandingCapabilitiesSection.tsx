import React from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Laptop,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useI18n } from "../../i18n";
import { LANDING_SECTIONS } from "../../i18n/landingLocales";

interface LandingCapabilitiesSectionProps {
  onOpenQuickLog?: () => void;
  onEnterQuarters: () => void;
  onEnterPublicDeck: () => void;
  onOpenFeatures?: () => void;
}

export const LandingCapabilitiesSection: React.FC<LandingCapabilitiesSectionProps> = ({
  onOpenQuickLog,
  onEnterQuarters,
  onEnterPublicDeck,
  onOpenFeatures,
}) => {
  const { language } = useI18n();
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;

  return (
    <>
      <section className="space-y-6 pt-6 border-t border-border">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {ls.painPoint.badge}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {ls.painPoint.title}
          </h2>
          <p className="text-[14px] text-text-secondary">{ls.painPoint.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
              <Laptop className="w-5 h-5" />
            </div>
            <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
              {ls.painPoint.card1Title}
            </h3>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.painPoint.card1Desc}</p>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
              {ls.painPoint.card2Title}
            </h3>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.painPoint.card2Desc}</p>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
              {ls.painPoint.card3Title}
            </h3>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.painPoint.card3Desc}</p>
          </div>
        </div>
      </section>

      <section id="features" className="space-y-6 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {ls.bentoGrid.badge}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {ls.bentoGrid.title}
          </h2>
          <p className="text-[14px] text-text-secondary">{ls.bentoGrid.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 flex flex-col justify-between hover:border-border-strong transition-colors">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
                <Terminal className="w-5 h-5" />
              </div>
              <h3 className="font-heading text-[22px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
                {ls.bentoGrid.card1Title}
              </h3>
              <p className="text-[14px] text-text-primary leading-[1.5]">
                {ls.bentoGrid.card1Desc}
              </p>
              <ul className="space-y-2 text-[14px] text-text-secondary pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                  <span>{ls.bentoGrid.card1Bullet1}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                  <span>{ls.bentoGrid.card1Bullet2}</span>
                </li>
              </ul>
            </div>
            <div className="pt-4 flex items-center justify-between font-mono text-[12px]">
              <span className="text-text-secondary font-medium">{ls.bentoGrid.card1Time}</span>
              <button
                onClick={onOpenQuickLog || onEnterQuarters}
                className="text-accent hover:text-accent-hover flex items-center gap-1 font-sans font-semibold text-[13px]"
              >
                <span>{ls.bentoGrid.card1Action}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="md:col-span-5 p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 flex flex-col justify-between hover:border-border-strong transition-colors">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-heading text-[22px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
                {ls.bentoGrid.card2Title}
              </h3>
              <p className="text-[14px] text-text-primary leading-[1.5]">
                {ls.bentoGrid.card2Desc}
              </p>
              <p className="text-[13px] text-text-secondary">{ls.bentoGrid.card2ToggleNote}</p>
            </div>
            <div className="pt-2 text-[12px] font-mono text-text-secondary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-accent" />
              <span>{ls.bentoGrid.card2Isolation}</span>
            </div>
          </div>

          <div className="md:col-span-6 p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 flex flex-col justify-between hover:border-border-strong transition-colors">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-heading text-[22px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
                {ls.bentoGrid.card3Title}
              </h3>
              <p className="text-[14px] text-text-primary leading-[1.5]">
                {ls.bentoGrid.card3Desc1}
              </p>
              <p className="text-[14px] text-text-secondary leading-[1.5]">
                {ls.bentoGrid.card3Desc2}
              </p>
            </div>
            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={onEnterQuarters}
                className="text-[13px] text-accent hover:text-accent-hover font-semibold flex items-center gap-1"
              >
                <span>{ls.bentoGrid.card3Action}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="md:col-span-6 p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 flex flex-col justify-between hover:border-border-strong transition-colors">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
                <Bot className="w-5 h-5" />
              </div>
              <h3 className="font-heading text-[22px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
                {ls.bentoGrid.card4Title}
              </h3>
              <p className="text-[14px] text-text-primary leading-[1.5]">
                {ls.bentoGrid.card4Desc1}
              </p>
              <p className="text-[14px] text-text-secondary leading-[1.5]">
                {ls.bentoGrid.card4Desc2}
              </p>
            </div>
            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={onEnterPublicDeck}
                className="text-[13px] text-text-primary hover:bg-accent-subtle font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong transition-colors"
              >
                <span>{ls.bentoGrid.card4Action}</span>
                <ChevronRight className="w-3.5 h-3.5 text-accent" />
              </button>
            </div>
          </div>

          {onOpenFeatures && (
            <div className="md:col-span-12 p-6 rounded-[9px] bg-panel border border-border shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent shrink-0">
                  <Sparkles className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <h4 className="font-heading text-[16px] font-semibold text-text-primary flex items-center gap-2 flex-wrap">
                    <span>{ls.catalogBanner.title}</span>
                    <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full font-medium">
                      {ls.catalogBanner.badge}
                    </span>
                  </h4>
                  <p className="text-[14px] text-text-secondary mt-0.5">{ls.catalogBanner.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenFeatures}
                className="flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors shrink-0"
              >
                <span>{ls.catalogBanner.button}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
};
