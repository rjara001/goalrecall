import React, { useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  BrainCircuit,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Database,
  Eye,
  FileText,
  FolderGit2,
  History,
  Layers,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Target as TargetIcon,
  Terminal,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";
import { UserProfile } from "../types";
import { LanguageSelector, useI18n } from "../i18n";
import { FEATURES_LOCALES } from "../i18n/featuresLocales";
import { FeatureCategoryId } from "../i18n/features/types";

interface FeaturesViewProps {
  onBackToLanding: () => void;
  onGoToQuarters: () => void;
  onOpenQuickLog: () => void;
  onOpenAuth: () => void;
  onGoToDocs?: () => void;
  user: UserProfile | null;
  embeddedInWorkspace?: boolean;
}

const FEATURE_ICONS: Record<string, React.ElementType> = {
  "f-capture": Clock,
  "f-hierarchy": Layers,
  "f-career-goals": Award,
  "f-revisions": History,
  "f-xyz": Sparkles,
  "f-star": BrainCircuit,
  "f-cv-extractor": FileText,
  "f-export": FolderGit2,
  "f-offers-match": Briefcase,
  "f-qa-bank": MessageSquareText,
  "f-public-deck": Eye,
  "f-first-mate": TargetIcon,
  "f-cloud-sync": UserCheck,
  "f-backup-json": ShieldCheck,
};

const TAG_BADGE_STYLES: Record<string, string> = {
  capture: "bg-border text-text-primary border-border-strong",
  ai: "bg-accent-subtle text-accent border-border-strong",
  cv: "bg-border text-text-primary border-border-strong",
  offers: "bg-accent-subtle text-accent border-border-strong",
  public: "bg-border text-text-primary border-border-strong",
  cloud: "bg-border text-text-primary border-border-strong",
};

export const FeaturesView: React.FC<FeaturesViewProps> = ({
  onBackToLanding,
  onGoToQuarters,
  onOpenQuickLog,
  onOpenAuth,
  onGoToDocs,
  user,
  embeddedInWorkspace = false,
}) => {
  const { t, language } = useI18n();
  const fl = FEATURES_LOCALES[language] || FEATURES_LOCALES.en;

  const [selectedCategory, setSelectedCategory] = useState<FeatureCategoryId>("all");
  const [activeSimulatorTab, setActiveSimulatorTab] = useState<
    "xyz" | "star" | "cv" | "match" | "cloud"
  >("xyz");

  const [simX, setSimX] = useState("34% p99 latency reduction during traffic peaks");
  const [simY, setSimY] = useState("Prometheus telemetry & Datadog response-time SLIs");
  const [simZ, setSimZ] = useState(
    "redesigning the distributed cache layer with Redis Cluster and secondary indexes"
  );
  const [copiedXyz, setCopiedXyz] = useState(false);

  const [sampleCvText, setSampleCvText] = useState(
    `WORK EXPERIENCE\n\nAcme Cloud Labs / Apex Global (Oct 2025 - Present)\nSenior Full Stack Developer\n- Led the ranking engine migration to Next.js 15 and Node.js, reducing First Contentful Paint by 42%.\n- Implemented microservice queues with RabbitMQ to process 15,000 daily submissions.\n\nNovaStream Analytics (2023 - 2025)\nData Platform Engineer\n- Optimized Spark and BigQuery pipelines, cutting compute costs by $18,000 USD/month.`
  );
  const [isCvExtracted, setIsCvExtracted] = useState(true);

  const [activeStarStep, setActiveStarStep] = useState<"S" | "T" | "A" | "R">("R");
  const [copiedQa, setCopiedQa] = useState(false);

  const copySimulatedXyz = () => {
    const fullText = `${fl.simulators.xyzPrefix} ${simX}, ${fl.simulators.xyzMeasuredBy} ${simY}, ${fl.simulators.xyzByDoing} ${simZ}.`;
    navigator.clipboard.writeText(fullText);
    setCopiedXyz(true);
    setTimeout(() => setCopiedXyz(false), 2500);
  };

  const copySimulatedQa = () => {
    navigator.clipboard.writeText(fl.simulators.matchQaAnswer);
    setCopiedQa(true);
    setTimeout(() => setCopiedQa(false), 2000);
  };

  const categories = fl.categories.map((cat) => ({
    ...cat,
    count:
      cat.id === "all"
        ? fl.features.length
        : fl.features.filter((f) => f.category === cat.id).length,
  }));

  const features = fl.features.map((feat) => ({
    ...feat,
    icon: FEATURE_ICONS[feat.id] || Zap,
    badgeStyle:
      TAG_BADGE_STYLES[feat.category] ||
      "bg-border text-text-primary border-border-strong",
  }));

  const filteredFeatures = features.filter((feat) => {
    if (selectedCategory === "all") return true;
    return feat.category === selectedCategory;
  });

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col selection:bg-accent-subtle selection:text-accent">
      {/* Top Banner Navigation Bar (standalone only) */}
      {!embeddedInWorkspace && (
        <div className="sticky top-0 z-30 isolate bg-panel border-b border-border px-4 sm:px-8 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={user ? onGoToQuarters : onBackToLanding}
              className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle transition-colors text-[13px] font-semibold whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-accent" />
              <span>{user ? fl.backToLogbook : t.app.backToHome}</span>
            </button>
            <span className="text-border-strong hidden sm:inline">|</span>
            <div className="flex items-center gap-2">
              <span className="font-heading font-semibold text-[16px] tracking-tight text-text-primary flex items-center gap-1.5 whitespace-nowrap">
                <Compass className="w-4 h-4 text-accent" />
                <span>GOAL RECALL</span>
              </span>
              <span className="text-[12px] font-mono font-medium bg-border text-text-primary px-[9px] py-[3px] rounded-full whitespace-nowrap">
                {user ? t.nav.featuresGuide : t.features.badge}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <LanguageSelector />
            <button
              onClick={onOpenQuickLog}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span className="hidden sm:inline">{t.nav.newLog}</span>
            </button>

            {user ? (
              <button
                onClick={onGoToQuarters}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t.nav.logbook}</span>
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.auth.loginTitle}</span>
              </button>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative pt-12 pb-14 px-4 sm:px-8 border-b border-border bg-panel">
        <div className="max-w-5xl mx-auto relative z-10 text-center space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center gap-2 px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border text-accent font-mono text-[12px] font-medium">
              <Award className="w-3.5 h-3.5 text-accent" />
              <span>{user ? t.nav.featuresGuide : t.features.badge}</span>
            </div>
            {user && (
              <div className="inline-flex items-center gap-1.5 px-[9px] py-[3px] rounded-full bg-canvas border border-border text-text-secondary font-mono text-[12px]">
                <span>
                  {fl.activeSessionLabel}: <strong className="text-text-primary">{user.name}</strong>
                </span>
              </div>
            )}
          </div>

          <h1 className="font-heading text-[28px] sm:text-[36px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2] max-w-4xl mx-auto">
            {t.features.title}{" "}
            <span className="text-accent">GoalRecall</span>
          </h1>

          <p className="text-[14px] sm:text-[16px] text-text-secondary max-w-2xl mx-auto leading-[1.5]">
            {user ? fl.heroSubtitleAuth : t.features.subtitle}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 max-w-4xl mx-auto">
            <span className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[9px] bg-canvas border border-border text-text-primary text-[13px] font-medium shadow-sm">
              <Check className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>{fl.highlights.noLockIn}</span>
            </span>
            <span className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[9px] bg-canvas border border-border text-text-primary text-[13px] font-medium shadow-sm">
              <Check className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>{fl.highlights.googleXyz}</span>
            </span>
            <span className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[9px] bg-canvas border border-border text-text-primary text-[13px] font-medium shadow-sm">
              <Check className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>{fl.highlights.honestOffers}</span>
            </span>
            <span className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[9px] bg-canvas border border-border text-text-primary text-[13px] font-medium shadow-sm">
              <Check className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>{fl.highlights.qaBank}</span>
            </span>
          </div>
        </div>
      </section>

      {/* INTERACTIVE PLAYGROUND (MICRO-SIMULATORS) */}
      <section className="py-12 px-4 sm:px-8 border-b border-border bg-canvas">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-text-secondary font-mono text-[12px] font-medium uppercase tracking-[0.08em] mb-1">
                <Terminal className="w-4 h-4 text-accent" />
                <span>{fl.simulators.kicker}</span>
              </div>
              <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
                {fl.simulators.heading}
              </h2>
            </div>

            {/* Simulator Switcher */}
            <div className="flex items-center p-1 bg-panel border border-border rounded-[9px] overflow-x-auto shrink-0 gap-1">
              <button
                onClick={() => setActiveSimulatorTab("xyz")}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeSimulatorTab === "xyz"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{fl.simulators.tabXyz}</span>
              </button>

              <button
                onClick={() => setActiveSimulatorTab("star")}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeSimulatorTab === "star"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>{fl.simulators.tabStar}</span>
              </button>

              <button
                onClick={() => setActiveSimulatorTab("cv")}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeSimulatorTab === "cv"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{fl.simulators.tabCv}</span>
              </button>

              <button
                onClick={() => setActiveSimulatorTab("match")}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeSimulatorTab === "match"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>{fl.simulators.tabMatch}</span>
              </button>

              <button
                onClick={() => setActiveSimulatorTab("cloud")}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeSimulatorTab === "cloud"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>{fl.simulators.tabCloud}</span>
              </button>
            </div>
          </div>

          {/* SIMULATOR TAB 1: GOOGLE XYZ */}
          {activeSimulatorTab === "xyz" && (
            <div className="p-6 rounded-[9px] bg-panel border border-border shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-border text-text-primary text-[12px] font-mono font-medium">
                      XYZ
                    </span>
                    <span>{fl.simulators.xyzLabel}</span>
                  </h3>
                  <p className="text-[14px] text-text-secondary mt-1">{fl.simulators.xyzDesc}</p>
                </div>
                <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full self-start sm:self-auto whitespace-nowrap">
                  {fl.simulators.xyzTag}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-mono text-[12px] font-medium text-text-secondary flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-[4px] bg-border text-text-primary flex items-center justify-center text-[12px] font-mono">
                      X
                    </span>
                    <span>{fl.simulators.xyzXLabel}</span>
                  </label>
                  <textarea
                    rows={3}
                    value={simX}
                    onChange={(e) => setSimX(e.target.value)}
                    className="w-full bg-elevated border border-border rounded-[6px] p-3 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[12px] font-medium text-text-secondary flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-[4px] bg-border text-text-primary flex items-center justify-center text-[12px] font-mono">
                      Y
                    </span>
                    <span>{fl.simulators.xyzYLabel}</span>
                  </label>
                  <textarea
                    rows={3}
                    value={simY}
                    onChange={(e) => setSimY(e.target.value)}
                    className="w-full bg-elevated border border-border rounded-[6px] p-3 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[12px] font-medium text-text-secondary flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-[4px] bg-border text-text-primary flex items-center justify-center text-[12px] font-mono">
                      Z
                    </span>
                    <span>{fl.simulators.xyzZLabel}</span>
                  </label>
                  <textarea
                    rows={3}
                    value={simZ}
                    onChange={(e) => setSimZ(e.target.value)}
                    className="w-full bg-elevated border border-border rounded-[6px] p-3 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>
              </div>

              {/* Output Card */}
              <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                    <span>{fl.simulators.xyzOutputTitle}</span>
                  </span>
                  <button
                    onClick={copySimulatedXyz}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedXyz ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-accent" />
                        <span className="text-accent">{fl.simulators.copiedBtn}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{fl.simulators.copyBtn}</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[14px] text-text-primary leading-[1.5] px-3 py-2.5 rounded-[6px] bg-elevated border border-border">
                  {fl.simulators.xyzPrefix}{" "}
                  <strong className="text-accent font-semibold">{simX}</strong>,{" "}
                  {fl.simulators.xyzMeasuredBy}{" "}
                  <strong className="text-text-primary font-semibold underline decoration-border-strong">{simY}</strong>,{" "}
                  {fl.simulators.xyzByDoing}{" "}
                  <strong className="text-text-primary font-semibold">{simZ}</strong>.
                </p>
              </div>
            </div>
          )}

          {/* SIMULATOR TAB 2: STAR STORY */}
          {activeSimulatorTab === "star" && (
            <div className="p-6 rounded-[9px] bg-panel border border-border shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-border text-text-primary text-[12px] font-mono font-medium">
                      STAR
                    </span>
                    <span>{fl.simulators.starLabel}</span>
                  </h3>
                  <p className="text-[14px] text-text-secondary mt-1">{fl.simulators.starDesc}</p>
                </div>
                <div className="flex gap-1">
                  {(["S", "T", "A", "R"] as const).map((step) => (
                    <button
                      key={step}
                      onClick={() => setActiveStarStep(step)}
                      className={`w-7 h-7 rounded-[6px] font-semibold text-[12px] font-mono transition-colors ${
                        activeStarStep === step
                          ? "bg-accent text-accent-text"
                          : "bg-canvas border border-border text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      {step}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {[
                  {
                    key: "S" as const,
                    title: fl.simulators.starS,
                    desc: fl.simulators.starSDesc,
                  },
                  {
                    key: "T" as const,
                    title: fl.simulators.starT,
                    desc: fl.simulators.starTDesc,
                  },
                  {
                    key: "A" as const,
                    title: fl.simulators.starA,
                    desc: fl.simulators.starADesc,
                  },
                  {
                    key: "R" as const,
                    title: fl.simulators.starR,
                    desc: fl.simulators.starRDesc,
                  },
                ].map((step) => (
                  <button
                    type="button"
                    key={step.key}
                    onClick={() => setActiveStarStep(step.key)}
                    className={`p-4 rounded-[9px] border text-left transition-colors ${
                      activeStarStep === step.key
                        ? "bg-accent-subtle border-border-strong"
                        : "bg-canvas border-border hover:border-border-strong"
                    }`}
                  >
                    <div className="font-semibold mb-1.5 flex items-center justify-between text-text-primary">
                      <span className="text-[14px]">{step.title}</span>
                      <span className="font-mono text-[12px] px-2 py-0.5 rounded-full bg-border text-text-primary">
                        {step.key}
                      </span>
                    </div>
                    <p className="text-text-secondary text-[13px] leading-[1.5]">{step.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* SIMULATOR TAB 3: CV PARSER */}
          {activeSimulatorTab === "cv" && (
            <div className="p-6 rounded-[9px] bg-panel border border-border shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary flex items-center gap-2">
                    <FileText className="w-5 h-5 text-accent" />
                    <span>{fl.simulators.cvLabel}</span>
                  </h3>
                  <p className="text-[14px] text-text-secondary mt-1">{fl.simulators.cvDesc}</p>
                </div>
                <button
                  onClick={() => setIsCvExtracted(!isCvExtracted)}
                  className="px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  {isCvExtracted ? fl.simulators.cvReprocessBtn : fl.simulators.cvExtractBtn}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary block">
                    {fl.simulators.cvInputLabel}
                  </label>
                  <textarea
                    rows={8}
                    value={sampleCvText}
                    onChange={(e) => setSampleCvText(e.target.value)}
                    className="w-full font-mono text-[12px] bg-elevated border border-border rounded-[6px] p-3 text-text-primary focus:outline-none focus:border-border-strong leading-[1.5]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[12px] font-medium text-text-secondary flex items-center justify-between gap-2">
                    <span className="uppercase tracking-[0.08em]">{fl.simulators.cvOutputLabel}</span>
                    <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full tabular-nums whitespace-nowrap">
                      {fl.simulators.cvExtractedSummary}
                    </span>
                  </div>

                  <div
                    className={`space-y-3 p-3 bg-canvas rounded-[9px] border border-border h-[190px] overflow-y-auto transition-opacity ${
                      isCvExtracted ? "opacity-100" : "opacity-55"
                    }`}
                  >
                    <div className="p-3 rounded-[6px] bg-elevated border border-border space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-[15px] font-semibold text-text-primary">
                          Acme Cloud Labs / Apex Global
                        </span>
                        <span className="text-[12px] text-text-secondary font-mono tabular-nums">
                          2025 - Present
                        </span>
                      </div>
                      <p className="text-accent font-mono text-[12px]">Senior Full Stack Developer</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[12px] font-mono bg-border px-[9px] py-[3px] rounded-full text-text-primary">
                          Next.js 15
                        </span>
                        <span className="text-[12px] font-mono bg-border px-[9px] py-[3px] rounded-full text-text-primary">
                          Node.js
                        </span>
                        <span className="text-[12px] font-mono bg-border px-[9px] py-[3px] rounded-full text-text-primary">
                          RabbitMQ
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-[6px] bg-elevated border border-border space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-[15px] font-semibold text-text-primary">
                          NovaStream Analytics
                        </span>
                        <span className="text-[12px] text-text-secondary font-mono tabular-nums">
                          2023 - 2025
                        </span>
                      </div>
                      <p className="text-accent font-mono text-[12px]">Data Platform Engineer</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[12px] font-mono bg-border px-[9px] py-[3px] rounded-full text-text-primary">
                          Spark
                        </span>
                        <span className="text-[12px] font-mono bg-border px-[9px] py-[3px] rounded-full text-text-primary">
                          BigQuery
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SIMULATOR TAB 4: HONEST MATCH & GLOBAL Q&A */}
          {activeSimulatorTab === "match" && (
            <div className="p-6 rounded-[9px] bg-panel border border-border shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-accent" />
                    <span>{fl.simulators.matchLabel}</span>
                  </h3>
                  <p className="text-[14px] text-text-secondary mt-1">{fl.simulators.matchDesc}</p>
                </div>
                <span className="font-mono text-[12px] font-medium text-text-primary bg-border px-[9px] py-[3px] rounded-full self-start sm:self-auto">
                  {fl.simulators.matchSummary}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2.5">
                  <span className="inline-block rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-success-bg text-success-fg">
                    {fl.simulators.matchInHistoryTitle}
                  </span>
                  <ul className="space-y-1.5 text-text-primary text-[13px]">
                    {fl.simulators.matchInHistoryItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2.5">
                  <span className="inline-block rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-warning-bg text-warning-fg">
                    {fl.simulators.matchAdjacentTitle}
                  </span>
                  <ul className="space-y-1.5 text-text-primary text-[13px]">
                    {fl.simulators.matchAdjacentItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <ChevronRight className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2.5">
                  <span className="inline-block rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] bg-danger-bg text-danger-fg">
                    {fl.simulators.matchMissingTitle}
                  </span>
                  <ul className="space-y-1.5 text-text-primary text-[13px]">
                    {fl.simulators.matchMissingItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <ChevronRight className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary flex items-center gap-1.5">
                    <MessageSquareText className="w-4 h-4 text-accent shrink-0" />
                    <span>{fl.simulators.matchQaPreviewTitle}</span>
                  </span>
                  <button
                    onClick={copySimulatedQa}
                    className="flex items-center gap-1 px-3 py-1 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedQa ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-accent" />
                        <span className="text-accent">{fl.simulators.copiedBtn}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{fl.simulators.copyBtn}</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-text-primary text-[14px] font-semibold">{fl.simulators.matchQaQuestion}</p>
                <p className="text-text-secondary text-[14px] leading-[1.5] bg-elevated border border-border rounded-[6px] px-3 py-2">
                  {fl.simulators.matchQaAnswer}
                </p>
              </div>
            </div>
          )}

          {/* SIMULATOR TAB 5: CLOUD SYNC & JSON */}
          {activeSimulatorTab === "cloud" && (
            <div className="p-6 rounded-[9px] bg-panel border border-border shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary flex items-center gap-2">
                    <Database className="w-5 h-5 text-accent" />
                    <span>{fl.simulators.cloudLabel}</span>
                  </h3>
                  <p className="text-[14px] text-text-secondary mt-1">{fl.simulators.cloudDesc}</p>
                </div>
                <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full self-start sm:self-auto whitespace-nowrap">
                  {fl.simulators.cloudStatus}
                </span>
              </div>

              <div className="bg-elevated p-4 rounded-[9px] border border-border font-mono text-[12px] text-text-primary overflow-x-auto space-y-1 leading-[1.5]">
                <p className="text-accent">{"{"}</p>
                <p className="pl-4">
                  <span className="text-text-secondary">"version"</span>:{" "}
                  <span className="text-accent">"captains_log_v1"</span>,
                </p>
                <p className="pl-4">
                  <span className="text-text-secondary">"exportedAt"</span>:{" "}
                  <span className="text-accent">"2026-11-26T10:30:00.000Z"</span>,
                </p>
                <p className="pl-4">
                  <span className="text-text-secondary">"experiences"</span>: [{"{"}{" "}
                  <span className="text-text-primary">"company"</span>:{" "}
                  <span className="text-accent">"Acme Cloud Labs"</span>,{" "}
                  <span className="text-text-primary">"role"</span>:{" "}
                  <span className="text-accent">"Senior Developer"</span> {"}"}],
                </p>
                <p className="pl-4">
                  <span className="text-text-secondary">"logs"</span>: [{"{"}{" "}
                  <span className="text-text-primary">"id"</span>:{" "}
                  <span className="text-accent">"log-101"</span>,{" "}
                  <span className="text-text-primary">"isPublic"</span>:{" "}
                  <span className="text-text-secondary">false</span> {"}"}],
                </p>
                <p className="pl-4">
                  <span className="text-text-secondary">"offers"</span>: [ ... ],{" "}
                  <span className="text-text-secondary">"qaBank"</span>: [ ... ],{" "}
                  <span className="text-text-secondary">"careerGoals"</span>: [ ... ]
                </p>
                <p className="text-accent">{"}"}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* FILTER TABS */}
      <section className="py-10 px-4 sm:px-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 className="font-heading text-[22px] font-semibold text-text-primary flex items-center gap-2 tracking-[-0.01em] leading-[1.2]">
              <Layers className="w-5 h-5 text-accent" />
              <span>{t.features.allFeatures}</span>
            </h2>
            <p className="text-[14px] text-text-secondary mt-0.5">{fl.catalogSubtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 text-[13px] font-semibold">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-[6px] transition-colors shrink-0 flex items-center gap-1.5 whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary hover:bg-panel"
                }`}
              >
                <span>{cat.label}</span>
                <span className="text-[12px] px-1.5 py-0.5 rounded-full bg-border text-text-primary font-mono tabular-nums">
                  {cat.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* FEATURES GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-8">
          {filteredFeatures.map((feat) => {
            const IconComponent = feat.icon;
            return (
              <div
                key={feat.id}
                className="p-6 rounded-[9px] bg-panel border border-border shadow-sm hover:border-border-strong transition-colors flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-[9px] bg-canvas border border-border flex items-center justify-center text-accent shrink-0">
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[12px] font-mono font-medium px-[9px] py-[3px] rounded-full border whitespace-nowrap ${feat.badgeStyle}`}
                    >
                      {feat.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                      {feat.title}
                    </h3>
                    <p className="text-[13px] text-text-secondary font-medium mt-1">{feat.short}</p>
                  </div>

                  <p className="text-[14px] text-text-primary leading-[1.5]">{feat.description}</p>

                  <div className="pt-3 border-t border-border space-y-1.5">
                    <span className="font-mono font-medium text-text-secondary block text-[12px] uppercase tracking-[0.08em]">
                      {fl.techHighlightsLabel}
                    </span>
                    {feat.techHighlights.map((tech, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-[13px] text-text-secondary">
                        <ChevronRight className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                        <span>{tech}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-border flex items-center font-mono text-[12px] font-medium text-text-secondary">
                  <span className="flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>{feat.metric}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* COMPARISON MATRIX */}
      <section className="py-16 px-4 sm:px-8 border-t border-border bg-panel">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="font-mono text-[12px] font-medium text-text-secondary uppercase tracking-[0.08em]">
              {fl.comparison.kicker}
            </span>
            <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.01em] leading-[1.2]">
              {t.landing.comparisonTitle}
            </h2>
            <p className="text-[14px] text-text-secondary max-w-xl mx-auto">
              {t.landing.comparisonSubtitle}
            </p>
          </div>

          <div className="rounded-[9px] border border-border overflow-hidden bg-elevated shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-panel border-b border-border text-text-primary">
                    <th className="p-4 font-mono text-[12px] uppercase tracking-[0.08em] font-medium">
                      {t.landing.tableFeature}
                    </th>
                    <th className="p-4 font-mono text-[12px] uppercase tracking-[0.08em] font-semibold text-accent bg-accent-subtle border-x border-border">
                      {t.landing.tableGoalRecall}
                    </th>
                    <th className="p-4 font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary">
                      {fl.comparison.notionCol}
                    </th>
                    <th className="p-4 font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary">
                      {t.landing.tableDocs}
                    </th>
                    <th className="p-4 font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary">
                      {t.landing.tableLinkedIn}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-text-primary">
                  {fl.comparison.rows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-4 font-semibold text-text-primary">{row.feature}</td>
                      <td className="p-4 font-semibold text-accent bg-accent-subtle/50 border-x border-border">
                        {row.goalRecall}
                      </td>
                      <td className="p-4 text-text-secondary">{row.notion}</td>
                      <td className="p-4 text-text-secondary">{row.docs}</td>
                      <td className="p-4 text-text-secondary">{row.linkedin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CALL TO ACTION */}
      <section className="py-16 px-4 sm:px-8 border-t border-border bg-canvas">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="w-12 h-12 rounded-[12px] bg-panel border border-border flex items-center justify-center text-accent mx-auto shadow-sm">
            <Compass className="w-6 h-6" />
          </div>

          <h2 className="font-heading text-[28px] sm:text-[36px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2]">
            {fl.footer.readyTitle}
          </h2>

          <p className="text-[14px] sm:text-[16px] text-text-secondary max-w-xl mx-auto leading-[1.5]">
            {fl.footer.readySubtitle}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onOpenQuickLog}
              className="flex items-center gap-2 px-6 py-3 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>{user ? t.nav.newLog : fl.footer.startNow}</span>
            </button>

            {onGoToDocs && (
              <button
                onClick={onGoToDocs}
                className="flex items-center gap-2 px-6 py-3 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-accent" />
                <span>{fl.footer.docsBtn}</span>
              </button>
            )}

            {user ? (
              <button
                onClick={onGoToQuarters}
                className="flex items-center gap-2 px-6 py-3 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>{t.nav.logbook}</span>
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 px-6 py-3 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>{fl.footer.authCta}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-6 px-4 sm:px-8 border-t border-border text-center text-text-secondary font-mono text-[12px]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            © {new Date().getFullYear()} GoalRecall — {t.landing.badge}.
          </p>
          <div className="flex items-center gap-4">
            <button onClick={onBackToLanding} className="hover:text-text-primary transition-colors">
              {t.app.navHome}
            </button>
            <button
              onClick={() => setSelectedCategory("all")}
              className="hover:text-text-primary transition-colors"
            >
              {t.app.navFeatures}
            </button>
            {onGoToDocs && (
              <button onClick={onGoToDocs} className="hover:text-text-primary transition-colors">
                /docs
              </button>
            )}
            <button onClick={onOpenQuickLog} className="hover:text-text-primary transition-colors">
              {t.nav.newLog}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
