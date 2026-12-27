import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Columns2,
  Eye,
  EyeOff,
  GitCompare,
  Rows3,
  RotateCcw,
  X,
} from "lucide-react";
import { EntityRevision } from "../../types";
import { DiffModalState } from "../../hooks/useAppModals";
import {
  buildRevisionFieldDiffs,
  RevisionFieldDiff,
  WordDiffSegment,
} from "../../utils/revisions/diff";
import { formatRevisionOriginLabel } from "../../utils/revisions/snapshot";

interface RevisionDiffModalProps {
  state: DiffModalState | null;
  onClose: () => void;
  onRestoreRevision: (revision: EntityRevision) => void;
}

type DiffLayoutMode = "side_by_side" | "unified";

function formatShortDate(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  try {
    return new Intl.DateTimeFormat("es-CL", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

function getStatusBadge(status: RevisionFieldDiff["status"]): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "added":
      return {
        label: "Añadido",
        classes: "bg-accent-subtle border-border-strong text-accent",
      };
    case "removed":
      return {
        label: "Eliminado",
        classes: "bg-panel border-border-strong text-text-primary",
      };
    case "modified":
      return {
        label: "Modificado",
        classes: "bg-accent-subtle border-border-strong text-text-primary",
      };
    default:
      return {
        label: "Sin cambios",
        classes: "bg-elevated border-border text-text-muted",
      };
  }
}

const renderWordSegments = (
  segments: WordDiffSegment[],
  emptyFallback: string
) => {
  if (segments.length === 0) {
    return <span className="italic text-text-muted">{emptyFallback}</span>;
  }

  return (
    <span className="whitespace-pre-wrap break-words leading-[1.5]">
      {segments.map((seg, idx) => {
        if (seg.type === "added") {
          return (
            <ins
              key={idx}
              className="no-underline bg-accent-subtle text-text-primary border border-border-strong rounded-[4px] px-1 py-0.5 mx-0.5"
            >
              <span className="select-none font-mono text-[11px] text-accent mr-0.5">
                +
              </span>
              {seg.text}
            </ins>
          );
        }
        if (seg.type === "removed") {
          return (
            <del
              key={idx}
              className="line-through decoration-text-secondary bg-panel text-text-secondary border border-border rounded-[4px] px-1 py-0.5 mx-0.5"
            >
              <span className="select-none font-mono text-[11px] text-text-secondary mr-0.5 no-underline inline-block">
                −
              </span>
              {seg.text}
            </del>
          );
        }
        return (
          <span key={idx} className="text-text-primary">
            {seg.text}
          </span>
        );
      })}
    </span>
  );
};

export const RevisionDiffModal: React.FC<RevisionDiffModalProps> = ({
  state,
  onClose,
  onRestoreRevision,
}) => {
  const [baseId, setBaseId] = useState<string>("");
  const [targetId, setTargetId] = useState<string>("");
  const [layoutMode, setLayoutMode] = useState<DiffLayoutMode>("side_by_side");
  const [hideUnchanged, setHideUnchanged] = useState<boolean>(true);

  useEffect(() => {
    if (!state) return;
    setBaseId(state.initialBaseId);
    setTargetId(state.initialTargetId);
    setHideUnchanged(true);
  }, [state]);

  const baseRev = useMemo(
    () =>
      state?.revisions.find((r) => r.id === baseId) ||
      state?.revisions[state.revisions.length - 1] ||
      null,
    [state, baseId]
  );

  const targetRev = useMemo(
    () =>
      state?.revisions.find((r) => r.id === targetId) ||
      state?.revisions[0] ||
      null,
    [state, targetId]
  );

  const fieldDiffs = useMemo(() => {
    if (!state || !baseRev || !targetRev) return [];
    return buildRevisionFieldDiffs(
      state.entityType,
      baseRev.snapshot,
      targetRev.snapshot
    );
  }, [state, baseRev, targetRev]);

  const changedCount = useMemo(
    () => fieldDiffs.filter((f) => f.status !== "unchanged").length,
    [fieldDiffs]
  );

  const visibleDiffs = useMemo(
    () =>
      hideUnchanged
        ? fieldDiffs.filter((f) => f.status !== "unchanged")
        : fieldDiffs,
    [fieldDiffs, hideUnchanged]
  );

  if (!state || !baseRev || !targetRev) return null;

  const handleSwapVersions = () => {
    setBaseId(targetRev.id);
    setTargetId(baseRev.id);
  };

  return (
    <div
      className="fixed inset-0 z-[75] isolate bg-[#2B1810]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revision-diff-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl xl:max-w-[1360px] max-h-[92vh] bg-canvas border border-border rounded-[12px] shadow-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border bg-panel flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-accent text-[12px] font-mono uppercase tracking-[0.08em]">
              <GitCompare className="w-3.5 h-3.5 shrink-0" />
              <span>
                Comparación Visual ·{" "}
                {state.entityType === "log" ? "Logro" : "Experiencia"}
              </span>
            </div>
            <h3
              id="revision-diff-title"
              className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary mt-0.5 truncate"
            >
              {state.entityTitle}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onRestoreRevision(baseRev)}
              className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
              title={`Precargar v${baseRev.versionNumber} en el editor sin guardar`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-text-secondary" />
              <span>Restaurar v{baseRev.versionNumber}</span>
            </button>
            <button
              type="button"
              onClick={() => onRestoreRevision(targetRev)}
              className="px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
              title={`Precargar v${targetRev.versionNumber} en el editor sin guardar`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar v{targetRev.versionNumber}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar comparador"
              className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Version Selectors & View Controls */}
        <div className="px-5 py-3 border-b border-border bg-canvas flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[13px]">
              <span className="px-2 py-0.5 rounded-[4px] bg-panel border border-border-strong text-text-secondary font-mono font-medium text-[12px]">
                A
              </span>
              <select
                value={baseRev.id}
                onChange={(e) => setBaseId(e.target.value)}
                aria-label="Versión A base"
                className="bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[12px] text-text-primary font-mono tabular-nums focus:outline-none focus:border-border-strong"
              >
                {state.revisions.map((rev) => (
                  <option key={rev.id} value={rev.id}>
                    v{rev.versionNumber} · {formatShortDate(rev.createdAt)} ·{" "}
                    {formatRevisionOriginLabel(rev.source)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleSwapVersions}
              title="Intercambiar Versión A y Versión B"
              className="p-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary hover:text-accent transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <label className="flex items-center gap-1.5 text-[13px]">
              <span className="px-2 py-0.5 rounded-[4px] bg-accent-subtle border border-border-strong text-accent font-mono font-medium text-[12px]">
                B
              </span>
              <select
                value={targetRev.id}
                onChange={(e) => setTargetId(e.target.value)}
                aria-label="Versión B comparada"
                className="bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[12px] text-text-primary font-mono tabular-nums focus:outline-none focus:border-border-strong"
              >
                {state.revisions.map((rev) => (
                  <option key={rev.id} value={rev.id}>
                    v{rev.versionNumber} · {formatShortDate(rev.createdAt)} ·{" "}
                    {formatRevisionOriginLabel(rev.source)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-mono tabular-nums text-text-secondary mr-1">
              {changedCount}{" "}
              {changedCount === 1 ? "campo cambiado" : "campos cambiados"}
            </span>

            <div
              className="inline-flex items-center p-0.5 rounded-[6px] bg-panel border border-border"
              role="group"
              aria-label="Modo de visualización"
            >
              <button
                type="button"
                onClick={() => setLayoutMode("side_by_side")}
                className={`px-2.5 py-1 rounded-[4px] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  layoutMode === "side_by_side"
                    ? "bg-elevated text-text-primary border border-border-strong shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 text-accent" />
                <span>Lado a Lado</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("unified")}
                className={`px-2.5 py-1 rounded-[4px] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  layoutMode === "unified"
                    ? "bg-elevated text-text-primary border border-border-strong shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Rows3 className="w-3.5 h-3.5 text-accent" />
                <span>Unificada</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setHideUnchanged((v) => !v)}
              className={`px-2.5 py-1.5 rounded-[6px] border text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                hideUnchanged
                  ? "bg-transparent border-border-strong text-text-primary hover:bg-accent-subtle"
                  : "bg-accent-subtle border-border-strong text-accent"
              }`}
            >
              {hideUnchanged ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-accent" />
                  <span>Mostrar sin cambios</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-accent" />
                  <span>Ocultar sin cambios</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Changed Fields Quick Index */}
        {changedCount > 0 && (
          <div className="px-5 py-2 border-b border-border bg-panel flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="text-[12px] font-mono text-text-secondary mr-1">
              {state.entityType === "log"
                ? "Partes del logro modificadas:"
                : "Secciones de experiencia modificadas:"}
            </span>
            {fieldDiffs
              .filter((f) => f.status !== "unchanged")
              .map((f) => (
                <a
                  key={f.field}
                  href={`#diff-field-${f.field}`}
                  className="px-2 py-0.5 rounded-[4px] bg-elevated hover:bg-accent-subtle border border-border text-[12px] font-mono text-accent transition-colors"
                >
                  <span className="text-text-secondary">{f.section} · </span>
                  <span className="font-medium">{f.label}</span>
                </a>
              ))}
          </div>
        )}

        {/* Field-by-field Diff Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {visibleDiffs.length === 0 ? (
            <div className="p-8 rounded-[9px] bg-panel border border-border text-center space-y-3">
              <p className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                No hay diferencias entre v{baseRev.versionNumber} y v
                {targetRev.versionNumber}
              </p>
              <p className="text-[14px] text-text-secondary">
                Todos los campos normalizados coinciden entre las dos versiones
                seleccionadas.
              </p>
              {hideUnchanged && (
                <button
                  type="button"
                  onClick={() => setHideUnchanged(false)}
                  className="px-3.5 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[13px] font-semibold text-text-primary transition-colors"
                >
                  Mostrar los {fieldDiffs.length} campos de todas formas
                </button>
              )}
            </div>
          ) : (
            visibleDiffs.map((field) => {
              const badge = getStatusBadge(field.status);
              const isList = field.kind === "list" && Boolean(field.listLines);

              return (
                <section
                  id={`diff-field-${field.field}`}
                  key={field.field}
                  className="rounded-[9px] bg-elevated border border-border shadow-sm"
                >
                  <div className="sticky top-0 z-10 px-4 py-2.5 bg-panel border-b border-border rounded-t-[9px] flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary">
                        {state.entityType === "log" ? "Propiedad del logro" : "Sección de experiencia"} · {field.section}
                      </div>
                      <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary mt-0.5">
                        {field.propertyLabel}
                      </h4>
                      <p className="text-[13px] text-text-secondary mt-0.5">
                        {field.hint}
                      </p>
                    </div>
                    <span
                      className={`px-[9px] py-[3px] rounded-full border font-mono text-[12px] font-medium shrink-0 mt-0.5 ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {isList && field.listLines ? (
                    layoutMode === "unified" ? (
                      <div className="p-3.5 space-y-1.5 text-[14px]">
                        {field.listLines.length === 0 ? (
                          <span className="italic text-text-muted">(lista vacía)</span>
                        ) : (
                          field.listLines.map((line, idx) => (
                            <div
                              key={idx}
                              className={`px-2.5 py-1.5 rounded-[6px] border flex items-start gap-2 leading-[1.5] ${
                                line.type === "added"
                                  ? "bg-accent-subtle border-border-strong text-text-primary"
                                  : line.type === "removed"
                                    ? "bg-panel border-border text-text-secondary line-through decoration-text-secondary"
                                    : "bg-canvas border-border text-text-primary"
                              }`}
                            >
                              <span
                                className={`font-mono font-medium select-none shrink-0 ${
                                  line.type === "added"
                                    ? "text-accent"
                                    : line.type === "removed"
                                      ? "text-text-secondary"
                                      : "text-text-muted"
                                }`}
                              >
                                {line.type === "added"
                                  ? "+"
                                  : line.type === "removed"
                                    ? "−"
                                    : "•"}
                              </span>
                              <span className="break-words">{line.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border text-[14px]">
                        <div className="p-3.5 space-y-1.5">
                          <p className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary mb-2">
                            Versión A · v{baseRev.versionNumber}
                          </p>
                          {field.listLines.filter((l) => l.type !== "added").length === 0 ? (
                            <span className="italic text-text-muted">(sin elementos)</span>
                          ) : (
                            field.listLines
                              .filter((l) => l.type !== "added")
                              .map((line, idx) => (
                                <div
                                  key={idx}
                                  className={`px-2.5 py-1.5 rounded-[6px] border flex items-start gap-2 leading-[1.5] ${
                                    line.type === "removed"
                                      ? "bg-panel border-border-strong text-text-secondary line-through decoration-text-secondary"
                                      : "bg-canvas border-border text-text-primary"
                                  }`}
                                >
                                  <span
                                    className={`font-mono font-medium select-none shrink-0 ${
                                      line.type === "removed"
                                        ? "text-text-secondary"
                                        : "text-text-muted"
                                    }`}
                                  >
                                    {line.type === "removed" ? "−" : "•"}
                                  </span>
                                  <span className="break-words">{line.text}</span>
                                </div>
                              ))
                          )}
                        </div>

                        <div className="p-3.5 space-y-1.5">
                          <p className="text-[12px] font-mono uppercase tracking-[0.08em] text-accent mb-2">
                            Versión B · v{targetRev.versionNumber}
                          </p>
                          {field.listLines.filter((l) => l.type !== "removed").length === 0 ? (
                            <span className="italic text-text-muted">(sin elementos)</span>
                          ) : (
                            field.listLines
                              .filter((l) => l.type !== "removed")
                              .map((line, idx) => (
                                <div
                                  key={idx}
                                  className={`px-2.5 py-1.5 rounded-[6px] border flex items-start gap-2 leading-[1.5] ${
                                    line.type === "added"
                                      ? "bg-accent-subtle border-border-strong text-text-primary"
                                      : "bg-canvas border-border text-text-primary"
                                  }`}
                                >
                                  <span
                                    className={`font-mono font-medium select-none shrink-0 ${
                                      line.type === "added"
                                        ? "text-accent"
                                        : "text-text-muted"
                                    }`}
                                  >
                                    {line.type === "added" ? "+" : "•"}
                                  </span>
                                  <span className="break-words">{line.text}</span>
                                </div>
                              ))
                          )}
                        </div>
                      </div>
                    )
                  ) : layoutMode === "unified" ? (
                    <div className="p-3.5 text-[14px]">
                      {renderWordSegments(field.unifiedSegments, "(vacío)")}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border text-[14px]">
                      <div className="p-3.5 space-y-1.5">
                        <p className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary">
                          Versión A · v{baseRev.versionNumber}
                        </p>
                        <div>
                          {renderWordSegments(field.oldSegments, "(vacío)")}
                        </div>
                      </div>
                      <div className="p-3.5 space-y-1.5">
                        <p className="text-[12px] font-mono uppercase tracking-[0.08em] text-accent">
                          Versión B · v{targetRev.versionNumber}
                        </p>
                        <div>
                          {renderWordSegments(field.newSegments, "(vacío)")}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
