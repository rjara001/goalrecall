import React from "react";
import { Check, ListTodo, X } from "lucide-react";
import { PendingFieldEditingState } from "../../../types";

interface CvPendingFieldEditorProps {
  activeFieldEditing: PendingFieldEditingState | null;
  quickFieldValue: string;
  onQuickFieldValueChange: (value: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export const CvPendingFieldEditor: React.FC<CvPendingFieldEditorProps> = ({
  activeFieldEditing,
  quickFieldValue,
  onQuickFieldValueChange,
  onSave,
  onClose,
}) => {
  if (!activeFieldEditing) return null;

  return (
    <div className="fixed inset-0 z-[70] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-md bg-elevated border border-border rounded-[12px] p-5 shadow-lg space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2 font-heading text-text-primary font-semibold text-[16px]">
            <ListTodo className="w-4 h-4 text-accent" />
            Rellenar: {activeFieldEditing.label}
          </div>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] text-text-secondary">{activeFieldEditing.suggestedPrompt}</p>

        <div>
          {activeFieldEditing.section === "summary" ? (
            <textarea
              rows={4}
              value={quickFieldValue}
              onChange={(e) => onQuickFieldValueChange(e.target.value)}
              placeholder="Escribe el contenido aquí..."
              className="w-full bg-canvas border border-border rounded-[6px] p-3 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          ) : (
            <input
              type="text"
              value={quickFieldValue}
              onChange={(e) => onQuickFieldValueChange(e.target.value)}
              placeholder="Escribe el valor aquí..."
              className="w-full bg-canvas border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              autoFocus
            />
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-[13px] font-semibold text-text-primary cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!quickFieldValue.trim()}
            className="px-4 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Guardar Campo
          </button>
        </div>
      </div>
    </div>
  );
};
