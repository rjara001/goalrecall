import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  Building,
  ChevronDown,
  Download,
  Eye,
  FileUp,
  GitBranch,
  History,
  Lock,
  Plus,
  Rocket,
  Target,
  Zap,
} from "lucide-react";
import { useI18n } from "../../i18n";

export type TimelineViewMode =
  | "by_experience"
  | "achievements"
  | "timeline"
  | "products"
  | "certifications"
  | "career_goals"
  | "history";

interface TimelineStatsHeaderProps {
  experiencesCount: number;
  totalBulletsCount: number;
  logsCount: number;
  totalPrivateCount: number;
  totalPublicCount: number;
  productsCount: number;
  certificationsCount?: number;
  careerGoalsCount?: number;
  deletedHistoryCount?: number;
  viewMode: TimelineViewMode;
  onChangeViewMode: (mode: TimelineViewMode) => void;
  onOpenCvUpload: () => void;
  onOpenCvExport?: () => void;
  onAddExperience: () => void;
  onOpenQuickLog: () => void;
  onOpenNewProduct?: () => void;
  onOpenNewCertification?: () => void;
  onOpenNewCareerGoal?: () => void;
}

export const TimelineStatsHeader: React.FC<TimelineStatsHeaderProps> = ({
  experiencesCount,
  totalBulletsCount,
  logsCount,
  totalPrivateCount,
  totalPublicCount,
  productsCount,
  certificationsCount = 0,
  careerGoalsCount = 0,
  deletedHistoryCount = 0,
  viewMode,
  onChangeViewMode,
  onOpenCvUpload,
  onOpenCvExport,
  onAddExperience,
  onOpenQuickLog,
  onOpenNewProduct,
  onOpenNewCertification,
  onOpenNewCareerGoal,
}) => {
  const { t, language } = useI18n();
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setIsCreateMenuOpen(false);
      }
    };
    if (isCreateMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isCreateMenuOpen]);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm relative overflow-hidden">
          <p className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-accent shrink-0" />
            {t.common.company} / {t.timeline.rolePeriod}
          </p>
          <p className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary tabular-nums mt-1.5">
            {experiencesCount}
          </p>
          <span className="text-xs text-text-secondary font-mono">
            {totalBulletsCount} {t.timeline.bulletsAvailable}
          </span>
        </div>

        <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm">
          <p className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-accent shrink-0" />
            {t.timeline.tabAllAchievements}
          </p>
          <p className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary tabular-nums mt-1.5">
            {logsCount}
          </p>
          <span className="text-xs text-text-secondary font-mono">{t.nav.logbook}</span>
        </div>

        <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm">
          <p className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-text-secondary shrink-0" />
            {t.nav.privateVaultActive}
          </p>
          <p className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary tabular-nums mt-1.5">
            {totalPrivateCount}
          </p>
          <span className="text-xs text-text-secondary font-mono">{t.timeline.isPrivate}</span>
        </div>

        <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm">
          <p className="text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-accent shrink-0" />
            {t.nav.publicShowcase}
          </p>
          <p className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary tabular-nums mt-1.5">
            {totalPublicCount}
          </p>
          <span className="text-xs text-text-secondary font-mono">{t.timeline.isPublic}</span>
        </div>
      </div>

      <div className="p-3 bg-panel border border-border rounded-[12px] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-canvas rounded-[9px] border border-border self-start lg:self-auto">
          <button
            type="button"
            onClick={() => onChangeViewMode("by_experience")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "by_experience"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <Building className="w-4 h-4 shrink-0" />
            <span>{t.timeline.tabByCompany}</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                viewMode === "by_experience"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "bg-panel text-text-secondary border border-border"
              }`}
            >
              {experiencesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("achievements")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "achievements"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>{t.timeline.tabAllAchievements}</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                viewMode === "achievements"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "bg-panel text-text-secondary border border-border"
              }`}
            >
              {logsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("timeline")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "timeline"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <GitBranch className="w-4 h-4 shrink-0" />
            <span>{language === "en" ? "Timeline" : "Línea de Tiempo"}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("products")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "products"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <Rocket className="w-4 h-4 shrink-0" />
            <span>Productos & Showcase</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                viewMode === "products"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "bg-panel text-text-secondary border border-border"
              }`}
            >
              {productsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("certifications")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "certifications"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>Certificaciones</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                viewMode === "certifications"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "bg-panel text-text-secondary border border-border"
              }`}
            >
              {certificationsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("career_goals")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "career_goals"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <Target className="w-4 h-4 shrink-0" />
            <span>Plan de Carrera</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                viewMode === "career_goals"
                  ? "bg-elevated text-accent border border-border-strong"
                  : "bg-panel text-text-secondary border border-border"
              }`}
            >
              {careerGoalsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode("history")}
            className={`px-3 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              viewMode === "history"
                ? "bg-accent-subtle text-accent border border-border-strong"
                : "text-text-secondary hover:text-text-primary hover:bg-panel/60 border border-transparent"
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>{language === "en" ? "History" : "Historial"}</span>
            {deletedHistoryCount > 0 && (
              <span
                className={`text-xs px-1.5 py-0.5 rounded-[4px] font-mono tabular-nums ${
                  viewMode === "history"
                    ? "bg-elevated text-accent border border-border-strong"
                    : "bg-accent-subtle text-accent border border-border-strong"
                }`}
                title={
                  language === "en"
                    ? `${deletedHistoryCount} recoverable deleted record(s)`
                    : `${deletedHistoryCount} registro(s) eliminado(s) recuperables`
                }
              >
                {deletedHistoryCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
          <button
            type="button"
            onClick={onOpenCvUpload}
            className="px-3.5 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[9px] flex items-center gap-1.5 transition-colors whitespace-nowrap"
            title={t.cv.modalTitle}
          >
            <FileUp className="w-3.5 h-3.5 text-text-secondary" />
            <span>{t.timeline.importCvBtn}</span>
          </button>

          {onOpenCvExport && (
            <button
              type="button"
              onClick={onOpenCvExport}
              className="px-3.5 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[9px] flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Exportar CV en PDF, Word (.docx) o Markdown"
            >
              <Download className="w-3.5 h-3.5 text-text-secondary" />
              <span>Exportar CV</span>
            </button>
          )}

          <div className="relative" ref={createMenuRef}>
            <button
              type="button"
              onClick={() => setIsCreateMenuOpen(!isCreateMenuOpen)}
              className="px-3.5 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Crear / Registrar</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isCreateMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isCreateMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-elevated border border-border rounded-[12px] shadow-lg py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3.5 py-1.5 text-xs font-mono uppercase tracking-[0.08em] text-text-secondary font-medium border-b border-border">
                  ¿Qué deseas registrar?
                </div>

                {onOpenNewProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateMenuOpen(false);
                      onOpenNewProduct();
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-accent-subtle transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-[6px] bg-panel border border-border flex items-center justify-center text-accent shrink-0 mt-0.5 group-hover:border-border-strong">
                      <Rocket className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                        + Nuevo Producto
                      </p>
                      <p className="text-xs text-text-secondary">
                        SaaS, librería, app o proyecto en showcase
                      </p>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsCreateMenuOpen(false);
                    onAddExperience();
                  }}
                  className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-accent-subtle transition-colors group"
                >
                  <div className="w-8 h-8 rounded-[6px] bg-panel border border-border flex items-center justify-center text-accent shrink-0 mt-0.5 group-hover:border-border-strong">
                    <Building className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                      {t.timeline.addCompanyBtn}
                    </p>
                    <p className="text-xs text-text-secondary">Empresa, rol o periodo laboral</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsCreateMenuOpen(false);
                    onOpenQuickLog();
                  }}
                  className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-accent-subtle transition-colors group"
                >
                  <div className="w-8 h-8 rounded-[6px] bg-panel border border-border flex items-center justify-center text-accent shrink-0 mt-0.5 group-hover:border-border-strong">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                      {t.timeline.newAchievement}
                    </p>
                    <p className="text-xs text-text-secondary">
                      Viñeta Google XYZ con impacto medible
                    </p>
                  </div>
                </button>

                {onOpenNewCertification && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateMenuOpen(false);
                      onOpenNewCertification();
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-accent-subtle transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-[6px] bg-panel border border-border flex items-center justify-center text-accent shrink-0 mt-0.5 group-hover:border-border-strong">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                        + Nueva Certificación
                      </p>
                      <p className="text-xs text-text-secondary">
                        Credencial oficial Cloud, DevOps o Seguridad
                      </p>
                    </div>
                  </button>
                )}

                {onOpenNewCareerGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateMenuOpen(false);
                      onOpenNewCareerGoal();
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-accent-subtle transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-[6px] bg-panel border border-border flex items-center justify-center text-accent shrink-0 mt-0.5 group-hover:border-border-strong">
                      <Target className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                        + Nuevo Objetivo de Carrera
                      </p>
                      <p className="text-xs text-text-secondary">
                        Meta privada de estudio, ascenso o certificación
                      </p>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
