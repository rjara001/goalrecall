import React, { useState, useMemo } from "react";
import { 
  Sparkles, 
  FileText, 
  Briefcase, 
  Copy, 
  Check, 
  Download, 
  Printer, 
  ExternalLink, 
  ChevronRight, 
  Building, 
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck
} from "lucide-react";
import { LogEntry, STARStory, XYZBullet } from "../types";
import { 
  generateXYZBullets, 
  generateSTARStories, 
  generateCaseStudyMarkdown 
} from "../utils/synthesis";
import { useI18n } from "../i18n";
import { MODALS_LOCALES } from "../i18n/modalsLocales";
import { isLogIncludedInCv } from "../utils/bulletToLogMapper";

interface SynthesisHubProps {
  logs: LogEntry[];
  userName: string;
}

export const SynthesisHub: React.FC<SynthesisHubProps> = ({ logs, userName }) => {
  const { t, language } = useI18n();
  const sl = MODALS_LOCALES[language]?.synthesisHub || MODALS_LOCALES.en.synthesisHub;
  const [activeMode, setActiveMode] = useState<"xyz" | "star" | "casestudy">("xyz");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [cvOnlyFilter, setCvOnlyFilter] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const clients = useMemo(() => Array.from(new Set(logs.map((l) => l.client))).filter(Boolean), [logs]);
  const cvIncludedCount = useMemo(() => logs.filter(isLogIncludedInCv).length, [logs]);

  // Filter logs for synthesis
  const targetLogs = useMemo(() => {
    const scope =
      cvOnlyFilter && cvIncludedCount > 0 ? logs.filter(isLogIncludedInCv) : logs;
    if (selectedClient === "all") return scope;
    return scope.filter((l) => l.client === selectedClient);
  }, [logs, selectedClient, cvOnlyFilter, cvIncludedCount]);

  // Generated Items
  const xyzBullets: XYZBullet[] = useMemo(() => generateXYZBullets(targetLogs), [targetLogs]);
  const starStories: STARStory[] = useMemo(() => generateSTARStories(targetLogs), [targetLogs]);
  const caseStudyMd = useMemo(
    () => generateCaseStudyMarkdown(selectedClient === "all" ? "Core Engineering Portfolio" : selectedClient, targetLogs, userName),
    [selectedClient, targetLogs, userName]
  );

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([caseStudyMd], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `case-study-${selectedClient.toLowerCase().replace(/\s+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Workspace Header */}
      <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
              {t.synthesis.title}
            </span>
          </div>
          <h2 className="font-heading text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-text-primary">
            {t.synthesis.title}
          </h2>
          <p className="text-[14px] text-text-secondary max-w-2xl mt-1 leading-[1.5]">
            {t.synthesis.subtitle}
          </p>
        </div>

        {/* CV Scope, Client Selector & Print Action */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {cvIncludedCount > 0 && cvIncludedCount < logs.length && (
            <div className="inline-flex items-center p-0.5 rounded-[9px] bg-canvas border border-border text-[12px] font-semibold">
              <button
                type="button"
                onClick={() => setCvOnlyFilter(true)}
                className={`px-2.5 py-1.5 rounded-[6px] transition-colors ${
                  cvOnlyFilter ? "bg-accent-subtle text-accent" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Solo en CV ({cvIncludedCount})
              </button>
              <button
                type="button"
                onClick={() => setCvOnlyFilter(false)}
                className={`px-2.5 py-1.5 rounded-[6px] transition-colors ${
                  !cvOnlyFilter ? "bg-accent-subtle text-accent" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Todos ({logs.length})
              </button>
            </div>
          )}

          <select
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-border-strong font-medium"
          >
            <option value="all">{t.common.all} ({targetLogs.length})</option>
            {clients.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            title={t.common.download}
            className="px-3 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] transition-colors flex items-center gap-1.5 text-[13px] font-semibold"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">PDF</span>
          </button>
        </div>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex items-center p-1 bg-panel border border-border rounded-[9px] gap-1">
        <button
          onClick={() => setActiveMode("xyz")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-[6px] text-[13px] font-semibold transition-all ${
            activeMode === "xyz"
              ? "bg-accent-subtle text-accent shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>{sl.googleXyzTab}</span>
          <span className="text-[12px] font-mono px-1.5 py-0.5 rounded-full bg-elevated border border-border text-text-secondary">
            {xyzBullets.length}
          </span>
        </button>

        <button
          onClick={() => setActiveMode("star")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-[6px] text-[13px] font-semibold transition-all ${
            activeMode === "star"
              ? "bg-accent-subtle text-accent shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{sl.starTab}</span>
          <span className="text-[12px] font-mono px-1.5 py-0.5 rounded-full bg-elevated border border-border text-text-secondary">
            {starStories.length}
          </span>
        </button>

        <button
          onClick={() => setActiveMode("casestudy")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-[6px] text-[13px] font-semibold transition-all ${
            activeMode === "casestudy"
              ? "bg-accent-subtle text-accent shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{sl.caseStudyTab}</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="print-area">
        
        {/* MODE 1: GOOGLE XYZ BULLETS */}
        {activeMode === "xyz" && (
          <div className="space-y-4">
            <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm flex items-center justify-between gap-4">
              <div>
                <p className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                  {sl.googleXyzLead}
                </p>
                <p className="text-[14px] text-text-secondary mt-0.5">
                  {sl.googleXyzDesc}
                </p>
              </div>
              <button
                onClick={() =>
                  handleCopy(
                    xyzBullets.map((b) => `• ${b.bullet}`).join("\n"),
                    "all-xyz"
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong transition-colors shrink-0"
              >
                {copiedId === "all-xyz" ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === "all-xyz" ? sl.copied : sl.copyAll}</span>
              </button>
            </div>

            {xyzBullets.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-strong rounded-[9px] bg-panel space-y-2">
                <Briefcase className="w-8 h-8 text-accent mx-auto opacity-80" />
                <h4 className="font-heading text-[18px] font-semibold text-text-primary">
                  Sin logros para sintetizar en Google XYZ
                </h4>
                <p className="text-[14px] text-text-secondary max-w-md mx-auto">
                  {sl.emptyXyz}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {xyzBullets.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-panel hover:bg-elevated border border-border rounded-[9px] shadow-sm transition-all flex items-start justify-between gap-3 group"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[12px] text-text-secondary font-mono">
                        <span>{item.client}</span>
                        <span>·</span>
                        <span>{item.project}</span>
                        <span>·</span>
                        <span>{item.date}</span>
                      </div>
                      <p className="text-[14px] text-text-primary font-medium leading-[1.5]">
                        • {item.bullet}
                      </p>
                      <div className="flex items-center gap-2 text-[12px] text-text-secondary font-mono">
                        <span className="font-medium text-accent">{sl.keyMetric}</span>
                        <span>{item.impact}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleCopy(item.bullet, item.id)}
                      className="p-2 text-text-secondary hover:text-text-primary bg-elevated hover:bg-accent-subtle border border-border rounded-[6px] transition-colors shrink-0"
                      title="Copiar este bullet"
                    >
                      {copiedId === item.id ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODE 2: STAR BEHAVIORAL INTERVIEW SHEETS */}
        {activeMode === "star" && (
          <div className="space-y-4">
            <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm">
              <p className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                {sl.starLead}
              </p>
              <p className="text-[14px] text-text-secondary mt-0.5">
                {sl.starDesc}
              </p>
            </div>

            {starStories.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-strong rounded-[9px] bg-panel space-y-2">
                <Layers className="w-8 h-8 text-accent mx-auto opacity-80" />
                <h4 className="font-heading text-[18px] font-semibold text-text-primary">
                  Sin fichas STAR disponibles
                </h4>
                <p className="text-[14px] text-text-secondary max-w-md mx-auto">
                  {sl.emptyStar}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {starStories.map((story) => (
                  <div
                    key={story.id}
                    className="p-5 bg-panel border border-border rounded-[9px] shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <div className="flex items-center gap-2 text-[12px] text-text-secondary font-mono mb-1">
                          <span className="text-text-primary font-medium">{story.client}</span>
                          <span>·</span>
                          <span>{story.project}</span>
                          <span>·</span>
                          <span className="text-accent">{story.category}</span>
                        </div>
                        <h3 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                          {story.title}
                        </h3>
                      </div>

                      <button
                        onClick={() =>
                          handleCopy(
                            `# HISTORIA STAR: ${story.title}\n\n` +
                            `**SITUACIÓN:** ${story.situation}\n\n` +
                            `**TAREA:** ${story.task}\n\n` +
                            `**ACCIÓN:** ${story.action}\n\n` +
                            `**RESULTADO:** ${story.result}`,
                            story.id
                          )
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong transition-colors shrink-0"
                      >
                        {copiedId === story.id ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === story.id ? sl.copied : sl.copyStarCard}</span>
                      </button>
                    </div>

                    {/* 4 Pillars Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[14px]">
                      <div className="p-3 bg-elevated border border-border rounded-[6px]">
                        <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary font-medium block mb-1">
                          {sl.starLabels.s}
                        </span>
                        <p className="text-text-primary leading-[1.5]">{story.situation}</p>
                      </div>

                      <div className="p-3 bg-elevated border border-border rounded-[6px]">
                        <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary font-medium block mb-1">
                          {sl.starLabels.t}
                        </span>
                        <p className="text-text-primary leading-[1.5]">{story.task}</p>
                      </div>

                      <div className="p-3 bg-elevated border border-border rounded-[6px]">
                        <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary font-medium block mb-1">
                          {sl.starLabels.a}
                        </span>
                        <p className="text-text-primary leading-[1.5]">{story.action}</p>
                      </div>

                      <div className="p-3 bg-elevated border border-border-strong rounded-[6px]">
                        <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-accent font-medium block mb-1">
                          {sl.starLabels.r}
                        </span>
                        <p className="text-text-primary font-mono text-[13px] font-medium leading-[1.5]">
                          {story.result}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODE 3: PORTFOLIO CASE STUDY (MARKDOWN) */}
        {activeMode === "casestudy" && (
          <div className="space-y-4">
            <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                  {sl.caseStudyDesc}
                </p>
                <p className="text-[14px] text-text-secondary mt-0.5">
                  Listo para pegar en repositorios de GitHub, Notion o tu sitio web de portafolio personal.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleCopy(caseStudyMd, "md-all")}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong transition-colors"
                >
                  {copiedId === "md-all" ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === "md-all" ? sl.copied : t.common.copy}</span>
                </button>

                <button
                  onClick={handleDownloadMarkdown}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold rounded-[6px] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar .md</span>
                </button>
              </div>
            </div>

            {/* Markdown Preview Box */}
            <div className="p-5 bg-elevated border border-border rounded-[9px] font-mono text-[13px] text-text-primary overflow-x-auto whitespace-pre-wrap leading-[1.5] max-h-[550px] overflow-y-auto">
              {caseStudyMd}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
