import React from "react";
import { Award, Briefcase, Check, FileText, GraduationCap, Tag, User } from "lucide-react";
import { ExtractedCvData } from "../../../types";
import { formatExperiencePeriod } from "../../../utils/experienceDateUtils";

interface CvRadiographyTabProps {
  extractedCv: ExtractedCvData;
  onUpdateContactField: (key: keyof ExtractedCvData["contact"], value: string) => void;
  onUpdateSummary: (summary: string) => void;
}

const CONTACT_FIELDS: Array<{ key: keyof ExtractedCvData["contact"]; label: string; placeholder: string; type?: string }> = [
  { key: "name", label: "Nombre Completo", placeholder: "Nombre del candidato" },
  { key: "headline", label: "Titular Profesional", placeholder: "ej: Senior Systems Architect" },
  { key: "email", label: "Correo Electrónico", placeholder: "correo@ejemplo.com", type: "email" },
  { key: "phone", label: "Teléfono / WhatsApp", placeholder: "ej: +56 9 1234 5678" },
  { key: "location", label: "Ubicación / Modalidad", placeholder: "ej: Santiago, Chile / Remoto" },
  { key: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/in/usuario" },
];

export const CvRadiographyTab: React.FC<CvRadiographyTabProps> = ({ extractedCv, onUpdateContactField, onUpdateSummary }) => {
  const allSkills = [...extractedCv.skills.technical, ...extractedCv.skills.frameworks, ...extractedCv.skills.toolsCloud];
  const totalBullets = extractedCv.experiences.reduce((acc, e) => acc + (e.bullets?.length || 0), 0);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-accent" />
            <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              Identidad & Contacto
            </h5>
          </div>
          <span className="text-[12px] text-accent font-mono flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Datos Reales
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {CONTACT_FIELDS.map(({ key, label, placeholder, type }) => (
            <div key={key}>
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block mb-1">
                {label}
              </label>
              <input
                type={type || "text"}
                value={extractedCv.contact[key]}
                onChange={(e) => onUpdateContactField(key, e.target.value)}
                placeholder={placeholder}
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-3">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <FileText className="w-4 h-4 text-accent" />
          <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
            Resumen Profesional (Sobre Mí)
          </h5>
        </div>
        <textarea
          rows={3}
          value={extractedCv.summary}
          onChange={(e) => onUpdateSummary(e.target.value)}
          placeholder="Resumen del candidato no detectado en el documento..."
          className="w-full bg-elevated border border-border rounded-[6px] p-3 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
        />
      </div>

      <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-accent" />
            <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              Experiencia Laboral ({extractedCv.experiences.length})
            </h5>
          </div>
          <span className="font-mono text-[12px] text-text-secondary">{totalBullets} viñetas reales</span>
        </div>
        <div className="space-y-4">
          {extractedCv.experiences.map((exp, idx) => (
            <div key={exp.id || idx} className="p-4 rounded-[9px] bg-elevated border border-border space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-heading font-semibold text-[16px] text-text-primary">{exp.role}</span>
                  <span className="font-mono text-[12px] text-accent">@ {exp.company}</span>
                </div>
                <span className="text-[12px] font-mono text-text-secondary">
                  {formatExperiencePeriod(exp, { language: "es", emptyLabel: "" })}
                </span>
              </div>
              <ul className="space-y-1.5 mt-2">
                {exp.bullets.map((b, bIdx) => (
                  <li key={bIdx} className="text-[13px] text-text-primary flex items-start gap-2 leading-[1.5]">
                    <span className="text-accent mt-0.5">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              {exp.technologies && exp.technologies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {exp.technologies.map((tech, tIdx) => (
                    <span key={tIdx} className="text-[12px] font-mono px-2 py-0.5 rounded-[4px] bg-canvas text-text-secondary border border-border">
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Tag className="w-4 h-4 text-accent" />
          <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
            Habilidades Técnicas & Stack
          </h5>
        </div>
        <div className="flex flex-wrap gap-2">
          {allSkills.map((s, idx) => (
            <span key={idx} className="px-2.5 py-1 rounded-[6px] bg-elevated border border-border text-[12px] font-mono text-text-primary">
              {s}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-3">
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <GraduationCap className="w-4 h-4 text-accent" />
            <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              Educación ({extractedCv.education.length})
            </h5>
          </div>
          {extractedCv.education.length === 0 ? (
            <p className="text-[13px] text-text-muted italic">No especificada en el CV.</p>
          ) : (
            extractedCv.education.map((edu, idx) => (
              <div key={idx} className="text-[13px]">
                <p className="font-semibold text-text-primary">{edu.degree}</p>
                <p className="font-mono text-[12px] text-text-secondary">
                  {edu.institution} {edu.year ? `(${edu.year})` : ""}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="p-5 rounded-[9px] bg-panel border border-border shadow-sm space-y-3">
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <Award className="w-4 h-4 text-accent" />
            <h5 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              Certificaciones ({extractedCv.certifications.length})
            </h5>
          </div>
          {extractedCv.certifications.length === 0 ? (
            <p className="text-[13px] text-text-muted italic">No detectadas en el documento.</p>
          ) : (
            extractedCv.certifications.map((c, idx) => (
              <div key={idx} className="text-[13px]">
                <p className="font-semibold text-text-primary">{c.name}</p>
                <p className="font-mono text-[12px] text-text-secondary">
                  {c.issuer} {c.year ? `(${c.year})` : ""}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
