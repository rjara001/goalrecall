import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  GitBranch,
  Layers,
  ListChecks,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  OfferParallelConflictResolution,
  OfferParallelHandlingConfig,
} from "../types/offer";
import {
  TimelineOverlapConflict,
  normalizeOrganizationKey,
} from "../utils/overlapDetector";

export interface OverlapGranularOrgGroup {
  organizationKey: string;
  displayName: string;
  experience: {
    id: string;
    role: string;
    period: string;
    isSelected: boolean;
  } | null;
  achievements: Array<{
    id: string;
    label: string;
    date: string;
    isSelected: boolean;
    experienceId?: string;
  }>;
}

export interface DisplayedOverlapConflict {
  conflict: TimelineOverlapConflict;
  isCurrentlyOverlapping: boolean;
  activeResolution?: OfferParallelConflictResolution;
  granularGroups: OverlapGranularOrgGroup[];
}

export interface TimelineOverlapBannerProps {
  conflicts: DisplayedOverlapConflict[];
  parallelConfig?: OfferParallelHandlingConfig;
  onPrioritizeOrganization: (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => void;
  onKeepBothParallel: (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => void;
  onToggleExperienceItem: (
    conflict: TimelineOverlapConflict,
    expId: string
  ) => void;
  onToggleAchievementItem: (
    conflict: TimelineOverlapConflict,
    achievementId: string,
    experienceId?: string
  ) => void;
  onResetConflictToManual?: (conflict: TimelineOverlapConflict) => void;
  language?: string;
}

function formatOrgList(names: string[], isEn: boolean): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) {
    return `${names[0]} ${isEn ? "and" : "y"} ${names[1]}`;
  }
  const head = names.slice(0, -1).join(", ");
  return `${head} ${isEn ? "and" : "y"} ${names[names.length - 1]}`;
}

export const TimelineOverlapBanner: React.FC<TimelineOverlapBannerProps> = ({
  conflicts,
  onPrioritizeOrganization,
  onKeepBothParallel,
  onToggleExperienceItem,
  onToggleAchievementItem,
  onResetConflictToManual,
  language = "es",
}) => {
  const isEn = language === "en";
  const [manualOpenByConflict, setManualOpenByConflict] = useState<
    Record<string, boolean>
  >({});

  if (conflicts.length === 0) return null;

  return (
    <section
      aria-label={
        isEn
          ? "Temporal curation and parallel activity detection"
          : "Curaduría temporal y detección de actividad paralela"
      }
      className="space-y-3"
      data-testid="timeline-overlap-banner"
    >
      {conflicts.map(({ conflict, isCurrentlyOverlapping, activeResolution, granularGroups }) => {
        const orgNames = conflict.organizations.map((o) => o.displayName);
        const orgListText = formatOrgList(orgNames, isEn);

        const activeMode = activeResolution?.mode;
        const primaryOrgKey =
          activeResolution?.primaryOrganizationKey ||
          conflict.suggestedPrimaryOrgKey;

        const isManualOpen =
          Boolean(manualOpenByConflict[conflict.id]) || activeMode === "manual";

        const parallelTagText = isEn
          ? "Consulting / Parallel Activity"
          : "Consultoría / Actividad paralela";

        return (
          <div
            key={conflict.id}
            className="rounded-[9px] border border-border-strong bg-elevated p-4 sm:p-5 shadow-sm space-y-4"
            data-testid={`overlap-conflict-${conflict.id}`}
          >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[6px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-[16px] sm:text-[18px] font-semibold leading-[1.25] text-text-primary">
                      {isEn
                        ? `Parallel activity detected in ${conflict.periodLabel}`
                        : `Actividad paralela detectada en ${conflict.periodLabel}`}
                    </h3>
                    <span className="font-mono text-[12px] tabular-nums text-text-secondary">
                      {conflict.organizations.length}{" "}
                      {isEn ? "organizations" : "empresas"}
                    </span>
                  </div>

                  <p className="text-[14px] text-text-primary leading-[1.5]">
                    {isEn
                      ? `You selected achievements from different companies in the same period (${orgListText}). To keep an honest, clear timeline in this version, choose how you want to present them:`
                      : `Seleccionaste logros de distintas empresas en el mismo periodo (${orgListText}). Para mantener una cronología clara y honesta en esta versión, elige cómo quieres presentarlos:`}
                  </p>
                </div>
              </div>

              {activeResolution && onResetConflictToManual && (
                <button
                  type="button"
                  onClick={() => onResetConflictToManual(conflict)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-transparent border border-border-strong hover:bg-accent-subtle text-[12px] font-semibold text-text-primary transition-colors shrink-0 self-start cursor-pointer"
                  title={
                    isEn
                      ? "Restore all items from this period for this version"
                      : "Restaurar ambos roles en esta versión"
                  }
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isEn ? "Restore both" : "Restaurar"}</span>
                </button>
              )}
            </div>

            {/* Deterministic Relevance Hint */}
            <div className="px-3.5 py-2.5 rounded-[6px] bg-canvas border border-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2 text-[13px] text-text-primary">
                <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>
                  <span className="font-semibold">
                    {conflict.organizations[0]?.displayName}:
                  </span>{" "}
                  <span className="text-text-secondary">{conflict.suggestionReason}</span>
                </span>
              </div>

              {activeResolution?.mode === "prioritize_one" && (
                <span className="font-mono text-[12px] text-accent font-medium">
                  {isEn
                    ? `Active: ${
                        conflict.organizations.find(
                          (o) =>
                            normalizeOrganizationKey(o.organizationKey) ===
                            normalizeOrganizationKey(primaryOrgKey)
                        )?.displayName || primaryOrgKey
                      } only in this version`
                    : `Activa: solo ${
                        conflict.organizations.find(
                          (o) =>
                            normalizeOrganizationKey(o.organizationKey) ===
                            normalizeOrganizationKey(primaryOrgKey)
                        )?.displayName || primaryOrgKey
                      } en esta versión`}
                </span>
              )}

              {activeResolution?.mode === "explicit_parallel" && isCurrentlyOverlapping && (
                <span className="font-mono text-[12px] text-accent font-medium">
                  {isEn
                    ? "Active: inline parallel label applied"
                    : "Activa: etiqueta paralela aplicada"}
                </span>
              )}
            </div>

            {/* Resolution Actions (Options A, B, C) */}
            <div className="space-y-3 pt-1">
              {/* Option A */}
              <div className="p-3 rounded-[6px] bg-panel border border-border space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary">
                    {isEn
                      ? "Option A — Prioritize one for this version"
                      : "Opción A — Priorizar uno para esta versión"}
                  </span>
                  <span className="font-mono text-[12px] text-text-secondary">
                    {isEn
                      ? "Keeps vault intact"
                      : "Sin alterar tu bóveda"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {conflict.organizations.map((org) => {
                    const isSuggested =
                      org.organizationKey === conflict.suggestedPrimaryOrgKey;
                    const isSelectedPrimaryA =
                      activeMode === "prioritize_one" &&
                      normalizeOrganizationKey(primaryOrgKey) ===
                        org.organizationKey;

                    return (
                      <button
                        key={org.organizationKey}
                        type="button"
                        onClick={() =>
                          onPrioritizeOrganization(conflict, org.organizationKey)
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
                          isSelectedPrimaryA
                            ? "bg-accent text-accent-text shadow-sm"
                            : "bg-elevated hover:bg-accent-subtle border border-border-strong text-text-primary"
                        }`}
                      >
                        {isSelectedPrimaryA && <Check className="w-3.5 h-3.5" />}
                        <span>
                          {isEn
                            ? `Prioritize ${org.displayName}`
                            : `Priorizar ${org.displayName}`}
                        </span>
                        <span
                          className={`font-mono text-[11px] ${
                            isSelectedPrimaryA
                              ? "text-accent-text/90"
                              : "text-text-secondary"
                          }`}
                        >
                          {isSuggested
                            ? isEn
                              ? conflict.suggestionBasis === "offer_fit"
                                ? "· Best fit"
                                : "· Suggested"
                              : conflict.suggestionBasis === "offer_fit"
                                ? "· Mejor encaje"
                                : "· Sugerida"
                            : `· ${org.achievementCount} ${
                                isEn ? "items" : "logros"
                              }`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Option B & Option C buttons */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-[6px] bg-panel border border-border space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                      {isEn
                        ? "Option B — Keep both explicitly parallel"
                        : "Opción B — Mantener ambos como actividad paralela"}
                    </span>
                    <p className="text-[13px] text-text-secondary leading-[1.45]">
                      {isEn
                        ? `Labels secondary org inline as "${parallelTagText}".`
                        : `Etiqueta la empresa secundaria inline como "${parallelTagText}".`}
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onKeepBothParallel(conflict, primaryOrgKey)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
                        activeMode === "explicit_parallel" && isCurrentlyOverlapping
                          ? "bg-accent text-accent-text shadow-sm"
                          : "bg-elevated hover:bg-accent-subtle border border-border-strong text-text-primary"
                      }`}
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? "Keep both as parallel activity"
                          : "Mantener ambos como actividad paralela"}
                      </span>
                    </button>

                    {activeMode === "explicit_parallel" &&
                      conflict.organizations.length >= 2 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="font-mono text-[11px] text-text-secondary">
                            {isEn ? "Primary role:" : "Rol principal:"}
                          </span>
                          {conflict.organizations.map((org) => {
                            const isPrimary =
                              normalizeOrganizationKey(primaryOrgKey) ===
                              org.organizationKey;
                            return (
                              <button
                                key={org.organizationKey}
                                type="button"
                                onClick={() =>
                                  onKeepBothParallel(conflict, org.organizationKey)
                                }
                                className={`px-2 py-0.5 rounded-[4px] font-mono text-[11px] transition-colors cursor-pointer ${
                                  isPrimary
                                    ? "bg-accent-subtle text-accent border border-border-strong font-medium"
                                    : "bg-elevated text-text-secondary border border-border hover:text-text-primary"
                                }`}
                              >
                                {org.displayName}
                                {!isPrimary ? ` (${isEn ? "Parallel" : "Paralela"})` : ""}
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>
                </div>

                <div className="p-3 rounded-[6px] bg-panel border border-border space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                      {isEn
                        ? "Option C — Granular manual selection"
                        : "Opción C — Selección manual granular"}
                    </span>
                    <p className="text-[13px] text-text-secondary leading-[1.45]">
                      {isEn
                        ? "Toggle individual achievements and roles for this version right here."
                        : "Activa o desmarca logros individuales desde aquí con vista previa inmediata."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setManualOpenByConflict((prev) => ({
                        ...prev,
                        [conflict.id]: !isManualOpen,
                      }))
                    }
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
                      isManualOpen
                        ? "bg-accent-subtle border border-border-strong text-accent"
                        : "bg-elevated hover:bg-accent-subtle border border-border-strong text-text-primary"
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>
                      {isManualOpen
                        ? isEn
                          ? "Hide granular selector"
                          : "Ocultar selector granular"
                        : isEn
                          ? "Choose items manually"
                          : "Elegir logros manualmente"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Granular Manual Selection Panel (Option C) */}
              {isManualOpen && granularGroups.length > 0 && (
                <div className="p-3.5 rounded-[6px] bg-canvas border border-border space-y-3">
                  <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary">
                    <Layers className="w-3.5 h-3.5 text-accent" />
                    <span>
                      {isEn
                        ? "Granular selection for this version"
                        : "Selección manual granular para esta versión"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {granularGroups.map((group) => {
                      const selectedLogsCount = group.achievements.filter(
                        (a) => a.isSelected
                      ).length;
                      return (
                        <div
                          key={group.organizationKey}
                          className="p-3 rounded-[6px] bg-elevated border border-border space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-heading text-[15px] font-semibold text-text-primary truncate">
                                {group.displayName}
                              </p>
                              {group.experience && (
                                <p className="font-mono text-[12px] text-text-secondary truncate">
                                  {group.experience.role} · {group.experience.period}
                                </p>
                              )}
                            </div>
                            <span className="font-mono text-[12px] tabular-nums text-text-secondary shrink-0">
                              {selectedLogsCount}/{group.achievements.length}
                            </span>
                          </div>

                          {group.experience && (
                            <label className="flex items-center gap-2 text-[13px] font-semibold text-text-primary cursor-pointer py-1 border-b border-border">
                              <input
                                type="checkbox"
                                checked={group.experience.isSelected}
                                onChange={() =>
                                  onToggleExperienceItem(conflict, group.experience!.id)
                                }
                                className="rounded border-border-strong accent-accent cursor-pointer"
                              />
                              <span>
                                {isEn
                                  ? "Include this role in CV"
                                  : "Incluir experiencia en esta versión"}
                              </span>
                            </label>
                          )}

                          {group.achievements.length === 0 ? (
                            <p className="text-[12px] text-text-muted italic">
                              {isEn
                                ? "Role uses summary or legacy CV bullets."
                                : "Usa resumen o viñetas base de la experiencia."}
                            </p>
                          ) : (
                            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                              {group.achievements.map((item) => (
                                <label
                                  key={item.id}
                                  className="flex items-start gap-2 text-[13px] text-text-secondary hover:text-text-primary cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={item.isSelected}
                                    onChange={() =>
                                      onToggleAchievementItem(
                                        conflict,
                                        item.id,
                                        item.experienceId
                                      )
                                    }
                                    className="mt-1 rounded border-border-strong accent-accent shrink-0 cursor-pointer"
                                  />
                                  <span className="leading-[1.4]">
                                    {item.label}
                                    {item.date && (
                                      <span className="ml-1.5 font-mono text-[11px] text-text-muted tabular-nums">
                                        ({item.date})
                                      </span>
                                    )}
                                  </span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
};
