import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Clock,
  GitCompare,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  EntityRevision,
  ExperienceRevisionSnapshot,
  LogRevisionSnapshot,
  RevisionEntityType,
} from "../../types";
import { HistoryTarget } from "../../hooks/useAppModals";
import { listEntityRevisionsFirestore } from "../../utils/firestore/repository";
import { formatFirestoreUiError } from "../../utils/firestore/errors";
import {
  formatChangedFieldsSummary,
  formatRevisionOriginLabel,
  getRevisionFieldLabel,
  MAX_REVISIONS_PER_ENTITY,
} from "../../utils/revisions/snapshot";

interface RevisionHistoryFlyoutProps {
  target: HistoryTarget | null;
  onClose: () => void;
  onCompare: (params: {
    base: EntityRevision;
    target: EntityRevision;
    revisions: EntityRevision[];
  }) => void;
  onRestore: (revision: EntityRevision) => void;
  onRecoverDeleted?: (target: HistoryTarget) => Promise<void> | void;
  onSyncUpdatesCount?: (
    entityType: RevisionEntityType,
    entityId: string,
    updatesCount: number
  ) => void;
}

function formatRevisionTimestamp(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "Fecha desconocida";
  try {
    return new Intl.DateTimeFormat("es-CL", {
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

export const RevisionHistoryFlyout: React.FC<RevisionHistoryFlyoutProps> = ({
  target,
  onClose,
  onCompare,
  onRestore,
  onRecoverDeleted,
  onSyncUpdatesCount,
}) => {
  const [revisions, setRevisions] = useState<EntityRevision[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBaseId, setSelectedBaseId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [versionSearch, setVersionSearch] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  const loadRevisions = useCallback(async () => {
    if (!target) return;
    setIsLoading(true);
    setError(null);
    try {
      const rows = await listEntityRevisionsFirestore(
        target.entityType,
        target.entityId
      );
      setRevisions(rows);
      if (rows.length > 0) {
        onSyncUpdatesCount?.(
          target.entityType,
          target.entityId,
          Math.max(0, rows[0].versionNumber - 1)
        );
      }
      if (rows.length >= 2) {
        setSelectedTargetId(rows[0].id);
        setSelectedBaseId(rows[1].id);
      } else if (rows.length === 1) {
        setSelectedTargetId(rows[0].id);
        setSelectedBaseId(rows[0].id);
      } else {
        setSelectedTargetId(null);
        setSelectedBaseId(null);
      }
    } catch (err) {
      setError(
        formatFirestoreUiError(
          err,
          "No se pudo cargar el historial de revisiones."
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [target?.entityType, target?.entityId, onSyncUpdatesCount]);

  useEffect(() => {
    if (!target) {
      setRevisions([]);
      setError(null);
      setSelectedBaseId(null);
      setSelectedTargetId(null);
      setVersionSearch("");
      setIsRecovering(false);
      return;
    }

    setVersionSearch("");
    setIsRecovering(false);
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    listEntityRevisionsFirestore(target.entityType, target.entityId)
      .then((rows) => {
        if (cancelled) return;
        setRevisions(rows);
        if (rows.length > 0) {
          onSyncUpdatesCount?.(
            target.entityType,
            target.entityId,
            Math.max(0, rows[0].versionNumber - 1)
          );
        }
        if (rows.length >= 2) {
          setSelectedTargetId(rows[0].id);
          setSelectedBaseId(rows[1].id);
        } else if (rows.length === 1) {
          setSelectedTargetId(rows[0].id);
          setSelectedBaseId(rows[0].id);
        } else {
          setSelectedTargetId(null);
          setSelectedBaseId(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          formatFirestoreUiError(
            err,
            "No se pudo cargar el historial de versiones."
          )
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [target?.entityType, target?.entityId, reloadNonce, onSyncUpdatesCount]);

  const filteredRevisions = useMemo(() => {
    const q = versionSearch.trim().toLowerCase();
    if (!q) return revisions;
    return revisions.filter((rev) => {
      const versionLabel = `v${rev.versionNumber}`;
      const originLabel = formatRevisionOriginLabel(rev.source).toLowerCase();
      const changedLabels = rev.changedFields
        .map((f) => getRevisionFieldLabel(rev.entityType, f).toLowerCase())
        .join(" ");
      const snapshotText = JSON.stringify(rev.snapshot).toLowerCase();
      return (
        versionLabel.includes(q) ||
        originLabel.includes(q) ||
        changedLabels.includes(q) ||
        snapshotText.includes(q)
      );
    });
  }, [revisions, versionSearch]);

  if (!target) return null;

  const selectedBase = revisions.find((r) => r.id === selectedBaseId) || null;
  const selectedTarget = revisions.find((r) => r.id === selectedTargetId) || null;
  const canCompareSelected =
    Boolean(selectedBase) &&
    Boolean(selectedTarget) &&
    selectedBase!.id !== selectedTarget!.id;

  const currentSummaryPreview =
    target.entityType === "log"
      ? (target.currentSnapshot as LogRevisionSnapshot).title
      : `${(target.currentSnapshot as ExperienceRevisionSnapshot).role} · ${
          (target.currentSnapshot as ExperienceRevisionSnapshot).bullets.length
        } viñetas`;

  const handleRecoverClick = async () => {
    if (!onRecoverDeleted || isRecovering) return;
    setIsRecovering(true);
    setError(null);
    try {
      await onRecoverDeleted(target);
      onClose();
    } catch (err) {
      setError(
        formatFirestoreUiError(err, "No se pudo recuperar el registro eliminado.")
      );
    } finally {
      setIsRecovering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] isolate flex justify-end bg-[#2B1810]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revision-flyout-title"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-canvas border-l border-border shadow-lg flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border bg-panel flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-accent text-[12px] font-mono uppercase tracking-[0.08em]">
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>
                {target.entityType === "log"
                  ? "Historial del logro"
                  : "Historial de la experiencia"}
              </span>
            </div>
            <h3
              id="revision-flyout-title"
              className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary mt-1 line-clamp-2"
            >
              {target.title}
            </h3>
            <p className="text-[12px] font-mono text-text-secondary mt-0.5 tabular-nums">
              Carga bajo demanda · Retención máx. {MAX_REVISIONS_PER_ENTITY} versiones
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial"
            className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {target.isDeleted && (
          <div className="px-5 py-3 border-b border-border-strong bg-panel flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2 min-w-0">
              <Trash2 className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
              <p className="text-[13px] text-text-primary leading-[1.4]">
                Este registro está eliminado. Puedes revisar sus versiones o recuperarlo.
              </p>
            </div>
            {onRecoverDeleted && (
              <button
                type="button"
                disabled={isRecovering}
                onClick={() => void handleRecoverClick()}
                className="px-2.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] inline-flex items-center gap-1 shrink-0 transition-colors disabled:opacity-50"
              >
                {isRecovering ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                <span>Recuperar</span>
              </button>
            )}
          </div>
        )}

        {/* Search & Selection Toolbar for A vs B */}
        {!isLoading && !error && revisions.length > 0 && (
          <div className="px-5 py-3 border-b border-border bg-canvas flex flex-col gap-2.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={versionSearch}
                onChange={(e) => setVersionSearch(e.target.value)}
                placeholder="Buscar versión, campo o texto..."
                className="w-full pl-8 pr-7 py-1.5 bg-elevated border border-border focus:border-border-strong rounded-[6px] text-[13px] text-text-primary placeholder:text-text-muted outline-none transition-colors"
              />
              {versionSearch && (
                <button
                  type="button"
                  onClick={() => setVersionSearch("")}
                  aria-label="Limpiar búsqueda de versiones"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {revisions.length >= 2 && (
              <>
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-text-secondary">
                    Seleccionadas:{" "}
                    <strong className="font-mono tabular-nums text-text-primary">
                      A = v{selectedBase?.versionNumber ?? "—"}
                    </strong>{" "}
                    vs{" "}
                    <strong className="font-mono tabular-nums text-accent">
                      B = v{selectedTarget?.versionNumber ?? "—"}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums text-text-muted">
                    {filteredRevisions.length}
                    {versionSearch ? `/${revisions.length}` : ""}{" "}
                    {revisions.length === 1 ? "versión" : "versiones"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canCompareSelected}
                    onClick={() => {
                      if (selectedBase && selectedTarget) {
                        onCompare({
                          base: selectedBase,
                          target: selectedTarget,
                          revisions,
                        });
                      }
                    }}
                    className="flex-1 px-3 py-2 rounded-[6px] bg-accent hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed text-accent-text font-semibold text-[13px] flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>
                      Comparar seleccionadas
                      {selectedBase && selectedTarget
                        ? ` (v${selectedBase.versionNumber} vs v${selectedTarget.versionNumber})`
                        : ""}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {isLoading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-[9px] bg-panel border border-border space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-24 rounded-[4px] bg-accent-subtle" />
                    <div className="h-3.5 w-28 rounded-[4px] bg-accent-subtle" />
                  </div>
                  <div className="h-3 w-3/4 rounded-[4px] bg-accent-subtle" />
                  <div className="h-7 w-40 rounded-[4px] bg-accent-subtle" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="p-4 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <p className="leading-[1.5]">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReloadNonce((n) => n + 1);
                  void loadRevisions();
                }}
                className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-accent" />
                <span>Reintentar carga</span>
              </button>
            </div>
          ) : revisions.length === 0 ? (
            <div className="space-y-3">
              <div className="p-4 rounded-[9px] bg-panel border border-border space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-[9px] py-[3px] rounded-full bg-accent-subtle border border-border-strong text-accent font-mono text-[12px] font-medium">
                    vActual
                  </span>
                  <span className="text-[12px] font-mono text-text-secondary">
                    Estado actual sin cambios registrados
                  </span>
                </div>
                <p className="text-[14px] text-text-primary leading-[1.5] line-clamp-3">
                  {currentSummaryPreview}
                </p>
                <p className="text-[13px] text-text-secondary leading-[1.5] pt-2 border-t border-border">
                  Este registro fue creado antes del historial de versiones. Al guardar un
                  cambio real en formulario o JSON se capturará automáticamente{" "}
                  <strong className="text-text-primary">v1</strong> (estado previo) y{" "}
                  <strong className="text-text-primary">v2</strong> (primer cambio).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {revisions.length === 1 && (
                <div className="px-3 py-2 rounded-[6px] bg-panel border border-border text-[13px] text-text-secondary">
                  Solo existe la versión inicial registrada. Guarda una nueva edición para
                  habilitar la comparación visual entre versiones.
                </div>
              )}

              {filteredRevisions.length === 0 ? (
                <div className="p-4 rounded-[9px] bg-panel border border-border text-center space-y-2">
                  <p className="text-[13px] text-text-primary">
                    No se encontraron versiones que coincidan con "{versionSearch}".
                  </p>
                  <button
                    type="button"
                    onClick={() => setVersionSearch("")}
                    className="px-3 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[13px] text-text-primary font-semibold"
                  >
                    Mostrar todas las versiones
                  </button>
                </div>
              ) : (
                filteredRevisions.map((rev) => {
                  const fullIndex = revisions.findIndex((r) => r.id === rev.id);
                  const isCurrentLatest = fullIndex === 0;
                  const previousRev =
                    fullIndex >= 0 ? revisions[fullIndex + 1] || null : null;
                  const isSelectedA = selectedBaseId === rev.id;
                  const isSelectedB = selectedTargetId === rev.id;
                  const summaryText = formatChangedFieldsSummary(
                    rev.changedFields,
                    rev.entityType,
                    rev.source
                  );

                  return (
                    <div
                      key={rev.id}
                      className={`p-3.5 rounded-[9px] border transition-colors space-y-2.5 shadow-sm ${
                        isCurrentLatest
                          ? "bg-elevated border-border-strong"
                          : "bg-panel border-border hover:border-border-strong"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-[9px] py-[3px] rounded-full font-mono text-[12px] font-medium tabular-nums border ${
                              isCurrentLatest
                                ? "bg-accent-subtle border-border-strong text-accent"
                                : "bg-elevated border-border text-text-primary"
                            }`}
                          >
                            {isCurrentLatest
                              ? `vActual (v${rev.versionNumber})`
                              : `v${rev.versionNumber}`}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-elevated border border-border text-text-secondary text-[12px] font-mono">
                            {formatRevisionOriginLabel(rev.source)}
                          </span>
                        </div>

                        <span className="text-[12px] text-text-secondary font-mono tabular-nums flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3 text-text-muted" />
                          {formatRevisionTimestamp(rev.createdAt)}
                        </span>
                      </div>

                      <p className="text-[14px] text-text-secondary leading-[1.5]">
                        {summaryText}
                      </p>

                      <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
                        {revisions.length >= 2 ? (
                          <div
                            className="flex items-center gap-1"
                            role="group"
                            aria-label={`Seleccionar v${rev.versionNumber} para comparar`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedBaseId(rev.id)}
                              className={`px-2 py-1 rounded-[4px] text-[12px] font-mono font-medium border transition-colors ${
                                isSelectedA
                                  ? "bg-accent-subtle border-border-strong text-accent"
                                  : "bg-elevated border-border text-text-secondary hover:text-text-primary hover:border-border-strong"
                              }`}
                              title="Marcar como Versión A (base)"
                            >
                              A
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedTargetId(rev.id)}
                              className={`px-2 py-1 rounded-[4px] text-[12px] font-mono font-medium border transition-colors ${
                                isSelectedB
                                  ? "bg-accent text-accent-text border-accent"
                                  : "bg-elevated border-border text-text-secondary hover:text-text-primary hover:border-border-strong"
                              }`}
                              title="Marcar como Versión B (objetivo)"
                            >
                              B
                            </button>
                          </div>
                        ) : (
                          <span />
                        )}

                        <div className="flex items-center gap-1.5 ml-auto">
                          {previousRev && (
                            <button
                              type="button"
                              onClick={() =>
                                onCompare({
                                  base: previousRev,
                                  target: rev,
                                  revisions,
                                })
                              }
                              className="px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
                              title={`Comparar v${previousRev.versionNumber} vs v${rev.versionNumber}`}
                            >
                              <GitCompare className="w-3 h-3 text-accent" />
                              <span>Comparar</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onRestore(rev)}
                            className="px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
                            title={
                              target.isDeleted
                                ? `Recuperar este registro y precargar v${rev.versionNumber} en el editor`
                                : `Precargar v${rev.versionNumber} en el editor sin guardar hasta confirmar`
                            }
                          >
                            <RotateCcw className="w-3 h-3 text-accent" />
                            <span>
                              {target.isDeleted ? "Recuperar esta versión" : "Restaurar"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
