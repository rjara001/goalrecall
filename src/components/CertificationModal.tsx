import React, { useEffect, useState } from "react";
import { AlertCircle, Award, Calendar, Eye, EyeOff, Link2, Loader2, ShieldCheck, X } from "lucide-react";
import { TechnicalCertification } from "../types";
import { CertificationPrefillDraft } from "../hooks/useAppModals";
import { formatFirestoreUiError } from "../utils/firestore/errors";

interface CertificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    cert: Omit<TechnicalCertification, "id" | "createdAt" | "updatedAt"> | TechnicalCertification,
    sourceGoalId?: string
  ) => Promise<void> | void;
  certification?: TechnicalCertification | null;
  prefill?: CertificationPrefillDraft | null;
}

const ISSUER_PRESETS = [
  "Amazon Web Services (AWS)",
  "Google Cloud",
  "Microsoft Azure",
  "CNCF / Linux Foundation",
  "HashiCorp",
  "Meta / Coursera",
];

export const CertificationModal: React.FC<CertificationModalProps> = ({
  isOpen,
  onClose,
  onSave,
  certification,
  prefill,
}) => {
  const [name, setName] = useState("");
  const [issuer, setIssuer] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [credentialId, setCredentialId] = useState("");
  const [credentialUrl, setCredentialUrl] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [summary, setSummary] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (certification) {
      setName(certification.name || "");
      setIssuer(certification.issuer || "");
      setIssueDate(certification.issueDate || "");
      setExpirationDate(certification.expirationDate || "");
      setCredentialId(certification.credentialId || "");
      setCredentialUrl(certification.credentialUrl || "");
      setSkills(certification.skills || []);
      setSummary(certification.summary || "");
      setIsPublic(certification.isPublic ?? true);
    } else if (prefill) {
      setName(prefill.name || "");
      setIssuer(prefill.issuer || "");
      setIssueDate(prefill.issueDate || new Date().toISOString().substring(0, 7));
      setExpirationDate("");
      setCredentialId("");
      setCredentialUrl("");
      setSkills(prefill.skills || []);
      setSummary(prefill.summary || "");
      setIsPublic(true);
    } else {
      setName("");
      setIssuer("");
      setIssueDate(new Date().toISOString().substring(0, 7));
      setExpirationDate("");
      setCredentialId("");
      setCredentialUrl("");
      setSkills([]);
      setSummary("");
      setIsPublic(true);
    }
    setSkillsInput("");
    setIsSaving(false);
    setSaveError(null);
  }, [certification, prefill, isOpen]);

  if (!isOpen) return null;

  const handleAddSkills = () => {
    const clean = skillsInput.trim().replace(/^,+|,+$/g, "");
    if (!clean) return;
    const parts = clean
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setSkills((prev) => Array.from(new Set([...prev, ...parts])));
    setSkillsInput("");
  };

  const handleRemoveSkill = (index: number) => {
    setSkills((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !issuer.trim() || !issueDate.trim() || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const basePayload = {
        ...(certification ? { id: certification.id, createdAt: certification.createdAt } : {}),
        userId: certification?.userId,
        name: name.trim(),
        issuer: issuer.trim(),
        issueDate: issueDate.trim(),
        expirationDate: expirationDate.trim() || undefined,
        credentialId: credentialId.trim() || undefined,
        credentialUrl: credentialUrl.trim() || undefined,
        skills,
        summary: summary.trim() || undefined,
        isPublic,
      };

      await onSave(
        basePayload as Omit<TechnicalCertification, "id" | "createdAt" | "updatedAt"> | TechnicalCertification,
        prefill?.sourceGoalId
      );
      onClose();
    } catch (err) {
      setSaveError(
        formatFirestoreUiError(err, "No se pudo guardar la certificación.")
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
        aria-labelledby="cert-modal-title"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 id="cert-modal-title" className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                {certification
                  ? "Editar Certificación Técnica"
                  : prefill?.sourceGoalId
                  ? "Convertir Objetivo en Certificación"
                  : "Nueva Certificación Técnica"}
              </h2>
              <p className="text-[13px] text-text-secondary">
                Credenciales oficiales y validaciones de arquitectura, cloud o dominio técnico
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
              Nombre oficial de la certificación *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: AWS Certified Solutions Architect - Professional"
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Organismo emisor *
            </label>
            <input
              type="text"
              required
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder="Ej: Amazon Web Services (AWS), CNCF / Linux Foundation"
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-text-muted font-mono">Emisores frecuentes:</span>
              {ISSUER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setIssuer(preset)}
                  className={`text-[12px] font-mono px-2 py-0.5 rounded-[4px] border whitespace-nowrap transition-colors cursor-pointer ${
                    issuer === preset
                      ? "bg-accent-subtle text-accent border-border-strong"
                      : "bg-elevated text-text-secondary border-border hover:text-text-primary"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-accent" />
                <span>Fecha de emisión (YYYY-MM o fecha) *</span>
              </label>
              <input
                type="text"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                placeholder="Ej: 2025-04"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-text-secondary" />
                <span>Expiración (opcional, vacío si no vence)</span>
              </label>
              <input
                type="text"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                placeholder="Ej: 2028-04"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                <span>ID de credencial (Opcional)</span>
              </label>
              <input
                type="text"
                value={credentialId}
                onChange={(e) => setCredentialId(e.target.value)}
                placeholder="Ej: AWS-PSA-94812"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-accent" />
                <span>URL de verificación (Credly / Portal)</span>
              </label>
              <input
                type="url"
                value={credentialUrl}
                onChange={(e) => setCredentialUrl(e.target.value)}
                placeholder="https://www.credly.com/badges/..."
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Habilidades y dominios validados
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSkills();
                  }
                }}
                placeholder="Ej: AWS, Distributed Systems, Cloud Security (separa con comas)"
                className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              <button
                type="button"
                onClick={handleAddSkills}
                className="px-3.5 py-2 bg-transparent hover:bg-accent-subtle text-text-primary rounded-[6px] font-semibold text-[13px] border border-border-strong whitespace-nowrap cursor-pointer"
              >
                Agregar
              </button>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className="inline-flex items-center gap-1.5 text-[12px] font-mono px-2.5 py-1 bg-panel border border-border text-text-primary rounded-[4px]"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(idx)}
                      className="text-text-secondary hover:text-accent cursor-pointer"
                      aria-label={`Quitar ${skill}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Resumen de competencias validadas (Opcional)
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Ej: Diseño de arquitecturas multi-región altamente disponibles, optimización de costos y gobierno IAM."
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong resize-none"
            />
          </div>

          <div className="p-3 bg-panel border border-border rounded-[9px] flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="font-semibold text-text-primary block">
                Visibilidad en Vitrina Pública
              </span>
              <p className="text-[12px] text-text-secondary">
                {isPublic
                  ? "Visible para reclutadores en tu Public Deck y enlaces compartidos."
                  : "Guardada solo en tu registro privado hasta que decidas publicarla."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPublic(!isPublic)}
              className={`px-3 py-1.5 rounded-[6px] border font-mono text-[12px] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                isPublic
                  ? "bg-accent-subtle border-border-strong text-accent"
                  : "bg-elevated border-border text-text-secondary"
              }`}
            >
              {isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isPublic ? "Pública" : "Privada"}</span>
            </button>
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
                  : certification
                  ? "Guardar Cambios"
                  : "Guardar Certificación"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
