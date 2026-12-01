import React, { useMemo } from "react";
import { ArrowDown, ArrowUp, Check, Download, FileText, Lock, Save } from "lucide-react";
import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { OfferTailoredSelection } from "../../../types/offer";
import {
  compareLogEntriesByOrder,
  getExperienceChildLogs,
} from "../../../utils/bulletToLogMapper";
import { collectAllAvailableSkills } from "../../cv-export/services/cvExportBuilder";
import { OfferEntitlementEvaluation } from "../services/offerEntitlements";

export interface OfferTailoredSelectionPanelProps {
  offer: JobOffer;
  selection: OfferTailoredSelection;
  onChangeSelection: (next: OfferTailoredSelection) => void;
  onSaveSelection: () => Promise<void> | void;
  onOpenCanonicalExport: (focused: boolean) => void;
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
  entitlements: OfferEntitlementEvaluation;
  isDirty: boolean;
  isSaving: boolean;
  language: string;
}

export const OfferTailoredSelectionPanel: React.FC<OfferTailoredSelectionPanelProps> = ({
  offer,
  selection,
  onChangeSelection,
  onSaveSelection,
  onOpenCanonicalExport,
  user,
  experiences,
  logs,
  storedCv,
  entitlements,
  isDirty,
  isSaving,
  language,
}) => {
  const isEn = language === "en";
  const activeExps = useMemo(
    () => experiences.filter((e) => !e.deletedAt),
    [experiences]
  );
  const activeLogs = useMemo(
    () => logs.filter((l) => !l.deletedAt).sort(compareLogEntriesByOrder),
    [logs]
  );

  const orderedExperiences = useMemo(() => {
    const order = selection.experienceOrder || selection.selectedExperienceIds || [];
    const orderMap = new Map<string, number>();
    order.forEach((id, i) => orderMap.set(id, i));
    return [...activeExps].sort((a, b) => {
      const ia = orderMap.has(a.id) ? orderMap.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const ib = orderMap.has(b.id) ? orderMap.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  }, [activeExps, selection.experienceOrder, selection.selectedExperienceIds]);

  const gapLabelsLower = useMemo(
    () =>
      new Set(
        (offer.honestAlignment?.gap || []).map((g) => g.requirementLabel.trim().toLowerCase())
      ),
    [offer.honestAlignment?.gap]
  );

  const vaultSkillCatalog = useMemo(
    () =>
      collectAllAvailableSkills(user, activeExps, storedCv, null).filter(
        (s) => !gapLabelsLower.has(s.name.toLowerCase())
      ),
    [user, activeExps, storedCv, gapLabelsLower]
  );

  const toggleExperience = (expId: string) => {
    const exists = selection.selectedExperienceIds.includes(expId);
    const nextExpIds = exists
      ? selection.selectedExperienceIds.filter((id) => id !== expId)
      : [...selection.selectedExperienceIds, expId];
    onChangeSelection({
      ...selection,
      selectedExperienceIds: nextExpIds,
      updatedAt: Date.now(),
    });
  };

  const moveExperience = (expId: string, dir: -1 | 1) => {
    const currentOrder = orderedExperiences.map((e) => e.id);
    const idx = currentOrder.indexOf(expId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= currentOrder.length) return;
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(target, 0, moved);
    onChangeSelection({
      ...selection,
      experienceOrder: nextOrder,
      updatedAt: Date.now(),
    });
  };

  const toggleLog = (logId: string, expId: string) => {
    const exists = selection.selectedLogIds.includes(logId);
    const nextLogs = exists
      ? selection.selectedLogIds.filter((id) => id !== logId)
      : [...selection.selectedLogIds, logId];
    const nextExpIds =
      !exists && !selection.selectedExperienceIds.includes(expId)
        ? [...selection.selectedExperienceIds, expId]
        : selection.selectedExperienceIds;

    onChangeSelection({
      ...selection,
      selectedLogIds: nextLogs,
      selectedExperienceIds: nextExpIds,
      updatedAt: Date.now(),
    });
  };

  const toggleSkill = (skillName: string) => {
    const exists = selection.highlightedSkillNames.some(
      (s) => s.toLowerCase() === skillName.toLowerCase()
    );
    const nextSkills = exists
      ? selection.highlightedSkillNames.filter(
          (s) => s.toLowerCase() !== skillName.toLowerCase()
        )
      : [...selection.highlightedSkillNames, skillName];
    onChangeSelection({
      ...selection,
      highlightedSkillNames: nextSkills,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
            {isEn ? "Per-Offer CV Curation (Non-Mutating)" : "Curaduría enfocada para esta oferta"}
          </h2>
          <p className="text-[14px] text-text-secondary">
            {isEn
              ? "Filter and reorder real vault items for this offer without changing your original Experiences or Logbook. Feeds the canonical CvExportDocument."
              : "Filtra y reordena elementos reales solo para esta postulación sin modificar tus Experiencias ni Bitácora. Alimenta el CvExportDocument canónico (PDF, DOCX y Markdown)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void onSaveSelection()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? (isEn ? "Saving..." : "Guardando...") : isEn ? "Save selection" : "Guardar selección"}</span>
            </button>
          )}

          {entitlements.canLaunchFocusedExportForOffer ? (
            <button
              type="button"
              onClick={() => onOpenCanonicalExport(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? "Export Focused CV (PDF / DOCX / MD)" : "Exportar CV enfocado (PDF / DOCX / MD)"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenCanonicalExport(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEn ? "Export Base CV" : "Exportar CV base (PDF / DOCX / MD)"}</span>
            </button>
          )}
        </div>
      </div>

      {!entitlements.canLaunchFocusedExportForOffer && entitlements.reason && (
        <div className="p-4 rounded-[9px] border border-border bg-canvas flex items-start gap-2.5 text-[13px] text-text-primary">
          <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <p>{entitlements.reason}</p>
        </div>
      )}

      {/* Optional Headline & Summary tailored for this vacancy */}
      <div className="grid grid-cols-1 gap-3">
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Tailored Headline (optional)" : "Titular adaptado para esta vacante (opcional)"}
          </label>
          <input
            type="text"
            value={selection.headline || ""}
            onChange={(e) =>
              onChangeSelection({
                ...selection,
                headline: e.target.value,
                updatedAt: Date.now(),
              })
            }
            placeholder={offer.role || user?.title || ""}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Tailored Summary (optional)" : "Resumen profesional enfocado (opcional)"}
          </label>
          <textarea
            rows={3}
            value={selection.targetSummary || ""}
            onChange={(e) =>
              onChangeSelection({
                ...selection,
                targetSummary: e.target.value,
                updatedAt: Date.now(),
              })
            }
            placeholder={user?.bio || ""}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
          />
        </div>
      </div>

      {/* Verified Skills Only */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
            {isEn
              ? "Verified vault skills to highlight"
              : "Habilidades verificadas de tu bóveda a destacar"}
          </h3>
          <span className="text-[12px] font-mono tabular-nums text-text-secondary">
            {selection.highlightedSkillNames.length} {isEn ? "selected" : "seleccionadas"}
          </span>
        </div>
        {vaultSkillCatalog.length === 0 ? (
          <p className="text-[14px] text-text-secondary">
            {isEn
              ? "Add skills in your profile or experiences to highlight them here."
              : "Agrega habilidades en tu perfil o experiencias para seleccionarlas aquí."}
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {vaultSkillCatalog.map((skill) => {
              const selected = selection.highlightedSkillNames.some(
                (s) => s.toLowerCase() === skill.name.toLowerCase()
              );
              return (
                <button
                  key={skill.name}
                  type="button"
                  onClick={() => toggleSkill(skill.name)}
                  className={`inline-flex items-center gap-1 rounded-full px-[9px] py-[3px] font-mono text-[12px] border transition-colors ${
                    selected
                      ? "bg-accent-subtle border-border-strong text-accent font-medium"
                      : "bg-canvas border-border text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                  }`}
                >
                  {selected && <Check className="w-3 h-3" />}
                  <span>{skill.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Experiences & Achievements selector + ordering */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
            {isEn
              ? "Experiences and achievements order"
              : "Experiencias y logros incluidos (orden exclusivo para esta oferta)"}
          </h3>
          <span className="text-[12px] font-mono tabular-nums text-text-secondary">
            {selection.selectedExperienceIds.length} exp · {selection.selectedLogIds.length} {isEn ? "logs" : "logros"}
          </span>
        </div>

        {orderedExperiences.length === 0 ? (
          <p className="text-[14px] text-text-secondary">
            {isEn
              ? "No experiences in your vault yet."
              : "Aún no tienes experiencias registradas en tu bóveda."}
          </p>
        ) : (
          <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas">
            {orderedExperiences.map((exp, idx) => {
              const expChecked = selection.selectedExperienceIds.includes(exp.id);
              const expLogs = getExperienceChildLogs(exp, activeLogs);

              return (
                <div key={exp.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={expChecked}
                        onChange={() => toggleExperience(exp.id)}
                        className="rounded border-border-strong accent-[#E85D2A]"
                      />
                      <span className="font-heading text-[16px] font-semibold text-text-primary truncate">
                        {exp.role} · {exp.company}
                      </span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveExperience(exp.id, -1)}
                        className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-30"
                        aria-label={isEn ? "Move up" : "Subir"}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedExperiences.length - 1}
                        onClick={() => moveExperience(exp.id, 1)}
                        className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-30"
                        aria-label={isEn ? "Move down" : "Bajar"}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expLogs.length > 0 && (
                    <div className="pl-6 space-y-1.5">
                      {expLogs.map((log) => {
                        const checked = selection.selectedLogIds.includes(log.id);
                        return (
                          <label
                            key={log.id}
                            className="flex items-start gap-2 cursor-pointer text-[14px] text-text-secondary hover:text-text-primary"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleLog(log.id, exp.id)}
                              className="mt-1 rounded border-border-strong accent-[#E85D2A]"
                            />
                            <span className="leading-[1.5]">
                              {log.title || log.logro || log.impact}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
