import React, { useState } from "react";
import { Download, FileCode2, FileText, Globe, Loader2 } from "lucide-react";
import { CanonicalOfferCvSnapshot, OfferDraft } from "../../../types";
import { generateCvDocxBlob } from "../../cv-export/services/cvDocxExporter";
import { generateCvMarkdown } from "../../cv-export/services/cvMarkdownExporter";
import { generateCvPdfBlob } from "../../cv-export/services/cvPdfExporter";
import { buildExportFilenameFromDraft } from "../services/offerToCvExportBridge";

export interface OfferExportBarProps {
  snapshot: CanonicalOfferCvSnapshot;
  draft: OfferDraft;
  onChangeDraft: (updater: (prev: OfferDraft) => OfferDraft) => void;
  onExportToast?: (
    message: string,
    type?: "success" | "info" | "warning" | "error"
  ) => void;
  isEn?: boolean;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const OfferExportBar: React.FC<OfferExportBarProps> = ({
  snapshot,
  draft,
  onChangeDraft,
  onExportToast,
  isEn = false,
}) => {
  const [downloadingFormat, setDownloadingFormat] = useState<
    "pdf" | "docx" | "md" | null
  >(null);

  const handleDownload = async (format: "pdf" | "docx" | "md") => {
    setDownloadingFormat(format);
    try {
      const filename = buildExportFilenameFromDraft(snapshot.exportName, format);
      if (format === "pdf") {
        const blob = generateCvPdfBlob(snapshot.document);
        triggerBlobDownload(blob, filename);
      } else if (format === "docx") {
        const blob = await generateCvDocxBlob(snapshot.document);
        triggerBlobDownload(blob, filename);
      } else {
        const md = generateCvMarkdown(snapshot.document);
        const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
        triggerBlobDownload(blob, filename);
      }
      onExportToast?.(
        isEn ? `Downloaded ${filename}` : `Descargado ${filename}`,
        "success"
      );
    } catch (err) {
      console.error("Error exporting CV from snapshot:", err);
      onExportToast?.(
        isEn ? "Could not export CV." : "No se pudo exportar el CV.",
        "error"
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <section
      id="offer-flow-step-4"
      className="rounded-[12px] border border-border bg-surface p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-text-primary shrink-0">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-accent/15 text-accent text-[11px]">
            4
          </span>
          <span>{isEn ? "Ready to send" : "Salida lista para enviar"}</span>
        </div>

        <label className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="text-[12px] text-text-secondary shrink-0">
            {isEn ? "File name:" : "Archivo:"}
          </span>
          <input
            type="text"
            value={draft.exportName}
            onChange={(e) =>
              onChangeDraft((prev) => ({
                ...prev,
                exportName: e.target.value,
              }))
            }
            placeholder="CV_Nombre_Rol"
            className="w-full rounded-[7px] border border-border bg-elevated px-2.5 py-1.5 text-[13px] text-text-primary focus:outline-none focus:border-accent"
          />
        </label>

        <div className="inline-flex items-center gap-1.5 shrink-0">
          <Globe className="w-3.5 h-3.5 text-text-muted" />
          <div
            role="group"
            aria-label={isEn ? "Export language" : "Idioma de salida"}
            className="inline-flex rounded-[7px] bg-elevated border border-border p-0.5"
          >
            {(["ES", "EN"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    language: lang,
                  }))
                }
                className={`px-2.5 py-1 rounded-[5px] text-[12px] font-semibold cursor-pointer transition-colors ${
                  draft.language === lang
                    ? "bg-accent text-accent-text"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={downloadingFormat !== null}
          onClick={() => handleDownload("pdf")}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text text-[13px] font-semibold cursor-pointer shadow-sm"
        >
          {downloadingFormat === "pdf" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          <span>PDF</span>
        </button>

        <button
          type="button"
          disabled={downloadingFormat !== null}
          onClick={() => handleDownload("docx")}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-elevated hover:bg-surface border border-border disabled:opacity-50 text-text-primary text-[13px] font-medium cursor-pointer"
        >
          {downloadingFormat === "docx" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileText className="w-4 h-4" />
          )}
          <span>DOCX</span>
        </button>

        <button
          type="button"
          disabled={downloadingFormat !== null}
          onClick={() => handleDownload("md")}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-elevated hover:bg-surface border border-border disabled:opacity-50 text-text-primary text-[13px] font-medium cursor-pointer"
        >
          {downloadingFormat === "md" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileCode2 className="w-4 h-4" />
          )}
          <span>MD</span>
        </button>
      </div>
    </section>
  );
};
