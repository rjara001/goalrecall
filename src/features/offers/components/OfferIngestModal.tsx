import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2, X } from "lucide-react";
import { JobOffer, OfferContractType, OfferModality } from "../../../types/offer";
import { evaluateOfferAlignment, VaultContext } from "../services/honestAlignmentEngine";
import { parseOfferInput } from "../services/offerParser";
import { OFFER_MODALITIES } from "./OfferStatusMeta";

export interface OfferIngestModalProps {
  isOpen: boolean;
  onClose: () => void;
  vault: VaultContext;
  onCreateOffer: (offer: Omit<JobOffer, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  language: string;
}

export const OfferIngestModal: React.FC<OfferIngestModalProps> = ({
  isOpen,
  onClose,
  vault,
  onCreateOffer,
  language,
}) => {
  const isEn = language === "en";
  const [rawText, setRawText] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [showOptionalFields, setShowOptionalFields] = useState(false);

  const [overrideCompany, setOverrideCompany] = useState("");
  const [overrideRole, setOverrideRole] = useState("");
  const [overrideLocation, setOverrideLocation] = useState("");
  const [overrideModality, setOverrideModality] = useState<"" | OfferModality>("");
  const [overrideContract, setOverrideContract] = useState<"" | OfferContractType>("");

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRawText("");
    setUrlInput("");
    setShowOptionalFields(false);
    setOverrideCompany("");
    setOverrideRole("");
    setOverrideLocation("");
    setOverrideModality("");
    setOverrideContract("");
    setErrorMsg(null);
  }, [isOpen]);

  const parsedDraft = useMemo(
    () => parseOfferInput({ rawText, url: urlInput }),
    [rawText, urlInput]
  );

  const hasAnySavableContent = Boolean(
    parsedDraft.hasAnyContent ||
      overrideCompany.trim() ||
      overrideRole.trim()
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnySavableContent || isSaving) return;

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const resolvedCompany = overrideCompany.trim() || parsedDraft.company;
      const resolvedRole = overrideRole.trim() || parsedDraft.role;
      const resolvedLocation = overrideLocation.trim() || parsedDraft.location;
      const resolvedModality = (overrideModality || parsedDraft.modality) as
        | OfferModality
        | undefined;
      const resolvedContract = (overrideContract || parsedDraft.contractType) as
        | OfferContractType
        | undefined;

      const { alignment, suggestedSelection } = evaluateOfferAlignment(
        parsedDraft.requirements,
        vault,
        { role: resolvedRole }
      );

      const newOffer: Omit<JobOffer, "id" | "createdAt" | "updatedAt"> = {
        schemaVersion: 2,
        sourceType: parsedDraft.sourceType,
        rawInput: parsedDraft.rawInput || undefined,
        description: parsedDraft.description,
        url: parsedDraft.url,
        company: resolvedCompany,
        role: resolvedRole,
        location: resolvedLocation,
        modality: resolvedModality,
        contractType: resolvedContract,
        salaryExpectation: parsedDraft.salaryExpectation,
        summary: parsedDraft.summary,
        status: "saved",
        requirements: parsedDraft.requirements,
        honestAlignment: alignment,
        tailoredSelection: suggestedSelection,
      };

      await onCreateOffer(newOffer);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not save offer."
            : "No se pudo guardar la oferta."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-elevated border border-border rounded-[12px] p-6 sm:p-7 max-w-2xl w-full space-y-5 shadow-lg max-h-[90vh] overflow-y-auto relative">
        <button
          type="button"
          disabled={isSaving}
          onClick={onClose}
          className="absolute top-5 right-5 text-text-secondary hover:text-text-primary p-1 disabled:opacity-40"
          aria-label={isEn ? "Close" : "Cerrar"}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1 pr-8">
          <h3 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
            {isEn ? "Add Job Opportunity" : "Ingresar oferta laboral"}
          </h3>
          <p className="text-[14px] text-text-secondary leading-[1.5]">
            {isEn
              ? "Paste the job description and/or URL. Detected fields auto-fill; anything unclear stays optional."
              : "Pega el texto de la oferta y/o el enlace. Extraemos lo que sea claro y lo demás queda opcional sin inventar datos."}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary text-[13px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-text-primary">
              {isEn ? "Job link (optional)" : "Enlace de la oferta (opcional)"}
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://boards.greenhouse.io/company/jobs/..."
              className="w-full px-3 py-2 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-text-primary">
              {isEn
                ? "Job description or notes (optional if link provided)"
                : "Texto de la oferta o notas (opcional si pegaste enlace)"}
            </label>
            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isEn
                  ? "Paste requirements, stack, responsibilities, or any context..."
                  : "Pega aquí requisitos, tecnologías, responsabilidades o cualquier referencia..."
              }
              className="w-full px-3 py-2.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
            />
          </div>

          {/* Live extraction preview */}
          {parsedDraft.hasAnyContent && (
            <div className="p-4 rounded-[9px] bg-panel border border-border shadow-sm space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                  {isEn ? "Detected automatically" : "Detección automática"}
                </span>
                <span className="text-text-secondary font-mono text-[12px] tabular-nums">
                  {parsedDraft.requirements.length}{" "}
                  {isEn ? "requirements" : "requisitos"}
                </span>
              </div>
              <div className="font-mono text-[12px] text-text-secondary flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  {isEn ? "Role:" : "Rol:"}{" "}
                  <strong className="text-text-primary font-medium">
                    {overrideRole.trim() || parsedDraft.role || (isEn ? "Not detected (optional)" : "Sin detectar (opcional)")}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? "Company:" : "Empresa:"}{" "}
                  <strong className="text-text-primary font-medium">
                    {overrideCompany.trim() || parsedDraft.company || (isEn ? "Not detected (optional)" : "Sin detectar (opcional)")}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? "Modality:" : "Modalidad:"}{" "}
                  <strong className="text-text-primary font-medium">
                    {overrideModality || parsedDraft.modality || (isEn ? "Optional" : "Opcional")}
                  </strong>
                </span>
              </div>
              {parsedDraft.requirements.length === 0 && (
                <p className="text-[13px] text-text-secondary">
                  {isEn
                    ? "No structured requirements were detected. You can still save cleanly and add requirements manually later."
                    : "No se detectaron requisitos claros en este texto. Puedes guardarla igual y añadirlos manualmente después si lo necesitas."}
                </p>
              )}
            </div>
          )}

          {/* Collapsible optional overrides */}
          <div>
            <button
              type="button"
              onClick={() => setShowOptionalFields((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary transition-colors"
            >
              {showOptionalFields ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>
                {isEn
                  ? "Optional metadata overrides (company, role, modality)"
                  : "Completar o corregir metadatos opcionales (empresa, rol, modalidad)"}
              </span>
            </button>

            {showOptionalFields && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border">
                <div>
                  <label className="block font-mono text-[12px] text-text-secondary mb-1">
                    {isEn ? "Role (optional)" : "Rol / Cargo (opcional)"}
                  </label>
                  <input
                    type="text"
                    value={overrideRole}
                    onChange={(e) => setOverrideRole(e.target.value)}
                    placeholder={parsedDraft.role || ""}
                    className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[12px] text-text-secondary mb-1">
                    {isEn ? "Company (optional)" : "Empresa (opcional)"}
                  </label>
                  <input
                    type="text"
                    value={overrideCompany}
                    onChange={(e) => setOverrideCompany(e.target.value)}
                    placeholder={parsedDraft.company || ""}
                    className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[12px] text-text-secondary mb-1">
                    {isEn ? "Location (optional)" : "Ubicación (opcional)"}
                  </label>
                  <input
                    type="text"
                    value={overrideLocation}
                    onChange={(e) => setOverrideLocation(e.target.value)}
                    placeholder={parsedDraft.location || ""}
                    className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[12px] text-text-secondary mb-1">
                    {isEn ? "Modality (optional)" : "Modalidad (opcional)"}
                  </label>
                  <select
                    value={overrideModality}
                    onChange={(e) => setOverrideModality(e.target.value as "" | OfferModality)}
                    className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border focus:border-border-strong focus:outline-none text-[14px] text-text-primary"
                  >
                    <option value="">
                      {parsedDraft.modality
                        ? `${isEn ? "Detected:" : "Detectado:"} ${parsedDraft.modality}`
                        : isEn
                          ? "Unspecified"
                          : "Sin especificar"}
                    </option>
                    {OFFER_MODALITIES.map((mod) => (
                      <option key={mod} value={mod}>
                        {mod}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors disabled:opacity-40"
            >
              {isEn ? "Cancel" : "Cancelar"}
            </button>
            <button
              type="submit"
              disabled={!hasAnySavableContent || isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isSaving
                  ? isEn
                    ? "Saving..."
                    : "Guardando..."
                  : isEn
                    ? "Save offer"
                    : "Guardar oferta"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
