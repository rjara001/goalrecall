import React, { useState } from "react";
import { Check, CheckCircle2, Crown, Sparkles, X } from "lucide-react";

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  proEmail: string;
  onProEmailChange: (email: string) => void;
  proEmailSaved: boolean;
  proEmailError?: string | null;
  onSaveProEmail: (email: string) => Promise<void> | void;
  onUpgradeToPro?: () => Promise<void>;
}

const PRO_FEATURES = [
  { title: "Extracciones de CV ilimitadas", detail: "(sin límites mensuales ni tiempos de espera)." },
  { title: "Generación de CV personalizado", detail: "(ajustado al 80/20 de cada oferta)." },
  { title: "Preparador de entrevistas STAR", detail: "enfocado en las preguntas clave de la vacante." },
  { title: "Historial de preguntas y respuestas", detail: "para postulaciones repetidas." },
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen, onClose, proEmail, onProEmailChange, proEmailSaved, proEmailError, onSaveProEmail, onUpgradeToPro,
}) => {
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    if (!onUpgradeToPro) return;
    setIsUpgrading(true);
    try {
      await onUpgradeToPro();
    } finally {
      setIsUpgrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-canvas border border-border rounded-[12px] p-6 shadow-lg space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                Plan Pro · Acceso Ilimitado & Suite de Carrera
              </h3>
              <p className="text-[12px] text-text-secondary">
                Para desarrolladores en búsqueda activa o en fase de optimización de perfil.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary p-1.5 rounded-[6px] hover:bg-accent-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-[9px] bg-panel border border-border space-y-2 text-[13px]">
            <div className="font-semibold text-text-primary flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              ¿Qué incluye el Plan Pro?
            </div>
            <ul className="space-y-1.5 text-text-secondary text-[13px]">
              {PRO_FEATURES.map((f) => (
                <li key={f.title} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-accent flex-shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-text-primary">{f.title}</strong> {f.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {onUpgradeToPro && (
            <button
              type="button"
              onClick={handleCheckout}
              disabled={isUpgrading}
              className="w-full py-2.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              {isUpgrading ? "Redirigiendo a pago..." : "Actualizar a Plan Pro"}
            </button>
          )}

          <div className="p-4 rounded-[9px] bg-panel border border-border-strong space-y-3">
            <div className="text-[13px] text-text-primary">
              <p className="font-semibold mb-0.5">Únete a la lista de espera con 50% de descuento:</p>
              <p className="text-[12px] text-text-secondary">
                Déjanos tu correo para notificarte el lanzamiento y recibir tu descuento preferencial.
              </p>
            </div>
            {proEmailError && (
              <div className="p-2.5 rounded-[6px] bg-elevated border border-border-strong text-text-primary text-[12px]">
                {proEmailError}
              </div>
            )}
            {proEmailSaved ? (
              <div className="p-3 rounded-[6px] bg-elevated border border-border text-text-primary text-[13px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent flex-shrink-0" />
                <span>¡Listo! Registramos tu correo con prioridad de acceso.</span>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setIsSavingEmail(true);
                  try {
                    await onSaveProEmail(proEmail);
                  } finally {
                    setIsSavingEmail(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="email"
                  required
                  value={proEmail}
                  onChange={(e) => onProEmailChange(e.target.value)}
                  placeholder="tu-correo@ejemplo.com"
                  className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                />
                <button
                  type="submit"
                  disabled={isSavingEmail}
                  className="px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text font-semibold text-[13px] transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {isSavingEmail ? "Guardando..." : "Anotarme"}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <span className="text-[12px] text-text-secondary">
            Tu cuenta actual sigue funcionando al 100% sin costo alguno.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[6px] text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
