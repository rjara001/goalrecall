import React, { useEffect, useState } from "react";
import { Archive, Loader2, Save, Trash2 } from "lucide-react";
import {
  JobOffer,
  OfferContractType,
  OfferModality,
} from "../../../types/offer";
import { OFFER_MODALITIES } from "./OfferStatusMeta";
import { canDeleteOffer } from "../services/offerSelection";

export interface OfferMetadataEditorProps {
  offer: JobOffer;
  onSaveMetadata: (updated: JobOffer) => Promise<void> | void;
  onArchiveOffer: (offer: JobOffer) => Promise<void> | void;
  onDeleteOffer: (offerId: string) => Promise<void> | void;
  isBusy: boolean;
  language: string;
}

const CONTRACT_TYPES: OfferContractType[] = [
  "B2B / Contractor",
  "Dependencia Directa",
  "Freelance",
  "Indefinido",
];

export const OfferMetadataEditor: React.FC<OfferMetadataEditorProps> = ({
  offer,
  onSaveMetadata,
  onArchiveOffer,
  onDeleteOffer,
  isBusy,
  language,
}) => {
  const isEn = language === "en";
  const [role, setRole] = useState(offer.role || "");
  const [company, setCompany] = useState(offer.company || "");
  const [url, setUrl] = useState(offer.url || "");
  const [location, setLocation] = useState(offer.location || "");
  const [publishedAt, setPublishedAt] = useState(offer.publishedAt || "");
  const [salaryRaw, setSalaryRaw] = useState(offer.salaryRaw || "");
  const [modality, setModality] = useState<"" | OfferModality>(offer.modality || "");
  const [contractType, setContractType] = useState<"" | OfferContractType>(
    offer.contractType || ""
  );
  const [description, setDescription] = useState(offer.description || "");
  const [notes, setNotes] = useState(offer.notes || "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setRole(offer.role || "");
    setCompany(offer.company || "");
    setUrl(offer.url || "");
    setLocation(offer.location || "");
    setPublishedAt(offer.publishedAt || "");
    setSalaryRaw(offer.salaryRaw || "");
    setModality(offer.modality || "");
    setContractType(offer.contractType || "");
    setDescription(offer.description || "");
    setNotes(offer.notes || "");
    setConfirmDelete(false);
  }, [offer.id]);

  const hasContent = Boolean(
    role.trim() ||
      company.trim() ||
      url.trim() ||
      description.trim() ||
      offer.rawInput?.trim()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent || isBusy) return;
    await onSaveMetadata({
      ...offer,
      role: role.trim() || undefined,
      company: company.trim() || undefined,
      url: url.trim() || undefined,
      location: location.trim() || undefined,
      publishedAt: publishedAt.trim() || undefined,
      salaryRaw: salaryRaw.trim() || undefined,
      modality: modality || undefined,
      contractType: contractType || undefined,
      description,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Role (optional)" : "Rol / Puesto (opcional)"}
          </label>
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={isEn ? "Unspecified" : "Sin especificar"}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Company (optional)" : "Empresa (opcional)"}
          </label>
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder={isEn ? "Unspecified" : "Sin especificar"}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Job URL (optional)" : "Enlace (opcional)"}
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Location (optional)" : "Ubicación (opcional)"}
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={isEn ? "Unspecified" : "Sin especificar"}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Modality (optional)" : "Modalidad (opcional)"}
          </label>
          <select
            value={modality}
            onChange={(e) => setModality(e.target.value as "" | OfferModality)}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border focus:border-border-strong focus:outline-none text-[14px] text-text-primary"
          >
            <option value="">{isEn ? "Unspecified" : "Sin especificar"}</option>
            {OFFER_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Contract type (optional)" : "Tipo de contrato (opcional)"}
          </label>
          <select
            value={contractType}
            onChange={(e) => setContractType(e.target.value as "" | OfferContractType)}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border focus:border-border-strong focus:outline-none text-[14px] text-text-primary"
          >
            <option value="">{isEn ? "Unspecified" : "Sin especificar"}</option>
            {CONTRACT_TYPES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Published date (optional)" : "Fecha de publicación (opcional)"}
          </label>
          <input
            type="text"
            value={publishedAt}
            onChange={(e) => setPublishedAt(e.target.value)}
            placeholder="YYYY-MM-DD"
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
        <div>
          <label className="block font-mono text-[12px] text-text-secondary mb-1">
            {isEn ? "Salary (optional)" : "Salario (opcional)"}
          </label>
          <input
            type="text"
            value={salaryRaw}
            onChange={(e) => setSalaryRaw(e.target.value)}
            placeholder={isEn ? "Unspecified" : "Sin especificar"}
            className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
          />
        </div>
      </div>

      <div>
        <label className="block font-mono text-[12px] text-text-secondary mb-1">
          {isEn ? "Job description text" : "Texto de la descripción"}
        </label>
        <textarea
          rows={6}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong leading-[1.5]"
        />
      </div>

      <div>
        <label className="block font-mono text-[12px] text-text-secondary mb-1">
          {isEn ? "Personal notes" : "Notas personales / seguimiento"}
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            isEn
              ? "Recruiter contact, compensation details, interview observations..."
              : "Contacto del recruiter, impresiones de la llamada, rango conversado..."
          }
          className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
        <div className="flex items-center gap-2">
          {offer.status !== "archived" && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onArchiveOffer(offer)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{isEn ? "Archive" : "Archivar"}</span>
            </button>
          )}
          {canDeleteOffer(offer) && (!confirmDelete ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isEn ? "Delete" : "Eliminar"}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onDeleteOffer(offer.id)}
                className="px-3 py-1.5 rounded-[6px] bg-accent-subtle text-accent border border-border-strong text-[13px] font-semibold"
              >
                {isEn ? "Confirm delete" : "Confirmar eliminación"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={!hasContent || isBusy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40"
        >
          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{isEn ? "Save details" : "Guardar cambios"}</span>
        </button>
      </div>
    </form>
  );
};
