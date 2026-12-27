import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { TechnicalCertification } from "../../types";
import {
  CertificationValidityStatus,
  getCertificationValidityStatus,
} from "../../utils/storage/certificationsStorage";

interface TimelineCertificationsTabProps {
  certifications: TechnicalCertification[];
  onOpenNewCertification?: () => void;
  onEditCertification?: (cert: TechnicalCertification) => void;
  onDeleteCertification?: (id: string) => void;
  onToggleCertificationPublic?: (id: string) => void;
}

type CertFilter =
  | "all"
  | "active"
  | "expiring_soon"
  | "expired"
  | "public_only"
  | "private_only";

const VALIDITY_META: Record<
  CertificationValidityStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  active: {
    label: "Vigente",
    className: "text-accent border-border-strong bg-accent-subtle",
    icon: <CheckCircle2 className="w-3 h-3 text-accent" />,
  },
  expiring_soon: {
    label: "Por vencer",
    className: "text-text-primary border-border-strong bg-border/60",
    icon: <Clock className="w-3 h-3 text-accent" />,
  },
  expired: {
    label: "Vencida",
    className: "text-text-secondary border-border-strong bg-canvas",
    icon: <AlertTriangle className="w-3 h-3 text-text-secondary" />,
  },
  no_expiration: {
    label: "Sin vencimiento",
    className: "text-text-secondary border-border bg-canvas",
    icon: <CheckCircle2 className="w-3 h-3 text-text-secondary" />,
  },
};

export const TimelineCertificationsTab: React.FC<TimelineCertificationsTabProps> = ({
  certifications,
  onOpenNewCertification,
  onEditCertification,
  onDeleteCertification,
  onToggleCertificationPublic,
}) => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CertFilter>("all");

  const filteredCertifications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certifications.filter((cert) => {
      const validity = getCertificationValidityStatus(cert.expirationDate);
      if (filter === "active" && validity !== "active" && validity !== "no_expiration") {
        return false;
      }
      if (filter === "expiring_soon" && validity !== "expiring_soon") return false;
      if (filter === "expired" && validity !== "expired") return false;
      if (filter === "public_only" && !cert.isPublic) return false;
      if (filter === "private_only" && cert.isPublic) return false;

      if (!q) return true;
      const hay = [
        cert.name,
        cert.issuer,
        cert.credentialId || "",
        cert.summary || "",
        ...(cert.skills || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [certifications, filter, search]);

  return (
    <div className="space-y-4">
      <div className="p-4 bg-panel border border-border rounded-[12px] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-[22px] leading-[1.2] font-heading font-semibold text-text-primary flex items-center gap-2">
            <Award className="w-5 h-5 text-accent shrink-0" />
            <span>Certificaciones Técnicas & Credenciales Oficiales</span>
          </h3>
          <p className="text-sm text-text-secondary mt-1">
            Valida conocimientos especializados con enlaces verificables y vigencias controladas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar certificación, emisor o skill..."
              className="bg-elevated border border-border rounded-[6px] pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong w-60"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as CertFilter)}
            className="bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-border-strong"
          >
            <option value="all">Todas ({certifications.length})</option>
            <option value="active">Vigentes</option>
            <option value="expiring_soon">Por vencer (90d)</option>
            <option value="expired">Vencidas</option>
            <option value="public_only">Solo Públicas</option>
            <option value="private_only">Solo Privadas</option>
          </select>

          {onOpenNewCertification && (
            <button
              type="button"
              onClick={onOpenNewCertification}
              className="px-3.5 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Certificación</span>
            </button>
          )}
        </div>
      </div>

      {filteredCertifications.length === 0 ? (
        <div className="p-10 text-center border border-dashed border-border-strong rounded-[12px] bg-panel space-y-3">
          <Award className="w-8 h-8 text-accent mx-auto" />
          <div className="space-y-1">
            <p className="text-[16px] font-heading font-semibold text-text-primary">
              {certifications.length === 0
                ? "Aún no has registrado certificaciones técnicas"
                : "No hay certificaciones que coincidan con el filtro"}
            </p>
            <p className="text-sm text-text-secondary max-w-md mx-auto leading-[1.5]">
              Registra tus credenciales de AWS, GCP, CNCF, seguridad o especializaciones con URL oficial para destacarlas en tu Public Deck.
            </p>
          </div>
          {certifications.length === 0 && onOpenNewCertification && (
            <button
              type="button"
              onClick={onOpenNewCertification}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Primera Certificación</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
          {filteredCertifications.map((cert) => {
            const validity = getCertificationValidityStatus(cert.expirationDate);
            const meta = VALIDITY_META[validity];
            return (
              <div
                key={cert.id}
                className="p-5 bg-panel border border-border hover:border-border-strong rounded-[12px] shadow-sm flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-medium px-[9px] py-[3px] rounded-full border whitespace-nowrap ${meta.className}`}
                        >
                          {meta.icon}
                          <span>{meta.label}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-medium px-[9px] py-[3px] rounded-full border whitespace-nowrap ${
                            cert.isPublic
                              ? "text-accent border-border-strong bg-accent-subtle"
                              : "text-text-secondary border-border bg-canvas"
                          }`}
                        >
                          {cert.isPublic ? (
                            <Eye className="w-3 h-3 text-accent" />
                          ) : (
                            <EyeOff className="w-3 h-3 text-text-secondary" />
                          )}
                          <span>{cert.isPublic ? "Pública" : "Privada"}</span>
                        </span>
                      </div>

                      <h4 className="text-[16px] leading-[1.3] font-heading font-semibold text-text-primary pt-0.5">
                        {cert.name}
                      </h4>
                      <p className="text-xs text-accent font-semibold">{cert.issuer}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {onToggleCertificationPublic && (
                        <button
                          type="button"
                          onClick={() => onToggleCertificationPublic(cert.id)}
                          title={cert.isPublic ? "Ocultar de Public Deck" : "Mostrar en Public Deck"}
                          className="p-1.5 text-text-secondary hover:text-accent rounded-[6px] hover:bg-canvas transition-colors"
                        >
                          {cert.isPublic ? (
                            <Eye className="w-3.5 h-3.5 text-accent" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      {onEditCertification && (
                        <button
                          type="button"
                          onClick={() => onEditCertification(cert)}
                          title="Editar certificación"
                          className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-canvas transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteCertification && (
                        <button
                          type="button"
                          onClick={() => onDeleteCertification(cert.id)}
                          title="Eliminar certificación"
                          className="p-1.5 text-text-secondary hover:text-accent rounded-[6px] hover:bg-accent-subtle transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-text-secondary">
                    <span>Emitida: {cert.issueDate}</span>
                    {cert.expirationDate && <span>· Expira: {cert.expirationDate}</span>}
                    {cert.credentialId && <span>· ID: {cert.credentialId}</span>}
                  </div>

                  {cert.summary && (
                    <p className="text-sm text-text-secondary leading-[1.5]">{cert.summary}</p>
                  )}

                  {cert.skills && cert.skills.length > 0 && (
                    <p className="text-xs font-mono text-text-secondary leading-[1.5]">
                      {cert.skills.join(" · ")}
                    </p>
                  )}
                </div>

                {cert.credentialUrl && (
                  <div className="pt-3 border-t border-border flex items-center justify-end">
                    <a
                      href={
                        cert.credentialUrl.startsWith("http")
                          ? cert.credentialUrl
                          : `https://${cert.credentialUrl}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold whitespace-nowrap transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-accent" />
                      <span>Verificar credencial</span>
                    </a>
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
