import React, { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BellOff,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import {
  AiUsageRecord,
  AuditDimension,
  AuditDismissal,
  AuditEntityRef,
  AuditFinding,
  AuditQuickFix,
  AuditSeverity,
  CareerGoal,
  ExtractedCvData,
  JobOffer,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../types";
import {
  computeAuditSummaryStats,
  isFindingDismissed,
  runConsistencyAudit,
} from "../utils/consistencyAudit";
import { deriveBillingState } from "../services/billingService";
import { getPlanDefinition, getPlanQuotas } from "../utils/plans";
import { useOfferAiQuota } from "../features/offers/hooks/useOfferAiQuota";
import {
  AUDIT_AI_COOLDOWN_MS,
  checkCanUseAuditAi,
  MAX_FREE_MONTHLY_AUDIT_AI_USES,
} from "../utils/storage/aiQuotaStorage";
import {
  runSemanticAuditRequest,
  SemanticAuditError,
} from "../services/semanticAuditService";

export interface ConsistencyAuditViewProps {
  user: UserProfile;
  experiences: WorkExperience[];
  deletedExperiences: WorkExperience[];
  logs: LogEntry[];
  deletedLogs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
  careerGoals: CareerGoal[];
  jobOffers: JobOffer[];
  storedCv: ExtractedCvData | null;
  dismissals: AuditDismissal[];
  auditAiQuota: AiUsageRecord | null;
  onDismissFinding: (finding: AuditFinding) => Promise<void>;
  onRestoreDismissal: (dismissalId: string) => Promise<void>;
  onApplyQuickFix: (quickFix: AuditQuickFix) => Promise<void>;
  onRecordAuditAiUsage: () => Promise<AiUsageRecord>;
  onNavigateEntity: (entity: AuditEntityRef) => void;
}

const DIMENSION_LABELS: Record<AuditDimension, string> = {
  dates: "Fechas y cronología",
  achievements: "Logros e impacto",
  concepts: "Conceptos, stack y rol",
  links: "Vínculos y referencias",
};

const ENTITY_KIND_LABELS: Record<AuditEntityRef["kind"], string> = {
  experience: "Experiencia",
  log: "Logro",
  product: "Producto",
  certification: "Certificación",
  career_goal: "Meta",
  profile: "Perfil",
  cv: "CV",
};

const SEVERITY_META: Record<
  AuditSeverity,
  {
    label: string;
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  critical: {
    label: "Crítico",
    badgeClass: "bg-danger-bg text-danger-fg border-danger-fg/25",
    Icon: AlertOctagon,
  },
  warning: {
    label: "Advertencia",
    badgeClass: "bg-warning-bg text-warning-fg border-warning-fg/25",
    Icon: AlertTriangle,
  },
  suggestion: {
    label: "Sugerencia",
    badgeClass: "bg-accent-subtle text-accent border-border-strong",
    Icon: Lightbulb,
  },
};

export const ConsistencyAuditView: React.FC<ConsistencyAuditViewProps> = ({
  user,
  experiences,
  deletedExperiences,
  logs,
  deletedLogs,
  products,
  certifications,
  careerGoals,
  jobOffers,
  storedCv,
  dismissals,
  auditAiQuota,
  onDismissFinding,
  onRestoreDismissal,
  onApplyQuickFix,
  onRecordAuditAiUsage,
  onNavigateEntity,
}) => {
  const [viewMode, setViewMode] = useState<"active" | "dismissed">("active");
  const [severityFilter, setSeverityFilter] = useState<AuditSeverity | "all">("all");
  const [dimensionFilter, setDimensionFilter] = useState<AuditDimension | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [aiFindings, setAiFindings] = useState<AuditFinding[]>([]);
  const [isRunningAi, setIsRunningAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverCooldownUntilMs, setServerCooldownUntilMs] = useState<number>(0);

  const [busyFindingId, setBusyFindingId] = useState<string | null>(null);
  const [busyQuickFixId, setBusyQuickFixId] = useState<string | null>(null);
  const [pendingConfirmFixId, setPendingConfirmFixId] = useState<string | null>(null);

  const deterministicFindings = useMemo(
    () =>
      runConsistencyAudit({
        user,
        experiences,
        deletedExperiences,
        logs,
        deletedLogs,
        products,
        certifications,
        careerGoals,
        jobOffers,
        storedCv,
      }),
    [
      user,
      experiences,
      deletedExperiences,
      logs,
      deletedLogs,
      products,
      certifications,
      careerGoals,
      jobOffers,
      storedCv,
    ]
  );

  const allFindings = useMemo(() => {
    if (aiFindings.length === 0) return deterministicFindings;
    const byId = new Map<string, AuditFinding>();
    for (const f of [...aiFindings, ...deterministicFindings]) {
      if (!byId.has(f.id)) byId.set(f.id, f);
    }
    return Array.from(byId.values());
  }, [aiFindings, deterministicFindings]);

  const summary = useMemo(
    () => computeAuditSummaryStats(allFindings, dismissals),
    [allFindings, dismissals]
  );

  const billingState = deriveBillingState(user);
  const activePlanDef = getPlanDefinition(billingState.effectivePlan);
  const activePlanMonthlyLimit =
    getPlanQuotas(billingState.effectivePlan).monthlyUses ??
    MAX_FREE_MONTHLY_AUDIT_AI_USES;
  const { quota: monthlyAiQuota } = useOfferAiQuota();
  const plan = billingState.effectivePlan === "free" ? "free" : "pro";
  const quotaState = useMemo(
    () => checkCanUseAuditAi(plan, nowMs, auditAiQuota),
    [plan, nowMs, auditAiQuota]
  );

  const effectiveCooldownRemainingMs = Math.max(
    quotaState.cooldownRemainingMs,
    Math.max(0, serverCooldownUntilMs - nowMs)
  );
  const cooldownSecondsLeft = Math.ceil(effectiveCooldownRemainingMs / 1000);
  const canLaunchAi = quotaState.canUse && effectiveCooldownRemainingMs === 0 && !isRunningAi;

  useEffect(() => {
    if (effectiveCooldownRemainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [effectiveCooldownRemainingMs]);

  const dismissalByCompositeKey = useMemo(() => {
    const map = new Map<string, AuditDismissal>();
    for (const d of dismissals) {
      map.set(`${d.findingKey}::${d.fingerprint}`, d);
    }
    return map;
  }, [dismissals]);

  const activeFindings = useMemo(
    () => allFindings.filter((f) => !isFindingDismissed(f, dismissals)),
    [allFindings, dismissals]
  );

  const dismissedFindingsFromRun = useMemo(
    () => allFindings.filter((f) => isFindingDismissed(f, dismissals)),
    [allFindings, dismissals]
  );

  const orphanDismissals = useMemo(() => {
    const matchedIds = new Set(
      dismissedFindingsFromRun
        .map((f) => dismissalByCompositeKey.get(`${f.findingKey}::${f.fingerprint}`)?.id)
        .filter((id): id is string => Boolean(id))
    );
    return dismissals.filter((d) => !matchedIds.has(d.id));
  }, [dismissals, dismissedFindingsFromRun, dismissalByCompositeKey]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFindings = useMemo(() => {
    const baseList = viewMode === "active" ? activeFindings : dismissedFindingsFromRun;
    return baseList.filter((f) => {
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (dimensionFilter !== "all" && f.dimension !== dimensionFilter) return false;
      if (normalizedQuery) {
        const haystack = [
          f.title,
          f.explanation,
          f.recommendation,
          f.periodLabel || "",
          ...f.entities.map((e) => `${e.label} ${e.sublabel || ""}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [
    viewMode,
    activeFindings,
    dismissedFindingsFromRun,
    severityFilter,
    dimensionFilter,
    normalizedQuery,
  ]);

  const visibleOrphanDismissals = useMemo(() => {
    if (viewMode !== "dismissed") return [];
    return orphanDismissals.filter((d) => {
      if (severityFilter !== "all" && d.severity !== severityFilter) return false;
      if (dimensionFilter !== "all" && d.dimension !== dimensionFilter) return false;
      if (normalizedQuery) {
        return d.title.toLowerCase().includes(normalizedQuery);
      }
      return true;
    });
  }, [viewMode, orphanDismissals, severityFilter, dimensionFilter, normalizedQuery]);

  const totalDismissedCount = dismissedFindingsFromRun.length + orphanDismissals.length;

  const handleRunSemanticAudit = async () => {
    const checkNow = Date.now();
    setNowMs(checkNow);
    const check = checkCanUseAuditAi(plan, checkNow, auditAiQuota);
    if (!check.canUse) {
      setAiError(check.reason || "No es posible ejecutar la revisión conceptual ahora.");
      return;
    }
    if (serverCooldownUntilMs > checkNow) {
      const waitSec = Math.ceil((serverCooldownUntilMs - checkNow) / 1000);
      setAiError(`Espera ${waitSec}s antes de lanzar otra revisión conceptual.`);
      return;
    }

    setIsRunningAi(true);
    setAiError(null);

    try {
      const response = await runSemanticAuditRequest({
        user,
        experiences,
        logs,
        products,
        certifications,
        careerGoals,
      });
      setAiFindings(response.findings);
      const nextTs = Date.now();
      setNowMs(nextTs);
      setServerCooldownUntilMs(nextTs + (response.cooldownMs || AUDIT_AI_COOLDOWN_MS));
      await onRecordAuditAiUsage();
    } catch (err) {
      if (err instanceof SemanticAuditError) {
        if (err.cooldownRemainingMs && err.cooldownRemainingMs > 0) {
          const ts = Date.now();
          setNowMs(ts);
          setServerCooldownUntilMs(ts + err.cooldownRemainingMs);
        }
        setAiError(err.message);
      } else {
        setAiError(
          err instanceof Error
            ? err.message
            : "No se pudo completar la revisión conceptual con IA."
        );
      }
    } finally {
      setIsRunningAi(false);
    }
  };

  const handleDismissClick = async (finding: AuditFinding) => {
    setBusyFindingId(finding.id);
    try {
      await onDismissFinding(finding);
    } finally {
      setBusyFindingId(null);
    }
  };

  const handleRestoreClick = async (dismissalId: string, busyKey: string) => {
    setBusyFindingId(busyKey);
    try {
      await onRestoreDismissal(dismissalId);
    } finally {
      setBusyFindingId(null);
    }
  };

  const handleQuickFixClick = async (finding: AuditFinding) => {
    if (!finding.quickFix) return;
    if (
      finding.quickFix.action.type === "align_logs_to_experience_range" &&
      pendingConfirmFixId !== finding.id
    ) {
      setPendingConfirmFixId(finding.id);
      return;
    }
    setBusyQuickFixId(finding.id);
    try {
      await onApplyQuickFix(finding.quickFix);
      setPendingConfirmFixId(null);
    } finally {
      setBusyQuickFixId(null);
    }
  };

  const hasActiveFilters =
    severityFilter !== "all" || dimensionFilter !== "all" || normalizedQuery.length > 0;

  return (
    <div className="space-y-6">
      {/* Header + AI Semantic Review Controls */}
      <section className="bg-panel border border-border rounded-[12px] p-5 lg:p-6 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-4xl">
            <div className="flex items-center gap-2 text-accent">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="font-mono text-[12px] uppercase tracking-[0.08em] font-medium">
                Auditoría privada de bóveda
              </span>
            </div>
            <h1 className="font-heading text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-text-primary leading-tight">
              Validador de Consistencia
            </h1>
            <p className="text-[13px] text-text-secondary leading-relaxed">
              Revisa fechas, duplicados o métricas de impacto, coherencia de stack/seniority y
              vínculos rotos en tu bóveda. Los roles paralelos y pausas profesionales se muestran
              como sugerencias sin forzar cambios sobre tu historial real.
            </p>
          </div>

          <div className="bg-elevated border border-border rounded-[9px] p-3.5 sm:min-w-[310px] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-text-primary flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-accent shrink-0" />
                Revisión conceptual con IA
              </span>
              <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                {activePlanDef.displayName} · {monthlyAiQuota.used}/
                {monthlyAiQuota.limit || activePlanMonthlyLimit}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunSemanticAudit}
                disabled={!canLaunchAi}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-[6px] text-[13px] font-semibold transition-colors ${
                  canLaunchAi
                    ? "bg-accent hover:bg-accent-hover text-accent-text shadow-sm"
                    : "bg-panel text-text-muted border border-border cursor-not-allowed"
                }`}
              >
                {isRunningAi ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analizando narrativa...</span>
                  </>
                ) : cooldownSecondsLeft > 0 ? (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span className="tabular-nums">Disponible en {cooldownSecondsLeft}s</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analizar coherencia con IA</span>
                  </>
                )}
              </button>

              {aiFindings.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAiFindings([])}
                  title="Ocultar resultados de la última revisión IA"
                  className="p-2 rounded-[6px] border border-border text-text-secondary hover:text-text-primary hover:bg-panel transition-colors"
                  aria-label="Limpiar resultados de revisión IA"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-[12px] text-text-secondary leading-snug">
              {aiFindings.length > 0
                ? `${aiFindings.length} hallazgo(s) semánticos activos de la revisión IA.`
                : plan === "free" && quotaState.remaining === 0
                  ? `Alcanzaste el límite mensual de ${MAX_FREE_MONTHLY_AUDIT_AI_USES} revisiones con IA; el motor determinista sigue activo sin límite.`
                  : "Detecta contradicciones conceptuales o saltos narrativos sin límite en el chequeo determinista."}
            </p>
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 bg-danger-bg border border-danger-fg/25 text-danger-fg rounded-[9px] px-3.5 py-2.5 text-[13px]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
            <button
              type="button"
              onClick={() => setAiError(null)}
              aria-label="Cerrar error de IA"
              className="p-0.5 hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Factual KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              setViewMode("active");
              setSeverityFilter((prev) => (prev === "critical" ? "all" : "critical"));
            }}
            className={`text-left bg-elevated border rounded-[9px] p-3.5 transition-colors ${
              viewMode === "active" && severityFilter === "critical"
                ? "border-border-strong ring-1 ring-accent/25"
                : "border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-danger-fg">
              <span className="font-mono text-[12px] uppercase tracking-[0.06em] font-medium">
                Críticos
              </span>
              <AlertOctagon className="w-4 h-4 shrink-0" />
            </div>
            <p className="mt-1.5 font-heading text-[24px] font-semibold text-text-primary tabular-nums leading-none">
              {summary.criticalCount}
            </p>
            <p className="mt-1 text-[12px] text-text-secondary">
              Fechas imposibles o IDs rotos
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("active");
              setSeverityFilter((prev) => (prev === "warning" ? "all" : "warning"));
            }}
            className={`text-left bg-elevated border rounded-[9px] p-3.5 transition-colors ${
              viewMode === "active" && severityFilter === "warning"
                ? "border-border-strong ring-1 ring-accent/25"
                : "border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-warning-fg">
              <span className="font-mono text-[12px] uppercase tracking-[0.06em] font-medium">
                Advertencias
              </span>
              <AlertTriangle className="w-4 h-4 shrink-0" />
            </div>
            <p className="mt-1.5 font-heading text-[24px] font-semibold text-text-primary tabular-nums leading-none">
              {summary.warningCount}
            </p>
            <p className="mt-1 text-[12px] text-text-secondary">
              Duplicados, fechas o seniority
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("active");
              setSeverityFilter((prev) => (prev === "suggestion" ? "all" : "suggestion"));
            }}
            className={`text-left bg-elevated border rounded-[9px] p-3.5 transition-colors ${
              viewMode === "active" && severityFilter === "suggestion"
                ? "border-border-strong ring-1 ring-accent/25"
                : "border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-accent">
              <span className="font-mono text-[12px] uppercase tracking-[0.06em] font-medium">
                Sugerencias
              </span>
              <Lightbulb className="w-4 h-4 shrink-0" />
            </div>
            <p className="mt-1.5 font-heading text-[24px] font-semibold text-text-primary tabular-nums leading-none">
              {summary.suggestionCount}
            </p>
            <p className="mt-1 text-[12px] text-text-secondary">
              Stack huérfano, métricas y pausas
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode((prev) => (prev === "dismissed" ? "active" : "dismissed"));
              setSeverityFilter("all");
            }}
            className={`text-left bg-elevated border rounded-[9px] p-3.5 transition-colors ${
              viewMode === "dismissed"
                ? "border-border-strong ring-1 ring-accent/25"
                : "border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-text-secondary">
              <span className="font-mono text-[12px] uppercase tracking-[0.06em] font-medium">
                Silenciados
              </span>
              <BellOff className="w-4 h-4 shrink-0" />
            </div>
            <p className="mt-1.5 font-heading text-[24px] font-semibold text-text-primary tabular-nums leading-none">
              {totalDismissedCount}
            </p>
            <p className="mt-1 text-[12px] text-text-secondary">
              {viewMode === "dismissed" ? "Viendo historial silenciado" : "Ver avisos silenciados"}
            </p>
          </button>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[6px] border border-border bg-panel p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("active")}
              className={`px-3 py-1.5 rounded-[4px] text-[13px] font-semibold transition-colors tabular-nums ${
                viewMode === "active"
                  ? "bg-elevated text-text-primary shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Activos ({activeFindings.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("dismissed")}
              className={`px-3 py-1.5 rounded-[4px] text-[13px] font-semibold transition-colors tabular-nums ${
                viewMode === "dismissed"
                  ? "bg-elevated text-text-primary shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Silenciados ({totalDismissedCount})
            </button>
          </div>

          <select
            aria-label="Filtrar por dimensión"
            value={dimensionFilter}
            onChange={(e) => setDimensionFilter(e.target.value as AuditDimension | "all")}
            className="bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] font-medium text-text-primary focus:outline-none focus:border-border-strong"
          >
            <option value="all">Todas las dimensiones ({allFindings.length})</option>
            <option value="dates">Fechas ({summary.byDimension.dates})</option>
            <option value="links">Vínculos ({summary.byDimension.links})</option>
            <option value="achievements">Logros ({summary.byDimension.achievements})</option>
            <option value="concepts">Conceptos y stack ({summary.byDimension.concepts})</option>
          </select>

          <select
            aria-label="Filtrar por severidad"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as AuditSeverity | "all")}
            className="bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] font-medium text-text-primary focus:outline-none focus:border-border-strong"
          >
            <option value="all">Todas las severidades</option>
            <option value="critical">Críticos</option>
            <option value="warning">Advertencias</option>
            <option value="suggestion">Sugerencias</option>
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar empresa, logro o tecnología..."
            className="w-full bg-elevated border border-border rounded-[6px] pl-9 pr-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
      </section>

      {/* Findings List or Empty States */}
      {visibleFindings.length === 0 && visibleOrphanDismissals.length === 0 ? (
        <section className="bg-elevated border border-border rounded-[12px] p-10 text-center space-y-3">
          {viewMode === "dismissed" ? (
            <>
              <div className="w-11 h-11 rounded-[9px] bg-panel border border-border flex items-center justify-center text-text-secondary mx-auto">
                <BellOff className="w-5 h-5" />
              </div>
              <h2 className="font-heading text-[18px] font-semibold text-text-primary">
                {hasActiveFilters
                  ? "Sin avisos silenciados con esos filtros"
                  : "No tienes avisos silenciados"}
              </h2>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto">
                {hasActiveFilters
                  ? "Prueba limpiando los filtros para ver todos los avisos silenciados."
                  : "Cuando silencies una sugerencia o advertencia intencional, aparecerá aquí por si decides restaurarla."}
              </p>
            </>
          ) : hasActiveFilters ? (
            <>
              <div className="w-11 h-11 rounded-[9px] bg-panel border border-border flex items-center justify-center text-text-secondary mx-auto">
                <Search className="w-5 h-5" />
              </div>
              <h2 className="font-heading text-[18px] font-semibold text-text-primary">
                Ningún hallazgo coincide con los filtros
              </h2>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto">
                Ajusta la severidad, dimensión o término de búsqueda para revisar los demás
                hallazgos de la auditoría.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSeverityFilter("all");
                  setDimensionFilter("all");
                  setSearchQuery("");
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] border border-border-strong text-[13px] font-semibold text-text-primary hover:bg-accent-subtle transition-colors"
              >
                Limpiar filtros
              </button>
            </>
          ) : (
            <>
              <div className="w-11 h-11 rounded-[9px] bg-success-bg border border-success-fg/20 flex items-center justify-center text-success-fg mx-auto">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h2 className="font-heading text-[18px] font-semibold text-text-primary">
                Bóveda consistente
              </h2>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto">
                No detectamos inconsistencias activas de fechas, logros, stack ni vínculos rotos en
                tus registros actuales.
              </p>
            </>
          )}
        </section>
      ) : (
        <section className="space-y-3" aria-label="Listado de hallazgos de consistencia">
          {visibleFindings.map((finding) => {
            const sevMeta = SEVERITY_META[finding.severity];
            const SevIcon = sevMeta.Icon;
            const dismissal = dismissalByCompositeKey.get(
              `${finding.findingKey}::${finding.fingerprint}`
            );
            const isBusy = busyFindingId === finding.id;
            const isFixing = busyQuickFixId === finding.id;

            return (
              <article
                key={finding.id}
                className="bg-elevated border border-border rounded-[9px] p-4 sm:p-5 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border text-[12px] font-semibold ${sevMeta.badgeClass}`}
                    >
                      <SevIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sevMeta.label}</span>
                    </span>

                    <span className="font-mono text-[12px] text-text-secondary bg-panel border border-border px-2 py-0.5 rounded-[4px]">
                      {DIMENSION_LABELS[finding.dimension]}
                    </span>

                    {finding.source === "ai" && (
                      <span className="inline-flex items-center gap-1 font-mono text-[12px] text-accent bg-accent-subtle border border-border px-2 py-0.5 rounded-[4px]">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>IA</span>
                      </span>
                    )}

                    {finding.periodLabel && (
                      <span className="font-mono text-[12px] text-text-secondary">
                        {finding.periodLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-sans text-[15px] font-semibold text-text-primary leading-snug">
                    {finding.title}
                  </h2>
                  <p className="text-[13px] text-text-secondary leading-relaxed">
                    {finding.explanation}
                  </p>
                  <p className="text-[13px] text-text-primary leading-relaxed">
                    <span className="font-semibold text-accent">Sugerencia de acción: </span>
                    {finding.recommendation}
                  </p>
                </div>

                {/* Navigation links & Resolution Actions */}
                <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {finding.entities.map((entity) => (
                      <button
                        key={`${entity.kind}:${entity.id}`}
                        type="button"
                        onClick={() => onNavigateEntity(entity)}
                        className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-panel hover:bg-accent-subtle border border-border hover:border-border-strong text-[12px] font-medium text-text-primary transition-colors text-left"
                        title={`Abrir ${ENTITY_KIND_LABELS[entity.kind]}: ${entity.label}`}
                      >
                        <span className="font-mono text-[11px] text-text-secondary uppercase shrink-0">
                          {ENTITY_KIND_LABELS[entity.kind]}
                        </span>
                        <span className="font-semibold break-words">{entity.label}</span>
                        {entity.sublabel && (
                          <span className="font-mono text-[11px] text-text-secondary shrink-0">
                            · {entity.sublabel}
                          </span>
                        )}
                        <ArrowUpRight className="w-3.5 h-3.5 text-accent shrink-0" />
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {viewMode === "active" &&
                      finding.quickFix &&
                      (pendingConfirmFixId === finding.id &&
                      finding.quickFix.action.type === "align_logs_to_experience_range" ? (
                        <div className="flex flex-wrap items-center gap-2 bg-panel border border-border-strong rounded-[6px] px-2.5 py-1.5">
                          <span className="text-[12px] text-text-primary">
                            {finding.quickFix.action.updates.length === 1
                              ? `Ajustar a ${finding.quickFix.action.updates[0]?.targetDate}?`
                              : `Encasillar ${finding.quickFix.action.updates.length} logros entre ${finding.quickFix.action.updates[0]?.targetDate} y ${finding.quickFix.action.updates[finding.quickFix.action.updates.length - 1]?.targetDate}?`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickFixClick(finding)}
                            disabled={isFixing}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-accent hover:bg-accent-hover text-accent-text text-[12px] font-semibold transition-colors disabled:opacity-60"
                          >
                            {isFixing && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Confirmar ajuste</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingConfirmFixId(null)}
                            disabled={isFixing}
                            className="px-2 py-1 rounded-[4px] text-[12px] font-medium text-text-secondary hover:text-text-primary transition-colors"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleQuickFixClick(finding)}
                          disabled={isFixing || isBusy}
                          title={finding.quickFix.description}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[12px] font-semibold transition-colors disabled:opacity-60"
                        >
                          {isFixing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wrench className="w-3.5 h-3.5" />
                          )}
                          <span>{finding.quickFix.label}</span>
                        </button>
                      ))}

                    {viewMode === "active" ? (
                      <button
                        type="button"
                        onClick={() => handleDismissClick(finding)}
                        disabled={isBusy || isFixing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-panel border border-border-strong text-[12px] font-semibold text-text-secondary hover:text-text-primary transition-colors disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BellOff className="w-3.5 h-3.5" />
                        )}
                        <span>Silenciar aviso</span>
                      </button>
                    ) : (
                      dismissal && (
                        <button
                          type="button"
                          onClick={() => handleRestoreClick(dismissal.id, finding.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[12px] font-semibold text-text-primary transition-colors disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>Restaurar aviso</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {visibleOrphanDismissals.map((dismissal) => {
            const sevMeta = SEVERITY_META[dismissal.severity];
            const SevIcon = sevMeta.Icon;
            const isBusy = busyFindingId === dismissal.id;
            return (
              <article
                key={dismissal.id}
                className="bg-elevated border border-border rounded-[9px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border text-[12px] font-semibold ${sevMeta.badgeClass}`}
                    >
                      <SevIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sevMeta.label}</span>
                    </span>
                    <span className="font-mono text-[12px] text-text-secondary bg-panel border border-border px-2 py-0.5 rounded-[4px]">
                      {DIMENSION_LABELS[dismissal.dimension]}
                    </span>
                  </div>
                  <h2 className="font-sans text-[14px] font-semibold text-text-primary">
                    {dismissal.title}
                  </h2>
                  <p className="text-[12px] text-text-secondary">
                    Silenciado manualmente (puedes restaurarlo para reevaluarlo en futuras revisiones).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRestoreClick(dismissal.id, dismissal.id)}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[12px] font-semibold text-text-primary transition-colors shrink-0 disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  <span>Restaurar aviso</span>
                </button>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
