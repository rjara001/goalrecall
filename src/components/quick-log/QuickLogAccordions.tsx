import React from "react";
import { Plus, Target, HelpCircle, Layers, Zap, FileText } from "lucide-react";
import { TimelineViewLocale } from "../../i18n/viewLocales";

type AccordionTheme = "indigo" | "amber" | "cyan" | "emerald" | "purple";

const WARM_ACCORDION_STYLE = {
  closedBtn:
    "bg-panel border-border-strong hover:bg-accent-subtle text-text-primary",
  plusIcon: "text-accent",
  underline: "decoration-border-strong group-hover:decoration-accent",
  actionLabel: "text-text-secondary group-hover:text-accent",
  openBox: "bg-panel border-border",
  openLabel: "text-text-secondary",
  textarea: "border-border focus:border-border-strong",
};

const THEME_STYLES: Record<
  AccordionTheme,
  {
    closedBtn: string;
    plusIcon: string;
    underline: string;
    actionLabel: string;
    openBox: string;
    openLabel: string;
    textarea: string;
  }
> = {
  indigo: WARM_ACCORDION_STYLE,
  amber: WARM_ACCORDION_STYLE,
  cyan: WARM_ACCORDION_STYLE,
  emerald: WARM_ACCORDION_STYLE,
  purple: WARM_ACCORDION_STYLE,
};

interface StructuredAccordionProps {
  theme: AccordionTheme;
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  value: string;
  onChange: (val: string) => void;
  closedPreviewPrefix: string;
  closedPlaceholderLabel: string;
  emptyActionText: string;
  openTitle: string;
  icon: React.ReactNode;
  placeholder: string;
  rows: number;
  textareaExtraClass?: string;
  helperContent: React.ReactNode;
}

const StructuredAccordion: React.FC<StructuredAccordionProps> = ({
  theme,
  isOpen,
  onToggle,
  value,
  onChange,
  closedPreviewPrefix,
  closedPlaceholderLabel,
  emptyActionText,
  openTitle,
  icon,
  placeholder,
  rows,
  textareaExtraClass = "",
  helperContent,
}) => {
  const styles = THEME_STYLES[theme];

  return (
    <div>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => onToggle(true)}
          className={`w-full text-left py-2.5 px-3.5 rounded-[6px] border border-dashed transition-colors flex items-center justify-between group ${styles.closedBtn}`}
        >
          <div className="flex items-center gap-2 text-[13px] truncate">
            <Plus className={`w-3.5 h-3.5 shrink-0 transition-transform ${styles.plusIcon}`} />
            <span className={`font-semibold underline underline-offset-4 truncate ${styles.underline}`}>
              {value
                ? `${closedPreviewPrefix}: "${value.slice(0, 50)}${value.length > 50 ? "..." : ""}"`
                : `+ ${closedPlaceholderLabel}`}
            </span>
          </div>
          <span className={`text-[12px] font-mono shrink-0 ml-2 ${styles.actionLabel}`}>
            {value ? "Editar" : emptyActionText} ▾
          </span>
        </button>
      ) : (
        <div
          className={`space-y-1.5 p-3.5 rounded-[9px] border shadow-sm animate-in fade-in duration-150 ${styles.openBox}`}
        >
          <div className="flex items-center justify-between">
            <label className={`font-mono text-[12px] font-medium uppercase tracking-[0.06em] flex items-center gap-1.5 ${styles.openLabel}`}>
              {icon}
              {openTitle}
            </label>
            <button
              type="button"
              onClick={() => onToggle(false)}
              className="text-[12px] font-mono text-text-secondary hover:text-text-primary transition-colors"
            >
              Ocultar
            </button>
          </div>
          <textarea
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`w-full bg-elevated border rounded-[6px] px-3.5 py-2 text-[14px] leading-[1.5] text-text-primary placeholder:text-text-muted focus:outline-none transition-colors resize-y ${styles.textarea} ${textareaExtraClass}`}
          />
          <p className="text-[12px] text-text-secondary leading-[1.5]">{helperContent}</p>
        </div>
      )}
    </div>
  );
};

interface QuickLogAccordionsProps {
  tl: TimelineViewLocale;
  whatWasSought: string;
  setWhatWasSought: (v: string) => void;
  isWhatSoughtOpen: boolean;
  setIsWhatSoughtOpen: (v: boolean) => void;
  whyImportant: string;
  setWhyImportant: (v: string) => void;
  isWhyImportantOpen: boolean;
  setIsWhyImportantOpen: (v: boolean) => void;
  howApplied: string;
  setHowApplied: (v: string) => void;
  isHowAppliedOpen: boolean;
  setIsHowAppliedOpen: (v: boolean) => void;
  impact: string;
  setImpact: (v: string) => void;
  isImpactOpen: boolean;
  setIsImpactOpen: (v: boolean) => void;
  description: string;
  setDescription: (v: string) => void;
  isDescriptionOpen: boolean;
  setIsDescriptionOpen: (v: boolean) => void;
}

export const QuickLogAccordions: React.FC<QuickLogAccordionsProps> = ({
  tl,
  whatWasSought,
  setWhatWasSought,
  isWhatSoughtOpen,
  setIsWhatSoughtOpen,
  whyImportant,
  setWhyImportant,
  isWhyImportantOpen,
  setIsWhyImportantOpen,
  howApplied,
  setHowApplied,
  isHowAppliedOpen,
  setIsHowAppliedOpen,
  impact,
  setImpact,
  isImpactOpen,
  setIsImpactOpen,
  description,
  setDescription,
  isDescriptionOpen,
  setIsDescriptionOpen,
}) => {
  return (
    <>
      <StructuredAccordion
        theme="indigo"
        isOpen={isWhatSoughtOpen}
        onToggle={setIsWhatSoughtOpen}
        value={whatWasSought}
        onChange={setWhatWasSought}
        closedPreviewPrefix="🎯 Qué se buscaba lograr"
        closedPlaceholderLabel={tl.accordionWhat}
        emptyActionText="Definir"
        openTitle="¿Qué se buscaba lograr?"
        icon={<Target className="w-3.5 h-3.5 text-accent" />}
        rows={3}
        placeholder="¿Cuál era el objetivo inicial, la meta de negocio o el requerimiento que dio origen a este trabajo? (ej. Desacoplar el checkout síncrono para soportar 15,000 rps en Black Friday)..."
        helperContent="Define el problema de negocio o requerimiento inicial que motivó esta iniciativa."
      />

      <StructuredAccordion
        theme="amber"
        isOpen={isWhyImportantOpen}
        onToggle={setIsWhyImportantOpen}
        value={whyImportant}
        onChange={setWhyImportant}
        closedPreviewPrefix="💡 Por qué era importante"
        closedPlaceholderLabel={tl.accordionWhy}
        emptyActionText="Definir"
        openTitle="¿Por qué era importante?"
        icon={<HelpCircle className="w-3.5 h-3.5 text-accent" />}
        rows={3}
        placeholder="¿Por qué era crítico resolverlo? (Dolor del cliente, riesgo mitigado, coste de inacción o impacto estratégico para la empresa)..."
        helperContent="Explica el riesgo o valor de negocio en juego si esto no se hubiera implementado."
      />

      <StructuredAccordion
        theme="cyan"
        isOpen={isHowAppliedOpen}
        onToggle={setIsHowAppliedOpen}
        value={howApplied}
        onChange={setHowApplied}
        closedPreviewPrefix="🛠️ Cómo se aplicó"
        closedPlaceholderLabel={tl.accordionHow}
        emptyActionText="Definir"
        openTitle="¿Cómo se aplicó la solución?"
        icon={<Layers className="w-3.5 h-3.5 text-accent" />}
        rows={3}
        placeholder="Estrategia técnica aplicada: arquitectura, patrones de diseño (CQRS, Saga), herramientas, bibliotecas y decisiones de diseño..."
        helperContent="Resume el método técnico y las herramientas empleadas para construir la solución."
      />

      <StructuredAccordion
        theme="emerald"
        isOpen={isImpactOpen}
        onToggle={setIsImpactOpen}
        value={impact}
        onChange={setImpact}
        closedPreviewPrefix="⚡ El impacto"
        closedPlaceholderLabel={tl.impactXyzLabel}
        emptyActionText="Definir"
        openTitle={`${tl.impactXyzLabel} *`}
        icon={<Zap className="w-3.5 h-3.5 text-accent" />}
        rows={2}
        placeholder="ej. Reducción de latencia p99 en 85% (de 2.4s a 180ms) y despliegue exitoso para 10,000+ firmas sin fallos"
        helperContent={
          <>
            <span className="text-text-primary font-semibold">Fórmula XYZ de Google:</span> Logró [X] medido por [Y] haciendo [Z]. Expresa el resultado en %, tiempo o volumen.
          </>
        }
      />

      <StructuredAccordion
        theme="purple"
        isOpen={isDescriptionOpen}
        onToggle={setIsDescriptionOpen}
        value={description}
        onChange={setDescription}
        closedPreviewPrefix="📝 Detalle o Descripción"
        closedPlaceholderLabel={tl.accordionDesc}
        emptyActionText="Explayarse"
        openTitle={tl.accordionDesc}
        icon={<FileText className="w-3.5 h-3.5 text-accent" />}
        rows={6}
        textareaExtraClass="min-h-[145px]"
        placeholder="Aquí podemos explayarnos: pon todo el detalle técnico de lo que se hizo con respecto a este logro. Decisiones de arquitectura, patrones de diseño, optimizaciones de queries, índices creados, trampas de concurrencia superadas, fragmentos conceptuales o lecciones clave..."
        helperContent="Espacio amplio y sin límites para conservar todo el trasfondo técnico para entrevistas, revisiones de arquitectura o recuerdos de diseño."
      />
    </>
  );
};
