import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Braces,
  Briefcase,
  Building,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  EyeOff,
  FileUp,
  GripVertical,
  History,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { LogEntry, WorkExperience } from "../../types";
import { useI18n } from "../../i18n";
import { TimelineViewLocale } from "../../i18n/viewLocales";
import {
  buildExperienceExportFilename,
  buildExperienceExportJson,
  ParsedExperienceJson,
  parseExperienceJson,
} from "../../utils/experienceJson";
import {
  getExperienceBulletItems,
  getExperienceChildLogs,
  isLogIncludedInCv,
} from "../../utils/bulletToLogMapper";
import {
  formatLogUpdatedAt,
  formatRelativeUpdatedTime,
  isRecentlyUpdatedLog,
} from "./timelineUtils";
import {
  formatHistoryButtonLabel,
  normalizeRevisionUpdatesCount,
} from "../../utils/revisions/snapshot";
import { formatExperiencePeriod } from "../../utils/experienceDateUtils";
import { ExperienceJsonEditorModal } from "./ExperienceJsonEditorModal";
import { AchievementRowActions } from "./AchievementRowActions";

interface TimelineExperiencesTabProps {
  experiences: WorkExperience[];
  logs: LogEntry[];
  totalBulletsCount: number;
  extractedBulletSet: Set<string>;
  tl: TimelineViewLocale;
  onOpenPasteBullets: () => void;
  onOpenCvUpload: () => void;
  onOpenCvExport?: () => void;
  onAddExperience: () => void;
  onEditExperience: (exp: WorkExperience) => void;
  onOpenExperienceHistory?: (exp: WorkExperience) => void;
  onDeleteExperience: (id: string) => void;
  onImportExperienceJson?: (
    experienceId: string,
    parsed: ParsedExperienceJson,
    source?: "json_editor" | "json_import"
  ) => Promise<void> | void;
  jsonEditorResetNonce?: number;
  onAddLogToExperience: (experienceId: string) => void;
  onEditLog?: (entry: LogEntry) => void;
  onOpenLogHistory?: (entry: LogEntry) => void;
  onDeleteLog?: (id: string) => void;
  onToggleIncludeInCv?: (id: string) => void;
  onReorderLogs?: (
    sourceLogId: string,
    targetLogId: string,
    position: "before" | "after",
    experienceId?: string
  ) => void;
  onExtractBulletToLog?: (
    experienceId: string,
    company: string,
    role: string,
    bullet: string,
    technologies?: string[]
  ) => void;
  onExtractAllBulletsForExperience?: (experienceId: string) => void;
  onJumpToCompanyLogs: (company: string) => void;
  nowMs: number;
}

export const TimelineExperiencesTab: React.FC<TimelineExperiencesTabProps> = ({
  experiences,
  logs,
  totalBulletsCount,
  tl,
  onOpenPasteBullets,
  onOpenCvUpload,
  onOpenCvExport,
  onAddExperience,
  onEditExperience,
  onOpenExperienceHistory,
  onDeleteExperience,
  onImportExperienceJson,
  jsonEditorResetNonce,
  onAddLogToExperience,
  onEditLog,
  onOpenLogHistory,
  onDeleteLog,
  onToggleIncludeInCv,
  onReorderLogs,
  onExtractBulletToLog,
  onExtractAllBulletsForExperience,
  onJumpToCompanyLogs,
  nowMs,
}) => {
  const { language } = useI18n();
  const [expandedHiddenDrawer, setExpandedHiddenDrawer] = useState<Record<string, boolean>>({});
  const [draggedItem, setDraggedItem] = useState<{
    logId: string;
    expId: string;
    scope: "cv" | "hidden";
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    logId: string;
    expId: string;
    scope: "cv" | "hidden";
    position: "before" | "after";
  } | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadExpIdRef = useRef<string | null>(null);
  const [importingExpId, setImportingExpId] = useState<string | null>(null);
  const [jsonErrorByExpId, setJsonErrorByExpId] = useState<Record<string, string>>({});
  const [editingJsonExpId, setEditingJsonExpId] = useState<string | null>(null);
  const [openActionMenuKey, setOpenActionMenuKey] = useState<string | null>(null);

  const editingJsonExp = editingJsonExpId
    ? experiences.find((exp) => exp.id === editingJsonExpId) || null
    : null;

  useEffect(() => {
    if (jsonEditorResetNonce) {
      setEditingJsonExpId(null);
    }
  }, [jsonEditorResetNonce]);

  const toggleHiddenDrawer = (expId: string) => {
    setExpandedHiddenDrawer((prev) => ({ ...prev, [expId]: !prev[expId] }));
  };

  const handleDownloadExperienceJson = (exp: WorkExperience) => {
    const jsonContent = buildExperienceExportJson(exp, logs);
    const blob = new Blob([jsonContent], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = buildExperienceExportFilename(exp);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTriggerJsonUpload = (expId: string) => {
    setJsonErrorByExpId((prev) => {
      if (!prev[expId]) return prev;
      const next = { ...prev };
      delete next[expId];
      return next;
    });
    pendingUploadExpIdRef.current = expId;
    if (jsonFileInputRef.current) {
      jsonFileInputRef.current.value = "";
      jsonFileInputRef.current.click();
    }
  };

  const handleJsonFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetExpId = pendingUploadExpIdRef.current;
    pendingUploadExpIdRef.current = null;
    e.target.value = "";

    if (!file || !targetExpId) return;

    try {
      const content = await file.text();
      const parsed = parseExperienceJson(content);
      if (!parsed.success) {
        setJsonErrorByExpId((prev) => ({
          ...prev,
          [targetExpId]: parsed.error,
        }));
        return;
      }

      if (!onImportExperienceJson) return;

      setImportingExpId(targetExpId);
      await onImportExperienceJson(targetExpId, parsed.data, "json_import");
    } catch (err) {
      setJsonErrorByExpId((prev) => ({
        ...prev,
        [targetExpId]:
          err instanceof Error
            ? err.message
            : "No se pudo leer o cargar el archivo JSON.",
      }));
    } finally {
      setImportingExpId((current) => (current === targetExpId ? null : current));
    }
  };

  const resetDragState = () => {
    setDraggedItem(null);
    setDropTarget(null);
  };

  const handleRowDragStart = (
    e: React.DragEvent<HTMLElement>,
    logId: string,
    expId: string,
    scope: "cv" | "hidden"
  ) => {
    if (!onReorderLogs) {
      e.preventDefault();
      return;
    }
    const rowEl = e.currentTarget.closest("[data-log-id]");
    if (rowEl instanceof HTMLElement && typeof e.dataTransfer.setDragImage === "function") {
      e.dataTransfer.setDragImage(rowEl, 18, 18);
    }
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", logId);
    setDraggedItem({ logId, expId, scope });
    setDropTarget(null);
  };

  const handleRowDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    targetLogId: string,
    expId: string,
    scope: "cv" | "hidden"
  ) => {
    if (!draggedItem || draggedItem.expId !== expId || draggedItem.scope !== scope) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedItem.logId === targetLogId) {
      if (dropTarget !== null) setDropTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position: "before" | "after" =
      e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    setDropTarget((prev) =>
      prev &&
      prev.logId === targetLogId &&
      prev.expId === expId &&
      prev.scope === scope &&
      prev.position === position
        ? prev
        : { logId: targetLogId, expId, scope, position }
    );
  };

  const handleRowDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetLogId: string,
    expId: string,
    scope: "cv" | "hidden"
  ) => {
    e.preventDefault();
    if (
      !onReorderLogs ||
      !draggedItem ||
      draggedItem.expId !== expId ||
      draggedItem.scope !== scope ||
      draggedItem.logId === targetLogId
    ) {
      resetDragState();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position: "before" | "after" =
      dropTarget &&
      dropTarget.logId === targetLogId &&
      dropTarget.expId === expId &&
      dropTarget.scope === scope
        ? dropTarget.position
        : e.clientY < rect.top + rect.height / 2
          ? "before"
          : "after";
    const sourceLogId = draggedItem.logId;
    resetDragState();
    onReorderLogs(sourceLogId, targetLogId, position, expId);
  };
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleJsonFileChange(e)}
        className="hidden"
        aria-hidden="true"
      />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-panel border border-border rounded-[12px] shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[22px] leading-[1.2] tracking-[-0.01em] font-heading font-semibold text-text-primary flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-accent shrink-0" />
              Experiencia Laboral ({experiences.length})
            </h2>
            <span className="px-[9px] py-[3px] text-xs font-medium rounded-full bg-canvas text-text-secondary border border-border font-mono">
              {tl.bulletsRealCount(totalBulletsCount)}
            </span>
          </div>
          <p className="text-sm text-text-secondary mt-1">{tl.structureFromCvDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenCvExport && (
            <button
              type="button"
              onClick={onOpenCvExport}
              className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-text-secondary" />
              <span>Exportar CV</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCvUpload}
            className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-accent" />
            <span>Cargar CV</span>
          </button>
        </div>
      </div>

      {experiences.length === 0 ? (
        <div className="text-center py-14 px-6 border border-dashed border-border-strong rounded-[12px] bg-panel space-y-4">
          <div className="w-14 h-14 rounded-[12px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent mx-auto shadow-sm">
            <Building className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary">
              Comienza cargando tu Experiencia Laboral
            </h3>
            <p className="text-sm text-text-secondary leading-[1.5]">
              Importa tu Currículum en PDF, TXT o pega tus viñetas. El sistema creará
              automáticamente los contenedores de tus empresas, roles, fechas y viñetas fidedignas
              para extraer logros.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenCvUpload}
              className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold rounded-[9px] shadow-sm flex items-center gap-2 transition-colors"
            >
              <FileUp className="w-4 h-4" />
              <span>{tl.importCvPdfBtn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPasteBullets}
              className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[9px] flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-accent" />
              <span>{tl.pasteBulletsBtn}</span>
            </button>
            <button
              type="button"
              onClick={onAddExperience}
              className="px-4 py-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[9px] flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4 text-accent" />
              <span>{tl.addCompanyManualBtn}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {experiences.map((exp) => {
            const expLogs = getExperienceChildLogs(exp, logs);
            const bulletItems = getExperienceBulletItems(exp, logs);
            const unextractedLegacyItems = bulletItems.filter((item) => item.isLegacyUnlinked);
            const hiddenFromCvLogs = expLogs.filter((l) => !isLogIncludedInCv(l));
            const isHiddenDrawerOpen = Boolean(expandedHiddenDrawer[exp.id]);

            return (
              <div
                key={exp.id}
                className="bg-panel border border-border hover:border-border-strong rounded-[12px] p-5 sm:p-6 space-y-4 shadow-sm transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[18px] sm:text-[22px] leading-[1.2] font-heading font-semibold text-text-primary flex items-center gap-2">
                      {exp.role || "Desarrollador / Ingeniero"}
                    </h3>

                    <div className="text-sm sm:text-base font-semibold text-accent mt-1 flex flex-wrap items-center gap-2">
                      <span>@ {exp.company}</span>
                      {exp.isCurrent && (
                        <span className="text-xs font-mono font-medium px-[9px] py-[3px] rounded-full bg-accent-subtle text-accent border border-border-strong">
                          Actualidad
                        </span>
                      )}
                      {exp.isPersonalProjects && (
                        <span className="text-xs font-mono font-medium px-[9px] py-[3px] rounded-full bg-canvas text-text-secondary border border-border">
                          Proyectos Personales
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary mt-1.5">
                      <span className="font-mono text-text-secondary flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-text-muted" />
                        {formatExperiencePeriod(exp, { language })}
                      </span>
                      {exp.location && (
                        <>
                          <span className="text-text-muted">·</span>
                          <span className="font-mono flex items-center gap-1 text-text-secondary">
                            <MapPin className="w-3.5 h-3.5 text-text-muted" />
                            {exp.location}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0 pt-1 sm:pt-0">
                    {unextractedLegacyItems.length > 0 && onExtractAllBulletsForExperience && (
                      <button
                        type="button"
                        onClick={() => onExtractAllBulletsForExperience(exp.id)}
                        className="px-3 py-1.5 bg-accent-subtle hover:bg-canvas border border-border-strong text-accent text-[13px] font-semibold rounded-[6px] flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap shrink-0"
                        title={tl.extractAllBulletsBtn(unextractedLegacyItems.length)}
                      >
                        <Zap className="w-3.5 h-3.5 text-accent" />
                        <span>{tl.extractAllBulletsBtn(unextractedLegacyItems.length)}</span>
                      </button>
                    )}

                    <div
                      className="inline-flex items-center rounded-[6px] border border-border-strong bg-elevated p-0.5 shrink-0"
                      role="group"
                      aria-label={language === "en" ? "Experience JSON actions" : "Acciones JSON de la experiencia"}
                    >
                      {onImportExperienceJson && (
                        <button
                          type="button"
                          onClick={() => {
                            setJsonErrorByExpId((prev) => {
                              if (!prev[exp.id]) return prev;
                              const next = { ...prev };
                              delete next[exp.id];
                              return next;
                            });
                            setEditingJsonExpId(exp.id);
                          }}
                          className="px-2.5 py-1 text-text-primary hover:bg-accent-subtle text-xs font-semibold rounded-[4px] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                          title={
                            language === "en"
                              ? "Open, edit and save this experience JSON inline"
                              : "Abrir, editar y guardar el JSON de esta experiencia aquí mismo"
                          }
                        >
                          <Braces className="w-3.5 h-3.5 text-accent" />
                          <span>{language === "en" ? "Edit JSON" : "Editar JSON"}</span>
                        </button>
                      )}

                      {onImportExperienceJson && (
                        <span className="h-4 w-px bg-border mx-0.5" aria-hidden="true" />
                      )}

                      <button
                        type="button"
                        onClick={() => handleDownloadExperienceJson(exp)}
                        className="px-2.5 py-1 text-text-primary hover:bg-accent-subtle text-xs font-semibold rounded-[4px] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        title={
                          language === "en"
                            ? "Download this experience and its achievements as JSON"
                            : "Descargar esta experiencia y sus logros en formato JSON"
                        }
                      >
                        <Download className="w-3.5 h-3.5 text-accent" />
                        <span>{language === "en" ? "Download" : "Descargar"}</span>
                      </button>

                      {onImportExperienceJson && (
                        <>
                          <span className="h-4 w-px bg-border mx-0.5" aria-hidden="true" />
                          <button
                            type="button"
                            disabled={importingExpId === exp.id}
                            onClick={() => handleTriggerJsonUpload(exp.id)}
                            className="px-2.5 py-1 disabled:opacity-60 disabled:cursor-not-allowed text-text-primary hover:bg-accent-subtle text-xs font-semibold rounded-[4px] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                            title={
                              language === "en"
                                ? "Upload a JSON file to replace this experience's data and achievements"
                                : "Cargar un archivo JSON para reemplazar los datos y logros de esta experiencia"
                            }
                          >
                            {importingExpId === exp.id ? (
                              <Loader2 className="w-3.5 h-3.5 text-accent animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5 text-accent" />
                            )}
                            <span>
                              {importingExpId === exp.id
                                ? language === "en"
                                  ? "Loading..."
                                  : "Cargando..."
                                : language === "en"
                                  ? "Upload"
                                  : "Cargar"}
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddLogToExperience(exp.id)}
                      className="px-2.5 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold rounded-[6px] border border-border-strong flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                      title={tl.manualLogBtn}
                    >
                      <Plus className="w-3.5 h-3.5 text-accent" />
                      <span className="hidden sm:inline">{tl.manualLogBtn}</span>
                    </button>

                    {onOpenExperienceHistory && (
                      <button
                        type="button"
                        onClick={() => onOpenExperienceHistory(exp)}
                        className="px-2.5 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong text-xs font-mono font-medium rounded-[6px] flex items-center gap-1.5 tabular-nums transition-colors whitespace-nowrap shrink-0"
                        title={
                          language === "en"
                            ? "View revision history for this experience"
                            : "Ver historial de revisiones de esta experiencia"
                        }
                      >
                        <History className="w-3.5 h-3.5 text-accent" />
                        {normalizeRevisionUpdatesCount(exp.updatesCount) > 0 && (
                          <span className="sm:hidden">
                            ({normalizeRevisionUpdatesCount(exp.updatesCount)})
                          </span>
                        )}
                        <span className="hidden sm:inline">
                          {formatHistoryButtonLabel(
                            exp.updatesCount,
                            language === "en" ? "en" : "es"
                          )}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditExperience(exp)}
                      className="p-1.5 bg-transparent hover:bg-accent-subtle text-text-secondary hover:text-text-primary border border-border-strong rounded-[6px] transition-colors shrink-0"
                      title={tl.editCompanyTooltip}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    {!exp.isPersonalProjects && (
                      <button
                        type="button"
                        onClick={() => onDeleteExperience(exp.id)}
                        className="p-1.5 bg-transparent hover:bg-accent-subtle text-text-secondary hover:text-accent border border-border-strong rounded-[6px] transition-colors shrink-0"
                        title={tl.deleteCompanyTooltip}
                        aria-label={tl.deleteCompanyTooltip}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {jsonErrorByExpId[exp.id] && (
                  <div
                    role="alert"
                    className="px-3 py-2 rounded-[6px] bg-accent-subtle border border-border-strong text-text-primary text-xs flex items-center justify-between gap-2"
                  >
                    <span>{jsonErrorByExpId[exp.id]}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setJsonErrorByExpId((prev) => {
                          const next = { ...prev };
                          delete next[exp.id];
                          return next;
                        })
                      }
                      className="text-xs font-semibold text-accent hover:underline whitespace-nowrap shrink-0"
                    >
                      {language === "en" ? "Dismiss" : "Cerrar"}
                    </button>
                  </div>
                )}

                {exp.summary && !exp.summary.includes("extraída de CV") && bulletItems.length === 0 && (
                  <p className="text-sm text-text-secondary leading-[1.5] max-w-3xl border-l-2 border-border-strong pl-3 italic">
                    {exp.summary}
                  </p>
                )}

                <div className="space-y-3 pt-1">
                  {bulletItems.length > 0 ? (
                    <div className="space-y-2">
                      {onReorderLogs && bulletItems.filter((item) => item.log !== null).length > 1 && (
                        <p className="text-xs text-text-secondary flex items-center gap-1.5 pl-1">
                          <GripVertical className="w-3 h-3 text-text-muted" />
                          <span>Arrastra desde el ícono de puntos para reordenar; puedes seleccionar el texto libremente</span>
                        </p>
                      )}
                      {bulletItems.map((item) => {
                        const childLog = item.log;
                        const canDrag = Boolean(childLog && onReorderLogs);
                        const isDragging =
                          Boolean(childLog) &&
                          draggedItem?.logId === childLog?.id &&
                          draggedItem?.expId === exp.id &&
                          draggedItem?.scope === "cv";
                        const showDropBefore =
                          Boolean(childLog) &&
                          dropTarget?.logId === childLog?.id &&
                          dropTarget?.expId === exp.id &&
                          dropTarget?.scope === "cv" &&
                          dropTarget?.position === "before";
                        const showDropAfter =
                          Boolean(childLog) &&
                          dropTarget?.logId === childLog?.id &&
                          dropTarget?.expId === exp.id &&
                          dropTarget?.scope === "cv" &&
                          dropTarget?.position === "after";
                        const updatedLabel = childLog
                          ? formatLogUpdatedAt(childLog.updatedAt, language)
                          : null;
                        const isRecent = Boolean(childLog && isRecentlyUpdatedLog(childLog, nowMs));
                        const relativeUpdated = isRecent && childLog
                          ? formatRelativeUpdatedTime(childLog.updatedAt, nowMs, language)
                          : null;
                        return (
                          <div key={item.key} className="space-y-1">
                            {showDropBefore && (
                              <div className="h-0.5 bg-accent rounded-full mx-1" />
                            )}
                            <div
                              data-log-id={childLog?.id}
                              onDragOver={
                                childLog && onReorderLogs
                                  ? (e) => handleRowDragOver(e, childLog.id, exp.id, "cv")
                                  : undefined
                              }
                              onDrop={
                                childLog && onReorderLogs
                                  ? (e) => handleRowDrop(e, childLog.id, exp.id, "cv")
                                  : undefined
                              }
                              className={`flex items-start justify-between gap-3 text-sm text-text-primary leading-[1.5] p-3 rounded-[9px] border transition-colors ${
                                isDragging
                                  ? "opacity-50 border-accent bg-elevated"
                                  : isRecent
                                    ? "border-border-strong bg-elevated"
                                    : "bg-elevated border-border hover:border-border-strong"
                              }`}
                            >
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                {canDrag && childLog && (
                                  <span
                                    draggable
                                    data-drag-handle="true"
                                    onDragStart={(e) => handleRowDragStart(e, childLog.id, exp.id, "cv")}
                                    onDragEnd={resetDragState}
                                    className="cursor-grab active:cursor-grabbing text-text-muted hover:text-accent hover:bg-panel p-1 -m-0.5 rounded shrink-0 select-none transition-colors"
                                    title="Arrastrar desde este ícono para reordenar"
                                    aria-label="Arrastrar para reordenar"
                                  >
                                    <GripVertical className="w-3.5 h-3.5" />
                                  </span>
                                )}
                                <span className="text-accent font-bold text-base leading-none select-none mt-1">
                                  •
                                </span>
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="text-text-primary leading-[1.5] break-words">
                                    {item.text}
                                  </p>
                                  {(updatedLabel || (isRecent && relativeUpdated)) && (
                                    <div className="flex flex-wrap items-center gap-2">
                                      {updatedLabel && (
                                        <p className="text-xs italic text-text-secondary tabular-nums">
                                          {updatedLabel}
                                        </p>
                                      )}
                                      {isRecent && relativeUpdated && (
                                        <span className="text-xs font-mono tabular-nums text-accent bg-accent-subtle border border-border-strong px-1.5 py-0.5 rounded-[4px] whitespace-nowrap">
                                          {language === "en"
                                            ? `Recent · ${relativeUpdated}`
                                            : `Reciente · ${relativeUpdated}`}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                              {childLog ? (
                                <AchievementRowActions
                                  log={childLog}
                                  isOpen={openActionMenuKey === `cv:${childLog.id}`}
                                  onToggleOpen={() =>
                                    setOpenActionMenuKey((prev) =>
                                      prev === `cv:${childLog.id}` ? null : `cv:${childLog.id}`
                                    )
                                  }
                                  onCloseMenu={() => setOpenActionMenuKey(null)}
                                  onEdit={onEditLog}
                                  onOpenHistory={onOpenLogHistory}
                                  onToggleIncludeInCv={onToggleIncludeInCv}
                                  onDelete={onDeleteLog}
                                  deleteTooltip={tl.deleteLogTooltip}
                                  isIncludedInCv
                                  showLinkedIndicator
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onExtractBulletToLog) {
                                      onExtractBulletToLog(
                                        exp.id,
                                        exp.company,
                                        exp.role,
                                        item.text,
                                        exp.technologies
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-text-primary hover:bg-accent-subtle bg-transparent border border-border-strong px-2.5 py-1 rounded-[6px] transition-colors"
                                  title={tl.extractToLogBtn}
                                >
                                  <Zap className="w-3 h-3 text-accent" />
                                  <span>Vincular logro</span>
                                </button>
                              )}
                            </div>
                            </div>
                            {showDropAfter && (
                              <div className="h-0.5 bg-accent rounded-full mx-1" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 bg-canvas border border-dashed border-border-strong rounded-[9px] text-xs text-text-secondary flex items-center justify-between">
                      <span>{tl.noBulletsForExperience}</span>
                      <button
                        type="button"
                        onClick={() => onEditExperience(exp)}
                        className="text-accent hover:underline flex items-center gap-1 font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {tl.addBulletsAction}
                      </button>
                    </div>
                  )}

                  {hiddenFromCvLogs.length > 0 && (
                    <div className="border border-border rounded-[9px] bg-canvas">
                      <button
                        type="button"
                        onClick={() => toggleHiddenDrawer(exp.id)}
                        className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-panel/60 rounded-[9px] transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <EyeOff className="w-3.5 h-3.5 text-text-muted" />
                          <span>
                            Logros solo en Bitácora ({hiddenFromCvLogs.length})
                          </span>
                        </span>
                        {isHiddenDrawerOpen ? (
                          <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
                        )}
                      </button>

                      {isHiddenDrawerOpen && (
                        <div className="p-2.5 pt-2 border-t border-border space-y-1.5">
                          {hiddenFromCvLogs.map((hiddenLog) => {
                            const canDragHidden = Boolean(onReorderLogs);
                            const isDraggingHidden =
                              draggedItem?.logId === hiddenLog.id &&
                              draggedItem?.expId === exp.id &&
                              draggedItem?.scope === "hidden";
                            const showHiddenBefore =
                              dropTarget?.logId === hiddenLog.id &&
                              dropTarget?.expId === exp.id &&
                              dropTarget?.scope === "hidden" &&
                              dropTarget?.position === "before";
                            const showHiddenAfter =
                              dropTarget?.logId === hiddenLog.id &&
                              dropTarget?.expId === exp.id &&
                              dropTarget?.scope === "hidden" &&
                              dropTarget?.position === "after";
                            const hiddenUpdatedLabel = formatLogUpdatedAt(
                              hiddenLog.updatedAt,
                              language
                            );
                            const isHiddenRecent = isRecentlyUpdatedLog(hiddenLog, nowMs);
                            const hiddenRelative = isHiddenRecent
                              ? formatRelativeUpdatedTime(hiddenLog.updatedAt, nowMs, language)
                              : null;
                            return (
                              <div key={hiddenLog.id} className="space-y-1">
                                {showHiddenBefore && (
                                  <div className="h-0.5 bg-accent rounded-full mx-1" />
                                )}
                                <div
                                  data-log-id={hiddenLog.id}
                                  onDragOver={
                                    canDragHidden
                                      ? (e) => handleRowDragOver(e, hiddenLog.id, exp.id, "hidden")
                                      : undefined
                                  }
                                  onDrop={
                                    canDragHidden
                                      ? (e) => handleRowDrop(e, hiddenLog.id, exp.id, "hidden")
                                      : undefined
                                  }
                                  className={`flex items-start justify-between gap-3 p-2.5 rounded-[6px] border text-xs transition-colors ${
                                    isDraggingHidden
                                      ? "opacity-50 border-accent bg-elevated"
                                      : isHiddenRecent
                                        ? "border-border-strong bg-elevated"
                                        : "border-border bg-elevated"
                                  }`}
                                >
                                  <div className="flex items-start gap-2 flex-1 min-w-0">
                                    {canDragHidden && (
                                      <span
                                        draggable
                                        data-drag-handle="true"
                                        onDragStart={(e) => handleRowDragStart(e, hiddenLog.id, exp.id, "hidden")}
                                        onDragEnd={resetDragState}
                                        className="cursor-grab active:cursor-grabbing text-text-muted hover:text-accent hover:bg-panel p-1 -m-0.5 rounded shrink-0 select-none transition-colors"
                                        title="Arrastrar desde este ícono para reordenar"
                                        aria-label="Arrastrar para reordenar"
                                      >
                                        <GripVertical className="w-3.5 h-3.5" />
                                      </span>
                                    )}
                                    <div className="flex-1 min-w-0 space-y-0.5">
                                      <p className="text-text-secondary line-clamp-2">
                                        {hiddenLog.title}
                                      </p>
                                      {(hiddenUpdatedLabel || (isHiddenRecent && hiddenRelative)) && (
                                        <div className="flex flex-wrap items-center gap-2">
                                          {hiddenUpdatedLabel && (
                                            <p className="text-xs italic text-text-muted tabular-nums">
                                              {hiddenUpdatedLabel}
                                            </p>
                                          )}
                                          {isHiddenRecent && hiddenRelative && (
                                            <span className="text-xs font-mono tabular-nums text-accent bg-accent-subtle border border-border-strong px-1.5 py-0.5 rounded-[4px] whitespace-nowrap">
                                              {language === "en"
                                                ? `Recent · ${hiddenRelative}`
                                                : `Reciente · ${hiddenRelative}`}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <AchievementRowActions
                                      log={hiddenLog}
                                      isOpen={openActionMenuKey === `hidden:${hiddenLog.id}`}
                                      onToggleOpen={() =>
                                        setOpenActionMenuKey((prev) =>
                                          prev === `hidden:${hiddenLog.id}`
                                            ? null
                                            : `hidden:${hiddenLog.id}`
                                        )
                                      }
                                      onCloseMenu={() => setOpenActionMenuKey(null)}
                                      onEdit={onEditLog}
                                      onOpenHistory={onOpenLogHistory}
                                      onToggleIncludeInCv={onToggleIncludeInCv}
                                      onDelete={onDeleteLog}
                                      deleteTooltip={tl.deleteLogTooltip}
                                      isIncludedInCv={false}
                                      showLinkedIndicator={false}
                                    />
                                  </div>
                                </div>
                                {showHiddenAfter && (
                                  <div className="h-0.5 bg-accent rounded-full mx-1" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {exp.technologies && exp.technologies.length > 0 && (
                  <div className="pt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {exp.technologies.map((tech) => (
                        <span
                          key={tech}
                          className="text-xs font-mono text-text-primary bg-border/60 border border-border px-2.5 py-1 rounded-[4px]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-text-secondary flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-accent" />
                    <strong className="text-text-primary">{expLogs.length}</strong>{" "}
                    {tl.linkedLogsCount(expLogs.length).replace(/^\d+\s*/, "")}
                    <span className="text-text-secondary font-mono">
                      {tl.logsRatio(
                        expLogs.filter((l) => l.isPublic).length,
                        expLogs.filter((l) => !l.isPublic).length
                      )}
                    </span>
                  </span>

                  {expLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onJumpToCompanyLogs(exp.company)}
                      className="text-accent hover:text-accent-hover text-[13px] font-semibold flex items-center gap-1 group/link"
                    >
                      <span>{tl.viewCompanyLogsTab(exp.company)}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover/link:translate-x-0.5 transition-transform" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExperienceJsonEditorModal
        isOpen={Boolean(editingJsonExp)}
        experience={editingJsonExp}
        allLogs={logs}
        language={language}
        onClose={() => setEditingJsonExpId(null)}
        onOpenHistory={onOpenExperienceHistory}
        onSave={async (expId, parsed) => {
          if (onImportExperienceJson) {
            await onImportExperienceJson(expId, parsed, "json_editor");
          }
        }}
      />
    </div>
  );
};
