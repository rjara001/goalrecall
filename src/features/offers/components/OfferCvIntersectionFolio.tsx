import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Highlighter,
  Pencil,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  CanonicalOfferCvSnapshot,
  HighlightMatchLevel,
  HighlightSpan,
  LogEntry,
  OfferDraft,
  OfferParallelConflictResolution,
  OfferParallelHandlingConfig,
  SignalCategory,
  WorkExperience,
} from "../../../types";
import { getExperienceSelectableBullets } from "../../cv-export/services/cvExportBuilder";
import {
  applyOverlapResolutionToConfig,
  buildOverlapSelectableItems,
  detectTimelineOverlaps,
  removeConflictResolutionFromConfig,
} from "../../../utils/overlapDetector";

export interface OfferCvIntersectionFolioProps {
  snapshot: CanonicalOfferCvSnapshot;
  draft: OfferDraft;
  experiences: WorkExperience[];
  logs: LogEntry[];
  onChangeDraft: (updater: (prev: OfferDraft) => OfferDraft) => void;
  onFocusStep?: (step: 2 | 3) => void;
  isEn?: boolean;
}

const CATEGORY_LABEL_ES: Record<SignalCategory, string> = {
  competencia: "Competencia",
  dominio: "Dominio",
  entorno: "Entorno",
  habilitacion: "Habilitación",
};

const CATEGORY_LABEL_EN: Record<SignalCategory, string> = {
  competencia: "Competency",
  dominio: "Domain",
  entorno: "Environment",
  habilitacion: "Credential",
};

const HighlightedText: React.FC<{
  text: string;
  spans?: HighlightSpan[];
  showHighlights: boolean;
}> = ({ text, spans, showHighlights }) => {
  if (!showHighlights || !spans || spans.length === 0) {
    return <>{text}</>;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < spans.length; i++) {
    const sp = spans[i];
    if (sp.start < cursor || sp.end > text.length || sp.start >= sp.end) {
      continue;
    }
    if (sp.start > cursor) {
      parts.push(
        <React.Fragment key={`t-${i}-${cursor}`}>
          {text.slice(cursor, sp.start)}
        </React.Fragment>
      );
    }
    const cls =
      sp.matchLevel === "direct"
        ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 rounded px-0.5 border-b border-emerald-500/60"
        : sp.matchLevel === "adjacent"
          ? "bg-amber-500/20 text-amber-900 dark:text-amber-200 rounded px-0.5 border-b border-amber-500/60"
          : "text-text-muted";
    parts.push(
      <mark key={`m-${i}-${sp.start}`} className={cls}>
        {text.slice(sp.start, sp.end)}
      </mark>
    );
    cursor = sp.end;
  }

  if (cursor < text.length) {
    parts.push(
      <React.Fragment key={`tail-${cursor}`}>
        {text.slice(cursor)}
      </React.Fragment>
    );
  }

  return <>{parts}</>;
};

export const OfferCvIntersectionFolio: React.FC<
  OfferCvIntersectionFolioProps
> = ({
  snapshot,
  draft,
  experiences,
  logs,
  onChangeDraft,
  onFocusStep,
  isEn = false,
}) => {
  const [editingBlockKey, setEditingBlockKey] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>("");
  const [expandedDimmedIds, setExpandedDimmedIds] = useState<Record<string, boolean>>({});

  const { document: doc, intersection, showHighlights } = snapshot;
  const activeExps = useMemo(
    () => experiences.filter((e) => !e.deletedAt),
    [experiences]
  );
  const activeLogs = useMemo(() => logs.filter((l) => !l.deletedAt), [logs]);

  const hiddenExpSet = useMemo(
    () => new Set(draft.visibility.hiddenExperienceIds),
    [draft.visibility.hiddenExperienceIds]
  );

  // Detect timeline overlaps for visible experiences
  const overlapConflicts = useMemo(() => {
    const visibleExps = activeExps.filter((e) => !hiddenExpSet.has(e.id));
    const items = buildOverlapSelectableItems({
      experiences: visibleExps,
      logs: activeLogs,
      selectedExperienceIds: visibleExps.map((e) => e.id),
    });
    return detectTimelineOverlaps(items).conflicts;
  }, [activeExps, activeLogs, hiddenExpSet]);

  const startInlineEdit = (key: string, currentValue: string) => {
    setEditingBlockKey(key);
    setEditingValue(currentValue);
    onFocusStep?.(3);
  };

  const cancelInlineEdit = () => {
    setEditingBlockKey(null);
    setEditingValue("");
  };

  const saveSummaryEdit = () => {
    const nextVal = editingValue.trim();
    onChangeDraft((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        summary: nextVal,
      },
    }));
    cancelInlineEdit();
  };

  const saveRoleEdit = (expId: string) => {
    const nextVal = editingValue.trim();
    onChangeDraft((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        experienceRoles: {
          ...(prev.overrides.experienceRoles || {}),
          [expId]: nextVal,
        },
      },
    }));
    cancelInlineEdit();
  };

  const saveBulletEdit = (bulletId: string) => {
    const nextVal = editingValue.trim();
    onChangeDraft((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        bullets: {
          ...(prev.overrides.bullets || {}),
          [bulletId]: nextVal,
        },
      },
    }));
    cancelInlineEdit();
  };

  const toggleShowHighlights = (nextShow: boolean) => {
    onChangeDraft((prev) => ({
      ...prev,
      visibility: {
        ...prev.visibility,
        showHighlights: nextShow,
      },
    }));
  };

  const toggleExperienceVisibility = (expId: string) => {
    onChangeDraft((prev) => {
      const hidden = new Set(prev.visibility.hiddenExperienceIds);
      if (hidden.has(expId)) {
        hidden.delete(expId);
      } else {
        hidden.add(expId);
      }
      return {
        ...prev,
        visibility: {
          ...prev.visibility,
          hiddenExperienceIds: Array.from(hidden),
        },
      };
    });
  };

  const handleResolveConflict = (
    conflictId: string,
    strategy: "prioritize_one" | "explicit_parallel",
    primaryOrgKey?: string
  ) => {
    const conflict = overlapConflicts.find((c) => c.id === conflictId);
    if (!conflict) return;
    const allOrgKeys = conflict.organizations.map((o) => o.organizationKey);
    const resolution: OfferParallelConflictResolution = {
      conflictId: conflict.id,
      periodLabel: conflict.periodLabel,
      mode: strategy,
      ...(strategy === "prioritize_one" && primaryOrgKey
        ? {
            primaryOrganizationKey: primaryOrgKey,
            parallelOrganizationKeys: [],
            excludedOrganizationKeys: allOrgKeys.filter((k) => k !== primaryOrgKey),
          }
        : {
            parallelOrganizationKeys: allOrgKeys,
          }),
      resolvedAt: Date.now(),
    };
    onChangeDraft((prev) => {
      const updated = applyOverlapResolutionToConfig(
        prev.parallelResolution,
        resolution,
        activeExps
      );
      return {
        ...prev,
        parallelResolution: updated,
      };
    });
  };

  const handleClearConflict = (conflictId: string) => {
    onChangeDraft((prev) => {
      if (!prev.parallelResolution) return prev;
      return {
        ...prev,
        parallelResolution: removeConflictResolutionFromConfig(
          prev.parallelResolution,
          conflictId,
          activeExps
        ),
      };
    });
  };

  const matchBadge = (level: HighlightMatchLevel) => {
    if (!showHighlights) return null;
    if (level === "direct") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
          {isEn ? "Direct fit" : "Encaje directo"}
        </span>
      );
    }
    if (level === "adjacent") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          {isEn ? "Transferable" : "Transferible"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-elevated text-text-muted border border-border">
        {isEn ? "Low weight for this role" : "Sin peso para este rol"}
      </span>
    );
  };

  return (
    <section
      id="offer-flow-step-2"
      className="space-y-4"
    >
      {/* Bar: Step 2 & 3 header + global toggle Marcas y colores / Texto limpio */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-[10px] bg-surface border border-border">
        <div className="flex items-center gap-2 text-[12px] font-medium text-text-primary">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-accent/15 text-accent text-[11px] font-semibold">
            2
          </span>
          <span>
            {isEn
              ? "Intersection & inline refinement on your full CV"
              : "Intersección y re-redacción inline sobre tu CV completo"}
          </span>
          <span className="text-text-muted hidden md:inline">
            · {isEn ? "Click any text to reframe without altering your base vault" : "Haz clic en cualquier bloque para reencuadrar sin mutar tu bóveda"}
          </span>
        </div>

        <div
          role="group"
          aria-label={isEn ? "Highlight display mode" : "Modo de visualización"}
          className="inline-flex items-center p-0.5 rounded-[8px] bg-elevated border border-border shrink-0"
        >
          <button
            type="button"
            onClick={() => toggleShowHighlights(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
              showHighlights
                ? "bg-surface text-text-primary shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>{isEn ? "Marks & colors" : "Marcas y colores"}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleShowHighlights(false)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
              !showHighlights
                ? "bg-surface text-text-primary shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isEn ? "Clean text" : "Texto limpio"}</span>
          </button>
        </div>
      </div>

      {/* Contextual date-overlap resolution */}
      {overlapConflicts.length > 0 && (
        <div
          id="offer-flow-step-3"
          className="rounded-[10px] border border-amber-500/35 bg-amber-500/5 p-3 space-y-2"
        >
          <div className="flex items-center gap-2 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {isEn
                ? `${overlapConflicts.length} overlapping role period(s) detected`
                : `${overlapConflicts.length} solape(s) de fechas detectado(s)`}
            </span>
          </div>
          {overlapConflicts.map((conflict) => {
            const existing =
              draft.parallelResolution?.resolutionsByConflict?.[conflict.id];
            return (
              <div
                key={conflict.id}
                className="flex flex-wrap items-center justify-between gap-2 text-[12px] bg-surface/80 rounded-[8px] px-3 py-2 border border-border"
              >
                <span className="text-text-secondary">
                  {conflict.organizations.map((o) => o.displayName).join(" ↔ ")}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleResolveConflict(conflict.id, "explicit_parallel")
                    }
                    className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                      existing?.mode === "explicit_parallel"
                        ? "bg-accent text-accent-text border-accent"
                        : "bg-elevated border-border text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {isEn ? "Mark as parallel" : "Marcar en paralelo"}
                  </button>
                  {conflict.organizations.map((org) => (
                    <button
                      key={org.organizationKey}
                      type="button"
                      onClick={() =>
                        handleResolveConflict(
                          conflict.id,
                          "prioritize_one",
                          org.organizationKey
                        )
                      }
                      className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                        existing?.mode === "prioritize_one" &&
                        existing.primaryOrganizationKey === org.organizationKey
                          ? "bg-accent text-accent-text border-accent"
                          : "bg-elevated border-border text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      {isEn
                        ? `Prioritize ${org.displayName}`
                        : `Priorizar ${org.displayName}`}
                    </button>
                  ))}
                  {existing && (
                    <button
                      type="button"
                      onClick={() => handleClearConflict(conflict.id)}
                      className="px-2 py-1 rounded text-[11px] text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      {isEn ? "Reset" : "Restaurar"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main 2-column layout: Folio (left) + Read-only Margin Lens (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Folio */}
        <div
          id={overlapConflicts.length === 0 ? "offer-flow-step-3" : undefined}
          className="lg:col-span-8 rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-5 shadow-sm"
        >
          {/* Candidate header */}
          <header className="border-b border-border pb-4 space-y-1">
            <h3 className="text-[20px] font-bold text-text-primary">
              {doc.contact.name || (isEn ? "Candidate" : "Candidato")}
            </h3>
            {doc.contact.headline && (
              <p className="text-[13px] font-medium text-text-secondary">
                {doc.contact.headline}
              </p>
            )}
            <p className="text-[12px] text-text-muted">
              {[
                doc.contact.location,
                doc.contact.email,
                doc.contact.phone,
                doc.contact.linkedin,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </header>

          {/* Summary */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-text-secondary">
                {doc.labels.summary}
              </h4>
              <div className="flex items-center gap-2">
                {draft.overrides.summary !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDraft((prev) => {
                        const { summary: _removed, ...rest } = prev.overrides;
                        return { ...prev, overrides: rest };
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isEn ? "Restore" : "Restaurar"}</span>
                  </button>
                )}
                {editingBlockKey !== "summary" && (
                  <button
                    type="button"
                    onClick={() => startInlineEdit("summary", doc.summary)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{isEn ? "Edit" : "Re-redactar"}</span>
                  </button>
                )}
              </div>
            </div>

            {editingBlockKey === "summary" ? (
              <div className="space-y-2">
                <textarea
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  rows={4}
                  className="w-full rounded-[8px] border border-border bg-elevated p-2.5 text-[13px] text-text-primary focus:outline-none focus:border-accent"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={saveSummaryEdit}
                    className="px-3 py-1 rounded-[6px] bg-accent text-accent-text text-[12px] font-medium cursor-pointer"
                  >
                    {isEn ? "Apply to draft" : "Aplicar al borrador"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelInlineEdit}
                    className="px-3 py-1 rounded-[6px] bg-elevated text-text-secondary text-[12px] cursor-pointer"
                  >
                    {isEn ? "Cancel" : "Cancelar"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-text-primary">
                <HighlightedText
                  text={doc.summary || (isEn ? "No summary yet." : "Sin resumen aún.")}
                  spans={intersection.spansByBlock["summary"]}
                  showHighlights={showHighlights}
                />
              </p>
            )}
          </div>

          {/* Experiences (full CV, collapsible by role) */}
          <div className="space-y-3">
            <h4 className="text-[12px] font-bold uppercase tracking-wider text-text-secondary">
              {doc.labels.experiences}
            </h4>

            <div className="space-y-3">
              {activeExps.map((exp) => {
                const isHidden = hiddenExpSet.has(exp.id);
                const docExp = doc.experiences.find((d) => d.id === exp.id);
                const level: HighlightMatchLevel =
                  intersection.experienceMatchLevel[exp.id] || "dimmed";
                const isCollapsed =
                  isHidden ||
                  (level === "dimmed" && !expandedDimmedIds[exp.id]);

                const roleText =
                  docExp?.role ||
                  draft.overrides.experienceRoles?.[exp.id] ||
                  exp.role;
                const selectableBullets = getExperienceSelectableBullets(
                  exp,
                  activeLogs,
                  true
                );

                const borderClass = !showHighlights
                  ? "border-border"
                  : level === "direct"
                    ? "border-emerald-500/40 bg-emerald-500/[0.02]"
                    : level === "adjacent"
                      ? "border-amber-500/40 bg-amber-500/[0.02]"
                      : "border-border/70 opacity-80";

                return (
                  <article
                    key={exp.id}
                    className={`rounded-[10px] border p-3.5 transition-colors space-y-2 ${borderClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {level === "dimmed" && !isHidden && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedDimmedIds((prev) => ({
                                  ...prev,
                                  [exp.id]: !prev[exp.id],
                                }))
                              }
                              className="text-text-muted hover:text-text-primary cursor-pointer"
                              aria-label={isEn ? "Toggle role" : "Plegar o desplegar rol"}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          )}

                          {editingBlockKey === `role:${exp.id}` ? (
                            <div className="flex flex-wrap items-center gap-1.5 w-full">
                              <input
                                type="text"
                                value={editingValue}
                                onChange={(e) => setEditingValue(e.target.value)}
                                className="flex-1 min-w-[200px] rounded-[6px] border border-border bg-elevated px-2.5 py-1 text-[13px] text-text-primary"
                              />
                              <button
                                type="button"
                                onClick={() => saveRoleEdit(exp.id)}
                                className="px-2.5 py-1 rounded bg-accent text-accent-text text-[11px] font-medium cursor-pointer"
                              >
                                {isEn ? "Save" : "Guardar"}
                              </button>
                              <button
                                type="button"
                                onClick={cancelInlineEdit}
                                className="px-2 py-1 rounded bg-elevated text-text-secondary text-[11px] cursor-pointer"
                              >
                                {isEn ? "Cancel" : "Cancelar"}
                              </button>
                            </div>
                          ) : (
                            <>
                              <h5 className="text-[14px] font-semibold text-text-primary">
                                <HighlightedText
                                  text={roleText}
                                  spans={
                                    intersection.spansByBlock[`exp:${exp.id}:role`]
                                  }
                                  showHighlights={showHighlights}
                                />
                              </h5>
                              {matchBadge(level)}
                            </>
                          )}
                        </div>

                        <p className="text-[12px] text-text-secondary">
                          {exp.company}
                          {docExp?.period ? ` · ${docExp.period}` : ""}
                          {docExp?.parallelRoleLabel
                            ? ` · ${docExp.parallelRoleLabel}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startInlineEdit(`role:${exp.id}`, roleText)}
                          className="p-1 rounded hover:bg-elevated text-text-muted hover:text-text-primary cursor-pointer"
                          title={isEn ? "Reframe role title" : "Reencuadrar título del rol"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleExperienceVisibility(exp.id)}
                          className="p-1 rounded hover:bg-elevated text-text-muted hover:text-text-primary cursor-pointer"
                          title={
                            isHidden
                              ? isEn
                                ? "Include in export"
                                : "Incluir en exportación"
                              : isEn
                                ? "Exclude from export"
                                : "Ocultar de exportación"
                          }
                        >
                          {isHidden ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <ul className="space-y-1.5 pl-4 list-disc text-[13px] text-text-primary">
                        {selectableBullets.map((b) => {
                          const effectiveText =
                            draft.overrides.bullets?.[b.id] ?? b.text;
                          const editKey = `bullet:${exp.id}:${b.id}`;
                          const hasOverride =
                            draft.overrides.bullets?.[b.id] !== undefined;

                          return (
                            <li key={b.id} className="group space-y-1">
                              {editingBlockKey === editKey ? (
                                <div className="space-y-1.5">
                                  <textarea
                                    value={editingValue}
                                    onChange={(e) =>
                                      setEditingValue(e.target.value)
                                    }
                                    rows={2}
                                    className="w-full rounded-[6px] border border-border bg-elevated p-2 text-[12px] text-text-primary"
                                  />
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => saveBulletEdit(b.id)}
                                      className="px-2.5 py-0.5 rounded bg-accent text-accent-text text-[11px] font-medium cursor-pointer"
                                    >
                                      {isEn ? "Apply" : "Aplicar"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelInlineEdit}
                                      className="px-2 py-0.5 rounded bg-elevated text-text-secondary text-[11px] cursor-pointer"
                                    >
                                      {isEn ? "Cancel" : "Cancelar"}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-start justify-between gap-2">
                                  <span className="leading-relaxed">
                                    <HighlightedText
                                      text={effectiveText}
                                      spans={intersection.spansByBlock[editKey]}
                                      showHighlights={showHighlights}
                                    />
                                  </span>
                                  <span className="inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                    {hasOverride && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onChangeDraft((prev) => {
                                            const nextBullets = {
                                              ...(prev.overrides.bullets || {}),
                                            };
                                            delete nextBullets[b.id];
                                            return {
                                              ...prev,
                                              overrides: {
                                                ...prev.overrides,
                                                bullets: nextBullets,
                                              },
                                            };
                                          })
                                        }
                                        className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                                        title={isEn ? "Restore original" : "Restaurar original"}
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startInlineEdit(editKey, effectiveText)
                                      }
                                      className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                                      title={isEn ? "Reframe bullet" : "Re-redactar logro"}
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  </span>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          {/* Skills / Competencies */}
          {doc.flatSkills.length > 0 && (
            <div className="pt-2 border-t border-border space-y-1.5">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-text-secondary">
                {doc.labels.skills}
              </h4>
              <p className="text-[12px] text-text-primary leading-relaxed">
                {doc.flatSkills.join(" · ")}
              </p>
            </div>
          )}
        </div>

        {/* Lateral Margin: Read-only Intersection Signals (NEVER injected into CV) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-[12px] border border-border bg-surface p-4 space-y-4">
          <div className="space-y-1">
            <h4 className="text-[13px] font-semibold text-text-primary">
              {isEn ? "Offer signals" : "Señales de la oferta"}
            </h4>
            <p className="text-[11px] text-text-muted">
              {isEn
                ? "Read-only guide. Missing signals are never injected into your CV."
                : "Guía de lectura. Las brechas reales nunca se inyectan en tu CV."}
            </p>
          </div>

          {/* Covered */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? `Covered (${intersection.covered.length})`
                  : `Cubiertos (${intersection.covered.length})`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {intersection.covered.map(({ signal }) => (
                <span
                  key={signal.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30"
                  title={
                    isEn
                      ? CATEGORY_LABEL_EN[signal.category]
                      : CATEGORY_LABEL_ES[signal.category]
                  }
                >
                  {signal.label}
                </span>
              ))}
            </div>
          </div>

          {/* Adjacent / Transferable */}
          {intersection.adjacent.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-700 dark:text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? `Transferable (${intersection.adjacent.length})`
                    : `Transferibles (${intersection.adjacent.length})`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {intersection.adjacent.map(({ signal }) => (
                  <span
                    key={signal.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30"
                    title={
                      isEn
                        ? CATEGORY_LABEL_EN[signal.category]
                        : CATEGORY_LABEL_ES[signal.category]
                    }
                  >
                    {signal.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Real Gaps */}
          {intersection.gaps.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary">
                <AlertTriangle className="w-3.5 h-3.5 text-text-muted" />
                <span>
                  {isEn
                    ? `Real gaps (${intersection.gaps.length})`
                    : `Brechas reales (${intersection.gaps.length})`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {intersection.gaps.map(({ signal }) => (
                  <span
                    key={signal.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-elevated text-text-muted border border-border"
                  >
                    {signal.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
