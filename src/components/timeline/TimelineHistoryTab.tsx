import React, { useMemo, useState } from "react";
import {
  Building,
  Clock,
  History,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { LogEntry, WorkExperience } from "../../types";
import { useI18n } from "../../i18n";
import {
  formatHistoryButtonLabel,
  normalizeRevisionUpdatesCount,
} from "../../utils/revisions/snapshot";
import { formatRelativeUpdatedTime } from "./timelineUtils";
import { formatExperiencePeriod } from "../../utils/experienceDateUtils";

interface TimelineHistoryTabProps {
  logs: LogEntry[];
  deletedLogs: LogEntry[];
  experiences: WorkExperience[];
  deletedExperiences: WorkExperience[];
  nowMs: number;
  onRestoreDeletedLog?: (id: string) => Promise<unknown> | void;
  onRestoreDeletedExperience?: (id: string) => Promise<unknown> | void;
  onRequestPermanentDeleteLog?: (log: LogEntry) => void;
  onRequestPermanentDeleteExperience?: (exp: WorkExperience) => void;
  onOpenLogHistory?: (entry: LogEntry) => void;
  onOpenExperienceHistory?: (exp: WorkExperience) => void;
}

type HistoryFilterScope = "all" | "deleted" | "experiences" | "logs";

function formatShortDateTime(ms?: number, language: string = "es"): string | null {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return null;
  try {
    return new Intl.DateTimeFormat(language === "en" ? "en-US" : "es-CL", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function matchesExperienceSearch(exp: WorkExperience, query: string): boolean {
  if (!query) return true;
  const haystacks = [
    exp.company,
    exp.role,
    exp.location || "",
    exp.summary || "",
    exp.startDate || "",
    exp.endDate || "",
    ...(exp.bullets || []),
    ...(exp.technologies || []),
  ];
  return haystacks.some((item) => item.toLowerCase().includes(query));
}

function matchesLogSearch(log: LogEntry, query: string): boolean {
  if (!query) return true;
  const haystacks = [
    log.title,
    log.impact,
    log.client,
    log.project,
    log.category,
    log.date,
    log.description || "",
    log.whatWasSought || "",
    log.whyImportant || "",
    log.howApplied || "",
    ...(log.tags || []),
  ];
  return haystacks.some((item) => item.toLowerCase().includes(query));
}

export const TimelineHistoryTab: React.FC<TimelineHistoryTabProps> = ({
  logs,
  deletedLogs,
  experiences,
  deletedExperiences,
  nowMs,
  onRestoreDeletedLog,
  onRestoreDeletedExperience,
  onRequestPermanentDeleteLog,
  onRequestPermanentDeleteExperience,
  onOpenLogHistory,
  onOpenExperienceHistory,
}) => {
  const { language } = useI18n();
  const isEn = language === "en";
  const historyLang: "en" | "es" = isEn ? "en" : "es";

  const [search, setSearch] = useState("");
  const [filterScope, setFilterScope] = useState<HistoryFilterScope>("all");
  const [onlyWithVersions, setOnlyWithVersions] = useState(false);
  const [restoringIds, setRestoringIds] = useState<Record<string, boolean>>({});

  const query = search.trim().toLowerCase();

  const totalDeletedCount = deletedExperiences.length + deletedLogs.length;

  const filteredDeletedItems = useMemo(() => {
    if (filterScope !== "all" && filterScope !== "deleted" && filterScope !== "experiences" && filterScope !== "logs") {
      return [];
    }

    const expItems =
      filterScope === "logs"
        ? []
        : deletedExperiences
            .filter((exp) => matchesExperienceSearch(exp, query))
            .filter((exp) => !onlyWithVersions || normalizeRevisionUpdatesCount(exp.updatesCount) > 0)
            .map((exp) => ({
              kind: "experience" as const,
              id: exp.id,
              timestamp: exp.deletedAt || exp.updatedAt || exp.createdAt || 0,
              exp,
            }));

    const logItems =
      filterScope === "experiences"
        ? []
        : deletedLogs
            .filter((log) => matchesLogSearch(log, query))
            .filter((log) => !onlyWithVersions || normalizeRevisionUpdatesCount(log.updatesCount) > 0)
            .map((log) => ({
              kind: "log" as const,
              id: log.id,
              timestamp: log.deletedAt || log.updatedAt || log.createdAt || 0,
              log,
            }));

    return [...expItems, ...logItems].sort((a, b) => b.timestamp - a.timestamp);
  }, [deletedExperiences, deletedLogs, filterScope, onlyWithVersions, query]);

  const filteredActiveItems = useMemo(() => {
    if (filterScope === "deleted") return [];

    const expItems =
      filterScope === "logs"
        ? []
        : experiences
            .filter((exp) => matchesExperienceSearch(exp, query))
            .filter((exp) => !onlyWithVersions || normalizeRevisionUpdatesCount(exp.updatesCount) > 0)
            .map((exp) => ({
              kind: "experience" as const,
              id: exp.id,
              updatesCount: normalizeRevisionUpdatesCount(exp.updatesCount),
              timestamp: exp.updatedAt || exp.createdAt || 0,
              exp,
            }));

    const logItems =
      filterScope === "experiences"
        ? []
        : logs
            .filter((log) => matchesLogSearch(log, query))
            .filter((log) => !onlyWithVersions || normalizeRevisionUpdatesCount(log.updatesCount) > 0)
            .map((log) => ({
              kind: "log" as const,
              id: log.id,
              updatesCount: normalizeRevisionUpdatesCount(log.updatesCount),
              timestamp: log.updatedAt || log.createdAt || 0,
              log,
            }));

    return [...expItems, ...logItems].sort((a, b) => {
      const aHas = a.updatesCount > 0 ? 1 : 0;
      const bHas = b.updatesCount > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return b.timestamp - a.timestamp;
    });
  }, [experiences, logs, filterScope, onlyWithVersions, query]);

  const handleRestoreExperience = async (id: string) => {
    if (!onRestoreDeletedExperience || restoringIds[`exp:${id}`]) return;
    setRestoringIds((prev) => ({ ...prev, [`exp:${id}`]: true }));
    try {
      await onRestoreDeletedExperience(id);
    } finally {
      setRestoringIds((prev) => {
        const next = { ...prev };
        delete next[`exp:${id}`];
        return next;
      });
    }
  };

  const handleRestoreLog = async (id: string) => {
    if (!onRestoreDeletedLog || restoringIds[`log:${id}`]) return;
    setRestoringIds((prev) => ({ ...prev, [`log:${id}`]: true }));
    try {
      await onRestoreDeletedLog(id);
    } finally {
      setRestoringIds((prev) => {
        const next = { ...prev };
        delete next[`log:${id}`];
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Bar */}
      <div className="p-4 bg-panel border border-border rounded-[12px] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary flex items-center gap-2">
              <History className="w-5 h-5 text-accent shrink-0" />
              <span>
                {isEn
                  ? "Version History & Recovery"
                  : "Historial de Versiones y Recuperación"}
              </span>
            </h3>
            <p className="text-sm text-text-secondary">
              {isEn
                ? "Search deleted experiences or achievements to recover them, or inspect and compare saved versions across your timeline."
                : "Busca experiencias o logros eliminados para recuperarlos, o abre el detalle de cualquier registro para buscar y comparar versiones."}
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-text-primary cursor-pointer select-none shrink-0 bg-canvas border border-border px-3 py-2 rounded-[9px] hover:border-border-strong transition-colors">
            <input
              type="checkbox"
              checked={onlyWithVersions}
              onChange={(e) => setOnlyWithVersions(e.target.checked)}
              className="rounded border-border-strong bg-elevated text-accent focus:ring-accent/30"
            />
            <span>
              {isEn ? "Only with saved versions" : "Solo con versiones guardadas"}
            </span>
          </label>
        </div>

        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEn
                  ? "Search deleted experiences, deleted achievements, company, role, tags..."
                  : "Buscar experiencias eliminadas, logros eliminados o historial de versiones..."
              }
              className="w-full pl-9 pr-9 py-2 bg-elevated border border-border focus:border-border-strong rounded-[6px] text-sm text-text-primary placeholder:text-text-muted outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={isEn ? "Clear search" : "Limpiar búsqueda"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-canvas border border-border p-1 rounded-[9px]">
            {(
              [
                { key: "all", label: isEn ? "All" : "Todo" },
                {
                  key: "deleted",
                  label: isEn
                    ? `Deleted (${totalDeletedCount})`
                    : `Eliminados (${totalDeletedCount})`,
                },
                { key: "experiences", label: isEn ? "Experiences" : "Experiencias" },
                { key: "logs", label: isEn ? "Achievements" : "Logros" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setFilterScope(btn.key)}
                className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors ${
                  filterScope === btn.key
                    ? "bg-accent-subtle text-accent border border-border-strong"
                    : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section 1: Deleted & Recoverable Items */}
      {(filterScope === "deleted" || filteredDeletedItems.length > 0 || totalDeletedCount > 0) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5 text-accent" />
              <span>
                {isEn
                  ? `Deleted & Recoverable (${filteredDeletedItems.length})`
                  : `Eliminados y Recuperables (${filteredDeletedItems.length})`}
              </span>
            </h4>
          </div>

          {filteredDeletedItems.length === 0 ? (
            <div className="p-6 bg-panel border border-dashed border-border-strong rounded-[12px] text-center space-y-1.5">
              <p className="text-sm font-medium text-text-primary">
                {totalDeletedCount === 0
                  ? isEn
                    ? "No deleted experiences or achievements right now."
                    : "No tienes experiencias ni logros eliminados en este momento."
                  : isEn
                    ? "No deleted items match the current search or filter."
                    : "Ningún elemento eliminado coincide con tu búsqueda o filtro."}
              </p>
              <p className="text-xs text-text-secondary">
                {isEn
                  ? "When you delete an experience or achievement, it stays here with all its versions so you can recover it anytime."
                  : "Cuando elimines una experiencia o un logro, quedará aquí con todas sus versiones para recuperarlo cuando quieras."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredDeletedItems.map((item) => {
                if (item.kind === "experience") {
                  const exp = item.exp;
                  const updatesCount = normalizeRevisionUpdatesCount(exp.updatesCount);
                  const isRestoring = Boolean(restoringIds[`exp:${exp.id}`]);
                  const relDeleted = formatRelativeUpdatedTime(exp.deletedAt, nowMs, language);
                  const absDeleted = formatShortDateTime(exp.deletedAt, language);

                  return (
                    <div
                      key={`deleted-exp-${exp.id}`}
                      className="p-4 rounded-[12px] bg-panel border border-border-strong hover:border-accent transition-colors shadow-sm space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border-strong text-accent text-xs font-mono font-medium inline-flex items-center gap-1">
                              <Building className="w-3 h-3" />
                              {isEn ? "Deleted experience" : "Experiencia eliminada"}
                            </span>
                            {updatesCount > 0 && (
                              <span className="px-2 py-0.5 rounded-[4px] bg-canvas border border-border text-text-secondary text-xs font-mono tabular-nums">
                                {updatesCount} {updatesCount === 1 ? "cambio" : "cambios"} · v
                                {updatesCount + 1}
                              </span>
                            )}
                            {relDeleted && (
                              <span
                                className="text-xs text-text-secondary font-mono inline-flex items-center gap-1"
                                title={absDeleted || undefined}
                              >
                                <Clock className="w-3 h-3 text-text-muted" />
                                {isEn ? `Deleted ${relDeleted}` : `Eliminado ${relDeleted}`}
                              </span>
                            )}
                          </div>

                          <h5 className="text-[16px] leading-[1.3] font-heading font-semibold text-text-primary">
                            {exp.role} <span className="text-text-secondary font-normal">@</span>{" "}
                            <span className="text-accent">{exp.company}</span>
                          </h5>

                          <p className="text-xs font-mono text-text-secondary">
                            {formatExperiencePeriod(exp, { language })}
                            {exp.location ? ` · ${exp.location}` : ""}
                            {(exp.bullets?.length || 0) > 0
                              ? ` · ${exp.bullets!.length} ${isEn ? "bullets" : "viñetas"}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onRestoreDeletedExperience && (
                            <button
                              type="button"
                              disabled={isRestoring}
                              onClick={() => void handleRestoreExperience(exp.id)}
                              className="px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                              {isRestoring ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>{isEn ? "Recover" : "Recuperar"}</span>
                            </button>
                          )}

                          {onOpenExperienceHistory && (
                            <button
                              type="button"
                              onClick={() => onOpenExperienceHistory(exp)}
                              className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <History className="w-3.5 h-3.5 text-accent" />
                              <span>{formatHistoryButtonLabel(exp.updatesCount, historyLang)}</span>
                            </button>
                          )}

                          {onRequestPermanentDeleteExperience && (
                            <button
                              type="button"
                              onClick={() => onRequestPermanentDeleteExperience(exp)}
                              className="px-2.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-accent text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                              title={
                                isEn ? "Delete permanently" : "Eliminar definitivamente"
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isEn ? "Purge" : "Eliminar definitivamente"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {exp.bullets && exp.bullets.length > 0 && (
                        <div className="p-3 rounded-[9px] bg-elevated border border-border space-y-1">
                          {exp.bullets.slice(0, 2).map((bullet, idx) => (
                            <p
                              key={idx}
                              className="text-xs text-text-secondary line-clamp-1"
                            >
                              • {bullet}
                            </p>
                          ))}
                          {exp.bullets.length > 2 && (
                            <p className="text-xs text-text-muted font-mono">
                              +{exp.bullets.length - 2}{" "}
                              {isEn ? "more bullets stored" : "viñetas más guardadas"}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                const log = item.log;
                const updatesCount = normalizeRevisionUpdatesCount(log.updatesCount);
                const isRestoring = Boolean(restoringIds[`log:${log.id}`]);
                const relDeleted = formatRelativeUpdatedTime(log.deletedAt, nowMs, language);
                const absDeleted = formatShortDateTime(log.deletedAt, language);

                return (
                  <div
                    key={`deleted-log-${log.id}`}
                    className="p-4 rounded-[12px] bg-panel border border-border-strong hover:border-accent transition-colors shadow-sm space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border-strong text-accent text-xs font-mono font-medium inline-flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            {isEn ? "Deleted achievement" : "Logro eliminado"}
                          </span>
                          <span className="text-xs font-mono text-text-secondary">
                            {log.client} · {log.date}
                          </span>
                          {updatesCount > 0 && (
                            <span className="px-2 py-0.5 rounded-[4px] bg-canvas border border-border text-text-secondary text-xs font-mono tabular-nums">
                              {updatesCount} {updatesCount === 1 ? "cambio" : "cambios"} · v
                              {updatesCount + 1}
                            </span>
                          )}
                          {relDeleted && (
                            <span
                              className="text-xs text-text-secondary font-mono inline-flex items-center gap-1"
                              title={absDeleted || undefined}
                            >
                              <Clock className="w-3 h-3 text-text-muted" />
                              {isEn ? `Deleted ${relDeleted}` : `Eliminado ${relDeleted}`}
                            </span>
                          )}
                        </div>

                        <h5 className="text-sm font-sans font-semibold text-text-primary line-clamp-2 break-words">
                          {log.title || log.impact}
                        </h5>
                        {log.impact && log.impact !== log.title && (
                          <p className="text-xs text-text-secondary line-clamp-2">{log.impact}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {onRestoreDeletedLog && (
                          <button
                            type="button"
                            disabled={isRestoring}
                            onClick={() => void handleRestoreLog(log.id)}
                            className="px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                          >
                            {isRestoring ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" />
                            )}
                            <span>{isEn ? "Recover" : "Recuperar"}</span>
                          </button>
                        )}

                        {onOpenLogHistory && (
                          <button
                            type="button"
                            onClick={() => onOpenLogHistory(log)}
                            className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <History className="w-3.5 h-3.5 text-accent" />
                            <span>{formatHistoryButtonLabel(log.updatesCount, historyLang)}</span>
                          </button>
                        )}

                        {onRequestPermanentDeleteLog && (
                          <button
                            type="button"
                            onClick={() => onRequestPermanentDeleteLog(log)}
                            className="px-2.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-accent text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                            title={
                              isEn ? "Delete permanently" : "Eliminar definitivamente"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isEn ? "Purge" : "Eliminar definitivamente"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section 2: Active Items Version History */}
      {filterScope !== "deleted" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-accent" />
              <span>
                {isEn
                  ? `Active Timeline Versions (${filteredActiveItems.length})`
                  : `Versiones de Registros Activos (${filteredActiveItems.length})`}
              </span>
            </h4>
          </div>

          {filteredActiveItems.length === 0 ? (
            <div className="p-6 bg-panel border border-dashed border-border-strong rounded-[12px] text-center space-y-1.5">
              <p className="text-sm font-medium text-text-primary">
                {isEn
                  ? "No active records match your search or filter."
                  : "Ningún registro activo coincide con tu búsqueda o filtro."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredActiveItems.map((item) => {
                if (item.kind === "experience") {
                  const exp = item.exp;
                  const relUpdated = formatRelativeUpdatedTime(item.timestamp, nowMs, language);

                  return (
                    <div
                      key={`active-exp-${exp.id}`}
                      className="p-4 rounded-[12px] bg-panel border border-border hover:border-border-strong transition-colors shadow-sm flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border-strong text-accent text-xs font-mono font-medium inline-flex items-center gap-1">
                            <Building className="w-3 h-3" />
                            {isEn ? "Experience" : "Experiencia"}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-text-secondary">
                            {item.updatesCount > 0
                              ? `${item.updatesCount} ${item.updatesCount === 1 ? "cambio" : "cambios"} · v${item.updatesCount + 1}`
                              : isEn
                                ? "Initial state"
                                : "Estado inicial"}
                          </span>
                        </div>

                        <h5 className="text-[16px] leading-[1.3] font-heading font-semibold text-text-primary line-clamp-1">
                          {exp.role} @ {exp.company}
                        </h5>
                        <p className="text-xs text-text-secondary line-clamp-2">
                          {exp.summary ||
                            (exp.bullets && exp.bullets[0]) ||
                            formatExperiencePeriod(exp, { language })}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2">
                        <span className="text-xs text-text-muted font-mono">
                          {relUpdated
                            ? isEn
                              ? `Updated ${relUpdated}`
                              : `Editado ${relUpdated}`
                            : formatExperiencePeriod(exp, { language })}
                        </span>

                        {onOpenExperienceHistory && (
                          <button
                            type="button"
                            onClick={() => onOpenExperienceHistory(exp)}
                            className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <History className="w-3.5 h-3.5 text-accent" />
                            <span>
                              {item.updatesCount > 0
                                ? formatHistoryButtonLabel(exp.updatesCount, historyLang)
                                : isEn
                                  ? "Inspect versions"
                                  : "Ver versiones"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                const log = item.log;
                const relUpdated = formatRelativeUpdatedTime(item.timestamp, nowMs, language);

                return (
                  <div
                    key={`active-log-${log.id}`}
                    className="p-4 rounded-[12px] bg-panel border border-border hover:border-border-strong transition-colors shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-[9px] py-[3px] rounded-full bg-canvas border border-border text-text-secondary text-xs font-mono font-medium inline-flex items-center gap-1">
                          <Zap className="w-3 h-3 text-accent" />
                          {isEn ? "Achievement" : "Logro"}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-text-secondary">
                          {item.updatesCount > 0
                            ? `${item.updatesCount} ${item.updatesCount === 1 ? "cambio" : "cambios"} · v${item.updatesCount + 1}`
                            : isEn
                              ? "Initial state"
                              : "Estado inicial"}
                        </span>
                      </div>

                      <h5 className="text-sm font-sans font-semibold text-text-primary line-clamp-2 break-words">
                        {log.title || log.impact}
                      </h5>
                      <p className="text-xs font-mono text-text-secondary line-clamp-1">
                        {log.client} · {log.date}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2">
                      <span className="text-xs text-text-muted font-mono">
                        {relUpdated
                          ? isEn
                            ? `Updated ${relUpdated}`
                            : `Editado ${relUpdated}`
                          : log.date}
                      </span>

                      {onOpenLogHistory && (
                        <button
                          type="button"
                          onClick={() => onOpenLogHistory(log)}
                          className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <History className="w-3.5 h-3.5 text-accent" />
                          <span>
                            {item.updatesCount > 0
                              ? formatHistoryButtonLabel(log.updatesCount, historyLang)
                              : isEn
                                ? "Inspect versions"
                                : "Ver versiones"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
