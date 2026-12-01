import React, { useState } from "react";
import { Building, FolderGit2, GripVertical, History, Plus, Search, Tag as TagIcon, Zap } from "lucide-react";
import { LogCategory, LogEntry, WorkExperience } from "../../types";
import { useI18n } from "../../i18n";
import { TimelineViewLocale } from "../../i18n/viewLocales";
import { TimelineAchievementCard } from "./TimelineAchievementCard";
import { RecentEditedLogsSelector } from "./RecentEditedLogsSelector";
import { formatRelativeUpdatedTime, isRecentlyUpdatedLog } from "./timelineUtils";
import { formatExperiencePeriod } from "../../utils/experienceDateUtils";

interface TimelineAchievementsTabProps {
  logs: LogEntry[];
  filteredLogs: LogEntry[];
  experiences: WorkExperience[];
  clients: string[];
  allTags: string[];
  dynamicCategories: Array<"Todas" | LogCategory>;
  experienceGroups: {
    result: { experience: WorkExperience; logs: LogEntry[] }[];
    unassigned: LogEntry[];
  };
  search: string;
  setSearch: (v: string) => void;
  selectedClient: string;
  setSelectedClient: (v: string) => void;
  selectedCategory: "Todas" | LogCategory;
  setSelectedCategory: (v: "Todas" | LogCategory) => void;
  selectedTag: string;
  setSelectedTag: (v: string) => void;
  selectedVisibility: "all" | "public_only" | "private_only";
  setSelectedVisibility: (v: "all" | "public_only" | "private_only") => void;
  dateRange: "all" | "7d" | "30d" | "90d";
  setDateRange: (v: "all" | "7d" | "30d" | "90d") => void;
  expandedFields: Record<string, boolean>;
  onToggleField: (key: string) => void;
  tl: TimelineViewLocale;
  onGoToExperiencesTab: () => void;
  onOpenQuickLog: () => void;
  onAddLogToExperience: (experienceId: string) => void;
  onTogglePublic: (id: string) => void;
  onToggleIncludeInCv?: (id: string) => void;
  onReorderLogs?: (
    sourceLogId: string,
    targetLogId: string,
    position: "before" | "after",
    experienceId?: string
  ) => void;
  onEditLog: (entry: LogEntry) => void;
  onOpenLogHistory?: (entry: LogEntry) => void;
  onDeleteLog: (id: string) => void;
  onDuplicateLog: (entry: LogEntry) => void;
  nowMs: number;
  recentlyEditedLogs: LogEntry[];
  fallbackRecentLogs: LogEntry[];
  highlightedLogId: string | null;
  onFocusLog: (logId: string) => void;
}

export const TimelineAchievementsTab: React.FC<TimelineAchievementsTabProps> = ({
  logs,
  filteredLogs,
  experiences,
  clients,
  allTags,
  dynamicCategories,
  experienceGroups,
  search,
  setSearch,
  selectedClient,
  setSelectedClient,
  selectedCategory,
  setSelectedCategory,
  selectedTag,
  setSelectedTag,
  selectedVisibility,
  setSelectedVisibility,
  dateRange,
  setDateRange,
  expandedFields,
  onToggleField,
  tl,
  onGoToExperiencesTab,
  onOpenQuickLog,
  onAddLogToExperience,
  onTogglePublic,
  onToggleIncludeInCv,
  onReorderLogs,
  onEditLog,
  onOpenLogHistory,
  onDeleteLog,
  onDuplicateLog,
  nowMs,
  recentlyEditedLogs,
  fallbackRecentLogs,
  highlightedLogId,
  onFocusLog,
}) => {
  const { language } = useI18n();
  const [draggedCard, setDraggedCard] = useState<{
    logId: string;
    groupKey: string;
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    logId: string;
    groupKey: string;
    position: "before" | "after";
  } | null>(null);
  const resetDragState = () => {
    setDraggedCard(null);
    setDropTarget(null);
  };

  const handleCardDragStart = (
    e: React.DragEvent<HTMLElement>,
    logId: string,
    groupKey: string
  ) => {
    if (!onReorderLogs) {
      e.preventDefault();
      return;
    }
    const cardEl = e.currentTarget.closest("[data-log-id]");
    if (cardEl instanceof HTMLElement && typeof e.dataTransfer.setDragImage === "function") {
      e.dataTransfer.setDragImage(cardEl, 20, 20);
    }
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", logId);
    setDraggedCard({ logId, groupKey });
    setDropTarget(null);
  };

  const handleCardDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    targetLogId: string,
    groupKey: string
  ) => {
    if (!draggedCard || draggedCard.groupKey !== groupKey) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedCard.logId === targetLogId) {
      if (dropTarget !== null) setDropTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position: "before" | "after" =
      e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    setDropTarget((prev) =>
      prev &&
      prev.logId === targetLogId &&
      prev.groupKey === groupKey &&
      prev.position === position
        ? prev
        : { logId: targetLogId, groupKey, position }
    );
  };

  const handleCardDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetLogId: string,
    groupKey: string,
    experienceId?: string
  ) => {
    e.preventDefault();
    if (
      !onReorderLogs ||
      !draggedCard ||
      draggedCard.groupKey !== groupKey ||
      draggedCard.logId === targetLogId
    ) {
      resetDragState();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position: "before" | "after" =
      dropTarget && dropTarget.logId === targetLogId && dropTarget.groupKey === groupKey
        ? dropTarget.position
        : e.clientY < rect.top + rect.height / 2
          ? "before"
          : "after";
    const sourceLogId = draggedCard.logId;
    resetDragState();
    onReorderLogs(sourceLogId, targetLogId, position, experienceId);
  };

  const handleResetFilters = () => {
    setSearch("");
    setSelectedClient("all");
    setSelectedCategory("Todas");
    setSelectedTag("all");
    setSelectedVisibility("all");
    setDateRange("all");
  };

  const handleSelectRecentLog = (selectedLog: LogEntry) => {
    const isCurrentlyVisible = filteredLogs.some((item) => item.id === selectedLog.id);
    if (!isCurrentlyVisible) {
      handleResetFilters();
    }
    onFocusLog(selectedLog.id);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tl.searchPlaceholder}
              className="w-full bg-elevated border border-border rounded-[6px] pl-9 pr-3.5 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-text-muted hover:text-text-primary"
              >
                ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <select
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              className="bg-elevated border border-border rounded-[6px] px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="all">{tl.allCompanies}</option>
              {experiences.map((exp) => (
                <option key={exp.id} value={exp.company}>
                  {exp.company}
                </option>
              ))}
              {clients
                .filter((c) => !experiences.some((e) => e.company === c))
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>

            <select
              value={selectedVisibility}
              onChange={(e) => setSelectedVisibility(e.target.value as any)}
              className="bg-elevated border border-border rounded-[6px] px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="all">Toda Visibilidad</option>
              <option value="private_only">{tl.vaultPrivateOnly}</option>
              <option value="public_only">{tl.publicShowcaseOnly}</option>
            </select>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="bg-elevated border border-border rounded-[6px] px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="all">Cualquier fecha</option>
              <option value="7d">{tl.time7d}</option>
              <option value="30d">{tl.time30d}</option>
              <option value="90d">{tl.time90d}</option>
            </select>

            <RecentEditedLogsSelector
              recentLogs={recentlyEditedLogs}
              fallbackLogs={fallbackRecentLogs}
              experiences={experiences}
              nowMs={nowMs}
              language={language}
              onSelectLog={handleSelectRecentLog}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
          {dynamicCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 text-xs rounded-[6px] whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? "bg-accent-subtle text-accent border border-border-strong font-semibold"
                  : "bg-canvas text-text-secondary hover:text-text-primary border border-border"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {allTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-border">
            <span className="text-xs text-text-secondary font-mono shrink-0">Tags:</span>
            {selectedTag !== "all" && (
              <button
                onClick={() => setSelectedTag("all")}
                className="text-xs px-2 py-0.5 rounded-[4px] bg-accent-subtle text-accent border border-border-strong hover:bg-panel"
              >
                Limpiar tag ({selectedTag}) ×
              </button>
            )}
            {allTags.slice(0, 10).map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(selectedTag === tag ? "all" : tag)}
                className={`text-xs font-mono px-2 py-0.5 rounded-[4px] transition-colors shrink-0 ${
                  selectedTag === tag
                    ? "bg-accent-subtle text-accent border border-border-strong"
                    : "text-text-secondary hover:text-text-primary hover:bg-canvas border border-transparent"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="text-center py-12 px-6 border border-dashed border-border-strong rounded-[12px] bg-panel space-y-4">
          <div className="w-12 h-12 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent mx-auto">
            <Zap className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary">{tl.emptyLogsTitle}</h3>
            <p className="text-sm text-text-secondary leading-[1.5]">{tl.emptyLogsDesc}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToExperiencesTab}
              className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold rounded-[9px] shadow-sm flex items-center gap-2 transition-colors"
            >
              <Building className="w-4 h-4" />
              <span>{tl.goToExperienceTabBtn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[9px] flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4 text-accent" />
              <span>{tl.logManualBtn}</span>
            </button>
          </div>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-10 border border-border rounded-[12px] text-center bg-panel">
          <p className="text-sm font-semibold text-text-primary">{tl.noLogsFiltered}</p>
          <button
            onClick={handleResetFilters}
            className="mt-3 text-[13px] text-accent hover:underline font-semibold"
          >
            Restablecer Filtros
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {experienceGroups.result
            .filter(({ logs: expLogs }) => expLogs.length > 0)
            .map(({ experience: exp, logs: expLogs }) => (
              <div
                key={exp.id}
                className="bg-panel border border-border rounded-[12px] overflow-hidden hover:border-border-strong transition-colors shadow-sm"
              >
                <div className="p-4 sm:p-5 bg-panel border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[9px] flex items-center justify-center shrink-0 border bg-canvas border-border text-accent">
                      {exp.isPersonalProjects ? (
                        <FolderGit2 className="w-5 h-5" />
                      ) : (
                        <Building className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] leading-[1.3] font-heading font-semibold text-text-primary">
                          {exp.role} @ {exp.company}
                        </h3>
                        <span className="text-xs font-mono px-[9px] py-[3px] rounded-full bg-canvas text-text-secondary border border-border">
                          {tl.logsCountBadge(expLogs.length)}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-text-secondary mt-0.5">
                        {formatExperiencePeriod(exp, { language })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAddLogToExperience(exp.id)}
                      className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-accent" />
                      <span>{tl.addLogQuickBtn}</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-3 bg-canvas/60">
                  {onReorderLogs && expLogs.length > 1 && (
                    <p className="text-xs text-text-secondary flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-text-muted" />
                      <span>
                        Arrastra cualquier logro con el mouse para subirlo o bajarlo en esta experiencia y en tu CV
                      </span>
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-3">
                    {expLogs.map((log) => {
                      const canDrag = Boolean(onReorderLogs && expLogs.length > 1);
                      const isDragging =
                        draggedCard?.logId === log.id && draggedCard?.groupKey === exp.id;
                      const cardDropIndicator =
                        dropTarget?.logId === log.id && dropTarget?.groupKey === exp.id
                          ? dropTarget.position
                          : null;
                      return (
                        <TimelineAchievementCard
                          key={log.id}
                          log={log}
                          tl={tl}
                          nowMs={nowMs}
                          isFocused={highlightedLogId === log.id}
                          expandedFields={expandedFields}
                          onToggleField={onToggleField}
                          onSelectTag={setSelectedTag}
                          onTogglePublic={onTogglePublic}
                          onToggleIncludeInCv={onToggleIncludeInCv}
                          onDuplicateLog={onDuplicateLog}
                          onEditLog={onEditLog}
                          onOpenLogHistory={onOpenLogHistory}
                          onDeleteLog={onDeleteLog}
                          isDraggable={canDrag}
                          isDragging={isDragging}
                          dropIndicator={cardDropIndicator}
                          onDragStartCard={(e) => handleCardDragStart(e, log.id, exp.id)}
                          onDragOverCard={(e) => handleCardDragOver(e, log.id, exp.id)}
                          onDropCard={(e) => handleCardDrop(e, log.id, exp.id, exp.id)}
                          onDragEndCard={resetDragState}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}

          {experienceGroups.unassigned.length > 0 && (
            <div className="p-5 bg-panel border border-border-strong rounded-[12px] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-text-primary font-heading font-semibold text-[16px]">
                  <TagIcon className="w-4 h-4 text-accent" />
                  <span>
                    {tl.unassignedContainerTitle(experienceGroups.unassigned.length)}
                  </span>
                </div>
                <span className="text-xs text-text-secondary">{tl.unassignedContainerDesc}</span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {experienceGroups.unassigned.map((log) => {
                  const canDragUnassigned = Boolean(
                    onReorderLogs && experienceGroups.unassigned.length > 1
                  );
                  const isDraggingUnassigned =
                    draggedCard?.logId === log.id &&
                    draggedCard?.groupKey === "__unassigned__";
                  const showBefore =
                    dropTarget?.logId === log.id &&
                    dropTarget?.groupKey === "__unassigned__" &&
                    dropTarget?.position === "before";
                  const showAfter =
                    dropTarget?.logId === log.id &&
                    dropTarget?.groupKey === "__unassigned__" &&
                    dropTarget?.position === "after";
                  const isUnassignedRecent = isRecentlyUpdatedLog(log, nowMs);
                  const unassignedRel = isUnassignedRecent
                    ? formatRelativeUpdatedTime(log.updatedAt, nowMs, language)
                    : null;
                  const isUnassignedFocused = highlightedLogId === log.id;
                  return (
                    <div key={log.id} className="space-y-1">
                      {showBefore && <div className="h-0.5 bg-accent rounded-full mx-1" />}
                      <div
                        data-log-id={log.id}
                        onDragOver={
                          canDragUnassigned
                            ? (e) => handleCardDragOver(e, log.id, "__unassigned__")
                            : undefined
                        }
                        onDrop={
                          canDragUnassigned
                            ? (e) => handleCardDrop(e, log.id, "__unassigned__", undefined)
                            : undefined
                        }
                        className={`p-3 bg-elevated border rounded-[9px] flex items-center justify-between gap-3 text-xs transition-colors shadow-sm ${
                          isDraggingUnassigned
                            ? "opacity-50 border-accent"
                            : isUnassignedFocused
                              ? "border-accent ring-2 ring-accent/25"
                              : isUnassignedRecent
                                ? "border-border-strong"
                                : "border-border"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          {canDragUnassigned && (
                            <span
                              draggable
                              data-drag-handle="true"
                              onDragStart={(e) => handleCardDragStart(e, log.id, "__unassigned__")}
                              onDragEnd={resetDragState}
                              className="cursor-grab active:cursor-grabbing text-text-muted hover:text-accent hover:bg-panel p-1 -m-0.5 rounded shrink-0 select-none transition-colors"
                              title="Arrastrar desde este ícono para reordenar"
                              aria-label="Arrastrar para reordenar"
                            >
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-text-primary text-sm">{log.title}</p>
                              {isUnassignedRecent && unassignedRel && (
                                <span className="text-xs font-mono tabular-nums text-accent bg-accent-subtle border border-border-strong px-1.5 py-0.5 rounded-[4px] whitespace-nowrap">
                                  {language === "en"
                                    ? `Recent · ${unassignedRel}`
                                    : `Reciente · ${unassignedRel}`}
                                </span>
                              )}
                            </div>
                            <p className="text-text-secondary text-xs font-mono">
                              {log.client} · {log.project} · {log.date}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {onOpenLogHistory && (
                            <button
                              type="button"
                              onClick={() => onOpenLogHistory(log)}
                              title="Ver historial de cambios"
                              className="p-1.5 bg-transparent hover:bg-accent-subtle text-text-secondary hover:text-text-primary border border-border-strong rounded-[6px] transition-colors"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onEditLog(log)}
                            className="px-2.5 py-1 bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong font-semibold text-[13px] rounded-[6px] transition-colors"
                          >
                            {tl.assignCompanyBtn}
                          </button>
                        </div>
                      </div>
                      {showAfter && <div className="h-0.5 bg-accent rounded-full mx-1" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
