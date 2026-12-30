import React from "react";
import {
  SlidersHorizontal,
  Calendar,
  Building,
  FolderGit2,
  Check,
  Plus,
  Tag,
} from "lucide-react";
import { LogCategory } from "../../types";
import { SupportedLanguage } from "../../i18n";

interface QuickLogContextPanelProps {
  language: SupportedLanguage;
  isContextVisible: boolean;
  dateInputRef?: React.Ref<HTMLInputElement>;
  setIsContextVisible: (v: boolean) => void;
  companyLabel: string;
  category: LogCategory;
  setCategory: (cat: LogCategory) => void;
  date: string;
  setDate: (d: string) => void;
  minDate?: string;
  maxDate?: string;
  experienceId: string;
  setExperienceId: (id: string) => void;
  experiencesList: any[];
  isCreatingNewExp: boolean;
  setIsCreatingNewExp: (v: boolean) => void;
  newExpCompany: string;
  setNewExpCompany: (v: string) => void;
  newExpRole: string;
  setNewExpRole: (v: string) => void;
  setClient: (v: string) => void;
  project: string;
  setProject: (v: string) => void;
  existingProjects: string[];
  categoryFilterTab: "all" | "tech" | "marketing" | "business";
  setCategoryFilterTab: (tab: "all" | "tech" | "marketing" | "business") => void;
  displayedCategories: string[];
  customCategoryInput: string;
  setCustomCategoryInput: (v: string) => void;
  onAddCustomCategory: () => void;
  tags: string[];
  tagInput: string;
  setTagInput: (v: string) => void;
  onAddTag: (e: React.KeyboardEvent) => void;
  onRemoveTag: (tag: string) => void;
}

export const QuickLogContextPanel: React.FC<QuickLogContextPanelProps> = ({
  language,
  isContextVisible,
  dateInputRef,
  setIsContextVisible,
  companyLabel,
  category,
  setCategory,
  date,
  setDate,
  minDate,
  maxDate,
  experienceId,
  setExperienceId,
  experiencesList,
  isCreatingNewExp,
  setIsCreatingNewExp,
  newExpCompany,
  setNewExpCompany,
  newExpRole,
  setNewExpRole,
  setClient,
  project,
  setProject,
  existingProjects,
  categoryFilterTab,
  setCategoryFilterTab,
  displayedCategories,
  customCategoryInput,
  setCustomCategoryInput,
  onAddCustomCategory,
  tags,
  tagInput,
  setTagInput,
  onAddTag,
  onRemoveTag,
}) => {
  const closedTitle =
    language === "en"
      ? "Context & Options"
      : language === "pt"
      ? "Contexto e Opções"
      : language === "fr"
      ? "Contexte et Options"
      : language === "de"
      ? "Kontext & Optionen"
      : language === "ja"
      ? "コンテキストと設定"
      : "Contexto y Opciones Secundarias";

  const openTitle =
    language === "en"
      ? "Context & Settings"
      : language === "pt"
      ? "Contexto e Configuração"
      : language === "fr"
      ? "Contexte et Paramètres"
      : language === "de"
      ? "Kontext & Einstellungen"
      : language === "ja"
      ? "コンテキストと設定"
      : "Contexto y Configuración Secundaria";

  return (
    <div>
      {!isContextVisible ? (
        <button
          type="button"
          onClick={() => setIsContextVisible(true)}
          className="w-full text-left py-2.5 px-3.5 rounded-[6px] border border-dashed border-border-strong bg-panel hover:bg-accent-subtle text-text-primary transition-colors flex items-center justify-between group"
        >
          <div className="flex items-center gap-2 overflow-hidden text-[13px]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="font-semibold underline decoration-border-strong underline-offset-4 group-hover:decoration-accent">
              {closedTitle}
            </span>
            <div className="hidden sm:flex items-center gap-1.5 ml-2 truncate">
              <span className="text-[12px] px-2 py-0.5 rounded-full bg-elevated text-text-secondary font-mono border border-border">
                🏢 {companyLabel}
              </span>
              <span className="text-[12px] px-2 py-0.5 rounded-full bg-elevated text-text-secondary font-mono border border-border">
                {category}
              </span>
              <span className="text-[12px] px-2 py-0.5 rounded-full bg-elevated text-text-secondary font-mono border border-border">
                📅 {date}
              </span>
            </div>
          </div>
          <span className="text-[12px] font-mono text-text-secondary group-hover:text-accent shrink-0 ml-2">
            Ajustar ▾
          </span>
        </button>
      ) : (
        <div className="p-4 border border-border rounded-[9px] bg-panel shadow-sm space-y-4 animate-in fade-in duration-150">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
              {openTitle}
            </span>
            <button
              type="button"
              onClick={() => setIsContextVisible(false)}
              className="text-[12px] font-mono text-text-secondary hover:text-text-primary transition-colors"
            >
              Ocultar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-accent" />
                Fecha del Hito
              </label>
              <input
                ref={dateInputRef}
                type="date"
                value={date}
                min={minDate}
                max={maxDate}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[13px] text-text-primary focus:outline-none focus:border-border-strong font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                  <Building className="w-3 h-3 text-accent" />
                  Empresa Asignada
                </label>
                <button
                  type="button"
                  onClick={() => setIsCreatingNewExp(!isCreatingNewExp)}
                  className="text-[12px] text-accent hover:text-accent-hover font-mono"
                >
                  {isCreatingNewExp ? "← Existente" : "+ Nueva"}
                </button>
              </div>

              {isCreatingNewExp ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={newExpCompany}
                    onChange={(e) => {
                      setNewExpCompany(e.target.value);
                      setClient(e.target.value);
                    }}
                    placeholder="Empresa (ej. Stripe)"
                    className="w-full bg-elevated border border-border-strong rounded-[6px] px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={newExpRole}
                    onChange={(e) => setNewExpRole(e.target.value)}
                    placeholder="Cargo (ej. Senior Backend)"
                    className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                  />
                </div>
              ) : (
                <select
                  value={experienceId}
                  onChange={(e) => {
                    setExperienceId(e.target.value);
                    const selected = experiencesList.find((exp) => exp.id === e.target.value);
                    if (selected) {
                      setClient(selected.company);
                    }
                  }}
                  className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                >
                  {experiencesList.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {exp.company} {exp.role ? `— ${exp.role}` : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
                <FolderGit2 className="w-3 h-3 text-accent" />
                Proyecto / Módulo
              </label>
              <input
                type="text"
                list="project-suggestions"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder="ej. Core Submissions"
                className="w-full bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              <datalist id="project-suggestions">
                {existingProjects.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
              <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary">
                Categoría del Logro
              </label>
              <div className="flex items-center gap-1 text-[12px] font-mono">
                {(
                  [
                    { id: "all", label: "Todas" },
                    { id: "tech", label: "Tech 💻" },
                    { id: "marketing", label: "Marketing 📈" },
                    { id: "business", label: "Negocio 💼" },
                  ] as const
                ).map((tab, idx) => (
                  <React.Fragment key={tab.id}>
                    {idx > 0 && <span className="text-border-strong">·</span>}
                    <button
                      type="button"
                      onClick={() => setCategoryFilterTab(tab.id)}
                      className={`px-2 py-0.5 rounded-[4px] transition-colors ${
                        categoryFilterTab === tab.id
                          ? "bg-accent-subtle text-accent font-medium border border-border-strong"
                          : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      {tab.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {displayedCategories.map((cat: string) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1.5 text-[13px] rounded-[6px] border text-left flex items-center justify-between transition-colors ${
                    category === cat
                      ? "bg-accent-subtle border-border-strong text-accent font-semibold"
                      : "bg-elevated border-border text-text-secondary hover:border-border-strong hover:text-text-primary"
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  {category === cat && <Check className="w-3.5 h-3.5 text-accent shrink-0 ml-1" />}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 mt-2">
              <input
                type="text"
                value={customCategoryInput}
                onChange={(e) => setCustomCategoryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddCustomCategory();
                  }
                }}
                placeholder="+ Escribe otra categoría (ej. Social Media 📱, Finanzas 💳)..."
                className="flex-1 bg-elevated border border-border rounded-[6px] px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              <button
                type="button"
                onClick={onAddCustomCategory}
                className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary rounded-[6px] text-[13px] font-semibold transition-colors flex items-center gap-1 shrink-0 border border-border-strong"
              >
                <Plus className="w-3.5 h-3.5 text-accent" />
                <span>Crear</span>
              </button>
            </div>
          </div>

          <div>
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center gap-1.5">
              <Tag className="w-3 h-3 text-accent" />
              Etiquetas / Tags (Herramientas, Canales o Competencias)
            </label>
            <div className="flex flex-wrap items-center gap-1.5 p-2 bg-elevated border border-border rounded-[6px] min-h-[38px]">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-[12px] px-2.5 py-0.5 rounded-full bg-panel border border-border text-text-primary font-mono"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => onRemoveTag(tag)}
                    className="text-text-muted hover:text-accent ml-0.5 transition-colors"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={onAddTag}
                placeholder={tags.length === 0 ? "ej. #Kafka, #Go, #PostgreSQL..." : "Añadir..."}
                className="bg-transparent text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none min-w-[100px] flex-1 px-1"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
