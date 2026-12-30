import React, { useState } from "react";
import { 
  X, 
  FileText, 
  Sparkles, 
  Layers, 
  Check, 
  Building, 
  FolderGit2, 
  Lock, 
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Loader2
} from "lucide-react";
import { LogEntry, WorkExperience } from "../types";
import { useI18n } from "../i18n";
import { MODALS_LOCALES } from "../i18n/modalsLocales";
import { clampDateToExperienceRange } from "../utils/experienceDateUtils";
import { formatFirestoreUiError } from "../utils/firestore/errors";

interface PasteBulletsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportLogs: (logs: Omit<LogEntry, "id" | "createdAt" | "updatedAt">[]) => Promise<void> | void;
  onOpenCvModal?: () => void;
  experiences?: WorkExperience[];
}

export const PasteBulletsModal: React.FC<PasteBulletsModalProps> = ({
  isOpen,
  onClose,
  onImportLogs,
  onOpenCvModal,
  experiences = [],
}) => {
  const { t, language } = useI18n();
  const ml = MODALS_LOCALES[language]?.pasteBullets || MODALS_LOCALES.en.pasteBullets;
  const [rawText, setRawText] = useState("");
  const [selectedExpId, setSelectedExpId] = useState<string>(experiences[0]?.id || "general");
  const [defaultClient, setDefaultClient] = useState(experiences[0]?.company || "Cliente General");
  const [defaultProject, setDefaultProject] = useState(experiences[0]?.role || "Core Platform");
  const [defaultCategory, setDefaultCategory] = useState<LogEntry["category"]>("Feature ✨");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleExperienceChange = (nextExpId: string) => {
    setSelectedExpId(nextExpId);
    const matched = experiences.find((e) => e.id === nextExpId);
    if (matched) {
      setDefaultClient(matched.company);
      setDefaultProject(matched.role || "General");
    }
  };

  // Split lines into potential bullet items (by bullet points •, -, *, or line breaks)
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.replace(/^[\s•\-\*\d\.\)\>]+/, "").trim())
    .filter((l) => l.length > 8);

  const handleImport = async () => {
    if (lines.length === 0 || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const targetExp = experiences.find((e) => e.id === selectedExpId);
      const defaultDate = clampDateToExperienceRange(undefined, targetExp);
      const newLogs: Omit<LogEntry, "id" | "createdAt" | "updatedAt">[] = lines.map((line) => {
        // Basic smart metric heuristic
        const metricMatch = line.match(/(\d+[\%|\$|k|ms|s|x|min|hr|req]+|reduc|increas|mejor|optimi)[^\,\.\;]*/i);
        const impactText = metricMatch ? metricMatch[0] : ml.defaultImpact;

        return {
          experienceId: targetExp?.id,
          date: defaultDate,
          client: (targetExp?.company || defaultClient).trim() || "Cliente General",
          project: defaultProject.trim() || targetExp?.role || "Core Platform",
          category: defaultCategory,
          title: line,
          logro: line,
          originalBullet: line,
          description: line,
          impact: impactText,
          tags: ["#Importado", "#Viñeta"],
          isPublic: false,
          includeInCv: true,
        };
      });

      await onImportLogs(newLogs);
      setRawText("");
      onClose();
    } catch (err) {
      setSaveError(
        formatFirestoreUiError(err, "No se pudieron importar las viñetas.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-2xl bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary flex items-center gap-2">
                <span>{t.modals.pasteBulletsTitle}</span>
              </h3>
              <p className="text-[12px] text-text-secondary">
                {t.modals.pasteBulletsSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-[13px]">
          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Metadata defaults */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-panel border border-border rounded-[9px]">
            {experiences.length > 0 && (
              <div className="sm:col-span-3">
                <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-accent" />
                  <span>Vincular a Experiencia Laboral</span>
                </label>
                <select
                  value={selectedExpId}
                  onChange={(e) => handleExperienceChange(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-text-primary font-medium focus:outline-none focus:border-border-strong text-[13px]"
                >
                  {experiences.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {exp.company} — {exp.role}
                    </option>
                  ))}
                  <option value="general">Sin experiencia asignada (Cliente manual)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-accent" />
                <span>Cliente / Empresa</span>
              </label>
              <input
                type="text"
                value={defaultClient}
                onChange={(e) => setDefaultClient(e.target.value)}
                placeholder="ej. Acme Corp"
                className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-text-primary placeholder:text-text-muted font-medium focus:outline-none focus:border-border-strong text-[13px]"
              />
            </div>

            <div>
              <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-accent" />
                <span>Proyecto / Rol</span>
              </label>
              <input
                type="text"
                value={defaultProject}
                onChange={(e) => setDefaultProject(e.target.value)}
                placeholder="ej. Payments Gateway"
                className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-text-primary placeholder:text-text-muted font-medium focus:outline-none focus:border-border-strong text-[13px]"
              />
            </div>

            <div>
              <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-accent" />
                <span>{ml.initialCategory}</span>
              </label>
              <select
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value as LogEntry["category"])}
                className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-text-primary font-medium focus:outline-none focus:border-border-strong text-[13px]"
              >
                <option value="Feature ✨">Feature ✨</option>
                <option value="Fix 🐛">Fix 🐛</option>
                <option value="Refactor 🧹">Refactor 🧹</option>
                <option value="Architecture 🏗️">Architecture 🏗️</option>
                <option value="Infra/DevOps 🚀">Infra/DevOps 🚀</option>
                <option value="Spike/R&D 🔬">Spike/R&D 🔬</option>
              </select>
            </div>
          </div>

          {onOpenCvModal && (
            <div className="p-3 rounded-[9px] bg-panel border border-border flex items-center justify-between gap-3 text-[13px]">
              <div className="flex items-center gap-2 text-text-primary">
                <Sparkles className="w-4 h-4 text-accent shrink-0" />
                <span>{ml.aiCvPrompt}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCvModal();
                }}
                className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold rounded-[6px] shrink-0 text-[12px] transition-colors cursor-pointer"
              >
                Abrir Extractor CV
              </button>
            </div>
          )}

          {/* Raw Text Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-accent" />
                <span>{ml.pasteBulletsLabel}</span>
              </label>
              <span className="text-[12px] font-mono text-accent font-medium">
                {ml.bulletsDetected(lines.length)}
              </span>
            </div>

            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`• Rediseñé el pipeline CI/CD en GitHub Actions reduciendo el build time en un 45%.
• Migré la base de datos de usuarios a Postgres 16 con cero downtime para 150k usuarios.
• Implementé rate-limiting con Redis para mitigar ataques DDoS en la API pública.`}
              className="w-full bg-elevated border border-border rounded-[9px] p-3 text-text-primary placeholder:text-text-muted font-mono text-[13px] focus:outline-none focus:border-border-strong leading-[1.5] resize-none"
            />
          </div>

          {/* Parsing Preview Shell */}
          {lines.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary font-medium">
                  {ml.previewTitle(lines.length)}
                </span>
                <span className="text-[12px] text-text-secondary font-mono flex items-center gap-1">
                  <Lock className="w-3 h-3 text-accent" /> {ml.savedInVault}
                </span>
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-panel border border-border rounded-[6px] flex items-start gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-accent-subtle border border-border-strong text-accent flex items-center justify-center font-mono text-[11px] shrink-0 mt-0.5 font-medium">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] text-text-primary font-medium leading-[1.5]">{line}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Privacy Note */}
          <div className="p-3 bg-panel border border-border rounded-[9px] flex items-center gap-2.5 text-[12px] text-text-secondary">
            <Lock className="w-4 h-4 text-accent shrink-0" />
            <span>
              {ml.vaultNote}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-panel">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong rounded-[6px] text-[13px] font-semibold text-text-primary transition-colors disabled:opacity-40 cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={lines.length === 0 || isSaving}
            className={`px-5 py-2 text-[13px] font-semibold rounded-[6px] flex items-center gap-2 transition-colors ${
              lines.length > 0 && !isSaving
                ? "bg-accent hover:bg-accent-hover text-accent-text shadow-sm cursor-pointer"
                : "bg-panel border border-border text-text-muted cursor-not-allowed"
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Guardando...</span>
              </>
            ) : (
              <>
                <span>Crear {lines.length} {lines.length === 1 ? "Logro" : "Logros"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
