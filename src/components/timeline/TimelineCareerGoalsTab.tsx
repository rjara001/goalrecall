import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  CheckSquare,
  Clock,
  Lock,
  Pencil,
  Plus,
  Square,
  Target,
  Trash2,
  Zap,
} from "lucide-react";
import {
  CareerGoal,
  CareerGoalCategory,
  CareerGoalStatus,
} from "../../types";
import { getCareerGoalProgress } from "../../utils/storage/careerGoalsStorage";

interface TimelineCareerGoalsTabProps {
  careerGoals: CareerGoal[];
  onOpenNewCareerGoal?: () => void;
  onEditCareerGoal?: (goal: CareerGoal) => void;
  onDeleteCareerGoal?: (id: string) => void;
  onSetCareerGoalStatus?: (id: string, status: CareerGoalStatus) => void;
  onToggleCareerGoalActionItem?: (goalId: string, itemId: string) => void;
  onConvertGoalToCertification?: (goal: CareerGoal) => void;
  onConvertGoalToLog?: (goal: CareerGoal) => void;
}

const CATEGORY_LABELS: Record<CareerGoalCategory, string> = {
  certification: "Certificación",
  study: "Estudio",
  academic: "Académico",
  target_company: "Empresa Objetivo",
  role_elevation: "Ascenso de Rol",
  open_source: "Open Source",
};

const COLUMNS: {
  status: CareerGoalStatus;
  title: string;
  subtitle: string;
  accentClass: string;
  icon: React.ReactNode;
}[] = [
  {
    status: "backlog",
    title: "Planificadas",
    subtitle: "Prioridades futuras",
    accentClass: "text-text-secondary",
    icon: <Target className="w-4 h-4 text-text-secondary" />,
  },
  {
    status: "in_progress",
    title: "En Curso",
    subtitle: "Preparación activa",
    accentClass: "text-accent",
    icon: <Clock className="w-4 h-4 text-accent" />,
  },
  {
    status: "achieved",
    title: "Logradas",
    subtitle: "Hitos conquistados",
    accentClass: "text-text-primary",
    icon: <CheckCircle2 className="w-4 h-4 text-accent" />,
  },
];

export const TimelineCareerGoalsTab: React.FC<TimelineCareerGoalsTabProps> = ({
  careerGoals,
  onOpenNewCareerGoal,
  onEditCareerGoal,
  onDeleteCareerGoal,
  onSetCareerGoalStatus,
  onToggleCareerGoalActionItem,
  onConvertGoalToCertification,
  onConvertGoalToLog,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<"all" | CareerGoalCategory>("all");

  const filteredGoals = useMemo(() => {
    if (selectedCategory === "all") return careerGoals;
    return careerGoals.filter((g) => g.category === selectedCategory);
  }, [careerGoals, selectedCategory]);

  return (
    <div className="space-y-4">
      <div className="p-4 bg-panel border border-border rounded-[12px] shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary flex flex-wrap items-center gap-2">
              <Target className="w-5 h-5 text-accent shrink-0" />
              <span>Plan de Carrera & Objetivos (Privado)</span>
              <span className="inline-flex items-center gap-1 text-xs font-mono font-medium px-[9px] py-[3px] rounded-full bg-canvas border border-border text-text-secondary whitespace-nowrap">
                <Lock className="w-3 h-3 text-text-muted" />
                <span>Solo tú</span>
              </span>
            </h3>
            <p className="text-sm text-text-secondary mt-1">
              Organiza tus certificaciones pendientes, deep dives técnicos y metas de rol sin exponerlas en la vitrina pública.
            </p>
          </div>

          {onOpenNewCareerGoal && (
            <button
              type="button"
              onClick={onOpenNewCareerGoal}
              className="px-3.5 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Objetivo</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`px-2.5 py-1 rounded-[6px] text-xs font-mono border whitespace-nowrap transition-colors ${
              selectedCategory === "all"
                ? "bg-accent-subtle border-border-strong text-accent font-medium"
                : "bg-canvas border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            Todas ({careerGoals.length})
          </button>
          {(Object.keys(CATEGORY_LABELS) as CareerGoalCategory[]).map((cat) => {
            const count = careerGoals.filter((g) => g.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-mono border whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? "bg-accent-subtle border-border-strong text-accent font-medium"
                    : "bg-canvas border-border text-text-secondary hover:text-text-primary"
                }`}
              >
                {CATEGORY_LABELS[cat]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {careerGoals.length === 0 ? (
        <div className="p-10 text-center border border-dashed border-border-strong rounded-[12px] bg-panel space-y-3">
          <Target className="w-8 h-8 text-accent mx-auto" />
          <div className="space-y-1">
            <p className="text-[16px] font-heading font-semibold text-text-primary">
              Tu hoja de ruta profesional está lista para empezar
            </p>
            <p className="text-sm text-text-secondary max-w-md mx-auto leading-[1.5]">
              Define certificaciones objetivo, rutas de estudio, empresas aspiracionales o metas de ascenso con checklist de hitos intermedios.
            </p>
          </div>
          {onOpenNewCareerGoal && (
            <button
              type="button"
              onClick={onOpenNewCareerGoal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Primer Objetivo</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colGoals = filteredGoals.filter((g) => g.status === col.status);
            return (
              <div
                key={col.status}
                className="bg-panel border border-border rounded-[12px] p-3.5 space-y-3 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    {col.icon}
                    <div>
                      <h4 className={`text-xs font-mono uppercase tracking-[0.08em] font-medium ${col.accentClass}`}>{col.title}</h4>
                      <p className="text-xs text-text-secondary">{col.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-[4px] bg-canvas border border-border text-text-secondary">
                    {colGoals.length}
                  </span>
                </div>

                {colGoals.length === 0 ? (
                  <p className="text-xs text-text-muted py-6 text-center">
                    Sin objetivos en esta columna
                  </p>
                ) : (
                  <div className="space-y-3">
                    {colGoals.map((goal) => {
                      const progress = getCareerGoalProgress(goal);
                      return (
                        <div
                          key={goal.id}
                          className="p-4 bg-elevated border border-border hover:border-border-strong rounded-[9px] shadow-sm space-y-3 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-text-secondary">
                                <span className="text-accent font-medium">
                                  {CATEGORY_LABELS[goal.category]}
                                </span>
                                {goal.targetDate && (
                                  <>
                                    <span>·</span>
                                    <span className="tabular-nums">Meta: {goal.targetDate}</span>
                                  </>
                                )}
                                {goal.achievedDate && goal.status === "achieved" && (
                                  <>
                                    <span>·</span>
                                    <span className="text-accent tabular-nums">
                                      Logrado: {goal.achievedDate}
                                    </span>
                                  </>
                                )}
                              </div>
                              <h5 className="text-[16px] leading-[1.3] font-heading font-semibold text-text-primary">
                                {goal.title}
                              </h5>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {onEditCareerGoal && (
                                <button
                                  type="button"
                                  onClick={() => onEditCareerGoal(goal)}
                                  title="Editar objetivo"
                                  className="p-1 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-panel transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteCareerGoal && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteCareerGoal(goal.id)}
                                  title="Eliminar objetivo"
                                  className="p-1 text-text-secondary hover:text-accent rounded-[6px] hover:bg-accent-subtle transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {goal.whyImportant && (
                            <p className="text-xs text-text-secondary leading-[1.5]">
                              {goal.whyImportant}
                            </p>
                          )}

                          {goal.actionItems && goal.actionItems.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-text-secondary">
                                <span>
                                  Hitos: {progress.done}/{progress.total}
                                </span>
                                <span className="text-accent font-medium">{progress.percent}%</span>
                              </div>
                              <div className="h-1.5 w-full bg-panel rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-accent transition-all"
                                  style={{ width: `${progress.percent}%` }}
                                />
                              </div>
                              <div className="space-y-1">
                                {goal.actionItems.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() =>
                                      onToggleCareerGoalActionItem?.(goal.id, item.id)
                                    }
                                    className="w-full flex items-start gap-2 text-left text-xs py-0.5 hover:text-text-primary transition-colors"
                                  >
                                    {item.done ? (
                                      <CheckSquare className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                                    ) : (
                                      <Square className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" />
                                    )}
                                    <span
                                      className={
                                        item.done
                                          ? "line-through text-text-muted"
                                          : "text-text-primary"
                                      }
                                    >
                                      {item.text}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {goal.notes && (
                            <p className="text-xs text-text-secondary pt-1.5 border-t border-border whitespace-pre-wrap">
                              {goal.notes}
                            </p>
                          )}

                          {/* Status controls */}
                          {onSetCareerGoalStatus && (
                            <div className="pt-2 border-t border-border flex flex-wrap items-center gap-1.5">
                              {goal.status !== "backlog" && (
                                <button
                                  type="button"
                                  onClick={() => onSetCareerGoalStatus(goal.id, "backlog")}
                                  className="px-2 py-1 text-xs font-mono bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] whitespace-nowrap transition-colors"
                                >
                                  Planificada
                                </button>
                              )}
                              {goal.status !== "in_progress" && (
                                <button
                                  type="button"
                                  onClick={() => onSetCareerGoalStatus(goal.id, "in_progress")}
                                  className="px-2 py-1 text-xs font-mono bg-transparent hover:bg-accent-subtle border border-border-strong text-accent rounded-[6px] flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                  <span>En Curso</span>
                                </button>
                              )}
                              {goal.status !== "achieved" && (
                                <button
                                  type="button"
                                  onClick={() => onSetCareerGoalStatus(goal.id, "achieved")}
                                  className="px-2 py-1 text-xs font-mono bg-accent-subtle hover:bg-panel border border-border-strong text-accent rounded-[6px] flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Marcar Logrado</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* 1-click conversions on Achieved goals */}
                          {goal.status === "achieved" && (
                            <div className="pt-2 border-t border-border flex flex-wrap items-center gap-1.5">
                              {goal.category === "certification" &&
                                (goal.linkedCertificationId ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-mono text-accent">
                                    <Award className="w-3 h-3" />
                                    <span>Certificación vinculada</span>
                                  </span>
                                ) : (
                                  onConvertGoalToCertification && (
                                    <button
                                      type="button"
                                      onClick={() => onConvertGoalToCertification(goal)}
                                      className="px-2.5 py-1 text-xs font-semibold bg-accent hover:bg-accent-hover text-accent-text rounded-[6px] flex items-center gap-1 whitespace-nowrap transition-colors"
                                    >
                                      <Award className="w-3.5 h-3.5" />
                                      <span>Convertir en Certificación</span>
                                    </button>
                                  )
                                ))}

                              {onConvertGoalToLog && (
                                <button
                                  type="button"
                                  onClick={() => onConvertGoalToLog(goal)}
                                  className="px-2.5 py-1 text-xs font-semibold bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <Zap className="w-3.5 h-3.5 text-accent" />
                                  <span>Registrar como Logro</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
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
  );
};
