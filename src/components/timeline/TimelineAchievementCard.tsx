import React from "react";
import {
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  GripVertical,
  HelpCircle,
  History,
  Layers,
  Lock,
  Sparkles,
  Target,
  Trash2,
  Zap,
} from "lucide-react";
import { LogEntry } from "../../types";
import { useI18n } from "../../i18n";
import { TimelineViewLocale } from "../../i18n/viewLocales";
import { isLogIncludedInCv } from "../../utils/bulletToLogMapper";
import {
  formatHistoryButtonLabel,
  normalizeRevisionUpdatesCount,
} from "../../utils/revisions/snapshot";
import { formatRelativeUpdatedTime, isRecentlyUpdatedLog } from "./timelineUtils";

interface TimelineAchievementCardProps {
  log: LogEntry;
  tl: TimelineViewLocale;
  expandedFields: Record<string, boolean>;
  onToggleField: (key: string) => void;
  onSelectTag: (tag: string) => void;
  onTogglePublic: (id: string) => void;
  onToggleIncludeInCv?: (id: string) => void;
  onDuplicateLog: (entry: LogEntry) => void;
  onEditLog: (entry: LogEntry) => void;
  onOpenLogHistory?: (entry: LogEntry) => void;
  onDeleteLog: (id: string) => void;
  isDraggable?: boolean;
  isDragging?: boolean;
  dropIndicator?: "before" | "after" | null;
  onDragStartCard?: (e: React.DragEvent<HTMLElement>) => void;
  onDragOverCard?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDropCard?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEndCard?: () => void;
  nowMs?: number;
  isFocused?: boolean;
}

export const TimelineAchievementCard: React.FC<TimelineAchievementCardProps> = ({
  log,
  tl,
  expandedFields,
  onToggleField,
  onSelectTag,
  onTogglePublic,
  onToggleIncludeInCv,
  onDuplicateLog,
  onEditLog,
  onOpenLogHistory,
  onDeleteLog,
  isDraggable = false,
  isDragging = false,
  dropIndicator = null,
  onDragStartCard,
  onDragOverCard,
  onDropCard,
  onDragEndCard,
  nowMs = Date.now(),
  isFocused = false,
}) => {
  const { language } = useI18n();
  const includedInCv = isLogIncludedInCv(log);
  const isRecent = isRecentlyUpdatedLog(log, nowMs);
  const relativeUpdated = isRecent
    ? formatRelativeUpdatedTime(log.updatedAt, nowMs, language)
    : null;
  const handleDragStart = (e: React.DragEvent<HTMLElement>) => {
    if (!isDraggable) {
      e.preventDefault();
      return;
    }
    const cardEl = e.currentTarget.closest("[data-log-id]");
    if (cardEl instanceof HTMLElement && typeof e.dataTransfer.setDragImage === "function") {
      e.dataTransfer.setDragImage(cardEl, 20, 20);
    }
    onDragStartCard?.(e);
  };

  const handleDragEnd = () => {
    onDragEndCard?.();
  };

  return (
    <div className="space-y-1.5">
      {dropIndicator === "before" && <div className="h-0.5 bg-accent rounded-full mx-1" />}
      <div
        data-log-id={log.id}
        onDragOver={isDraggable ? onDragOverCard : undefined}
        onDrop={isDraggable ? onDropCard : undefined}
        className={`p-4 bg-elevated border rounded-[9px] shadow-sm transition-colors group ${
          isDragging
            ? "opacity-50 border-accent"
            : isFocused
              ? "border-accent ring-2 ring-accent/25"
              : isRecent
                ? "border-border-strong"
                : "border-border hover:border-border-strong"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-text-secondary font-medium">
            {isDraggable && (
              <span
                draggable
                data-drag-handle="true"
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                className="cursor-grab active:cursor-grabbing text-text-muted hover:text-accent hover:bg-panel p-1 -m-0.5 rounded shrink-0 select-none transition-colors"
                title="Arrastrar desde este ícono para subir o bajar este logro"
                aria-label="Arrastrar para reordenar"
              >
                <GripVertical className="w-4 h-4" />
              </span>
            )}
            <span className="text-text-primary font-semibold">{log.project}</span>
            <span aria-hidden="true" className="text-text-muted">
              ·
            </span>
            <span className="font-mono text-text-secondary">{log.date}</span>
            {isRecent && relativeUpdated && (
              <span className="text-xs font-mono tabular-nums text-accent bg-accent-subtle border border-border-strong px-1.5 py-0.5 rounded-[4px] whitespace-nowrap">
                {language === "en"
                  ? `Recent · ${relativeUpdated}`
                  : `Reciente · ${relativeUpdated}`}
              </span>
            )}
          </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono font-medium text-text-secondary bg-panel px-[9px] py-[3px] rounded-full border border-border">
            {log.category}
          </span>

          <span
            className={`inline-flex items-center gap-1 text-xs font-mono font-medium px-[9px] py-[3px] rounded-full border ${
              includedInCv
                ? "text-accent bg-accent-subtle border-border-strong"
                : "text-text-secondary bg-panel border-border"
            }`}
          >
            {includedInCv ? "En CV" : "Solo Bitácora"}
          </span>

          {log.isPublic ? (
            <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-accent bg-accent-subtle border border-border-strong px-[9px] py-[3px] rounded-full">
              <Eye className="w-3 h-3" />
              Público
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-text-secondary bg-panel border border-border px-[9px] py-[3px] rounded-full">
              <Lock className="w-3 h-3" />
              Bóveda Privada
            </span>
          )}
        </div>
      </div>

      <div className="mb-3">
        <span className="text-xs font-mono text-text-secondary font-medium tracking-[0.08em] uppercase block mb-1">
          {tl.achievementCvBulletLabel}
        </span>
        <h4 className="font-sans text-sm font-medium text-text-primary leading-[1.5] whitespace-pre-wrap">
          {log.title}
        </h4>
      </div>

      <div className="space-y-2 mb-3">
        <div className="p-3 bg-panel border border-border rounded-[6px] flex items-start gap-2">
          <Zap className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium block">
              {tl.impactXyzLabel}
            </span>
            <p className="text-[13px] text-text-primary font-mono font-medium leading-[1.5] whitespace-pre-wrap">
              {log.impact}
            </p>
          </div>
        </div>

        {log.whatWasSought && (
          <div className="border border-border rounded-[6px] overflow-hidden bg-canvas">
            <button
              type="button"
              onClick={() => onToggleField(`${log.id}-what`)}
              className="w-full px-3 py-1.5 flex items-center justify-between text-xs text-text-primary hover:bg-panel/60 transition-colors text-left"
            >
              <span className="flex items-center gap-1.5 font-medium truncate">
                <Target className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="font-semibold">
                  {expandedFields[`${log.id}-what`] ? "−" : "+"} ¿Qué se buscaba lograr?
                </span>
              </span>
              <span className="text-xs font-mono text-text-secondary shrink-0 ml-2">
                {expandedFields[`${log.id}-what`] ? "Ocultar" : "Ver"}
              </span>
            </button>
            {expandedFields[`${log.id}-what`] && (
              <div className="px-3 pb-2.5 pt-1.5 text-sm text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap animate-in fade-in duration-100">
                {log.whatWasSought}
              </div>
            )}
          </div>
        )}

        {log.whyImportant && (
          <div className="border border-border rounded-[6px] overflow-hidden bg-canvas">
            <button
              type="button"
              onClick={() => onToggleField(`${log.id}-why`)}
              className="w-full px-3 py-1.5 flex items-center justify-between text-xs text-text-primary hover:bg-panel/60 transition-colors text-left"
            >
              <span className="flex items-center gap-1.5 font-medium truncate">
                <HelpCircle className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="font-semibold">
                  {expandedFields[`${log.id}-why`] ? "−" : "+"} ¿Por qué era importante?
                </span>
              </span>
              <span className="text-xs font-mono text-text-secondary shrink-0 ml-2">
                {expandedFields[`${log.id}-why`] ? "Ocultar" : "Ver"}
              </span>
            </button>
            {expandedFields[`${log.id}-why`] && (
              <div className="px-3 pb-2.5 pt-1.5 text-sm text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap animate-in fade-in duration-100">
                {log.whyImportant}
              </div>
            )}
          </div>
        )}

        {log.howApplied && (
          <div className="border border-border rounded-[6px] overflow-hidden bg-canvas">
            <button
              type="button"
              onClick={() => onToggleField(`${log.id}-how`)}
              className="w-full px-3 py-1.5 flex items-center justify-between text-xs text-text-primary hover:bg-panel/60 transition-colors text-left"
            >
              <span className="flex items-center gap-1.5 font-medium truncate">
                <Layers className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="font-semibold">
                  {expandedFields[`${log.id}-how`] ? "−" : "+"} ¿Cómo se aplicó la solución?
                </span>
              </span>
              <span className="text-xs font-mono text-text-secondary shrink-0 ml-2">
                {expandedFields[`${log.id}-how`] ? "Ocultar" : "Ver"}
              </span>
            </button>
            {expandedFields[`${log.id}-how`] && (
              <div className="px-3 pb-2.5 pt-1.5 text-sm text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap animate-in fade-in duration-100">
                {log.howApplied}
              </div>
            )}
          </div>
        )}

        {log.description && (
          <div className="border border-border rounded-[6px] overflow-hidden bg-canvas">
            <button
              type="button"
              onClick={() => onToggleField(`${log.id}-desc`)}
              className="w-full px-3 py-1.5 flex items-center justify-between text-xs text-text-primary hover:bg-panel/60 transition-colors text-left"
            >
              <span className="flex items-center gap-1.5 font-medium truncate">
                <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="font-semibold">
                  {expandedFields[`${log.id}-desc`] ? "−" : "+"} Detalle o Descripción
                </span>
              </span>
              <span className="text-xs font-mono text-text-secondary shrink-0 ml-2">
                {expandedFields[`${log.id}-desc`] ? "Ocultar" : "Explayarse"}
              </span>
            </button>
            {expandedFields[`${log.id}-desc`] && (
              <div className="px-3 pb-2.5 pt-1.5 text-sm text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap animate-in fade-in duration-100">
                {log.description}
              </div>
            )}
          </div>
        )}
      </div>

      {log.originalBullet && log.originalBullet !== log.title && (
        <div className="text-xs text-text-secondary italic bg-panel p-2 rounded-[6px] border border-border mb-2 flex items-start gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
          <span className="line-clamp-2">
            {tl.originalBulletLabel} "{log.originalBullet}"
          </span>
        </div>
      )}

      {log.tags && log.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
          {log.tags.map((tag) => (
            <span
              key={tag}
              data-no-drag="true"
              onClick={() => onSelectTag(tag)}
              className="text-xs font-mono text-text-primary bg-border/60 border border-border px-[9px] py-[3px] rounded-full hover:bg-accent-subtle cursor-pointer transition-colors"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="pt-2.5 border-t border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePublic(log.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold rounded-[6px] border transition-colors ${
              log.isPublic
                ? "bg-accent-subtle border-border-strong text-accent hover:bg-panel"
                : "bg-transparent hover:bg-accent-subtle border-border-strong text-text-primary"
            }`}
          >
            {log.isPublic ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-accent" />
                <span>{tl.unpublishBtn}</span>
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5 text-text-secondary" />
                <span>Publicar en Public Deck</span>
              </>
            )}
          </button>

          {onToggleIncludeInCv && (
            <button
              type="button"
              onClick={() => onToggleIncludeInCv(log.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold rounded-[6px] border transition-colors ${
                includedInCv
                  ? "bg-accent-subtle border-border-strong text-accent hover:bg-panel"
                  : "bg-transparent hover:bg-accent-subtle border-border-strong text-text-primary"
              }`}
              title={
                includedInCv
                  ? "Aparece como viñeta en su Experiencia y CV (clic para mover a Solo Bitácora)"
                  : "Oculto del CV (clic para incluirlo como viñeta en su Experiencia)"
              }
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{includedInCv ? "En CV" : "Solo Bitácora"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 text-text-secondary">
          {onOpenLogHistory && (
            <button
              type="button"
              onClick={() => onOpenLogHistory(log)}
              title="Ver historial de cambios"
              className="px-2 py-1 hover:text-text-primary hover:bg-panel rounded-[6px] inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums transition-colors"
            >
              <History className="w-3.5 h-3.5 text-accent" />
              {normalizeRevisionUpdatesCount(log.updatesCount) > 0 && (
                <span className="sm:hidden">
                  ({normalizeRevisionUpdatesCount(log.updatesCount)})
                </span>
              )}
              <span className="hidden sm:inline">
                {formatHistoryButtonLabel(log.updatesCount, "es")}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateLog(log)}
            title="Duplicar entrada"
            className="p-1.5 hover:text-text-primary hover:bg-panel rounded-[6px] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEditLog(log)}
            title={tl.editLogTooltip}
            className="p-1.5 hover:text-text-primary hover:bg-panel rounded-[6px] transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteLog(log.id)}
            title={tl.deleteLogTooltip}
            className="p-1.5 hover:text-accent hover:bg-accent-subtle rounded-[6px] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      </div>
      {dropIndicator === "after" && <div className="h-0.5 bg-accent rounded-full mx-1" />}
    </div>
  );
};
