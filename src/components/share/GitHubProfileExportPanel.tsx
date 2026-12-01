import React, { useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Github,
  ShieldCheck,
} from "lucide-react";
import {
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
} from "../../types";
import {
  buildLiveSvgBadgeUrl,
  DEFAULT_GITHUB_EXPORT_OPTIONS,
  generateEmbedWidgetSnippet,
  generateGitHubProfileMarkdown,
  GitHubProfileExportOptions,
  resolvePublicHandle,
  selectTopPublicLogs,
} from "../../utils/githubProfileGenerator";

interface GitHubProfileExportPanelProps {
  user: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}

export const GitHubProfileExportPanel: React.FC<
  GitHubProfileExportPanelProps
> = ({ user, logs, products, certifications }) => {
  const [options, setOptions] = useState<GitHubProfileExportOptions>(
    DEFAULT_GITHUB_EXPORT_OPTIONS
  );
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://goalrecall.com";
  const handle = resolvePublicHandle(user);

  const publicLogs = useMemo(() => logs.filter((l) => l.isPublic === true), [logs]);
  const publicProducts = useMemo(
    () => products.filter((p) => p.isPublic !== false),
    [products]
  );
  const publicCertifications = useMemo(
    () => certifications.filter((c) => c.isPublic !== false),
    [certifications]
  );

  const markdown = useMemo(
    () =>
      generateGitHubProfileMarkdown({
        user,
        logs: publicLogs,
        products: publicProducts,
        certifications: publicCertifications,
        baseUrl: origin,
        options,
      }),
    [user, publicLogs, publicProducts, publicCertifications, origin, options]
  );

  const embedSnippet = useMemo(
    () => generateEmbedWidgetSnippet(origin, handle, user.name),
    [origin, handle, user.name]
  );

  const liveSvgUrl = useMemo(
    () => buildLiveSvgBadgeUrl(origin, handle, "card"),
    [origin, handle]
  );

  const topLogSample = useMemo(
    () => selectTopPublicLogs(publicLogs, 1)[0],
    [publicLogs]
  );

  const handleCopyMarkdown = () => {
    navigator.clipboard.writeText(markdown);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2400);
  };

  const handleDownloadReadme = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "README.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyEmbed = () => {
    navigator.clipboard.writeText(embedSnippet);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2400);
  };

  return (
    <div className="space-y-5 text-[14px]">
      <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-text-primary font-heading text-[16px] leading-[1.3] font-semibold">
            <Github className="w-4 h-4 text-accent" />
            <span>Generador de Perfil GitHub / GitLab (README.md)</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[12px] font-mono text-accent bg-accent-subtle border border-border-strong px-[9px] py-[3px] rounded-full whitespace-nowrap">
            <ShieldCheck className="w-3 h-3 text-accent" />
            <span>Solo contenido público</span>
          </span>
        </div>

        <p className="text-[13px] text-text-secondary leading-[1.5]">
          Pega este bloque en tu repositorio especial{" "}
          <span className="font-mono text-text-primary">
            github.com/{handle}/{handle}/README.md
          </span>{" "}
          para exhibir tus top victorias Google XYZ, certificaciones verificadas y enlace a First Mate AI.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[13px]">
          <label className="flex items-center gap-2 text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={options.includeTopLogs}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  includeTopLogs: e.target.checked,
                }))
              }
              className="rounded-[4px] border-border-strong bg-elevated accent-[#E85D2A]"
            />
            <span>Top {options.maxTopLogs} logros XYZ ({publicLogs.length})</span>
          </label>

          <label className="flex items-center gap-2 text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={options.includeCertifications}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  includeCertifications: e.target.checked,
                }))
              }
              className="rounded-[4px] border-border-strong bg-elevated accent-[#E85D2A]"
            />
            <span>Certificaciones ({publicCertifications.length})</span>
          </label>

          <label className="flex items-center gap-2 text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={options.includeProducts}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  includeProducts: e.target.checked,
                }))
              }
              className="rounded-[4px] border-border-strong bg-elevated accent-[#E85D2A]"
            />
            <span>Productos & Showcase ({publicProducts.length})</span>
          </label>

          <label className="flex items-center gap-2 text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={options.includeFirstMateCta}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  includeFirstMateCta: e.target.checked,
                }))
              }
              className="rounded-[4px] border-border-strong bg-elevated accent-[#E85D2A]"
            />
            <span>Enlace a First Mate AI</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <span className="text-[12px] font-mono text-text-secondary font-medium">Formato de badges:</span>
          <button
            type="button"
            onClick={() =>
              setOptions((prev) => ({ ...prev, badgeStyle: "shields" }))
            }
            className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono border whitespace-nowrap transition-colors ${
              options.badgeStyle === "shields"
                ? "bg-accent-subtle border-border-strong text-accent font-medium"
                : "bg-elevated border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            Shields.io Estático
          </button>
          <button
            type="button"
            onClick={() =>
              setOptions((prev) => ({ ...prev, badgeStyle: "live_svg" }))
            }
            className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono border whitespace-nowrap transition-colors ${
              options.badgeStyle === "live_svg"
                ? "bg-accent-subtle border-border-strong text-accent font-medium"
                : "bg-elevated border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            Tarjeta SVG Dinámica
          </button>
        </div>
      </div>

      {/* Badge Summary Preview */}
      <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm space-y-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-mono uppercase tracking-[0.06em] text-text-secondary">Vista previa de tarjeta de vitrina</span>
          <span className="font-mono tabular-nums text-accent truncate max-w-[260px]">
            /u/{handle}
          </span>
        </div>
        <div className="p-3 rounded-[6px] bg-elevated border border-border space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary truncate">
              {user.name || "Profesional Técnico"}
            </span>
            <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border-strong text-accent whitespace-nowrap">
              VERIFIED DECK
            </span>
          </div>
          <p className="text-[12px] font-mono tabular-nums text-text-secondary">
            {publicLogs.length} logros públicos · {publicCertifications.length} certificaciones ·{" "}
            {publicProducts.length} productos
          </p>
          {topLogSample?.impact && (
            <p className="text-[12px] font-mono text-text-primary truncate">
              {topLogSample.impact}
            </p>
          )}
        </div>
        {options.badgeStyle === "live_svg" && (
          <p className="text-[12px] font-mono text-text-secondary break-all">
            Vista SVG URL: {liveSvgUrl} (usa Shields.io Estático para compatibilidad directa)
          </p>
        )}
      </div>

      {/* Markdown Output */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary">Código Markdown para README.md</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadReadme}
              className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-accent" />
              <span>Descargar README.md</span>
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="px-3.5 py-1.5 bg-accent hover:bg-accent-hover text-accent-text rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors shadow-sm"
            >
              {copiedMarkdown ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Markdown</span>
                </>
              )}
            </button>
          </div>
        </div>

        <pre className="p-3.5 rounded-[9px] bg-elevated border border-border text-[12px] font-mono text-text-primary overflow-x-auto max-h-56 whitespace-pre-wrap leading-[1.5]">
          {markdown}
        </pre>
      </div>

      {/* Embeddable Widget Snippet */}
      <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
            <Code2 className="w-4 h-4 text-accent" />
            <span>Widget Embebible para Portafolio / Notion</span>
          </div>
          <button
            type="button"
            onClick={handleCopyEmbed}
            className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            {copiedEmbed ? (
              <>
                <Check className="w-3.5 h-3.5 text-accent" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-accent" />
                <span>Copiar HTML Embed</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-2.5 rounded-[6px] bg-elevated border border-border text-[12px] font-mono text-text-secondary overflow-x-auto whitespace-pre-wrap break-all">
          {embedSnippet}
        </pre>
      </div>
    </div>
  );
};
