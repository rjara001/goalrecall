import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Database,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";
import { useI18n } from "../../i18n";
import { DEMO_PRESETS_BY_LANG, LANDING_SECTIONS } from "../../i18n/landingLocales";

interface DemoPreset {
  id: string;
  category: string;
  label: string;
  rawInput: string;
  xyzAccomplished: string;
  xyzMeasured: string;
  xyzByDoing: string;
  metricBadge: string;
  score: number;
}

interface LandingHeroPlaygroundProps {
  onOpenAuth: () => void;
  onEnterQuarters: () => void;
  onOpenDocs: () => void;
  onOpenQuickLog?: () => void;
}

export const LandingHeroPlayground: React.FC<LandingHeroPlaygroundProps> = ({
  onOpenAuth,
  onEnterQuarters,
  onOpenDocs,
  onOpenQuickLog,
}) => {
  const { t, language } = useI18n();
  const demoPresets = (DEMO_PRESETS_BY_LANG[language] || DEMO_PRESETS_BY_LANG.en) as DemoPreset[];
  const ls = LANDING_SECTIONS[language] || LANDING_SECTIONS.en;

  const [selectedPresetId, setSelectedPresetId] = useState<string>("tech-redis");
  const [customInput, setCustomInput] = useState<string>(demoPresets[0].rawInput);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const activePreset = demoPresets.find((p) => p.id === selectedPresetId) || demoPresets[0];

  const handleSelectPreset = (preset: DemoPreset) => {
    setSelectedPresetId(preset.id);
    setCustomInput(preset.rawInput);
    setIsSynthesizing(true);
    setTimeout(() => setIsSynthesizing(false), 300);
  };

  const handleTriggerSynthesis = () => {
    setIsSynthesizing(true);
    setTimeout(() => setIsSynthesizing(false), 350);
  };

  const fullSynthesizedBullet = `${activePreset.xyzAccomplished} ${activePreset.xyzMeasured} ${activePreset.xyzByDoing}`;

  const handleCopyBullet = () => {
    navigator.clipboard.writeText(fullSynthesizedBullet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const cloudSyncTrustLabel =
    language === "en"
      ? "Private Cloud Sync (Multi-Device)"
      : language === "pt"
      ? "Cloud Sync Privado (Multi-dispositivo)"
      : language === "fr"
      ? "Cloud Sync Privé (Multi-appareils)"
      : language === "de"
      ? "Privater Cloud Sync (Multi-Device)"
      : language === "ja"
      ? "プライベートCloud Sync（複数端末）"
      : "Cloud Sync Privado (Multi-dispositivo)";

  return (
    <section className="relative overflow-hidden pt-4 sm:pt-10 pb-6 text-center lg:text-left">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-[9px] py-[3px] rounded-full bg-panel border border-border text-[12px] font-mono text-text-secondary">
            <span className="w-2 h-2 rounded-full bg-accent" />
            <span>{t.landing.badge}</span>
          </div>

          <h1 className="font-heading text-[28px] sm:text-[36px] lg:text-[42px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2]">
            {t.landing.heroTitlePrefix}{" "}
            <span className="text-accent">{t.landing.heroTitleHighlight}</span>{" "}
            {t.landing.heroTitleSuffix}
          </h1>

          <p className="text-[14px] sm:text-[16px] text-text-secondary leading-[1.5] max-w-xl mx-auto lg:mx-0">
            {t.landing.heroDescription}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-2">
            <button
              onClick={onOpenQuickLog || onEnterQuarters}
              className="w-full sm:w-auto px-6 py-3 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] flex items-center justify-center gap-2.5 transition-colors group"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t.landing.ctaPrimary}</span>
              <span className="text-[12px] font-mono bg-accent-text/20 text-accent-text px-1.5 py-0.5 rounded-[4px] font-medium">
                {t.landing.stat3Value}
              </span>
            </button>

            <button
              onClick={onOpenAuth}
              className="w-full sm:w-auto px-5 py-3 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4 text-accent" />
              <span>{t.nav.signIn}</span>
            </button>

            <button
              onClick={onOpenDocs}
              className="w-full sm:w-auto px-4 py-3 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors flex items-center justify-center gap-2"
              title="Documentación Oficial y Guía de Usuario (/docs)"
            >
              <BookOpen className="w-4 h-4 text-accent" />
              <span>{t.landing.ctaDocs}</span>
            </button>
          </div>

          <div className="pt-1">
            <button
              onClick={onOpenQuickLog || onEnterQuarters}
              className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-[6px] bg-panel border border-border hover:border-border-strong text-[12px] font-mono text-text-secondary hover:text-text-primary transition-colors group"
              title="Presiona este botón o usa el atajo ⌘K / Ctrl+K en tu teclado"
            >
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
              </span>
              <span>Presiona</span>
              <kbd className="px-1.5 py-0.5 rounded-[4px] bg-elevated border border-border text-[12px] text-accent font-medium">
                ⌘K
              </kbd>
              <span>en esta página para probar captura rápida</span>
              <ChevronRight className="w-3.5 h-3.5 text-accent group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-2 text-[12px] text-text-secondary font-mono">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-accent" />
              <span>{cloudSyncTrustLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-accent" />
              <span>Aislamiento Seguro por Cuenta</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Database className="w-4 h-4 text-accent" />
              <span>Respaldo Automático 24/7 & Export JSON</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-panel border border-border rounded-[9px] p-4 sm:p-5 shadow-md space-y-4 font-sans relative overflow-hidden text-left">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-accent" />
                <span className="text-[12px] font-mono font-medium uppercase tracking-[0.08em] text-text-secondary">
                  {t.landing.tryLiveBadge}
                </span>
              </div>
              <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full font-medium">
                {t.landing.tryLiveBadge}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-mono text-text-secondary flex items-center justify-between">
                <span>{t.landing.tryLiveSubtitle}</span>
                <span className="text-accent text-[12px]">{t.common.status}: Pro</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {demoPresets.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-2.5 py-2 rounded-[6px] text-left transition-colors border ${
                      selectedPresetId === preset.id
                        ? "bg-accent-subtle border-border-strong text-accent"
                        : "bg-canvas border-border text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
                    }`}
                  >
                    <div className="text-[12px] font-mono font-medium">
                      {preset.category}
                    </div>
                    <div className="truncate text-[13px] font-semibold text-text-primary">{preset.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="relative">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={t.landing.rawDraftPlaceholder}
                  className="w-full bg-elevated border border-border rounded-[6px] px-3.5 py-2.5 text-[13px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong font-mono pr-28"
                />
                <button
                  onClick={handleTriggerSynthesis}
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[4px] transition-colors flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isSynthesizing
                      ? t.landing.synthesizing
                      : t.landing.synthesizeBtn.split(" ")[0]}
                  </span>
                </button>
              </div>
            </div>

            <div
              className={`p-4 rounded-[9px] border border-border transition-colors space-y-3 bg-elevated ${
                isSynthesizing ? "opacity-75" : ""
              }`}
            >
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-mono text-[12px] font-medium text-accent flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-accent" />
                  {t.landing.formatGoogleXyz}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-mono bg-border text-text-primary px-[9px] py-[3px] rounded-full font-medium">
                    Score: {activePreset.score}/100
                  </span>
                  <button
                    onClick={handleCopyBullet}
                    className="flex items-center gap-1 text-[12px] font-mono text-text-primary hover:bg-accent-subtle px-2 py-0.5 bg-transparent border border-border-strong rounded-[4px] transition-colors"
                    title={t.common.copy}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-accent" />
                        <span className="text-accent">{t.common.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{t.common.copy}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <p className="text-[14px] text-text-primary font-sans leading-[1.5]">
                "{fullSynthesizedBullet}"
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[12px] font-mono">
                <div className="p-2 rounded-[6px] bg-canvas border border-border">
                  <span className="text-accent font-medium block">
                    {t.landing.metricAccomplished}:
                  </span>
                  <span className="text-text-secondary line-clamp-1">{activePreset.xyzAccomplished}</span>
                </div>
                <div className="p-2 rounded-[6px] bg-canvas border border-border">
                  <span className="text-accent font-medium block">
                    {t.landing.metricMeasured}:
                  </span>
                  <span className="text-text-secondary line-clamp-1">{activePreset.xyzMeasured}</span>
                </div>
                <div className="p-2 rounded-[6px] bg-canvas border border-border">
                  <span className="text-accent font-medium block">
                    {t.landing.metricByDoing}:
                  </span>
                  <span className="text-text-secondary line-clamp-1">{activePreset.xyzByDoing}</span>
                </div>
              </div>

              <div className="p-2.5 bg-canvas border border-border rounded-[6px] flex items-center justify-between text-[12px] text-text-primary font-mono">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                  <span>{t.common.metrics}:</span>
                </div>
                <span className="font-medium text-accent">{activePreset.metricBadge}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[12px] pt-1">
              <span className="font-mono text-text-secondary">
                ⚡ Transforma notas sucias en bullets de CV en 1 clic
              </span>
              <button
                onClick={onOpenQuickLog || onEnterQuarters}
                className="text-[13px] text-accent hover:text-accent-hover font-semibold flex items-center gap-1"
              >
                <span>{ls.userBanner.openCapture}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
