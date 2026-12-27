import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  Eye,
  FileText,
  History,
  LogIn,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { UserProfile } from "../types";
import { LanguageSelector, useI18n } from "../i18n";
import { DOCS_LOCALES, DocChapterContent, DocChapterId, DocCtaAction, DocStageId } from "../i18n/docsLocales";
import { searchDocsContent } from "./docs/docsSearch";
import {
  buildDocsExportFilename,
  generateDocsMarkdownBlob,
  generateDocsPdfBlob,
  triggerDocsFileDownload,
} from "./docs/docsExporter";

interface DocumentationViewProps {
  onOpenQuickLog: () => void;
  onGoToTimeline: () => void;
  onGoToPublicDeck: () => void;
  onBackToLanding: () => void;
  onOpenAuth: () => void;
  onOpenCvUpload?: () => void;
  onOpenCvExport?: () => void;
  onGoToOffers?: () => void;
  onGoToQaBank?: () => void;
  user: UserProfile | null;
}

const CHAPTER_ICONS: Record<DocChapterId, React.ElementType> = {
  overview: Compass,
  "base-profile": Trophy,
  "ai-assistant": Sparkles,
  "career-portfolio": Award,
  "revisions-trash": History,
  "offers-match": Briefcase,
  "cv-export": FileText,
  "qa-bank": MessageSquareText,
  "privacy-backup-faq": ShieldCheck,
};

const STAGE_ORDER: DocStageId[] = ["start", "grow", "apply", "share"];

export const DocumentationView: React.FC<DocumentationViewProps> = ({
  onOpenQuickLog,
  onGoToTimeline,
  onGoToPublicDeck,
  onBackToLanding,
  onOpenAuth,
  onOpenCvUpload,
  onOpenCvExport,
  onGoToOffers,
  onGoToQaBank,
  user,
}) => {
  const { t, language } = useI18n();
  const dl = DOCS_LOCALES[language] || DOCS_LOCALES.en;

  const [activeChapterId, setActiveChapterId] = useState<DocChapterId>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [copiedExample, setCopiedExample] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDownloadMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        downloadMenuRef.current &&
        !downloadMenuRef.current.contains(event.target as Node)
      ) {
        setIsDownloadMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isDownloadMenuOpen]);

  const handleDownloadDocs = (format: "md" | "pdf") => {
    const filename = buildDocsExportFilename(language, format);
    const blob =
      format === "md"
        ? generateDocsMarkdownBlob(dl, language)
        : generateDocsPdfBlob(dl, language);
    triggerDocsFileDownload(blob, filename);
    setIsDownloadMenuOpen(false);
    setDownloadedNotice(dl.download.downloadedNotice(format === "md" ? "MD" : "PDF"));
    setTimeout(() => setDownloadedNotice(null), 3000);
  };

  const searchResults = useMemo(() => searchDocsContent(searchQuery, dl), [searchQuery, dl]);
  const isSearching = searchQuery.trim().length > 0;

  const activeChapter: DocChapterContent = useMemo(
    () => dl.chapters.find((c) => c.id === activeChapterId) || dl.chapters[0],
    [dl.chapters, activeChapterId]
  );

  const activeChapterIndex = dl.chapters.findIndex((c) => c.id === activeChapter.id);
  const prevChapter = activeChapterIndex > 0 ? dl.chapters[activeChapterIndex - 1] : null;
  const nextChapter =
    activeChapterIndex >= 0 && activeChapterIndex < dl.chapters.length - 1
      ? dl.chapters[activeChapterIndex + 1]
      : null;

  const chaptersByStage = useMemo(() => {
    return STAGE_ORDER.map((stage) => ({
      stage,
      label: dl.stageLabels[stage],
      items: dl.chapters.filter((ch) => ch.stage === stage),
    }));
  }, [dl.chapters, dl.stageLabels]);

  const handleCopyExample = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedExample(true);
    setTimeout(() => setCopiedExample(false), 2000);
  };

  const handleTriggerChapterCta = (action?: DocCtaAction) => {
    if (!action) return;
    if (action === "quick_log") {
      onOpenQuickLog();
      return;
    }
    if (action === "public_deck") {
      onGoToPublicDeck();
      return;
    }
    if (!user) {
      onOpenAuth();
      return;
    }
    if (action === "cv_upload") {
      onOpenCvUpload?.();
    } else if (action === "cv_export") {
      onOpenCvExport?.();
    } else if (action === "offers") {
      onGoToOffers?.();
    } else if (action === "qa_bank") {
      onGoToQaBank?.();
    } else {
      onGoToTimeline();
    }
  };

  const ActiveIcon = CHAPTER_ICONS[activeChapter.id] || BookOpen;

  return (
    <div className="min-h-screen bg-canvas text-text-primary py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1520px] mx-auto space-y-6">
        {/* Top Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToLanding}
              className="px-3 py-1.5 text-[13px] font-semibold text-text-primary bg-transparent border border-border-strong hover:bg-accent-subtle rounded-[6px] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.common.back}</span>
            </button>
            <span className="text-border-strong" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary whitespace-nowrap shrink-0">
              {dl.badge}
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <LanguageSelector />

            {/* Dynamic Documentation Download Menu (MD & PDF) */}
            <div className="relative shrink-0" ref={downloadMenuRef}>
              <button
                type="button"
                onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                aria-expanded={isDownloadMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>{dl.download.buttonLabel}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-text-secondary transition-transform ${
                    isDownloadMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isDownloadMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 rounded-[12px] bg-elevated border border-border shadow-lg z-30 p-1.5 space-y-1"
                >
                  <p className="px-2.5 py-1.5 font-mono text-[12px] font-medium text-text-secondary border-b border-border">
                    {dl.download.menuHeading}
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDownloadDocs("md")}
                    className="w-full text-left px-2.5 py-2 rounded-[6px] hover:bg-accent-subtle transition-colors flex items-start gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13px] font-semibold text-text-primary">
                        {dl.download.markdownLabel}
                      </p>
                      <p className="text-[12px] text-text-secondary leading-snug">
                        {dl.download.markdownDesc}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDownloadDocs("pdf")}
                    className="w-full text-left px-2.5 py-2 rounded-[6px] hover:bg-accent-subtle transition-colors flex items-start gap-2.5"
                  >
                    <Download className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13px] font-semibold text-text-primary">
                        {dl.download.pdfLabel}
                      </p>
                      <p className="text-[12px] text-text-secondary leading-snug">
                        {dl.download.pdfDesc}
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={onOpenQuickLog}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text transition-colors whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{dl.shortcutBtn}</span>
            </button>
            {user ? (
              <button
                onClick={onGoToTimeline}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.app.navLogbook}</span>
                <ArrowRight className="w-3.5 h-3.5 text-accent" />
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-accent" />
                <span>{dl.accessAccount}</span>
              </button>
            )}
          </div>
        </div>

        {/* Hero & Search Bar */}
        <section className="p-6 sm:p-8 rounded-[9px] bg-panel border border-border shadow-sm space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              {dl.heroGuideDirect}
            </p>
            <h1 className="font-heading text-[28px] sm:text-[36px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2] text-balance">
              {dl.heroTitlePrefix}
              <span className="text-accent">{dl.heroTitleHighlight}</span>
              {dl.heroTitleSuffix}
            </h1>
            <p className="text-[14px] sm:text-[16px] text-text-secondary leading-[1.5] max-w-2xl">
              {dl.heroDescription}
            </p>
            {downloadedNotice && (
              <p className="font-mono text-[12px] text-accent font-medium flex items-center gap-1.5 pt-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{downloadedNotice}</span>
              </p>
            )}
          </div>

          {/* Instant Search Input */}
          <div className="max-w-2xl space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={dl.searchPlaceholder}
                aria-label={dl.searchPlaceholder}
                className="w-full pl-10 pr-10 py-2.5 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              {isSearching && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={dl.clearSearchBtn}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[4px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {isSearching && (
              <div className="rounded-[9px] bg-elevated border border-border shadow-md p-3 space-y-2">
                <div className="flex items-center justify-between font-mono text-[12px] text-text-secondary px-1">
                  <span className="tabular-nums font-medium">
                    {dl.searchResultsLabel(searchResults.length)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-accent hover:text-accent-hover font-medium whitespace-nowrap shrink-0"
                  >
                    {dl.clearSearchBtn}
                  </button>
                </div>

                {searchResults.length === 0 ? (
                  <div className="py-4 px-2 text-center space-y-1">
                    <p className="text-[14px] font-semibold text-text-primary">{dl.searchEmptyTitle}</p>
                    <p className="text-[13px] text-text-secondary">{dl.searchEmptyDesc}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border max-h-72 overflow-y-auto">
                    {searchResults.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        onClick={() => {
                          setActiveChapterId(result.chapterId);
                          if (result.type === "faq" && typeof result.faqIndex === "number") {
                            setOpenFaqIndex(result.faqIndex);
                          }
                          setSearchQuery("");
                        }}
                        className="w-full text-left px-2.5 py-2.5 hover:bg-accent-subtle rounded-[6px] transition-colors space-y-1"
                      >
                        <div className="flex items-center gap-2 font-mono text-[12px] text-text-secondary tabular-nums">
                          <span className="text-accent font-medium">
                            {result.type === "faq" ? dl.searchFaqTag : dl.searchChapterTag}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{result.chapterNumber}</span>
                        </div>
                        <p className="text-[14px] font-semibold text-text-primary">{result.title}</p>
                        <p className="text-[13px] text-text-secondary line-clamp-2">{result.snippet}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Main Workspace: Sidebar Index + Chapter Body */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
          {/* Grouped Workflow Sidebar */}
          <aside className="min-w-0">
            <div className="lg:sticky lg:top-20 p-3 bg-panel border border-border rounded-[9px] shadow-sm space-y-4">
              <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary px-2 pt-1 font-medium">
                {dl.navTitle}
              </p>

              <div className="space-y-4">
                {chaptersByStage.map((group) => (
                  <div key={group.stage} className="space-y-1">
                    <p className="px-2 font-mono text-[12px] font-medium text-text-secondary">
                      {group.label}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((chapter) => {
                        const isActive = activeChapter.id === chapter.id;
                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => setActiveChapterId(chapter.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] rounded-[6px] text-left transition-colors ${
                              isActive
                                ? "bg-accent-subtle text-accent font-semibold"
                                : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60 font-medium"
                            }`}
                          >
                            <span
                              className={`font-mono text-[12px] tabular-nums shrink-0 ${
                                isActive ? "text-accent" : "text-text-secondary"
                              }`}
                            >
                              {chapter.number}
                            </span>
                            <span className="truncate">{chapter.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-border px-1">
                <button
                  type="button"
                  onClick={onGoToPublicDeck}
                  className="w-full flex items-center justify-between text-[13px] font-semibold text-accent hover:text-accent-hover px-2 py-2 rounded-[6px] hover:bg-accent-subtle transition-colors"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{dl.demoDeckBtn}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </aside>

          {/* Active Chapter Detail */}
          <div className="min-w-0 space-y-6">
            <article className="p-6 sm:p-8 bg-panel border border-border rounded-[9px] shadow-sm space-y-7">
              {/* Chapter Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-border">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-mono text-[12px] text-text-secondary tabular-nums">
                    <ActiveIcon className="w-4 h-4 text-accent shrink-0" />
                    <span>{dl.stageLabels[activeChapter.stage]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChapter.number}</span>
                  </div>
                  <h2 className="font-heading text-[22px] sm:text-[28px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2]">
                    {activeChapter.title}
                  </h2>
                  <p className="text-[14px] text-text-secondary font-medium">{activeChapter.subtitle}</p>
                </div>

                {activeChapter.ctaLabel && activeChapter.ctaAction && (
                  <button
                    type="button"
                    onClick={() => handleTriggerChapterCta(activeChapter.ctaAction)}
                    className="px-4 py-2 rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
                  >
                    <span>
                      {!user &&
                      activeChapter.ctaAction !== "quick_log" &&
                      activeChapter.ctaAction !== "public_deck"
                        ? dl.signInForToolLabel
                        : activeChapter.ctaLabel}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-accent" />
                  </button>
                )}
              </div>

              {/* Plain-Language Summary & Purpose */}
              <div className="space-y-4">
                <p className="text-[14px] sm:text-[16px] text-text-primary leading-[1.5]">
                  {activeChapter.summary}
                </p>

                <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-1.5">
                  <h3 className="font-mono text-[12px] font-medium text-text-secondary uppercase tracking-[0.08em]">
                    {activeChapter.whatItSolvesTitle}
                  </h3>
                  <p className="text-[14px] text-text-primary leading-[1.5]">
                    {activeChapter.whatItSolves}
                  </p>
                </div>
              </div>

              {/* Step-by-Step Workflow */}
              <div className="space-y-3">
                <h3 className="font-heading text-[18px] font-semibold text-text-primary">
                  {activeChapter.howToTitle}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeChapter.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-[9px] bg-canvas border border-border space-y-1.5"
                    >
                      <h4 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                        {step.title}
                      </h4>
                      <p className="text-[14px] text-text-secondary leading-[1.5]">{step.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chapter-Specific Interactive / Reference Panels */}
              {activeChapter.id === "overview" && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <h3 className="font-heading text-[18px] font-semibold text-text-primary">
                    {dl.overviewMap.title}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {dl.overviewMap.pillars.map((pillar, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-[9px] bg-canvas border border-border space-y-1.5"
                      >
                        <h4 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                          {pillar.title}
                        </h4>
                        <p className="text-[14px] text-text-primary leading-[1.5]">{pillar.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeChapter.id === "ai-assistant" && (
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2">
                      <h4 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                        {dl.aiExample.xyzTitle}
                      </h4>
                      <p className="font-mono text-[13px] text-text-primary leading-[1.5]">
                        {dl.aiExample.xyzFormula}
                      </p>
                    </div>
                    <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-2">
                      <h4 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                        {dl.aiExample.starTitle}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px]">
                        {dl.aiExample.starItems.map((item) => (
                          <div key={item.letter} className="text-text-primary">
                            <span className="font-mono font-medium text-accent">
                              {item.letter} · {item.label}:
                            </span>{" "}
                            <span className="text-text-secondary">{item.desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-[9px] bg-canvas border border-border space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-heading text-[16px] font-semibold text-text-primary">
                        {dl.aiExample.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleCopyExample(dl.aiExample.afterText)}
                        className="text-[13px] font-semibold text-accent hover:text-accent-hover flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {copiedExample ? (
                          <Check className="w-3.5 h-3.5 text-accent" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedExample ? dl.aiExample.copiedBtn : dl.aiExample.copyBtn}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
                      <div className="p-3 rounded-[6px] bg-elevated border border-border space-y-1">
                        <span className="font-mono text-[12px] font-medium text-text-secondary">
                          {dl.aiExample.beforeLabel}
                        </span>
                        <p className="text-text-secondary leading-[1.5]">{dl.aiExample.beforeText}</p>
                      </div>
                      <div className="p-3 rounded-[6px] bg-elevated border border-border-strong space-y-1">
                        <span className="font-mono text-[12px] font-medium text-accent">
                          {dl.aiExample.afterLabel}
                        </span>
                        <p className="text-text-primary leading-[1.5]">{dl.aiExample.afterText}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeChapter.id === "offers-match" && (
                <div className="space-y-5 pt-4 border-t border-border">
                  <div>
                    <h3 className="font-heading text-[18px] font-semibold text-text-primary">
                      {dl.offersMatrix.title}
                    </h3>
                    <p className="text-[14px] text-text-secondary mt-0.5">{dl.offersMatrix.subtitle}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {dl.offersMatrix.metrics.map((metric, idx) => {
                      const badgeClass =
                        idx === 0
                          ? "bg-success-bg text-success-fg"
                          : idx === 1
                            ? "bg-warning-bg text-warning-fg"
                            : "bg-danger-bg text-danger-fg";
                      return (
                        <div
                          key={idx}
                          className="p-3.5 rounded-[9px] bg-canvas border border-border space-y-2"
                        >
                          <span
                            className={`inline-block rounded-full px-[9px] py-[3px] font-mono font-medium text-[12px] tracking-[0.04em] leading-none ${badgeClass}`}
                          >
                            {metric.label}
                          </span>
                          <p className="text-[13px] text-text-secondary leading-[1.5]">
                            {metric.meaning}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-mono text-[12px] font-medium text-text-secondary uppercase tracking-[0.08em]">
                      {dl.offersMatrix.statusesTitle}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {dl.offersMatrix.statuses.map((st, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-[9px] bg-canvas border border-border space-y-1"
                        >
                          <p className="font-heading text-[15px] font-semibold text-text-primary">{st.name}</p>
                          <p className="text-[13px] text-text-secondary leading-snug">{st.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-[9px] bg-canvas border border-border text-[13px] text-text-primary leading-[1.5]">
                    {dl.offersMatrix.freePlanNote}
                  </div>
                </div>
              )}

              {activeChapter.id === "privacy-backup-faq" && (
                <div className="space-y-4 pt-4 border-t border-border">
                  <div>
                    <h3 className="font-heading text-[18px] font-semibold text-text-primary">{dl.faq.title}</h3>
                    <p className="text-[14px] text-text-secondary mt-0.5">{dl.faq.subtitle}</p>
                  </div>

                  <div className="space-y-2.5">
                    {dl.faq.items.map((item, idx) => {
                      const isOpen = openFaqIndex === idx;
                      return (
                        <div
                          key={idx}
                          className="border border-border rounded-[9px] bg-canvas overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                            className="w-full flex items-center justify-between gap-3 p-4 text-left text-[14px] font-semibold text-text-primary hover:text-accent transition-colors"
                          >
                            <span>{item.q}</span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-accent shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-text-secondary shrink-0" />
                            )}
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-4 pt-2 text-[14px] text-text-secondary leading-[1.5] border-t border-border">
                              {item.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Key Rules */}
              <div className="space-y-2 pt-4 border-t border-border">
                <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                  {activeChapter.keyRulesTitle}
                </h3>
                <ul className="space-y-1.5 text-[14px] text-text-primary">
                  {activeChapter.keyRules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-accent font-mono shrink-0" aria-hidden="true">
                        ·
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Previous / Next Chapter Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                {prevChapter ? (
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(prevChapter.id)}
                    className="flex items-center gap-2 px-3 py-2 rounded-[6px] bg-transparent border border-border-strong text-[13px] font-semibold text-text-primary hover:bg-accent-subtle transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span className="font-mono tabular-nums text-text-secondary">{prevChapter.number}</span>
                    <span className="truncate max-w-[180px] sm:max-w-xs">{prevChapter.title}</span>
                  </button>
                ) : (
                  <span />
                )}

                {nextChapter && (
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(nextChapter.id)}
                    className="flex items-center gap-2 px-3 py-2 rounded-[6px] bg-transparent border border-border-strong text-[13px] font-semibold text-text-primary hover:bg-accent-subtle transition-colors ml-auto"
                  >
                    <span className="font-mono tabular-nums text-accent">{nextChapter.number}</span>
                    <span className="truncate max-w-[180px] sm:max-w-xs">{nextChapter.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-accent shrink-0" />
                  </button>
                )}
              </div>
            </article>

            {/* Quick Action Footer */}
            <div className="p-5 bg-panel border border-border rounded-[9px] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="font-heading text-[16px] font-semibold text-text-primary">{dl.footerReady.title}</h4>
                <p className="text-[13px] text-text-secondary mt-0.5">{dl.footerReady.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold rounded-[6px] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{dl.footerReady.btn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
