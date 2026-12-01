import React from "react";
import { 
  Rocket, 
  ExternalLink, 
  Github, 
  Zap, 
  Globe, 
  Layers, 
  Edit3, 
  Trash2, 
  Eye, 
  EyeOff,
  Code2,
  Sparkles
} from "lucide-react";
import { Product, LogEntry } from "../types";

interface ProductCardProps {
  product: Product;
  relatedLogs?: LogEntry[];
  onSelectLog?: (log: LogEntry) => void;
  isOwner?: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (id: string) => void;
  onTogglePublic?: (id: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  relatedLogs = [],
  onSelectLog,
  isOwner = false,
  onEdit,
  onDelete,
  onTogglePublic,
}) => {
  const badgeLabel = product.badge || "SaaS / Propio";

  return (
    <div className="bg-panel border border-border rounded-[9px] overflow-hidden transition-all duration-200 shadow-sm flex flex-col">
      {/* Top Bar Header */}
      <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0 mt-0.5">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                {product.title}
              </h3>
              <span className="text-[12px] font-mono font-medium px-[9px] py-[3px] rounded-full bg-elevated text-text-secondary border border-border">
                [ {badgeLabel} ]
              </span>
              {isOwner && (
                <span className="text-[12px] font-mono font-medium px-[9px] py-[3px] rounded-full border border-border bg-elevated text-text-secondary">
                  {product.isPublic ? "Público" : "Bóveda Privada"}
                </span>
              )}
            </div>
            {product.tagline && (
              <p className="text-[13px] text-text-secondary font-medium mt-0.5">
                {product.tagline}
              </p>
            )}
          </div>
        </div>

        {/* Owner Quick Controls */}
        {isOwner && (
          <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
            {onTogglePublic && (
              <button
                type="button"
                onClick={() => onTogglePublic(product.id)}
                title={product.isPublic ? "Ocultar de la vitrina pública" : "Hacer público en vitrina"}
                className={`p-1.5 rounded-[6px] border text-[13px] transition-colors ${
                  product.isPublic
                    ? "text-accent border-border-strong bg-accent-subtle hover:bg-elevated"
                    : "text-text-secondary border-border bg-elevated hover:bg-accent-subtle"
                }`}
              >
                {product.isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                title="Editar producto"
                className="p-1.5 rounded-[6px] border border-border-strong bg-transparent text-text-primary hover:bg-accent-subtle transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(product.id)}
                title="Eliminar producto"
                className="p-1.5 rounded-[6px] border border-border-strong bg-transparent text-text-secondary hover:text-accent hover:bg-accent-subtle transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-5 space-y-4 flex-1">
        {/* Preview / Screenshot */}
        {product.imageUrl ? (
          <div className="relative rounded-[9px] overflow-hidden border border-border bg-elevated group">
            <img
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-full h-48 sm:h-56 object-cover object-top transition-transform duration-300 group-hover:scale-[1.01]"
              onError={(e) => {
                // Graceful fallback if external URL fails
                (e.target as HTMLElement).style.display = "none";
              }}
            />
            {product.liveUrl && (
              <a
                href={product.liveUrl.startsWith("http") ? product.liveUrl : `https://${product.liveUrl}`}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-elevated hover:bg-accent hover:text-accent-text text-text-primary text-[13px] font-semibold border border-border-strong transition-all shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Sitio</span>
              </a>
            )}
          </div>
        ) : (
          <div className="h-32 rounded-[9px] border border-dashed border-border-strong bg-elevated flex flex-col items-center justify-center text-text-muted gap-2">
            <Code2 className="w-6 h-6 text-text-muted" />
            <span className="text-[12px] font-mono">Sin captura de pantalla asociada</span>
          </div>
        )}

        {/* Technical Description */}
        <p className="text-[14px] text-text-primary leading-[1.5] whitespace-pre-wrap">
          {product.description}
        </p>

        {/* Tech Stack Pills */}
        {product.techStack && product.techStack.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {product.techStack.map((tech) => (
              <span
                key={tech}
                className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-border text-text-primary font-medium"
              >
                {tech}
              </span>
            ))}
          </div>
        )}

        {/* External Links Bar */}
        {(product.liveUrl || product.repoUrl) && (
          <div className="pt-2 flex flex-wrap items-center gap-3 text-[13px]">
            {product.liveUrl && (
              <a
                href={product.liveUrl.startsWith("http") ? product.liveUrl : `https://${product.liveUrl}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-accent hover:text-accent-hover font-semibold hover:underline"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{product.liveUrl.replace(/^https?:\/\//, "")}</span>
              </a>
            )}

            {product.liveUrl && product.repoUrl && (
              <span className="text-border-strong">│</span>
            )}

            {product.repoUrl && (
              <a
                href={product.repoUrl.startsWith("http") ? product.repoUrl : `https://${product.repoUrl}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-text-secondary hover:text-text-primary font-medium hover:underline"
              >
                <Github className="w-3.5 h-3.5" />
                <span>Repositorio GitHub</span>
              </a>
            )}
          </div>
        )}

        {/* Associated Architecture Achievements (Google XYZ) */}
        {relatedLogs.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-border space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-text-secondary font-mono uppercase tracking-[0.08em]">
              <Zap className="w-3.5 h-3.5 text-accent" />
              <span>Logros de Arquitectura Asociados:</span>
            </div>
            <div className="space-y-2">
              {relatedLogs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => onSelectLog?.(log)}
                  className={`p-2.5 rounded-[9px] border border-border bg-elevated text-[13px] transition-colors ${
                    onSelectLog ? "cursor-pointer hover:border-border-strong hover:bg-accent-subtle/40" : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-accent mt-0.5">•</span>
                    <div className="flex-1">
                      <p className="text-text-primary font-medium leading-snug">
                        {log.title}
                      </p>
                      {log.impact && (
                        <p className="text-[12px] font-mono text-text-secondary mt-1">
                          {log.impact}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
