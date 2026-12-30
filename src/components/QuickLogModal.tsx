import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, X, Sparkles, Eye, Lock, Zap, Loader2, FileText, History, RotateCcw, Trash2 } from "lucide-react";
import {
  EditFocusTarget,
  InboxAchievementDraft,
  LogEntry,
  RevisionSource,
  WorkExperience,
} from "../types";
import type { RestoredLogDraft } from "../hooks/useAppModals";
import { useI18n } from "../i18n";
import { VIEW_LOCALES } from "../i18n/viewLocales";
import { useSpeechRecognition } from "../hooks/useSpeechRecognition";
import {
  DEFAULT_TECH_CATEGORIES,
  DEFAULT_MARKETING_CATEGORIES,
  DEFAULT_BUSINESS_CATEGORIES,
} from "./quick-log/quickLogPresets";
import { useQuickLogForm } from "./quick-log/useQuickLogForm";
import { QuickLogTitleField } from "./quick-log/QuickLogTitleField";
import { QuickLogAccordions } from "./quick-log/QuickLogAccordions";
import { QuickLogContextPanel } from "./quick-log/QuickLogContextPanel";
import { formatHistoryButtonLabel } from "../utils/revisions/snapshot";

export {
  DEFAULT_TECH_CATEGORIES,
  DEFAULT_MARKETING_CATEGORIES,
  DEFAULT_BUSINESS_CATEGORIES,
};

interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    entry: Omit<LogEntry, "id" | "createdAt" | "updatedAt">,
    source?: RevisionSource
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void> | void;
  onCreateExperience?: (
    expData: Omit<WorkExperience, "id" | "createdAt" | "updatedAt">
  ) => Promise<WorkExperience>;
  existingLogs: LogEntry[];
  experiences?: WorkExperience[];
  initialData?: LogEntry | null;
  restoredDraft?: RestoredLogDraft | null;
  onOpenHistory?: () => void;
  initialExperienceId?: string;
  initialBulletText?: string;
  initialDraft?: InboxAchievementDraft | null;
  /** When "dates", open the context panel and focus the milestone date. */
  focusTarget?: EditFocusTarget | null;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  onCreateExperience,
  existingLogs,
  experiences = [],
  initialData,
  restoredDraft,
  onOpenHistory,
  initialExperienceId,
  initialBulletText,
  initialDraft,
  focusTarget = null,
}) => {
  const { t, language } = useI18n();
  const tl = VIEW_LOCALES[language]?.timeline || VIEW_LOCALES.en.timeline;
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const templatesDropdownRef = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    setIsDeleting(false);
    setDeleteError(null);
  }, [isOpen, initialData?.id]);

  const form = useQuickLogForm({
    isOpen,
    existingLogs,
    experiences,
    initialData,
    restoredDraft,
    initialExperienceId,
    initialBulletText,
    initialDraft,
    onSave,
    onCreateExperience,
    onClose,
    titleInputRef,
    focusTarget,
    dateInputRef,
  });

  const { isListening, speechSupported, toggleListening } = useSpeechRecognition(
    (transcript) =>
      form.setTitle((prev) => (prev ? `${prev} ${transcript}` : transcript))
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        templatesDropdownRef.current &&
        !templatesDropdownRef.current.contains(event.target as Node)
      ) {
        form.setIsTemplatesOpen(false);
      }
    };
    if (form.isTemplatesOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [form.isTemplatesOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void form.handleSubmit();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] isolate flex items-center justify-center p-3 sm:p-5 bg-[#2B1810]/60 backdrop-blur-sm animate-in fade-in duration-200"
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-2xl bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-border bg-panel">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Sparkles className="w-4 h-4" />
            </div>
            <h2 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary flex items-center gap-2">
              {initialData ? t.modals.quickLogEditTitle : t.modals.quickLogTitle}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {initialData?.id && onOpenHistory && (
              <button
                type="button"
                disabled={form.isSaving}
                onClick={onOpenHistory}
                className="px-2.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-mono tabular-nums inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                title="Ver historial de cambios de este logro"
              >
                <History className="w-3.5 h-3.5 text-accent" />
                <span>{formatHistoryButtonLabel(initialData.updatesCount, "es")}</span>
              </button>
            )}
            <button
              type="button"
              disabled={form.isSaving}
              onClick={onClose}
              aria-label={t.common.close}
              className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-2.5 bg-panel border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px]">
          <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`p-1 rounded-[6px] shrink-0 border ${
                  form.includeInCv
                    ? "bg-accent-subtle text-accent border-border-strong"
                    : "bg-elevated text-text-secondary border-border"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="truncate">
                <span
                  className={`text-[13px] font-semibold ${
                    form.includeInCv ? "text-text-primary" : "text-text-secondary"
                  }`}
                >
                  {form.includeInCv ? "Viñeta activa en Experiencia / CV" : "Solo en Bitácora"}
                </span>
              </div>
            </div>

            <label
              className="relative inline-flex items-center cursor-pointer shrink-0"
              title={
                form.includeInCv
                  ? "Ocultar de viñetas de Experiencia y CV"
                  : "Mostrar como viñeta en Experiencia y CV"
              }
            >
              <input
                type="checkbox"
                checked={form.includeInCv}
                onChange={(e) => form.setIncludeInCv(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-8 h-4 bg-elevated border border-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-elevated after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text-secondary peer-checked:after:bg-elevated after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-accent peer-checked:border-accent" />
            </label>
          </div>

          <span className="hidden sm:inline text-border-strong">·</span>

          <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`p-1 rounded-[6px] shrink-0 border ${
                  form.isPublic
                    ? "bg-accent-subtle text-accent border-border-strong"
                    : "bg-elevated text-text-secondary border-border"
                }`}
              >
                {form.isPublic ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              </div>
              <div className="truncate">
                <span
                  className={`text-[13px] font-semibold ${
                    form.isPublic ? "text-text-primary" : "text-text-secondary"
                  }`}
                >
                  {form.isPublic ? "Visible en Vitrina Pública" : "Bóveda Privada"}
                </span>
              </div>
            </div>

            <label
              className="relative inline-flex items-center cursor-pointer shrink-0"
              title={
                form.isPublic ? "Cambiar a Bóveda Privada" : "Hacer Visible en Vitrina Pública"
              }
            >
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => form.setIsPublic(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-8 h-4 bg-elevated border border-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-elevated after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text-secondary peer-checked:after:bg-elevated after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-accent peer-checked:border-accent" />
            </label>
          </div>
        </div>

        <form onSubmit={form.handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {restoredDraft && (
            <div
              role="status"
              className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex items-start gap-2.5"
            >
              <RotateCcw className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>
                Borrador restaurado desde{" "}
                <strong className="font-mono">v{restoredDraft.versionNumber}</strong>.
                No se guardará hasta que pulses Guardar.
              </span>
            </div>
          )}

          {(form.saveError || deleteError) && (
            <div
              role="alert"
              className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{deleteError || form.saveError}</span>
            </div>
          )}

          <QuickLogTitleField
            language={language}
            titleInputRef={titleInputRef}
            templatesDropdownRef={templatesDropdownRef}
            title={form.title}
            setTitle={form.setTitle}
            speechSupported={speechSupported}
            isListening={isListening}
            onToggleListening={toggleListening}
            isTemplatesOpen={form.isTemplatesOpen}
            setIsTemplatesOpen={form.setIsTemplatesOpen}
            onApplyPreset={form.applyPreset}
          />

          <QuickLogAccordions
            tl={tl}
            whatWasSought={form.whatWasSought}
            setWhatWasSought={form.setWhatWasSought}
            isWhatSoughtOpen={form.isWhatSoughtOpen}
            setIsWhatSoughtOpen={form.setIsWhatSoughtOpen}
            whyImportant={form.whyImportant}
            setWhyImportant={form.setWhyImportant}
            isWhyImportantOpen={form.isWhyImportantOpen}
            setIsWhyImportantOpen={form.setIsWhyImportantOpen}
            howApplied={form.howApplied}
            setHowApplied={form.setHowApplied}
            isHowAppliedOpen={form.isHowAppliedOpen}
            setIsHowAppliedOpen={form.setIsHowAppliedOpen}
            impact={form.impact}
            setImpact={form.setImpact}
            isImpactOpen={form.isImpactOpen}
            setIsImpactOpen={form.setIsImpactOpen}
            description={form.description}
            setDescription={form.setDescription}
            isDescriptionOpen={form.isDescriptionOpen}
            setIsDescriptionOpen={form.setIsDescriptionOpen}
          />

          <QuickLogContextPanel
            language={language}
            isContextVisible={form.isContextVisible}
            dateInputRef={dateInputRef}
            setIsContextVisible={form.setIsContextVisible}
            companyLabel={form.companyLabel}
            category={form.category}
            setCategory={form.setCategory}
            date={form.date}
            setDate={form.setDate}
            minDate={form.minDate}
            maxDate={form.maxDate}
            experienceId={form.experienceId}
            setExperienceId={form.setExperienceId}
            experiencesList={form.experiencesList}
            isCreatingNewExp={form.isCreatingNewExp}
            setIsCreatingNewExp={form.setIsCreatingNewExp}
            newExpCompany={form.newExpCompany}
            setNewExpCompany={form.setNewExpCompany}
            newExpRole={form.newExpRole}
            setNewExpRole={form.setNewExpRole}
            setClient={form.setClient}
            project={form.project}
            setProject={form.setProject}
            existingProjects={form.existingProjects}
            categoryFilterTab={form.categoryFilterTab}
            setCategoryFilterTab={form.setCategoryFilterTab}
            displayedCategories={form.displayedCategories}
            customCategoryInput={form.customCategoryInput}
            setCustomCategoryInput={form.setCustomCategoryInput}
            onAddCustomCategory={form.handleAddCustomCategory}
            tags={form.tags}
            tagInput={form.tagInput}
            setTagInput={form.setTagInput}
            onAddTag={form.handleAddTag}
            onRemoveTag={form.removeTag}
          />

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border">
            <div className="flex items-center gap-2">
              {initialData?.id && onDelete ? (
                confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isDeleting || form.isSaving}
                      onClick={async () => {
                        if (!initialData?.id || isDeleting) return;
                        setIsDeleting(true);
                        setDeleteError(null);
                        try {
                          await onDelete(initialData.id);
                          onClose();
                        } catch (err) {
                          setDeleteError(
                            err instanceof Error ? err.message : "No se pudo eliminar el logro."
                          );
                          setConfirmDelete(false);
                        } finally {
                          setIsDeleting(false);
                        }
                      }}
                      className="px-3 py-1.5 text-[13px] font-semibold text-text-inverse bg-text-primary hover:bg-accent-hover rounded-[6px] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isDeleting
                          ? language === "en"
                            ? "Deleting..."
                            : "Eliminando..."
                          : language === "en"
                            ? "Confirm delete"
                            : "Confirmar"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong rounded-[6px] transition-colors disabled:opacity-40"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={form.isSaving || isDeleting}
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-1.5 text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong rounded-[6px] transition-colors inline-flex items-center gap-1.5 disabled:opacity-40"
                    title={tl.deleteLogTooltip}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{language === "en" ? "Delete" : "Eliminar"}</span>
                  </button>
                )
              ) : (
                <span className="text-[12px] font-mono text-text-muted hidden sm:inline">
                  <kbd className="px-1.5 py-0.5 rounded-[4px] bg-panel text-text-secondary border border-border text-[11px]">
                    Ctrl / ⌘
                  </kbd>{" "}
                  +{" "}
                  <kbd className="px-1.5 py-0.5 rounded-[4px] bg-panel text-text-secondary border border-border text-[11px]">
                    Enter
                  </kbd>{" "}
                  para guardar rápido
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={form.isSaving || isDeleting}
                onClick={onClose}
                className="px-4 py-2 text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong rounded-[6px] transition-colors disabled:opacity-40"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={!form.title.trim() || form.isSaving || isDeleting}
                className="px-5 py-2 text-[13px] font-semibold text-accent-text bg-accent hover:bg-accent-hover rounded-[6px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
              >
                {form.isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5 fill-current" />
                )}
                {form.isSaving ? "Guardando..." : t.modals.saveLogBtn}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
