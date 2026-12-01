import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Cloud,
  ExternalLink,
  Eye,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "../../i18n";
import { FIRST_MATE_SAMPLES_BY_LANG, LANDING_SECTIONS } from "../../i18n/landingLocales";

interface LandingFirstMateAndWorkflowProps {
  onEnterPublicDeck: () => void;
}

export const LandingFirstMateAndWorkflow: React.FC<LandingFirstMateAndWorkflowProps> = ({
  onEnterPublicDeck,
}) => {
  const { language } = useI18n();
  const firstMateSamples = FIRST_MATE_SAMPLES_BY_LANG[language] || FIRST_MATE_SAMPLES_BY_LANG.en;
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;

  const [activeChatIndex, setActiveChatIndex] = useState<number>(0);
  const activeChat = firstMateSamples[activeChatIndex] || firstMateSamples[0];

  return (
    <>
      <section className="space-y-6 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {ls.firstMate.badge}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {ls.firstMate.title}
          </h2>
          <p className="text-[14px] text-text-secondary">{ls.firstMate.subtitle}</p>
        </div>

        <div className="max-w-4xl mx-auto bg-panel border border-border rounded-[9px] p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-heading font-semibold text-text-primary text-[16px] flex items-center gap-2">
                  <span>{ls.firstMate.assistantTitle}</span>
                  <span className="w-2 h-2 rounded-full bg-accent" />
                </h4>
                <p className="text-[12px] font-mono text-text-secondary">{ls.firstMate.statusOnline}</p>
              </div>
            </div>

            <button
              onClick={onEnterPublicDeck}
              className="px-3.5 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Eye className="w-3.5 h-3.5 text-accent" />
              <span>{ls.firstMate.viewPublicDeckBtn}</span>
              <ExternalLink className="w-3 h-3 text-text-secondary" />
            </button>
          </div>

          <div className="space-y-2">
            <span className="text-[12px] font-mono text-text-secondary block">
              {ls.firstMate.promptLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {firstMateSamples.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveChatIndex(idx)}
                  className={`p-3 rounded-[9px] border text-[13px] text-left transition-colors ${
                    activeChatIndex === idx
                      ? "bg-accent-subtle border-border-strong text-accent font-semibold"
                      : "bg-canvas border-border text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
                  }`}
                >
                  <p className="line-clamp-2 leading-[1.5]">"{sample.question}"</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <div className="flex items-start justify-end gap-2.5">
              <div className="max-w-md bg-elevated border border-border rounded-[12px] rounded-tr-sm p-3.5 text-[14px] text-text-primary shadow-sm">
                <p className="font-semibold">{activeChat.question}</p>
              </div>
              <div className="w-7 h-7 rounded-[6px] bg-accent-subtle border border-border flex items-center justify-center text-accent shrink-0 text-[12px] font-mono font-medium">
                HR
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-[6px] bg-canvas border border-border flex items-center justify-center text-accent shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="max-w-lg bg-canvas border border-border rounded-[12px] rounded-tl-sm p-4 text-[14px] text-text-primary space-y-3 shadow-sm">
                <p className="leading-[1.5]">{activeChat.answer}</p>

                <div className="pt-2 border-t border-border flex items-center justify-between text-[12px] font-mono">
                  <span className="text-text-secondary font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                    {activeChat.badge}
                  </span>
                  <button
                    onClick={onEnterPublicDeck}
                    className="text-accent hover:text-accent-hover font-sans font-semibold flex items-center gap-1"
                  >
                    <span>{activeChat.linkText}</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="workflow" className="space-y-8 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {ls.workflow.badge}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {ls.workflow.title}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <span className="inline-block text-[12px] font-mono font-medium text-text-primary bg-border px-[9px] py-[3px] rounded-full">
              {ls.workflow.step1Badge}
            </span>
            <h4 className="font-heading text-[16px] font-semibold text-text-primary">{ls.workflow.step1Title}</h4>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.workflow.step1Desc}</p>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <span className="inline-block text-[12px] font-mono font-medium text-text-primary bg-border px-[9px] py-[3px] rounded-full">
              {ls.workflow.step2Badge}
            </span>
            <h4 className="font-heading text-[16px] font-semibold text-text-primary">{ls.workflow.step2Title}</h4>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.workflow.step2Desc}</p>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-3 hover:border-border-strong transition-colors">
            <span className="inline-block text-[12px] font-mono font-medium text-text-primary bg-border px-[9px] py-[3px] rounded-full">
              {ls.workflow.step3Badge}
            </span>
            <h4 className="font-heading text-[16px] font-semibold text-text-primary">{ls.workflow.step3Title}</h4>
            <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.workflow.step3Desc}</p>
          </div>
        </div>
      </section>

      <section className="space-y-6 pt-6">
        <div className="p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-accent" />
                {ls.cloudSync.badge}
              </span>
              <h3 className="font-heading text-[22px] font-semibold text-text-primary">{ls.cloudSync.title}</h3>
            </div>
            <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full self-start sm:self-auto font-medium">
              {ls.cloudSync.tag}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-canvas border border-border rounded-[9px] space-y-2">
              <div className="flex items-center gap-2 text-accent font-medium text-[12px] font-mono uppercase tracking-[0.08em]">
                <Cloud className="w-4 h-4" />
                <span>{ls.cloudSync.card1Title}</span>
              </div>
              <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.cloudSync.card1Desc}</p>
            </div>

            <div className="p-4 bg-canvas border border-border rounded-[9px] space-y-2">
              <div className="flex items-center gap-2 text-accent font-medium text-[12px] font-mono uppercase tracking-[0.08em]">
                <Lock className="w-4 h-4" />
                <span>{ls.cloudSync.card2Title}</span>
              </div>
              <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.cloudSync.card2Desc}</p>
            </div>

            <div className="p-4 bg-canvas border border-border rounded-[9px] space-y-2">
              <div className="flex items-center gap-2 text-accent font-medium text-[12px] font-mono uppercase tracking-[0.08em]">
                <Eye className="w-4 h-4" />
                <span>{ls.cloudSync.card3Title}</span>
              </div>
              <p className="text-[14px] text-text-secondary leading-[1.5]">{ls.cloudSync.card3Desc}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
