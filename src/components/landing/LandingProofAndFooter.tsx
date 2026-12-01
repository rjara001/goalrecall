import React from "react";
import { CheckCircle2, Linkedin, Sparkles } from "lucide-react";
import { useI18n } from "../../i18n";
import { LANDING_SECTIONS } from "../../i18n/landingLocales";

interface LandingProofAndFooterProps {
  onOpenAuth: () => void;
  onEnterQuarters: () => void;
  onEnterPublicDeck: () => void;
  onOpenDocs: () => void;
  onOpenQuickLog?: () => void;
}

export const LandingProofAndFooter: React.FC<LandingProofAndFooterProps> = ({
  onOpenAuth,
  onEnterQuarters,
  onEnterPublicDeck,
  onOpenDocs,
  onOpenQuickLog,
}) => {
  const { t, language } = useI18n();
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;

  return (
    <>
      <section id="comparison" className="space-y-6 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {t.landing.comparisonTitle}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {t.landing.comparisonTitle}
          </h2>
          <p className="text-[14px] text-text-secondary">{t.landing.comparisonSubtitle}</p>
        </div>

        <div className="overflow-x-auto rounded-[9px] border border-border bg-elevated shadow-sm">
          <table className="w-full text-[13px] text-left border-collapse">
            <thead className="bg-panel text-text-primary font-mono text-[12px] border-b border-border uppercase tracking-[0.08em]">
              <tr>
                <th className="p-4 font-medium">{t.landing.tableFeature}</th>
                <th className="p-4 text-text-secondary font-medium">{t.landing.tableLinkedIn}</th>
                <th className="p-4 text-text-secondary font-medium">{t.landing.tableDocs}</th>
                <th className="p-4 text-accent bg-accent-subtle font-semibold border-l border-border">
                  {t.landing.tableGoalRecall}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans">
              <tr>
                <td className="p-4 font-semibold text-text-primary">{t.landing.comp1Feature}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp1LinkedIn}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp1Docs}</td>
                <td className="p-4 text-accent font-semibold bg-accent-subtle/40 border-l border-border">
                  {t.landing.comp1GoalRecall}
                </td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-text-primary">{t.landing.comp2Feature}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp2LinkedIn}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp2Docs}</td>
                <td className="p-4 text-accent font-semibold bg-accent-subtle/40 border-l border-border">
                  {t.landing.comp2GoalRecall}
                </td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-text-primary">{t.landing.comp3Feature}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp3LinkedIn}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp3Docs}</td>
                <td className="p-4 text-accent font-semibold bg-accent-subtle/40 border-l border-border">
                  {t.landing.comp3GoalRecall}
                </td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-text-primary">{t.landing.comp4Feature}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp4LinkedIn}</td>
                <td className="p-4 text-text-secondary">{t.landing.comp4Docs}</td>
                <td className="p-4 text-accent font-semibold bg-accent-subtle/40 border-l border-border">
                  {t.landing.comp4GoalRecall}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="testimonials" className="space-y-6 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {ls.testimonials.badge}
          </span>
          <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
            {ls.testimonials.title}
          </h2>
          <p className="text-[14px] text-text-secondary">{ls.testimonials.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 hover:border-border-strong transition-colors flex flex-col justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-[9px] py-[3px] rounded-full bg-border text-text-primary font-mono text-[12px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                <span>{ls.testimonials.t1Badge}</span>
              </div>
              <p className="text-[14px] text-text-primary leading-[1.5] italic">
                "{ls.testimonials.t1Quote}"
              </p>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center font-semibold text-[12px] font-mono text-accent-text">
                  DS
                </div>
                <div>
                  <p className="font-heading font-semibold text-text-primary text-[14px]">{ls.testimonials.t1Author}</p>
                  <p className="text-[12px] text-text-secondary font-mono">{ls.testimonials.t1Role}</p>
                </div>
              </div>
              <span className="text-[12px] font-mono text-text-secondary flex items-center gap-1 bg-canvas px-2 py-0.5 rounded-full border border-border">
                <Linkedin className="w-3 h-3 text-accent" /> {ls.testimonials.verified}
              </span>
            </div>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 hover:border-border-strong transition-colors flex flex-col justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-[9px] py-[3px] rounded-full bg-border text-text-primary font-mono text-[12px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                <span>{ls.testimonials.t2Badge}</span>
              </div>
              <p className="text-[14px] text-text-primary leading-[1.5] italic">
                "{ls.testimonials.t2Quote}"
              </p>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-accent-subtle border border-border-strong flex items-center justify-center font-semibold text-[12px] font-mono text-accent">
                  CM
                </div>
                <div>
                  <p className="font-heading font-semibold text-text-primary text-[14px]">{ls.testimonials.t2Author}</p>
                  <p className="text-[12px] text-text-secondary font-mono">{ls.testimonials.t2Role}</p>
                </div>
              </div>
              <span className="text-[12px] font-mono text-text-secondary flex items-center gap-1 bg-canvas px-2 py-0.5 rounded-full border border-border">
                <Linkedin className="w-3 h-3 text-accent" /> {ls.testimonials.verified}
              </span>
            </div>
          </div>

          <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-4 hover:border-border-strong transition-colors flex flex-col justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-[9px] py-[3px] rounded-full bg-border text-text-primary font-mono text-[12px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                <span>{ls.testimonials.t1Badge}</span>
              </div>
              <p className="text-[14px] text-text-primary leading-[1.5] italic">
                "{ls.testimonials.t1Quote}"
              </p>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-text-primary flex items-center justify-center font-semibold text-[12px] font-mono text-text-inverse">
                  AN
                </div>
                <div>
                  <p className="font-heading font-semibold text-text-primary text-[14px]">{ls.testimonials.t1Author}</p>
                  <p className="text-[12px] text-text-secondary font-mono">{ls.testimonials.t1Role}</p>
                </div>
              </div>
              <span className="text-[12px] font-mono text-text-secondary flex items-center gap-1 bg-canvas px-2 py-0.5 rounded-full border border-border">
                <Linkedin className="w-3 h-3 text-accent" /> {ls.testimonials.verified}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="p-8 sm:p-12 bg-panel border border-border rounded-[9px] text-center space-y-6 relative overflow-hidden shadow-md">
        <div className="max-w-2xl mx-auto space-y-3 relative z-10">
          <h2 className="font-heading text-[28px] sm:text-[36px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2]">
            {t.landing.heroTitlePrefix} {t.landing.heroTitleHighlight}
          </h2>
          <p className="text-[14px] sm:text-[16px] text-text-secondary leading-[1.5]">
            {t.landing.heroDescription}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-4">
            <button
              onClick={onOpenQuickLog || onEnterQuarters}
              className="w-full sm:w-auto px-7 py-3 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] transition-colors flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{ls.cta.tryPrivateVault}</span>
            </button>
            <button
              onClick={onOpenAuth}
              className="w-full sm:w-auto px-7 py-3 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors"
            >
              <span>{ls.cta.connectGoogle}</span>
            </button>
          </div>
        </div>
      </section>

      <footer className="pt-12 border-t border-border text-text-secondary text-[13px]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10">
          <div className="space-y-3">
            <p className="font-medium text-text-primary font-mono text-[12px] tracking-[0.08em] uppercase">
              {ls.footer.col1Title}
            </p>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={onOpenQuickLog || onEnterQuarters}
                  className="hover:text-accent transition-colors"
                >
                  {ls.footer.col1Item1}
                </button>
              </li>
              <li>
                <button onClick={onEnterQuarters} className="hover:text-accent transition-colors">
                  {ls.footer.col1Item2}
                </button>
              </li>
              <li>
                <button onClick={onEnterQuarters} className="hover:text-accent transition-colors">
                  {ls.footer.col1Item3}
                </button>
              </li>
              <li>
                <button
                  onClick={onEnterPublicDeck}
                  className="hover:text-accent transition-colors"
                >
                  {ls.footer.col1Item4}
                </button>
              </li>
              <li>
                <button
                  onClick={onEnterPublicDeck}
                  className="hover:text-accent transition-colors"
                >
                  {ls.footer.col1Item5}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="font-medium text-text-primary font-mono text-[12px] tracking-[0.08em] uppercase">
              {ls.footer.col2Title}
            </p>
            <ul className="space-y-2">
              <li>
                <span className="text-text-secondary">{ls.footer.col2Item1}</span>
              </li>
              <li>
                <span className="text-text-secondary">{ls.footer.col2Item2}</span>
              </li>
              <li>
                <span className="text-text-secondary">{ls.footer.col2Item3}</span>
              </li>
              <li>
                <span className="text-text-secondary">{ls.footer.col2Item4}</span>
              </li>
              <li>
                <span className="text-text-secondary">{ls.footer.col2Item5}</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="font-medium text-text-primary font-mono text-[12px] tracking-[0.08em] uppercase">
              {ls.footer.col3Title}
            </p>
            <ul className="space-y-2">
              <li>
                <button onClick={onOpenDocs} className="hover:text-accent transition-colors">
                  {ls.footer.col3Item1}
                </button>
              </li>
              <li>
                <button onClick={onOpenDocs} className="hover:text-accent transition-colors">
                  {ls.footer.col3Item2}
                </button>
              </li>
              <li>
                <button onClick={onOpenDocs} className="hover:text-accent transition-colors">
                  {ls.footer.col3Item3}
                </button>
              </li>
              <li>
                <button onClick={onOpenDocs} className="hover:text-accent transition-colors">
                  {ls.footer.col3Item4}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="font-medium text-text-primary font-mono text-[12px] tracking-[0.08em] uppercase">
              {ls.footer.col4Title}
            </p>
            <div className="space-y-2">
              <p className="text-[12px] text-text-secondary">{ls.footer.col4Desc}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="px-[9px] py-[3px] rounded-full bg-border text-[12px] font-mono text-text-primary">
                  {ls.footer.tag1}
                </span>
                <span className="px-[9px] py-[3px] rounded-full bg-border text-[12px] font-mono text-text-primary">
                  {ls.footer.tag2}
                </span>
                <span className="px-[9px] py-[3px] rounded-full bg-border text-[12px] font-mono text-text-primary">
                  {ls.footer.tag3}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-[12px] text-text-secondary">
          <p>
            © {new Date().getFullYear()} {ls.footer.copyright}
          </p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-text-primary">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              {ls.footer.status}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
};
