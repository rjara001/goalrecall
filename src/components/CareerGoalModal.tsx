import React, { useEffect, useState } from "react";
import { AlertCircle, CheckSquare, Loader2, Plus, Square, Target, Trash2, X } from "lucide-react";
import {
  CareerGoal,
  CareerGoalActionItem,
  CareerGoalCategory,
  CareerGoalStatus,
} from "../types";
import { formatFirestoreUiError } from "../utils/firestore/errors";

interface CareerGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    goal: Omit<CareerGoal, "id" | "createdAt" | "updatedAt"> | CareerGoal
  ) => Promise<void> | void;
  goal?: CareerGoal | null;
}

const CATEGORY_OPTIONS: { value: CareerGoalCategory; label: string }[] = [
  { value: "certification", label: "Certificación" },
  { value: "study", label: "Estudio & Deep Dive" },
  { value: "academic", label: "Académico / Posgrado" },
  { value: "target_company", label: "Empresa Objetivo" },
  { value: "role_elevation", label: "Ascenso / Nivel de Rol" },
  { value: "open_source", label: "Open Source / Producto" },
];

const STATUS_OPTIONS: { value: CareerGoalStatus; label: string }[] = [
  { value: "backlog", label: "Planificada" },
  { value: "in_progress", label: "En Curso" },
  { value: "achieved", label: "Lograda" },
];

export const CareerGoalModal: React.FC<CareerGoalModalProps> = ({
  isOpen,
  onClose,
  onSave,
  goal,
}) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CareerGoalCategory>("certification");
  const [status, setStatus] = useState<CareerGoalStatus>("backlog");
  const [targetDate, setTargetDate] = useState("");
  const [whyImportant, setWhyImportant] = useState("");
  const [notes, setNotes] = useState("");
  const [actionItems, setActionItems] = useState<CareerGoalActionItem[]>([]);
  const [newActionInput, setNewActionInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (goal) {
      setTitle(goal.title || "");
      setCategory(goal.category || "certification");
      setStatus(goal.status || "backlog");
      setTargetDate(goal.targetDate || "");
      setWhyImportant(goal.whyImportant || "");
      setNotes(goal.notes || "");
      setActionItems(goal.actionItems || []);
    } else {
      setTitle("");
      setCategory("certification");
      setStatus("backlog");
      setTargetDate("");
      setWhyImportant("");
      setNotes("");
      setActionItems([]);
    }
    setNewActionInput("");
    setIsSaving(false);
    setSaveError(null);
  }, [goal, isOpen]);

  if (!isOpen) return null;

  const handleAddActionItem = () => {
    const clean = newActionInput.trim();
    if (!clean) return;
    const item: CareerGoalActionItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      text: clean,
      done: false,
    };
    setActionItems((prev) => [...prev, item]);
    setNewActionInput("");
  };

  const handleToggleItem = (id: string) => {
    setActionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    setActionItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const payload = {
        ...(goal
          ? {
              id: goal.id,
              createdAt: goal.createdAt,
              achievedDate: goal.achievedDate,
              linkedCertificationId: goal.linkedCertificationId,
            }
          : {}),
        userId: goal?.userId,
        title: title.trim(),
        category,
        status,
        targetDate: targetDate.trim() || undefined,
        whyImportant: whyImportant.trim() || undefined,
        actionItems,
        notes: notes.trim() || undefined,
      };

      await onSave(
        payload as Omit<CareerGoal, "id" | "createdAt" | "updatedAt"> | CareerGoal
      );
      onClose();
    } catch (err) {
      setSaveError(
        formatFirestoreUiError(err, "No se pudo guardar el objetivo profesional.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="bg-canvas border border-border rounded-[12px] w-full max-w-2xl max-h-[90vh] flex flex-col shadow-lg overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="career-goal-modal-title"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 id="career-goal-modal-title" className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                {goal ? "Editar Objetivo de Carrera" : "Nuevo Objetivo de Carrera"}
              </h2>
              <p className="text-[13px] text-text-secondary">
                Meta privada de crecimiento técnico, certificación, estudio o rol objetivo
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-[13px]">
          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Meta u objetivo profesional *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Certificarme en CKA (Certified Kubernetes Administrator)"
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">Categoría</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CareerGoalCategory)}
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">Estado en hoja de ruta</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CareerGoalStatus)}
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                Horizonte / Fecha objetivo
              </label>
              <input
                type="text"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                placeholder="Ej: 2026-Q3 o 2027"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              ¿Por qué este hito es estratégico para tu carrera?
            </label>
            <textarea
              rows={2}
              value={whyImportant}
              onChange={(e) => setWhyImportant(e.target.value)}
              placeholder="Ej: Valida operación productiva de clústeres para roles Staff Infrastructure / Platform Engineering."
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong resize-none"
            />
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Checklist de hitos intermedios
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newActionInput}
                onChange={(e) => setNewActionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddActionItem();
                  }
                }}
                placeholder="Ej: Completar simulacros de Killer.sh con >80%"
                className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              <button
                type="button"
                onClick={handleAddActionItem}
                className="px-3.5 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] font-semibold text-[13px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-accent" />
                <span>Añadir hito</span>
              </button>
            </div>

            {actionItems.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {actionItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-panel border border-border rounded-[6px]"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleItem(item.id)}
                      className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {item.done ? (
                        <CheckSquare className="w-4 h-4 text-accent shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-text-muted shrink-0" />
                      )}
                      <span
                        className={`truncate text-[13px] ${
                          item.done ? "line-through text-text-muted" : "text-text-primary"
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-1 text-text-secondary hover:text-accent transition-colors shrink-0 cursor-pointer"
                      aria-label="Eliminar hito"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Recursos, enlaces a temarios o notas privadas (Opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Temario oficial, repositorio de labs, libros de referencia..."
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong resize-none"
            />
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold rounded-[6px] transition-colors disabled:opacity-40 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text text-[13px] font-semibold rounded-[6px] shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isSaving
                  ? "Guardando..."
                  : goal
                  ? "Guardar Cambios"
                  : "Guardar Objetivo"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
