import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Briefcase,
  Calendar,
  Edit3,
  FolderGit2,
  GitBranch,
  Layers,
  MapPin,
  Plus,
} from "lucide-react";
import { CvProject, LogEntry, Product, WorkExperience } from "../types";
import {
  buildTimelineTracks,
  TimelineProjectSource,
  TimelineSegment,
  TimelineTrack,
  TimelineTrackAchievement,
  TimelineTrackProject,
} from "../utils/timelineTracks";

export type ParallelTimelineFilterMode =
  | "all"
  | "parallel_only"
  | "by_organization";

export type ParallelTimelineEditItemPayload =
  | { kind: "experience"; experience: WorkExperience }
  | { kind: "project"; project: TimelineTrackProject; track: TimelineTrack }
  | { kind: "achievement"; achievement: LogEntry; track: TimelineTrack };

export type ParallelTimelineSelectionPayload =
  | { kind: "experience"; id: string; experience: WorkExperience }
  | {
      kind: "project";
      id: string;
      project: TimelineTrackProject;
      track: TimelineTrack;
    }
  | {
      kind: "achievement";
      id: string;
      achievement: LogEntry;
      track: TimelineTrack;
    };

export interface ParallelTimelineViewProps {
  experiences: WorkExperience[];
  projects?: Array<TimelineProjectSource | Product | CvProject>;
  achievements: LogEntry[];
  language?: string;
  referenceDate?: Date;
  initialFilterMode?: ParallelTimelineFilterMode;
  onEditItem?: (item: ParallelTimelineEditItemPayload) => void;
  onToggleSelection?: (item: ParallelTimelineSelectionPayload) => void;
  selectedExperienceIds?: string[];
  selectedProjectIds?: string[];
  selectedAchievementIds?: string[];
  onAddExperience?: () => void;
  onOpenQuickLog?: () => void;
}

function getParallelGridClass(trackCount: number): string {
  if (trackCount <= 1) return "grid-cols-1";
  if (trackCount === 2) return "grid-cols-1 lg:grid-cols-2 lg:divide-x";
  if (trackCount === 3) return "grid-cols-1 lg:grid-cols-3 lg:divide-x";
  return "grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 lg:divide-x";
}

export const ParallelTimelineView: React.FC<ParallelTimelineViewProps> = ({
  experiences,
  projects = [],
  achievements,
  language = "es",
  referenceDate,
  initialFilterMode = "all",
  onEditItem,
  onToggleSelection,
  selectedExperienceIds,
  selectedProjectIds,
  selectedAchievementIds,
  onAddExperience,
  onOpenQuickLog,
}) => {
  const isEn = language === "en";
  const [filterMode, setFilterMode] =
    useState<ParallelTimelineFilterMode>(initialFilterMode);
  const [selectedOrgKey, setSelectedOrgKey] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const tracksResult = useMemo(
    () =>
      buildTimelineTracks(
        { experiences, projects, achievements },
        { language, referenceDate, sortOrder }
      ),
    [experiences, projects, achievements, language, referenceDate, sortOrder]
  );

  const visibleSegments = useMemo(() => {
    if (filterMode === "parallel_only") {
      return tracksResult.segments.filter((seg) => seg.parallel);
    }
    if (filterMode === "by_organization" && selectedOrgKey) {
      return tracksResult.segments.filter((seg) =>
        seg.organizationKeys.includes(selectedOrgKey)
      );
    }
    return tracksResult.segments;
  }, [tracksResult.segments, filterMode, selectedOrgKey]);

  const ganttOrgRows = useMemo(() => {
    const visibleTracks = visibleSegments.flatMap((segment) =>
      filterMode === "by_organization" && selectedOrgKey
        ? segment.tracks.filter((track) => track.organizationKey === selectedOrgKey)
        : segment.tracks
    );

    const byOrg = new Map<
      string,
      { key: string; name: string; datedTracks: TimelineTrack[] }
    >();

    for (const track of visibleTracks) {
      const hasValidDates =
        typeof track.startMonthIndex === "number" &&
        Number.isFinite(track.startMonthIndex) &&
        typeof track.endMonthIndex === "number" &&
        Number.isFinite(track.endMonthIndex);
      if (!hasValidDates) continue;

      const existing = byOrg.get(track.organizationKey);
      if (existing) {
        existing.datedTracks.push(track);
      } else {
        byOrg.set(track.organizationKey, {
          key: track.organizationKey,
          name: track.organization,
          datedTracks: [track],
        });
      }
    }

    return Array.from(byOrg.values())
      .map((entry) => ({
        org: { key: entry.key, name: entry.name },
        datedTracks: entry.datedTracks,
        orgStartMonth: Math.min(
          ...entry.datedTracks.map((t) => t.startMonthIndex as number)
        ),
        orgEndMonth: Math.max(
          ...entry.datedTracks.map((t) => t.endMonthIndex as number)
        ),
      }))
      .sort((a, b) => {
        if (a.orgEndMonth !== b.orgEndMonth) {
          return sortOrder === "desc"
            ? b.orgEndMonth - a.orgEndMonth
            : a.orgEndMonth - b.orgEndMonth;
        }
        return sortOrder === "desc"
          ? b.orgStartMonth - a.orgStartMonth
          : a.orgStartMonth - b.orgStartMonth;
      });
  }, [visibleSegments, filterMode, selectedOrgKey, sortOrder]);

  // Compute dynamic date range from visible Gantt tracks (fallback to all tracks)
  const ganttDatedTracks = ganttOrgRows.flatMap((row) => row.datedTracks);
  const rangeSourceTracks =
    ganttDatedTracks.length > 0
      ? ganttDatedTracks
      : tracksResult.segments.flatMap((seg) => seg.tracks);
  const finiteStarts = rangeSourceTracks
    .map((track) => track.startMonthIndex)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const finiteEnds = rangeSourceTracks
    .map((track) => track.endMonthIndex)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const fallbackYear = (referenceDate || new Date()).getUTCFullYear();
  const minMonthIndex =
    finiteStarts.length > 0 ? Math.min(...finiteStarts) : fallbackYear * 12;
  const maxMonthIndex =
    finiteEnds.length > 0 ? Math.max(...finiteEnds) : fallbackYear * 12 + 11;
  const minYear = Math.floor(minMonthIndex / 12);
  const maxYear = Math.max(minYear, Math.floor(maxMonthIndex / 12));
  const years = Array.from({ length: Math.max(1, maxYear - minYear + 1) }, (_, i) => minYear + i);
  const axisStartMonth = minYear * 12;
  const axisEndMonth = maxYear * 12 + 11;
  const axisRangeMonths = Math.max(axisEndMonth - axisStartMonth + 1, 1);

  // Keep selectedOrgKey valid if organizations list updates
  useEffect(() => {
    if (filterMode === "by_organization") {
      const exists = tracksResult.organizations.some(
        (org) => org.key === selectedOrgKey
      );
      if (!exists && tracksResult.organizations.length > 0) {
        setSelectedOrgKey(tracksResult.organizations[0].key);
      }
    }
  }, [filterMode, selectedOrgKey, tracksResult.organizations]);

  const selectedExpSet = useMemo(
    () => (selectedExperienceIds ? new Set(selectedExperienceIds) : null),
    [selectedExperienceIds]
  );
  const selectedProjSet = useMemo(
    () => (selectedProjectIds ? new Set(selectedProjectIds) : null),
    [selectedProjectIds]
  );
  const selectedAchSet = useMemo(
    () => (selectedAchievementIds ? new Set(selectedAchievementIds) : null),
    [selectedAchievementIds]
  );

  const canSelect = Boolean(onToggleSelection);

  const handleSelectFilterMode = (mode: ParallelTimelineFilterMode) => {
    setFilterMode(mode);
    if (
      mode === "by_organization" &&
      !selectedOrgKey &&
      tracksResult.organizations.length > 0
    ) {
      setSelectedOrgKey(tracksResult.organizations[0].key);
    }
  };

  const renderAchievementRow = (
    ach: TimelineTrackAchievement,
    track: TimelineTrack
  ) => {
    const isSelected = selectedAchSet ? selectedAchSet.has(ach.id) : false;
    const safeTitle = typeof ach.title === "string" ? ach.title.trim().toLowerCase() : "";
    const safeImpact = typeof ach.impact === "string" ? ach.impact.trim().toLowerCase() : "";
    const safeDescription =
      typeof ach.description === "string" ? ach.description.trim().toLowerCase() : "";
    const hasDistinctImpact = Boolean(safeImpact) && safeImpact !== safeTitle;
    const hasDistinctDescription =
      Boolean(safeDescription) &&
      safeDescription !== safeTitle &&
      safeDescription !== safeImpact;

    return (
      <div
        key={ach.id}
        data-testid={`timeline-achievement-${ach.id}`}
        className="py-2.5 first:pt-2 last:pb-1 flex items-start gap-2.5 group"
      >
        {canSelect && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() =>
              onToggleSelection?.({
                kind: "achievement",
                id: ach.id,
                achievement: ach.source,
                track,
              })
            }
            aria-label={
              isEn
                ? `Select achievement ${ach.title}`
                : `Seleccionar logro ${ach.title}`
            }
            className="mt-1 rounded border-border-strong accent-[#E85D2A] shrink-0 cursor-pointer"
          />
        )}

        <button
          type="button"
          onClick={() =>
            onEditItem?.({
              kind: "achievement",
              achievement: ach.source,
              track,
            })
          }
          disabled={!onEditItem}
          className={`flex-1 min-w-0 text-left space-y-1 rounded-[4px] transition-colors ${
            onEditItem ? "cursor-pointer hover:text-accent" : "cursor-default"
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-[13.5px] font-medium text-text-primary group-hover:text-accent transition-colors leading-[1.45]">
              {ach.title}
            </span>
            {ach.date && (
              <span className="font-mono text-[11px] tabular-nums text-text-secondary shrink-0">
                {ach.date}
              </span>
            )}
          </div>

          {hasDistinctImpact && (
            <p className="text-[12.5px] text-text-secondary leading-[1.45]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-text-muted mr-1.5">
                {isEn ? "Impact:" : "Impacto:"}
              </span>
              {ach.impact}
            </p>
          )}

          {hasDistinctDescription && (
            <p className="text-[12.5px] text-text-muted leading-[1.45]">
              {ach.description}
            </p>
          )}
        </button>
      </div>
    );
  };

  const renderProjectSection = (
    proj: TimelineTrackProject,
    track: TimelineTrack
  ) => {
    const isSelected = selectedProjSet ? selectedProjSet.has(proj.id) : false;

    return (
      <div
        key={proj.id}
        data-testid={`timeline-project-${proj.id}`}
        className="pt-3 border-t border-border space-y-1.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {canSelect && selectedProjSet && (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() =>
                  onToggleSelection?.({
                    kind: "project",
                    id: proj.id,
                    project: proj,
                    track,
                  })
                }
                aria-label={
                  isEn
                    ? `Select project ${proj.name}`
                    : `Seleccionar proyecto ${proj.name}`
                }
                className="mt-1 rounded border-border-strong accent-[#E85D2A] shrink-0 cursor-pointer"
              />
            )}

            <button
              type="button"
              onClick={() =>
                onEditItem?.({ kind: "project", project: proj, track })
              }
              disabled={!onEditItem}
              className={`min-w-0 text-left flex-1 group ${
                onEditItem ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors inline-flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span>{proj.name}</span>
                </span>
                {proj.periodLabel && (
                  <span className="font-mono text-[11px] tabular-nums text-text-muted">
                    {proj.periodLabel}
                  </span>
                )}
                {proj.badge && (
                  <span className="font-mono text-[11px] text-text-secondary">
                    · {proj.badge}
                  </span>
                )}
              </div>

              {(proj.tagline || proj.description) && (
                <p className="text-[12.5px] text-text-secondary leading-[1.45] mt-0.5">
                  {proj.tagline || proj.description}
                </p>
              )}
            </button>
          </div>

          <span className="font-mono text-[11px] tabular-nums text-text-muted shrink-0">
            {proj.achievements.length}{" "}
            {proj.achievements.length === 1
              ? isEn
                ? "item"
                : "logro"
              : isEn
                ? "items"
                : "logros"}
          </span>
        </div>

        {proj.achievements.length > 0 && (
          <div className="border-l border-border-strong pl-3.5 divide-y divide-border">
            {proj.achievements.map((ach) => renderAchievementRow(ach, track))}
          </div>
        )}
      </div>
    );
  };

  const renderTrackContent = (
    track: TimelineTrack,
    segment: TimelineSegment
  ) => {
    const expSource = track.sourceExperience;
    const isSelected =
      selectedExpSet && expSource ? selectedExpSet.has(expSource.id) : false;
    const isHighlightedOrg =
      filterMode === "by_organization" &&
      selectedOrgKey === track.organizationKey;
    const peerOrgs = segment.tracks
      .filter((t) => t.id !== track.id)
      .map((t) => t.organization);

    const hasProjects = track.projects.length > 0;
    const hasDirectAchievements = track.directAchievements.length > 0;
    const hasOnlyLegacyBullets =
      track.achievements.length === 0 && track.legacyBullets.length > 0;

    return (
      <article
        key={track.id}
        data-testid={`timeline-track-${track.experienceId}`}
        className={`p-4 sm:p-5 space-y-3 min-w-0 transition-colors ${
          isHighlightedOrg ? "bg-accent-subtle/20" : ""
        }`}
      >
        {/* Parallel lane mobile crossing hint + track numeric span */}
        {segment.parallel && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border text-[11px] font-mono tabular-nums text-text-secondary">
            <span className="uppercase tracking-[0.06em] text-accent font-medium">
              {track.organization}
            </span>
            <div className="flex items-center gap-2">
              <span>
                {track.axisStartLabel && track.axisEndLabel
                  ? `${track.axisStartLabel} – ${track.axisEndLabel}`
                  : track.periodLabel}
              </span>
              {peerOrgs.length > 0 && (
                <span className="lg:hidden text-text-muted">
                  · {isEn ? "Overlaps" : "Cruce con"} {peerOrgs.join(", ")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Experience Header */}
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {canSelect && expSource && (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() =>
                  onToggleSelection?.({
                    kind: "experience",
                    id: expSource.id,
                    experience: expSource,
                  })
                }
                aria-label={
                  isEn
                    ? `Select experience ${track.role} at ${track.organization}`
                    : `Seleccionar experiencia ${track.role} en ${track.organization}`
                }
                className="mt-1.5 rounded border-border-strong accent-[#E85D2A] shrink-0 cursor-pointer"
              />
            )}

            <button
              type="button"
              onClick={() => {
                if (expSource) {
                  onEditItem?.({ kind: "experience", experience: expSource });
                }
              }}
              disabled={!onEditItem || !expSource}
              className={`min-w-0 flex-1 text-left group ${
                onEditItem && expSource ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="font-heading text-[16px] sm:text-[18px] font-semibold text-text-primary leading-[1.25] group-hover:text-accent transition-colors">
                  {track.role}
                </h3>
                <span className="text-[14px] font-semibold text-accent">
                  @ {track.organization}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-mono tabular-nums text-text-secondary">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-text-muted shrink-0" />
                  <span>{track.periodLabel}</span>
                </span>

                {track.modality && (
                  <span className="inline-flex items-center gap-1 text-text-secondary">
                    <MapPin className="w-3 h-3 text-text-muted shrink-0" />
                    <span>{track.modality}</span>
                  </span>
                )}

                {track.isCurrent && (
                  <span className="text-accent font-medium">
                    · {isEn ? "Active" : "En curso"}
                  </span>
                )}
              </div>
            </button>
          </div>

          {onEditItem && expSource && (
            <button
              type="button"
              onClick={() =>
                onEditItem({ kind: "experience", experience: expSource })
              }
              title={isEn ? "Edit experience" : "Editar experiencia"}
              aria-label={isEn ? "Edit experience" : "Editar experiencia"}
              className="p-1.5 text-text-muted hover:text-accent rounded-[6px] hover:bg-accent-subtle transition-colors shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
        </header>

        {track.summary && (
          <p className="text-[13px] text-text-secondary leading-[1.5]">
            {track.summary}
          </p>
        )}

        {track.technologies.length > 0 && (
          <p className="font-mono text-[11.5px] text-text-muted leading-[1.5]">
            {track.technologies.join(" · ")}
          </p>
        )}

        {/* Projects -> Achievements hierarchy */}
        {hasProjects && (
          <div className="space-y-3 pt-1">
            {track.projects.map((proj) => renderProjectSection(proj, track))}
          </div>
        )}

        {/* Direct Achievements (without assigned project) */}
        {hasDirectAchievements && (
          <div className="pt-2 border-t border-border divide-y divide-border">
            {track.directAchievements.map((ach) =>
              renderAchievementRow(ach, track)
            )}
          </div>
        )}

        {/* Fallback legacy unlinked bullets if no extracted log exists yet */}
        {hasOnlyLegacyBullets && (
          <ul className="pt-2 border-t border-border space-y-1.5 text-[13px] text-text-secondary list-disc pl-4">
            {track.legacyBullets.map((bullet, idx) => (
              <li key={idx} className="leading-[1.45]">
                {bullet}
              </li>
            ))}
          </ul>
        )}

        {!hasProjects && !hasDirectAchievements && !hasOnlyLegacyBullets && (
          <p className="pt-2 border-t border-border text-[12.5px] text-text-muted italic">
            {isEn
              ? "No dated achievements recorded under this role yet."
              : "Aún no hay logros registrados bajo esta experiencia."}
          </p>
        )}
      </article>
    );
  };

  return (
    <section
      aria-label={
        isEn
          ? "Multi-track career timeline"
          : "Línea de tiempo con carriles paralelos"
      }
      data-testid="parallel-timeline-view"
      className="space-y-6"
    >
      {/* Editorial Header & Lightweight Controls */}
      <div className="pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-heading text-[22px] leading-[1.2] tracking-[-0.01em] font-semibold text-text-primary">
              {isEn ? "Career Timeline" : "Línea de Tiempo"}
            </h2>
            <span className="font-mono text-[12px] tabular-nums text-text-secondary">
              {tracksResult.stats.totalSegments}{" "}
              {isEn ? "segments" : "tramos"} ·{" "}
              {tracksResult.stats.parallelTracks}{" "}
              {isEn ? "overlapping" : "solapadas"} ({tracksResult.stats.parallelSegments}{" "}
              {isEn ? "parallel block" : "bloque"}) ·{" "}
              {tracksResult.stats.totalAchievements}{" "}
              {isEn ? "achievements" : "logros"}
            </span>
          </div>
          <p className="text-[13.5px] text-text-secondary leading-[1.5]">
            {isEn
              ? "Chronological sequence of experiences, projects, and achievements with overlapping activity across organizations."
              : "Secuencia cronológica de experiencias, proyectos y logros, destacando tramos paralelos entre distintas organizaciones."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Quick Filter Segmented Control */}
          <div
            role="group"
            aria-label={isEn ? "Timeline filter" : "Filtro de línea de tiempo"}
            className="inline-flex items-center p-0.5 rounded-[8px] bg-panel border border-border"
          >
            <button
              type="button"
              onClick={() => handleSelectFilterMode("all")}
              data-testid="timeline-filter-all"
              className={`px-3 py-1.5 rounded-[6px] text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
                filterMode === "all"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "text-text-secondary hover:text-text-primary border border-transparent"
              }`}
            >
              {isEn ? "All" : "Todo"}
            </button>

            <button
              type="button"
              onClick={() => handleSelectFilterMode("parallel_only")}
              data-testid="timeline-filter-parallel"
              title={
                isEn
                  ? `${tracksResult.stats.parallelTracks} overlapping experiences in ${tracksResult.stats.parallelSegments} parallel block(s)`
                  : `${tracksResult.stats.parallelTracks} experiencias solapadas en ${tracksResult.stats.parallelSegments} tramo(s) paralelo(s)`
              }
              className={`px-3 py-1.5 rounded-[6px] text-[12.5px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                filterMode === "parallel_only"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "text-text-secondary hover:text-text-primary border border-transparent"
              }`}
            >
              <span>{isEn ? "Parallel only" : "Solo paralelos"}</span>
              <span className="font-mono text-[11px] tabular-nums text-text-muted">
                {tracksResult.stats.parallelTracks}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectFilterMode("by_organization")}
              data-testid="timeline-filter-organization"
              className={`px-3 py-1.5 rounded-[6px] text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
                filterMode === "by_organization"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "text-text-secondary hover:text-text-primary border border-transparent"
              }`}
            >
              {isEn ? "By organization" : "Por organización"}
            </button>
          </div>

          {filterMode === "by_organization" &&
            tracksResult.organizations.length > 0 && (
              <select
                value={selectedOrgKey}
                onChange={(e) => setSelectedOrgKey(e.target.value)}
                aria-label={
                  isEn ? "Select organization" : "Seleccionar organización"
                }
                data-testid="timeline-org-select"
                className="bg-elevated border border-border-strong rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium text-text-primary focus:outline-none focus:border-accent"
              >
                {tracksResult.organizations.map((org) => (
                  <option key={org.key} value={org.key}>
                    {org.name} ({org.trackCount})
                  </option>
                ))}
              </select>
            )}

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            data-testid="timeline-sort-toggle"
            className="px-2.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border text-[12px] font-mono tabular-nums text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 transition-colors"
            title={
              isEn ? "Toggle chronological order" : "Cambiar orden cronológico"
            }
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-text-muted" />
            <span>
              {sortOrder === "desc"
                ? isEn
                  ? "Newest first"
                  : "Más reciente"
                : isEn
                  ? "Oldest first"
                  : "Más antiguo"}
            </span>
          </button>
        </div>
        </div>

      {/* Mapa de Trayectoria (Gantt Chart) */}
      {ganttOrgRows.length > 0 && (
        <div className="gantt-section max-w-full bg-elevated rounded-[12px] border border-border overflow-hidden shadow-sm">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 bg-panel">
            <div className="flex items-center gap-2.5">
              <h3 className="font-heading text-[14px] font-semibold text-text-primary">
                {isEn ? "Trajectory Map" : "Mapa de Trayectoria"}
              </h3>
              <span className="text-[12px] text-text-secondary font-mono tabular-nums">
                {ganttOrgRows.length}{" "}
                {isEn
                  ? ganttOrgRows.length === 1
                    ? "track"
                    : "tracks"
                  : ganttOrgRows.length === 1
                    ? "carril"
                    : "carriles"}
              </span>
            </div>
            <span className="text-[11.5px] font-mono tabular-nums text-text-secondary">
              {minYear === maxYear ? String(minYear) : `${minYear} – ${maxYear}`}
            </span>
          </div>

          {/* X-axis: Years (dynamic range aligned to full year columns) */}
          <div className="px-4 py-2 border-b border-border flex items-center gap-3 bg-canvas">
            <div className="w-36 sm:w-48 shrink-0 text-[11px] font-mono uppercase tracking-[0.06em] text-text-muted">
              {isEn ? "Organization" : "Organización"}
            </div>
            <div
              className="flex-1 grid min-w-0"
              style={{ gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}
            >
              {years.map((year) => (
                <span
                  key={year}
                  className="text-[11px] text-text-secondary font-mono tabular-nums pl-1 border-l border-border/70 first:border-l-0"
                >
                  {year}
                </span>
              ))}
            </div>
          </div>

          {/* Y-axis + bars */}
          <div className="p-4 space-y-2.5">
            {ganttOrgRows
              .map(({ org, datedTracks }, orgIdx) => {
                const barPalette = ["var(--bar-1)", "var(--bar-2)", "var(--bar-3)"];
                const barColor = barPalette[orgIdx % barPalette.length];
                const primaryExp = datedTracks.find((t) => t.sourceExperience)?.sourceExperience;
                const canEditOrg = Boolean(onEditItem && primaryExp);

                return (
                  <div key={org.key} className="flex items-center gap-3">
                    {/* Organization name + color dot */}
                    <div className="w-36 sm:w-48 shrink-0 flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: barColor }}
                        aria-hidden="true"
                      />
                      {canEditOrg ? (
                        <button
                          type="button"
                          onClick={() =>
                            onEditItem?.({ kind: "experience", experience: primaryExp! })
                          }
                          className="text-[13px] font-medium text-text-primary hover:text-accent transition-colors truncate text-left cursor-pointer"
                          title={org.name}
                        >
                          {org.name}
                        </button>
                      ) : (
                        <span
                          className="text-[13px] font-medium text-text-primary truncate"
                          title={org.name}
                        >
                          {org.name}
                        </span>
                      )}
                    </div>

                    {/* Time bar container with aligned year gridlines */}
                    <div className="flex-1 h-6 rounded-[6px] overflow-hidden bg-canvas border border-border relative min-w-0">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 grid pointer-events-none"
                        style={{ gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}
                      >
                        {years.map((year) => (
                          <div
                            key={year}
                            className="border-l border-border/50 first:border-l-0 h-full"
                          />
                        ))}
                      </div>

                      {datedTracks.map((track) => {
                        const trackStart = track.startMonthIndex as number;
                        const trackEnd = Math.max(trackStart, track.endMonthIndex as number);
                        const startYear = Math.floor(trackStart / 12);
                        const endYear = Math.floor(trackEnd / 12);
                        const startPct = Math.max(
                          0,
                          Math.min(100, ((trackStart - axisStartMonth) / axisRangeMonths) * 100)
                        );
                        const endPct = Math.max(
                          startPct,
                          Math.min(100, ((trackEnd - axisStartMonth + 1) / axisRangeMonths) * 100)
                        );
                        const rawWidth = endPct - startPct;
                        const barWidth = Math.max(Math.min(100 - startPct, rawWidth), 4);
                        const rangeLabel = track.isCurrent
                          ? `${startYear}–${isEn ? "Now" : "Hoy"}`
                          : startYear === endYear
                            ? String(startYear)
                            : `${startYear}–${endYear}`;

                        const expSource = track.sourceExperience;
                        const canEditTrack = Boolean(onEditItem && expSource);

                        return canEditTrack ? (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() =>
                              onEditItem?.({ kind: "experience", experience: expSource! })
                            }
                            className="absolute inset-y-0.5 rounded-[4px] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent flex items-center px-2 overflow-hidden cursor-pointer text-left"
                            style={{
                              width: `${barWidth}%`,
                              left: `${startPct}%`,
                              backgroundColor: barColor,
                            }}
                            title={`${org.name} · ${track.role} (${track.periodLabel || rangeLabel})`}
                            aria-label={`${isEn ? "Edit dates for" : "Editar fechas de"} ${org.name} · ${track.role}`}
                          >
                            <span className="text-[10.5px] font-mono tabular-nums text-accent-text font-medium whitespace-nowrap truncate">
                              {rangeLabel}
                            </span>
                          </button>
                        ) : (
                          <div
                            key={track.id}
                            className="absolute inset-y-0.5 rounded-[4px] transition-opacity duration-150 hover:opacity-90 flex items-center px-2 overflow-hidden"
                            style={{
                              width: `${barWidth}%`,
                              left: `${startPct}%`,
                              backgroundColor: barColor,
                            }}
                            title={`${org.name} · ${track.role} (${track.periodLabel || rangeLabel})`}
                          >
                            <span className="text-[10.5px] font-mono tabular-nums text-accent-text font-medium whitespace-nowrap truncate">
                              {rangeLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Empty Vault State */}
      {tracksResult.segments.length === 0 ? (
        <div
          data-testid="timeline-empty-state"
          className="py-12 px-6 border border-dashed border-border-strong rounded-[9px] bg-panel/60 text-center space-y-4"
        >
          <div className="w-11 h-11 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent mx-auto">
            <Layers className="w-5 h-5" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-heading text-[18px] font-semibold text-text-primary">
              {isEn
                ? "No timeline records yet"
                : "Aún no hay registros en tu línea de tiempo"}
            </h3>
            <p className="text-[13.5px] text-text-secondary leading-[1.5]">
              {isEn
                ? "Add an experience or achievement to visualize your chronological path and parallel tracks."
                : "Registra una experiencia o logro para visualizar tu secuencia cronológica y detectar actividad paralela."}
            </p>
          </div>
          {(onAddExperience || onOpenQuickLog) && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onAddExperience && (
                <button
                  type="button"
                  onClick={onAddExperience}
                  className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold rounded-[6px] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? "Add experience" : "Añadir experiencia"}
                  </span>
                </button>
              )}
              {onOpenQuickLog && (
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-accent" />
                  <span>{isEn ? "Record achievement" : "Registrar logro"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : visibleSegments.length === 0 ? (
        /* No Filter Matches State */
        <div
          data-testid="timeline-no-matches"
          className="py-10 px-6 border border-border rounded-[9px] bg-panel/40 text-center space-y-3"
        >
          <GitBranch className="w-6 h-6 text-text-muted mx-auto" />
          <div className="space-y-1">
            <p className="text-[14px] font-semibold text-text-primary">
              {filterMode === "parallel_only"
                ? isEn
                  ? "No overlapping parallel activity detected across organizations"
                  : "No hay tramos con actividad paralela entre distintas organizaciones"
                : isEn
                  ? "No timeline entries match the active filter"
                  : "No hay registros que coincidan con el filtro activo"}
            </p>
            <p className="text-[13px] text-text-secondary">
              {filterMode === "parallel_only"
                ? isEn
                  ? "Your current experiences follow a sequential timeline without cross-company overlaps."
                  : "Tus experiencias registradas siguen una secuencia lineal sin cruces temporales entre empresas."
                : isEn
                  ? "Try switching back to the full timeline."
                  : "Prueba volver a mostrar todos los tramos."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSelectFilterMode("all")}
            className="text-[13px] font-semibold text-accent hover:underline"
          >
            {isEn ? "Show all segments" : "Ver todos los tramos"}
          </button>
        </div>
      ) : (
        /* Chronological Multi-Track Spine */
        <div className="divide-y divide-border">
          {visibleSegments.map((segment) => (
            <div
              key={segment.id}
              data-testid={`timeline-segment-${segment.parallel ? "parallel" : "sequential"}`}
              className="py-5 first:pt-2 last:pb-2 flex flex-col md:flex-row gap-4 md:gap-0"
            >
              {/* Left Temporal Axis */}
              <aside className="md:w-40 lg:w-44 shrink-0 md:pr-5 md:border-r md:border-border relative flex md:flex-col items-baseline md:items-end justify-between md:justify-start gap-2 md:text-right">
                <span
                  aria-hidden="true"
                  className={`hidden md:block absolute -right-[5px] top-1.5 w-[9px] h-[9px] rounded-full border ${
                    segment.parallel
                      ? "bg-accent border-accent"
                      : "bg-canvas border-border-strong"
                  }`}
                />
                <div className="font-mono text-[15px] font-semibold tabular-nums text-text-primary leading-tight">
                  {segment.yearLabel}
                </div>
                <div className="font-mono text-[11.5px] tabular-nums text-text-secondary leading-snug">
                  {segment.axisLabel}
                </div>
                {segment.parallel && segment.overlapNumericPeriodLabel && (
                  <div className="font-mono text-[11px] tabular-nums text-accent font-medium md:mt-1">
                    {isEn ? "Overlap:" : "Cruce:"}{" "}
                    {segment.overlapNumericPeriodLabel}
                  </div>
                )}
              </aside>

              {/* Right Content Area: Sequential (full-width) vs Parallel Lanes */}
              <div className="flex-1 min-w-0 md:pl-6">
                {!segment.parallel ? (
                  <div className="bg-elevated border border-border rounded-[9px]">
                    {renderTrackContent(segment.tracks[0], segment)}
                  </div>
                ) : (
                  <div className="bg-elevated border border-border-strong rounded-[9px] overflow-hidden">
                    {/* Parallel Segment Header + Visual Temporal Connector */}
                    <div className="px-4 sm:px-5 py-3 bg-panel/70 border-b border-border space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <GitBranch className="w-4 h-4 text-accent shrink-0" />
                          <span className="font-heading text-[14.5px] font-semibold text-text-primary">
                            {isEn ? "Parallel activity" : "Actividad paralela"} ·{" "}
                            <span className="tabular-nums">
                              {segment.overlapPeriodLabel || segment.periodLabel}
                            </span>
                          </span>
                        </div>
                        <span className="font-mono text-[11.5px] tabular-nums text-text-secondary">
                          {segment.tracks.length}{" "}
                          {isEn ? "tracks" : "carriles"} ·{" "}
                          {segment.organizations.length}{" "}
                          {isEn ? "organizations" : "organizaciones"}
                        </span>
                      </div>

                      {/* Visible Temporal Connector Bar linking parallel tracks */}
                      <div
                        aria-hidden="true"
                        className="hidden lg:flex items-center gap-2 text-[11px] font-mono tabular-nums text-text-secondary"
                      >
                        <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                        <span className="flex-1 h-px bg-border-strong" />
                        <span className="px-2 py-0.5 rounded-[4px] bg-elevated border border-border text-accent">
                          {segment.overlapNumericPeriodLabel ||
                            segment.overlapPeriodLabel}
                        </span>
                        <span className="flex-1 h-px bg-border-strong" />
                        <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                      </div>

                      {segment.overlaps.length > 1 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-mono tabular-nums text-text-secondary">
                          {segment.overlaps.map((ov) => (
                            <span key={ov.id}>
                              {ov.organizations.join(" ↔ ")} ({ov.periodLabel})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Parallel Lanes Grid */}
                    <div
                      className={`grid ${getParallelGridClass(
                        segment.tracks.length
                      )} divide-y lg:divide-y-0 divide-border`}
                    >
                      {segment.tracks.map((track) =>
                        renderTrackContent(track, segment)
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
