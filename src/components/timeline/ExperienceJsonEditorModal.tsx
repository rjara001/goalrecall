import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  Download,
  History,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Wand2,
  X,
} from "lucide-react";
import { LogEntry, WorkExperience } from "../../types";
import {
  buildExperienceExportFilename,
  buildExperienceExportJson,
  ParsedExperienceJson,
  parseExperienceJson,
  reconcileImportedExperienceJson,
} from "../../utils/experienceJson";
import { formatFirestoreUiError } from "../../utils/firestore/errors";
import { formatHistoryButtonLabel } from "../../utils/revisions/snapshot";

interface ExperienceJsonEditorModalProps {
  isOpen: boolean;
  experience: WorkExperience | null;
  allLogs: LogEntry[];
  language: string;
  onClose: () => void;
  onSave: (experienceId: string, parsed: ParsedExperienceJson) => Promise<void> | void;
  onOpenHistory?: (experience: WorkExperience) => void;
}

export const ExperienceJsonEditorModal: React.FC<ExperienceJsonEditorModalProps> = ({
  isOpen,
  experience,
  allLogs,
  language,
  onClose,
  onSave,
  onOpenHistory,
}) => {
  const isEn = language === "en";
  const [previousSnapshotJson, setPreviousSnapshotJson] = useState("");
  const [draftJson, setDraftJson] = useState("");
  const [hasDownloadedBackup, setHasDownloadedBackup] = useState(false);
  const [showPreSaveBackupPrompt, setShowPreSaveBackupPrompt] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preSavePromptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || !experience) return;
    const initialSnapshot = buildExperienceExportJson(experience, allLogs);
    setPreviousSnapshotJson(initialSnapshot);
    setDraftJson(initialSnapshot);
    setHasDownloadedBackup(false);
    setShowPreSaveBackupPrompt(false);
    setIsSaving(false);
    setSaveError(null);
  }, [isOpen, experience?.id]);

  useEffect(() => {
    if (!showPreSaveBackupPrompt) return;
    window.requestAnimationFrame(() => {
      preSavePromptRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }, [showPreSaveBackupPrompt]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) {
        if (showPreSaveBackupPrompt) {
          setShowPreSaveBackupPrompt(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSaving, showPreSaveBackupPrompt, onClose]);

  const validation = useMemo(() => {
    if (!isOpen || !experience) {
      return {
        valid: false as const,
        error: "",
      };
    }
    const parsed = parseExperienceJson(draftJson);
    if (!parsed.success) {
      return {
        valid: false as const,
        error: parsed.error,
      };
    }
    const reconciled = reconcileImportedExperienceJson(
      experience,
      allLogs,
      parsed.data
    );
    return {
      valid: true as const,
      parsed: parsed.data,
      reconciled,
    };
  }, [isOpen, experience, allLogs, draftJson]);

  if (!isOpen || !experience) return null;

  const isDirty = draftJson.trim() !== previousSnapshotJson.trim();

  const triggerPreviousVersionDownload = () => {
    const content = previousSnapshotJson || buildExperienceExportJson(experience, allLogs);
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = buildExperienceExportFilename(experience, "respaldo-anterior");
    a.click();
    URL.revokeObjectURL(url);
    setHasDownloadedBackup(true);
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(draftJson);
      setDraftJson(JSON.stringify(parsed, null, 2));
      setSaveError(null);
    } catch {
      // Keep current draft so inline validation error stays visible
    }
  };

  const handleResetToOriginal = () => {
    setDraftJson(previousSnapshotJson);
    setShowPreSaveBackupPrompt(false);
    setSaveError(null);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${draftJson.slice(0, start)}  ${draftJson.slice(end)}`;
      setDraftJson(next);
      setShowPreSaveBackupPrompt(false);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  const commitSave = async (withBackupDownload: boolean) => {
    if (!validation.valid || isSaving) return;

    if (withBackupDownload) {
      triggerPreviousVersionDownload();
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave(experience.id, validation.parsed);
      onClose();
    } catch (err) {
      setSaveError(
        formatFirestoreUiError(
          err,
          isEn
            ? "Could not save experience changes."
            : "No se pudieron guardar los cambios de la experiencia."
        )
      );
      setShowPreSaveBackupPrompt(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestSave = () => {
    if (!validation.valid || isSaving) return;
    if (!validation.reconciled.hasChanges) {
      onClose();
      return;
    }
    if (!hasDownloadedBackup) {
      setShowPreSaveBackupPrompt(true);
      return;
    }
    void commitSave(false);
  };

  const diffSummaryParts: string[] = [];
  if (validation.valid) {
    const {
      experienceChanged,
      logsToCreate,
      contentEditedLogs,
      metadataOnlyLogs,
      logsToDelete,
      unchangedCount,
    } = validation.reconciled;
    if (experienceChanged) {
      diffSummaryParts.push(isEn ? "experience fields updated" : "campos de experiencia");
    }
    if (logsToCreate.length > 0) {
      diffSummaryParts.push(
        isEn
          ? `${logsToCreate.length} new achievement(s)`
          : `${logsToCreate.length} logro(s) nuevo(s)`
      );
    }
    if (contentEditedLogs.length > 0) {
      diffSummaryParts.push(
        isEn
          ? `${contentEditedLogs.length} text edit(s) (updates timestamp)`
          : `${contentEditedLogs.length} texto editado (actualiza fecha)`
      );
    }
    if (metadataOnlyLogs.length > 0) {
      diffSummaryParts.push(
        isEn
          ? `${metadataOnlyLogs.length} order/visibility change(s) (keeps timestamp)`
          : `${metadataOnlyLogs.length} orden/visibilidad (mantiene fecha)`
      );
    }
    if (logsToDelete.length > 0) {
      diffSummaryParts.push(
        isEn
          ? `${logsToDelete.length} achievement(s) removed`
          : `${logsToDelete.length} logro(s) a eliminar`
      );
    }
    if (diffSummaryParts.length === 0 && unchangedCount >= 0) {
      diffSummaryParts.push(
        isEn ? "no pending changes" : "sin cambios pendientes"
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B1810]/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exp-json-editor-title"
    >
      <div className="w-full max-w-5xl xl:max-w-6xl bg-elevated border border-border rounded-[12px] shadow-lg flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3
              id="exp-json-editor-title"
              className="text-[18px] leading-[1.2] font-heading font-semibold text-text-primary flex items-center gap-2 truncate"
            >
              <Braces className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate">
                {isEn
                  ? `Edit JSON · ${experience.company}`
                  : `Editar JSON · ${experience.company}`}
              </span>
            </h3>
            <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">
              {isEn
                ? "Replaces this experience's achievement set with the JSON below (IDs, userId and audit timestamps are protected; omitted achievements will be removed)."
                : "Reemplaza el conjunto de logros de esta experiencia con este JSON (IDs, usuario y fechas de auditoría están protegidos; los logros omitidos se eliminarán)."}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label={isEn ? "Close" : "Cerrar"}
            className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-panel transition-colors shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Editor Toolbar */}
        <div className="px-5 py-2.5 border-b border-border bg-panel flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!validation.valid || isSaving}
              onClick={handleFormatJson}
              className="px-2.5 py-1.5 bg-transparent hover:bg-accent-subtle disabled:opacity-40 text-text-primary text-xs font-semibold rounded-[6px] border border-border-strong flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-accent" />
              <span>{isEn ? "Format JSON" : "Formatear"}</span>
            </button>
            <button
              type="button"
              disabled={!isDirty || isSaving}
              onClick={handleResetToOriginal}
              className="px-2.5 py-1.5 bg-transparent hover:bg-accent-subtle disabled:opacity-40 text-text-primary text-xs font-semibold rounded-[6px] border border-border-strong flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-text-secondary" />
              <span>{isEn ? "Restore Original" : "Restaurar original"}</span>
            </button>
            {onOpenHistory && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onOpenHistory(experience)}
                className="px-2.5 py-1.5 bg-transparent hover:bg-accent-subtle disabled:opacity-40 text-text-primary text-xs font-mono font-medium tabular-nums rounded-[6px] border border-border-strong flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title={
                  isEn
                    ? "View revision history for this experience"
                    : "Ver historial de revisiones de esta experiencia"
                }
              >
                <History className="w-3.5 h-3.5 text-accent" />
                <span>
                  {formatHistoryButtonLabel(
                    experience.updatesCount,
                    isEn ? "en" : "es"
                  )}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={triggerPreviousVersionDownload}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[6px] border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              hasDownloadedBackup
                ? "bg-accent-subtle border-border-strong text-accent hover:bg-panel"
                : "bg-transparent border-border-strong text-text-primary hover:bg-accent-subtle"
            }`}
          >
            {hasDownloadedBackup ? (
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
            ) : (
              <Download className="w-3.5 h-3.5 text-accent" />
            )}
            <span>
              {hasDownloadedBackup
                ? isEn
                  ? "Previous version saved"
                  : "Versión anterior descargada"
                : isEn
                  ? "Download previous version"
                  : "Descargar versión anterior"}
            </span>
          </button>
        </div>

        {/* Body: Monospace Editor */}
        <div className="p-4 sm:p-5 flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
          <textarea
            ref={textareaRef}
            value={draftJson}
            onChange={(e) => {
              setDraftJson(e.target.value);
              setShowPreSaveBackupPrompt(false);
              if (saveError) setSaveError(null);
            }}
            onKeyDown={handleTextareaKeyDown}
            spellCheck={false}
            aria-label={isEn ? "Experience JSON editor" : "Editor JSON de experiencia"}
            className="w-full flex-1 min-h-[180px] sm:min-h-[220px] bg-canvas border border-border focus:border-border-strong rounded-[9px] p-3.5 text-xs font-mono tabular-nums text-text-primary leading-[1.5] focus:outline-none resize-none"
          />

          {/* Validation / Diff Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1 shrink-0">
            {!validation.valid ? (
              <div className="flex items-start gap-2 text-accent font-medium" role="alert">
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{validation.error}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-text-primary">
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                <span className="font-semibold text-accent">
                  {isEn ? "Valid JSON" : "JSON válido"}
                </span>
                <span aria-hidden="true" className="text-text-muted">
                  ·
                </span>
                <span className="text-text-secondary tabular-nums font-mono">
                  {diffSummaryParts.join(" · ")}
                </span>
              </div>
            )}

            <span className="text-xs font-mono tabular-nums text-text-secondary">
              {draftJson.split("\n").length} {isEn ? "lines" : "líneas"} ·{" "}
              {Math.max(1, Math.round(draftJson.length / 1024))} KB
            </span>
          </div>

          {saveError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-[6px] bg-accent-subtle border border-border-strong text-text-primary text-xs flex items-center gap-2 shrink-0"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Pre-save backup confirmation prompt */}
          {showPreSaveBackupPrompt && validation.valid && (
            <div
              ref={preSavePromptRef}
              className="p-3.5 rounded-[9px] bg-panel border border-border-strong space-y-2.5 shrink-0"
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold text-text-primary">
                    {isEn
                      ? "Download a backup of the previous version before saving?"
                      : "¿Descargar respaldo de la versión anterior antes de guardar?"}
                  </p>
                  <p className="text-text-secondary">
                    {isEn
                      ? `Pending changes: ${diffSummaryParts.join(", ")}.`
                      : `Cambios a aplicar: ${diffSummaryParts.join(", ")}.`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowPreSaveBackupPrompt(false)}
                  className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? "Back to editing" : "Volver a editar"}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void commitSave(false)}
                  className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? "Save without backup" : "Guardar sin descargar"}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void commitSave(true)}
                  className="px-3.5 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text text-[13px] font-semibold rounded-[6px] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isEn
                      ? "Download backup & Save"
                      : "Descargar respaldo y guardar"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-border bg-panel flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold rounded-[6px] transition-colors text-[13px] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {isEn ? "Cancel" : "Cancelar"}
          </button>
          <button
            type="button"
            disabled={!validation.valid || isSaving || !validation.reconciled.hasChanges}
            onClick={handleRequestSave}
            className="px-4 py-2 bg-accent hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed text-accent-text font-semibold rounded-[6px] transition-colors text-[13px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>
              {isSaving
                ? isEn
                  ? "Saving..."
                  : "Guardando..."
                : isEn
                  ? "Save changes"
                  : "Guardar cambios"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
