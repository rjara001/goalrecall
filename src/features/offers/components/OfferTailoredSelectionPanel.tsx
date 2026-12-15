import React, { useMemo } from "react";
import { ArrowDown, ArrowUp, Check, Download, FileText, Lock, RotateCcw, Save, Sparkles } from "lucide-react";
import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { OfferCvValidationResult, OfferTailoredSelection } from "../../../types/offer";
import { OfferCvValidationPanel } from "./OfferCvValidationPanel";
import {
  compareLogEntriesByOrder,
  getExperienceChildLogs,
  isLogIncludedInCv,
} from "../../../utils/bulletToLogMapper";
import { formatExperiencePeriod } from "../../../utils/experienceDateUtils";
import {
  TimelineOverlapConflict,
  applyOverlapResolutionToConfig,
  buildOverlapSelectableItems,
  detectTimelineOverlaps,
  getReferenceMonthIndex,
  isPersonalProjectsOrganization,
  mergeActiveAndPrioritizedConflicts,
  normalizeOrganizationKey,
  removeConflictResolutionFromConfig,
  resolveItemMonthSpan,
} from "../../../utils/overlapDetector";
import {
  DisplayedOverlapConflict,
  OverlapGranularOrgGroup,
  TimelineOverlapBanner,
} from "../../../components/TimelineOverlapBanner";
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
  cvValidation?: OfferCvValidationResult | null;
  isCvValidationStale?: boolean;
  isValidatingCv?: boolean;
  cvValidationError?: string | null;
  canValidateCv?: boolean;
  cvValidationDisabledReason?: string;
  onValidateCv?: () => void;
  cvValidationScopeNote?: string;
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
  cvValidation,
  isCvValidationStale = false,
  isValidatingCv = false,
  cvValidationError = null,
  canValidateCv = true,
  cvValidationDisabledReason,
  onValidateCv,
  cvValidationScopeNote,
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

  const effectiveSelectedLogIds = useMemo(
    () =>
      selection.selectedLogIds !== undefined
        ? selection.selectedLogIds
        : selection.selectedAchievementIds || [],
    [selection.selectedLogIds, selection.selectedAchievementIds]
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
        (offer.honestAlignment?.gap || []).map((g) =>
          (typeof g.requirementLabel === "string" ? g.requirementLabel : "").trim().toLowerCase()
        )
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

  const nowMonthIndex = useMemo(() => getReferenceMonthIndex(), []);

  const selectedOverlapItems = useMemo(
    () =>
      buildOverlapSelectableItems({
        experiences: activeExps,
        logs: activeLogs,
        selectedExperienceIds: selection.selectedExperienceIds,
        selectedLogIds: effectiveSelectedLogIds,
      }),
    [activeExps, activeLogs, selection.selectedExperienceIds, effectiveSelectedLogIds]
  );

  const activeOverlapResult = useMemo(
    () =>
      detectTimelineOverlaps(selectedOverlapItems, {
        offer,
        language,
      }),
    [selectedOverlapItems, offer, language]
  );

  const baselineOverlapItems = useMemo(
    () =>
      buildOverlapSelectableItems({
        experiences: activeExps,
        logs: activeLogs,
        selectedExperienceIds: activeExps.map((e) => e.id),
      }),
    [activeExps, activeLogs]
  );

  const baselineOverlapResult = useMemo(
    () =>
      detectTimelineOverlaps(baselineOverlapItems, {
        offer,
        language,
      }),
    [baselineOverlapItems, offer, language]
  );

  const resolveOrgScopeInConflict = (
    conflict: TimelineOverlapConflict,
    orgKey: string
  ): { expIds: string[]; exps: WorkExperience[]; logs: LogEntry[] } => {
    const normalizedOrg = normalizeOrganizationKey(orgKey);
    const orgDetail = conflict.organizations.find(
      (o) => o.organizationKey === normalizedOrg
    );
    const matchingExps = activeExps.filter((exp) => {
      if (isPersonalProjectsOrganization(exp.company, exp.isPersonalProjects)) {
        return false;
      }
      if (normalizeOrganizationKey(exp.company) !== normalizedOrg) return false;
      if (orgDetail?.experienceIds.includes(exp.id)) return true;
      const span = resolveItemMonthSpan(
        {
          kind: "experience",
          startDate: exp.startDate,
          endDate: exp.endDate,
          isCurrent: exp.isCurrent,
        },
        nowMonthIndex
      );
      if (!span) return false;
      return (
        span.startMonthIndex <= conflict.endMonthIndex &&
        span.endMonthIndex >= conflict.startMonthIndex
      );
    });

    const expIdSet = new Set(matchingExps.map((e) => e.id));
    const logById = new Map<string, LogEntry>();

    matchingExps.forEach((exp) => {
      getExperienceChildLogs(exp, activeLogs).forEach((l) => logById.set(l.id, l));
    });

    activeLogs.forEach((l) => {
      if (isPersonalProjectsOrganization(l.client, false)) return;
      if (orgDetail?.logIds.includes(l.id)) {
        logById.set(l.id, l);
        return;
      }
      if (normalizeOrganizationKey(l.client) === normalizedOrg && !l.experienceId) {
        const span = resolveItemMonthSpan({ kind: "log", date: l.date }, nowMonthIndex);
        if (
          span &&
          span.startMonthIndex <= conflict.endMonthIndex &&
          span.endMonthIndex >= conflict.startMonthIndex
        ) {
          logById.set(l.id, l);
        }
      }
    });

    return {
      expIds: Array.from(expIdSet),
      exps: matchingExps,
      logs: Array.from(logById.values()).sort(compareLogEntriesByOrder),
    };
  };

  const displayedConflicts: DisplayedOverlapConflict[] = useMemo(() => {
    const merged = mergeActiveAndPrioritizedConflicts(
      activeOverlapResult.conflicts,
      baselineOverlapResult.conflicts,
      selection.parallelHandlingMode
    );

    const selectedExpSet = new Set(selection.selectedExperienceIds);
    const selectedLogSet = new Set(effectiveSelectedLogIds);

    return merged.map(({ conflict, isCurrentlyOverlapping, activeResolution }) => {
      const granularGroups: OverlapGranularOrgGroup[] = conflict.organizations.map((org) => {
        const scope = resolveOrgScopeInConflict(conflict, org.organizationKey);
        const primaryExp = scope.exps[0] || null;
        return {
          organizationKey: org.organizationKey,
          displayName: org.displayName,
          experience: primaryExp
            ? {
                id: primaryExp.id,
                role: primaryExp.role,
                period: formatExperiencePeriod(primaryExp, {
                  language,
                  emptyLabel: "",
                }),
                isSelected: selectedExpSet.has(primaryExp.id),
              }
            : null,
          achievements: scope.logs.map((l) => ({
            id: l.id,
            label: (l.title || l.logro || l.impact || l.project || "").trim(),
            date: l.date || "",
            isSelected: selectedLogSet.has(l.id),
            experienceId: l.experienceId || primaryExp?.id,
          })),
        };
      });

      return {
        conflict,
        isCurrentlyOverlapping,
        activeResolution,
        granularGroups,
      };
    });
  }, [
    activeOverlapResult.conflicts,
    baselineOverlapResult.conflicts,
    selection.parallelHandlingMode,
    selection.selectedExperienceIds,
    effectiveSelectedLogIds,
    activeExps,
    activeLogs,
    language,
    nowMonthIndex,
  ]);

  const handlePrioritizeOrganization = (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => {
    const normalizedPrimary = normalizeOrganizationKey(primaryOrgKey);
    const nextExpSet = new Set(selection.selectedExperienceIds);
    const nextLogSet = new Set(effectiveSelectedLogIds);

    conflict.organizations.forEach((org) => {
      const scope = resolveOrgScopeInConflict(conflict, org.organizationKey);
      if (org.organizationKey === normalizedPrimary) {
        scope.expIds.forEach((id) => nextExpSet.add(id));
        const hasAnySelectedLog = scope.logs.some((l) => nextLogSet.has(l.id));
        if (!hasAnySelectedLog && scope.logs.length > 0) {
          const cvLogs = scope.logs.filter((l) => isLogIncludedInCv(l));
          (cvLogs.length > 0 ? cvLogs : scope.logs).forEach((l) =>
            nextLogSet.add(l.id)
          );
        }
      } else {
        scope.expIds.forEach((id) => nextExpSet.delete(id));
        scope.logs.forEach((l) => nextLogSet.delete(l.id));
      }
    });

    const nextLogIds = Array.from(nextLogSet);
    const nextParallelConfig = applyOverlapResolutionToConfig(
      selection.parallelHandlingMode,
      {
        conflictId: conflict.id,
        periodLabel: conflict.periodLabel,
        mode: "prioritize_one",
        primaryOrganizationKey: normalizedPrimary,
        parallelOrganizationKeys: [],
        excludedOrganizationKeys: conflict.organizations
          .map((o) => o.organizationKey)
          .filter((k) => k !== normalizedPrimary),
        resolvedAt: Date.now(),
      },
      activeExps
    );

    onChangeSelection({
      ...selection,
      selectedExperienceIds: Array.from(nextExpSet),
      selectedLogIds: nextLogIds,
      selectedAchievementIds: nextLogIds,
      parallelHandlingMode: nextParallelConfig,
      updatedAt: Date.now(),
    });
  };

  const handleKeepBothParallel = (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => {
    const normalizedPrimary = normalizeOrganizationKey(primaryOrgKey);
    const nextExpSet = new Set(selection.selectedExperienceIds);
    const nextLogSet = new Set(effectiveSelectedLogIds);

    conflict.organizations.forEach((org) => {
      const scope = resolveOrgScopeInConflict(conflict, org.organizationKey);
      scope.expIds.forEach((id) => nextExpSet.add(id));
      const hasAnySelectedLog = scope.logs.some((l) => nextLogSet.has(l.id));
      if (!hasAnySelectedLog && scope.logs.length > 0) {
        const cvLogs = scope.logs.filter((l) => isLogIncludedInCv(l));
        (cvLogs.length > 0 ? cvLogs : scope.logs).forEach((l) =>
          nextLogSet.add(l.id)
        );
      }
    });

    const parallelOrgKeys = conflict.organizations
      .map((o) => o.organizationKey)
      .filter((k) => k !== normalizedPrimary);

    const nextLogIds = Array.from(nextLogSet);
    const nextParallelConfig = applyOverlapResolutionToConfig(
      selection.parallelHandlingMode,
      {
        conflictId: conflict.id,
        periodLabel: conflict.periodLabel,
        mode: "explicit_parallel",
        primaryOrganizationKey: normalizedPrimary,
        parallelOrganizationKeys: parallelOrgKeys,
        resolvedAt: Date.now(),
      },
      activeExps
    );

    onChangeSelection({
      ...selection,
      selectedExperienceIds: Array.from(nextExpSet),
      selectedLogIds: nextLogIds,
      selectedAchievementIds: nextLogIds,
      parallelHandlingMode: nextParallelConfig,
      updatedAt: Date.now(),
    });
  };

  const handleResetConflictToManual = (conflict: TimelineOverlapConflict) => {
    const nextExpSet = new Set(selection.selectedExperienceIds);
    const nextLogSet = new Set(effectiveSelectedLogIds);

    conflict.organizations.forEach((org) => {
      const scope = resolveOrgScopeInConflict(conflict, org.organizationKey);
      scope.expIds.forEach((id) => nextExpSet.add(id));
      const hasAnySelectedLog = scope.logs.some((l) => nextLogSet.has(l.id));
      if (!hasAnySelectedLog && scope.logs.length > 0) {
        const cvLogs = scope.logs.filter((l) => isLogIncludedInCv(l));
        (cvLogs.length > 0 ? cvLogs : scope.logs).forEach((l) =>
          nextLogSet.add(l.id)
        );
      }
    });

    const nextLogIds = Array.from(nextLogSet);
    const nextParallelConfig = removeConflictResolutionFromConfig(
      selection.parallelHandlingMode,
      conflict.id,
      activeExps
    );

    onChangeSelection({
      ...selection,
      selectedExperienceIds: Array.from(nextExpSet),
      selectedLogIds: nextLogIds,
      selectedAchievementIds: nextLogIds,
      parallelHandlingMode: nextParallelConfig,
      updatedAt: Date.now(),
    });
  };

  const toggleExperience = (expId: string, conflictContext?: TimelineOverlapConflict) => {
    const exists = selection.selectedExperienceIds.includes(expId);
    const nextExpIds = exists
      ? selection.selectedExperienceIds.filter((id) => id !== expId)
      : [...selection.selectedExperienceIds, expId];

    let nextParallelConfig = selection.parallelHandlingMode;
    const touchedConflicts = conflictContext
      ? [conflictContext]
      : baselineOverlapResult.conflicts.filter((c) =>
          c.organizations.some((o) => o.experienceIds.includes(expId))
        );

    for (const c of touchedConflicts) {
      if (nextParallelConfig?.resolutionsByConflict?.[c.id]?.mode === "prioritize_one") {
        nextParallelConfig = applyOverlapResolutionToConfig(
          nextParallelConfig,
          {
            conflictId: c.id,
            periodLabel: c.periodLabel,
            mode: "manual",
            primaryOrganizationKey: c.suggestedPrimaryOrgKey,
            parallelOrganizationKeys: [],
            resolvedAt: Date.now(),
          },
          activeExps
        );
      }
    }

    onChangeSelection({
      ...selection,
      selectedExperienceIds: nextExpIds,
      selectedAchievementIds: effectiveSelectedLogIds,
      parallelHandlingMode: nextParallelConfig,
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

  const toggleLog = (
    logId: string,
    expId?: string,
    conflictContext?: TimelineOverlapConflict
  ) => {
    const exists = effectiveSelectedLogIds.includes(logId);
    const nextLogs = exists
      ? effectiveSelectedLogIds.filter((id) => id !== logId)
      : [...effectiveSelectedLogIds, logId];
    const nextExpIds =
      !exists && expId && !selection.selectedExperienceIds.includes(expId)
        ? [...selection.selectedExperienceIds, expId]
        : selection.selectedExperienceIds;

    let nextParallelConfig = selection.parallelHandlingMode;
    const touchedConflicts = conflictContext
      ? [conflictContext]
      : baselineOverlapResult.conflicts.filter((c) =>
          c.organizations.some(
            (o) => o.logIds.includes(logId) || (expId ? o.experienceIds.includes(expId) : false)
          )
        );

    for (const c of touchedConflicts) {
      if (nextParallelConfig?.resolutionsByConflict?.[c.id]?.mode === "prioritize_one") {
        nextParallelConfig = applyOverlapResolutionToConfig(
          nextParallelConfig,
          {
            conflictId: c.id,
            periodLabel: c.periodLabel,
            mode: "manual",
            primaryOrganizationKey: c.suggestedPrimaryOrgKey,
            parallelOrganizationKeys: [],
            resolvedAt: Date.now(),
          },
          activeExps
        );
      }
    }

    onChangeSelection({
      ...selection,
      selectedLogIds: nextLogs,
      selectedAchievementIds: nextLogs,
      selectedExperienceIds: nextExpIds,
      parallelHandlingMode: nextParallelConfig,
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

      {/* Prominent Temporal Overlap Curation Panel */}
      {displayedConflicts.length > 0 && (
        <TimelineOverlapBanner
          conflicts={displayedConflicts}
          parallelConfig={selection.parallelHandlingMode}
          onPrioritizeOrganization={handlePrioritizeOrganization}
          onKeepBothParallel={handleKeepBothParallel}
          onToggleExperienceItem={(conflict, expId) =>
            toggleExperience(expId, conflict)
          }
          onToggleAchievementItem={(conflict, achievementId, expId) =>
            toggleLog(achievementId, expId, conflict)
          }
          onResetConflictToManual={handleResetConflictToManual}
          language={language}
        />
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
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block font-mono text-[12px] text-text-secondary">
              {isEn ? "Tailored Summary (optional)" : "Resumen profesional enfocado (opcional)"}
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {Boolean(offer.tailoredSummary?.trim()) &&
                (selection.targetSummary || "").trim() !== offer.tailoredSummary!.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSelection({
                        ...selection,
                        targetSummary: offer.tailoredSummary!.trim(),
                        updatedAt: Date.now(),
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-accent-subtle border border-border-strong text-[11.5px] font-semibold text-accent hover:bg-accent hover:text-accent-text transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {isEn ? "Use AI tailored summary" : "Usar resumen adaptado IA"}
                    </span>
                  </button>
                )}
              {Boolean(selection.targetSummary?.trim()) && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeSelection({
                      ...selection,
                      targetSummary: undefined,
                      updatedAt: Date.now(),
                    })
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border border-border text-[11.5px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>
                    {isEn ? "Restore base summary" : "Restaurar resumen base"}
                  </span>
                </button>
              )}
            </div>
          </div>
          <textarea
            rows={3}
            maxLength={4000}
            value={selection.targetSummary || ""}
            onChange={(e) =>
              onChangeSelection({
                ...selection,
                targetSummary: e.target.value || undefined,
                updatedAt: Date.now(),
              })
            }
            placeholder={
              user?.bio ||
              storedCv?.summary ||
              (isEn
                ? "Leave empty to keep your base profile/CV summary intact..."
                : "Déjalo vacío para mantener intacto el resumen base de tu perfil/CV...")
            }
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
          />
          <p className="mt-1 text-[11.5px] text-text-muted">
            {selection.targetSummary?.trim()
              ? isEn
                ? "Custom summary active for this offer only — your base profile/CV remains untouched."
                : "Resumen personalizado activo solo para esta oferta — tu perfil y CV base permanecen intactos."
              : isEn
                ? "Using your base profile/CV summary intact."
                : "Usando el resumen base de tu perfil/CV intacto."}
          </p>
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
            {selection.selectedExperienceIds.length} exp · {effectiveSelectedLogIds.length} {isEn ? "logs" : "logros"}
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
                        const checked = effectiveSelectedLogIds.includes(log.id);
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

      {onValidateCv && (
        <OfferCvValidationPanel
          validation={cvValidation}
          isStale={isCvValidationStale}
          isBusy={isValidatingCv}
          canValidate={canValidateCv}
          disabledReason={cvValidationDisabledReason}
          errorMessage={cvValidationError}
          onRunValidation={onValidateCv}
          language={language}
          scopeNote={cvValidationScopeNote}
        />
      )}
    </div>
  );
};
