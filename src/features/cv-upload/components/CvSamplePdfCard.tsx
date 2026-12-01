import React from "react";
import { Download, FileText, Zap } from "lucide-react";

interface CvSamplePdfCardProps {
  onLoadSamplePdf: () => void;
  isLoadingSamplePdf: boolean;
  isProcessing: boolean;
}

export const CvSamplePdfCard: React.FC<CvSamplePdfCardProps> = ({
  onLoadSamplePdf,
  isLoadingSamplePdf,
  isProcessing,
}) => {
  return (
    <div className="p-4 sm:p-5 rounded-[9px] bg-panel border border-border shadow-sm">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0 mt-0.5">
            <FileText className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h5 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                CV de Pruebas Generado (PDF Real)
              </h5>
              <span className="font-mono text-[12px] px-[9px] py-[3px] rounded-full bg-elevated text-text-secondary border border-border">
                CV_Profesional_Demo.pdf
              </span>
            </div>
            <p className="text-[13px] text-text-secondary max-w-xl leading-[1.5]">
              Contiene una trayectoria técnica de muestra: 8 empresas (CloudScale Systems, NovaStream Analytics, Aura SaaS, Vanguard Tech, FinPulse Global, Horizon Bank, OmniCommerce, Proyectos Personales), 28 viñetas técnicas con métricas, tecnologías y educación.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[12px]">
              <span className="text-text-secondary bg-elevated px-2 py-0.5 rounded-[4px] border border-border">8 Experiencias</span>
              <span className="text-text-secondary bg-elevated px-2 py-0.5 rounded-[4px] border border-border">28 Viñetas Técnicas</span>
              <span className="text-text-secondary bg-elevated px-2 py-0.5 rounded-[4px] border border-border">Stack Tecnológico</span>
              <span className="text-accent bg-accent-subtle px-2 py-0.5 rounded-[4px] border border-border">100% Sin Alucinaciones</span>
            </div>
          </div>
        </div>

        <div className="flex sm:flex-row flex-col items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={onLoadSamplePdf}
            disabled={isLoadingSamplePdf || isProcessing}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            <span>{isLoadingSamplePdf ? "Cargando PDF..." : "Probar en 1 Clic"}</span>
          </button>

          <a
            href="/demo-cv.pdf"
            download="CV_Profesional_Demo.pdf"
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary text-[13px] font-semibold border border-border-strong transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-text-secondary" />
            <span>Descargar PDF</span>
          </a>
        </div>
      </div>
    </div>
  );
};
