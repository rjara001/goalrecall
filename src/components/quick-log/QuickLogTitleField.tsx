import React from "react";
import { ChevronDown, Mic, MicOff, Zap } from "lucide-react";
import { PresetTemplate } from "../../types";
import { SupportedLanguage } from "../../i18n";
import { QUICK_LOG_PRESETS } from "./quickLogPresets";

interface QuickLogTitleFieldProps {
  language: SupportedLanguage;
  titleInputRef: React.RefObject<HTMLTextAreaElement | null>;
  templatesDropdownRef: React.RefObject<HTMLDivElement | null>;
  title: string;
  setTitle: (val: string) => void;
  speechSupported: boolean;
  isListening: boolean;
  onToggleListening: () => void;
  isTemplatesOpen: boolean;
  setIsTemplatesOpen: (open: boolean) => void;
  onApplyPreset: (preset: PresetTemplate) => void;
}

const DICTATE_COPY: Record<string, { start: string; stop: string; template: string }> = {
  en: { start: "Dictate", stop: "Stop", template: "Use Template" },
  pt: { start: "Ditar", stop: "Parar", template: "Usar Modelo" },
  fr: { start: "Dicter", stop: "Arrêter", template: "Utiliser Modèle" },
  de: { start: "Diktieren", stop: "Stopp", template: "Vorlage verwenden" },
  ja: { start: "音声入力", stop: "停止", template: "テンプレートを使用" },
  es: { start: "Dictar", stop: "Detener", template: "Usar Plantilla" },
};

export const QuickLogTitleField: React.FC<QuickLogTitleFieldProps> = ({
  language,
  titleInputRef,
  templatesDropdownRef,
  title,
  setTitle,
  speechSupported,
  isListening,
  onToggleListening,
  isTemplatesOpen,
  setIsTemplatesOpen,
  onApplyPreset,
}) => {
  const copy = DICTATE_COPY[language] || DICTATE_COPY.es;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent" />
          Logro / Viñeta de Experiencia (CV) *
        </label>

        <div className="flex items-center gap-2">
          {speechSupported && (
            <button
              type="button"
              onClick={onToggleListening}
              className={`flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-[6px] font-semibold transition-colors border ${
                isListening
                  ? "bg-accent text-accent-text border-accent animate-pulse"
                  : "bg-transparent hover:bg-accent-subtle text-text-primary border-border-strong"
              }`}
              title="Dictar viñeta con voz"
            >
              {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3 text-accent" />}
              <span>{isListening ? copy.stop : copy.start}</span>
            </button>
          )}

          <div className="relative" ref={templatesDropdownRef}>
            <button
              type="button"
              onClick={() => setIsTemplatesOpen(!isTemplatesOpen)}
              className="flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-[6px] font-semibold bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong transition-colors"
            >
              <Zap className="w-3 h-3 text-accent" />
              <span>{copy.template}</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform ${
                  isTemplatesOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isTemplatesOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-elevated border border-border rounded-[9px] shadow-lg z-50 overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[11px] font-mono text-text-secondary uppercase tracking-[0.06em] border-b border-border bg-panel">
                  Selecciona un formato guía:
                </div>
                {QUICK_LOG_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => onApplyPreset(p)}
                    className="w-full text-left px-3 py-2 text-[13px] text-text-primary hover:bg-accent-subtle hover:text-accent transition-colors flex items-center justify-between"
                  >
                    <span className="font-medium truncate">{p.name}</span>
                    <span className="text-[11px] text-text-secondary shrink-0 ml-2 font-mono">
                      {p.category.split(" ")[0]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <textarea
        ref={titleInputRef}
        rows={3}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Escribe el resumen ejecutivo del logro tal como aparecerá como viñeta en la experiencia y CV..."
        required
        className="w-full bg-elevated border border-border hover:border-border-strong rounded-[6px] px-4 py-3 text-[14px] leading-[1.5] font-medium text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong transition-colors resize-y"
      />
      <p className="text-[12px] text-text-secondary flex items-center gap-1.5 leading-[1.5]">
        <span>
          Este texto es la viñeta viva en su Experiencia y CV. Si lo modificas aquí, se sincroniza
          automáticamente en ambos lados; desglosa el detalle técnico abajo (+).
        </span>
      </p>
    </div>
  );
};
