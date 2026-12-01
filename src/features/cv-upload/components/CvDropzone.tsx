import React, { useRef } from "react";
import { AlertCircle, FileText, FileUp, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import { MAX_CV_TEXT_CHARS } from "../constants";
import { CvSamplePdfCard } from "./CvSamplePdfCard";
import { CvQuotaBanner } from "./CvQuotaBanner";

interface CvDropzoneProps {
  activeTab: "file" | "text";
  onTabChange: (tab: "file" | "text") => void;
  isDragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  pastedCvText: string;
  onPastedTextChange: (text: string) => void;
  onFileSelect: (file: File) => void;
  onPasteText: (text: string) => void;
  onLoadSamplePdf: () => void;
  onLoadSampleText: () => void;
  isLoadingSamplePdf: boolean;
  quotaExhausted: boolean;
  aiUsageCount: number;
  errorMessage: string | null;
  canFallbackLocally?: boolean;
  onRunLocalExtractor: () => void;
  onShowProModal: () => void;
}

export const CvDropzone: React.FC<CvDropzoneProps> = ({
  activeTab, onTabChange, isDragging, onDraggingChange, pastedCvText, onPastedTextChange,
  onFileSelect, onPasteText, onLoadSamplePdf, onLoadSampleText, isLoadingSamplePdf,
  quotaExhausted, aiUsageCount, errorMessage, canFallbackLocally = false, onRunLocalExtractor, onShowProModal,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    onDraggingChange(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  const tabClass = (tab: "file" | "text") =>
    `flex items-center gap-2 px-5 py-3 text-[13px] font-semibold border-b-2 transition-colors cursor-pointer ${
      activeTab === tab
        ? "border-accent text-accent bg-accent-subtle"
        : "border-transparent text-text-secondary hover:text-text-primary"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex border-b border-border">
        <button type="button" onClick={() => onTabChange("file")} className={tabClass("file")}>
          <FileUp className="w-4 h-4" /> Subir Archivo (PDF, DOCX, TXT)
        </button>
        <button type="button" onClick={() => onTabChange("text")} className={tabClass("text")}>
          <FileText className="w-4 h-4" /> Pegar Texto del CV
        </button>
      </div>

      <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
        <div className="text-[13px] text-text-secondary space-y-1">
          <p className="font-semibold text-text-primary">Garantía de Fidelidad de Datos:</p>
          <p>
            Nuestro motor extrae exclusivamente los datos reales de tu documento. Lo que falte quedará catalogado como{" "}
            <strong className="text-text-primary">Pendiente de rellenar</strong> en tu auditoría para que lo completes a tu ritmo.
          </p>
        </div>
      </div>

      {activeTab === "file" ? (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); onDraggingChange(true); }}
            onDragLeave={() => onDraggingChange(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-[12px] p-8 sm:p-12 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-accent bg-accent-subtle"
                : "border-border-strong hover:border-accent bg-panel hover:bg-accent-subtle/40"
            }`}
          >
            <input
              type="file" ref={fileInputRef} accept=".pdf,.docx,.doc,.txt,.md" className="hidden"
              onClick={(e) => { (e.target as HTMLInputElement).value = ""; }} onChange={handleFileChange}
            />
            <div className="w-16 h-16 rounded-[12px] bg-accent-subtle border border-border-strong flex items-center justify-center mx-auto mb-4 text-accent">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h4 className="font-heading text-[16px] font-semibold text-text-primary mb-1">
              Arrastra tu CV aquí o haz clic para seleccionarlo
            </h4>
            <p className="text-[13px] text-text-secondary max-w-md mx-auto mb-4">
              Soporta PDFs nativos, documentos Word (.docx) o texto plano (máx. 2 MB).
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-elevated border border-border font-mono text-[12px] text-text-secondary">
              <span>PDF</span><span>•</span><span>DOCX</span><span>•</span><span>TXT / Markdown</span><span>•</span>
              <span className="text-accent font-medium">Hasta 2 MB</span>
            </div>
          </div>
          <CvSamplePdfCard onLoadSamplePdf={onLoadSamplePdf} isLoadingSamplePdf={isLoadingSamplePdf} isProcessing={false} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-accent" /> Contenido textual de tu CV
            </label>
            <span className="font-mono text-[12px] text-text-muted">
              {pastedCvText.length} / {MAX_CV_TEXT_CHARS.toLocaleString()} caracteres máx.
            </span>
          </div>
          <textarea
            rows={8} value={pastedCvText} onChange={(e) => onPastedTextChange(e.target.value)}
            placeholder="Pega aquí el contenido completo de tu CV: experiencia, educación, habilidades, contacto..."
            className="w-full bg-elevated border border-border rounded-[9px] p-4 font-mono text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong transition-colors"
          />
          <div className="flex justify-end">
            <button
              type="button" onClick={() => onPasteText(pastedCvText)} disabled={!pastedCvText.trim()}
              className="px-5 py-2.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Extraer Información Verídica
            </button>
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] text-text-secondary">¿Quieres ver cómo funciona de inmediato sin subir un archivo?</div>
        <button
          type="button" onClick={onLoadSampleText}
          className="px-3.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[13px] font-semibold text-text-primary transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent" /> Probar con CV de Muestra (Senior Engineer)
        </button>
      </div>

      {quotaExhausted && <CvQuotaBanner aiUsageCount={aiUsageCount} onRunLocalExtractor={onRunLocalExtractor} onShowProModal={onShowProModal} />}
      {errorMessage && (
        <div className="p-3.5 rounded-[9px] bg-panel border border-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-text-primary">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          {canFallbackLocally && (
            <button
              type="button"
              onClick={onRunLocalExtractor}
              className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold shrink-0 transition-colors cursor-pointer"
            >
              Usar extractor local (sin IA)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
