import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import {
  JobOffer,
  OfferAiUsage,
  OfferContractType,
  OfferHonestAlignment,
  OfferModality,
  OfferParserQuota,
  ParsedJobOffer,
  ParsedOfferSeniority,
} from "../../../types/offer";
import {
  buildOfferAiUsage,
  buildRequirementsFromParsedOffer,
  buildVaultMatchSummary,
  formatMonthlyQuotaExceededMessage,
  formatParsedSalaryLabel,
  isOfferQuotaExhausted,
  mapParsedSalaryToExpectation,
  mapWorkModeToOfferModality,
  OFFER_TEXT_MAX_CHARS,
  OfferAiParseError,
  parseJobOfferWithAi,
} from "../services/offerAiParser";
import { useOfferAiQuota } from "../hooks/useOfferAiQuota";
import { AiQuotaModal } from "./AiQuotaModal";
import { OfferQuotaBadge } from "./OfferQuotaBadge";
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

interface EditableTagGroupProps {
  label: string;
  tags: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}

const EditableTagGroup: React.FC<EditableTagGroupProps> = ({
  label,
  tags,
  onChange,
  placeholder,
}) => {
  const [draft, setDraft] = useState("");

  const handleAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    if (!tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      onChange([...tags, clean]);
    }
    setDraft("");
  };

  return (
    <div className="space-y-1.5">
      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-text-secondary">
        {label}
      </label>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-elevated border border-border text-[12px] text-text-primary"
          >
            <span>{tag}</span>
            <button
              type="button"
              onClick={() => onChange(tags.filter((t) => t !== tag))}
              className="text-text-muted hover:text-text-primary"
              aria-label={`Remove ${tag}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-2.5 py-1 rounded-[6px] bg-canvas border border-border text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!draft.trim()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-border-strong text-[12px] font-semibold text-text-primary hover:bg-accent-subtle disabled:opacity-40"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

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
  const [showStructuredFields, setShowStructuredFields] = useState(false);

  const {
    quota,
    isExhausted: quotaExhausted,
    isRefreshing: isRefreshingQuota,
    refreshQuota: handleRefreshQuota,
    updateQuota,
    isModalOpen: isQuotaModalOpen,
    modalContext: quotaModalContext,
    openQuotaModal,
    closeQuotaModal,
  } = useOfferAiQuota();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [hasAiResult, setHasAiResult] = useState(false);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [lastAiOffer, setLastAiOffer] = useState<ParsedJobOffer | null>(null);
  const [lastAiAlignment, setLastAiAlignment] =
    useState<OfferHonestAlignment | null>(null);
  const [lastAiUsage, setLastAiUsage] = useState<OfferAiUsage | null>(null);

  // Editable structured fields (auto-filled by AI or manually entered)
  const [publishedAt, setPublishedAt] = useState("");
  const [overrideCompany, setOverrideCompany] = useState("");
  const [overrideRole, setOverrideRole] = useState("");
  const [overrideLocation, setOverrideLocation] = useState("");
  const [overrideModality, setOverrideModality] = useState<"" | OfferModality>("");
  const [overrideContract, setOverrideContract] = useState<"" | OfferContractType>("");
  const [salaryRaw, setSalaryRaw] = useState("");
  const [seniority, setSeniority] = useState<ParsedOfferSeniority | "">("");
  const [stackCore, setStackCore] = useState<string[]>([]);
  const [stackNice, setStackNice] = useState<string[]>([]);
  const [stackAi, setStackAi] = useState<string[]>([]);
  const [benefitsText, setBenefitsText] = useState("");
  const [highlightsText, setHighlightsText] = useState("");
  const [redFlags, setRedFlags] = useState<string[]>([]);
  const [tailoredSummaryDraft, setTailoredSummaryDraft] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRawText("");
    setUrlInput("");
    setShowStructuredFields(false);
    setIsAnalyzing(false);
    setHasAiResult(false);
    setAiStatusNote(null);
    setLastAiOffer(null);
    setLastAiAlignment(null);
    setLastAiUsage(null);

    setPublishedAt("");
    setOverrideCompany("");
    setOverrideRole("");
    setOverrideLocation("");
    setOverrideModality("");
    setOverrideContract("");
    setSalaryRaw("");
    setSeniority("");
    setStackCore([]);
    setStackNice([]);
    setStackAi([]);
    setBenefitsText("");
    setHighlightsText("");
    setRedFlags([]);
    setTailoredSummaryDraft("");
    setErrorMsg(null);

    void handleRefreshQuota().then((q) => {
      if (isOfferQuotaExhausted(q)) {
        setShowStructuredFields(true);
      }
    });
  }, [isOpen, handleRefreshQuota]);

  const parsedDraft = useMemo(
    () => parseOfferInput({ rawText, url: urlInput }),
    [rawText, urlInput]
  );

  const hasAnySavableContent = Boolean(
    parsedDraft.hasAnyContent ||
      overrideCompany.trim() ||
      overrideRole.trim() ||
      stackCore.length > 0
  );

  if (!isOpen) return null;

  const isOverLimitChars = rawText.length > OFFER_TEXT_MAX_CHARS;
  const canAnalyze =
    !isAnalyzing &&
    !isSaving &&
    rawText.trim().length > 0;

  const handleAnalyzeWithAi = async () => {
    if (!canAnalyze) return;
    if (quotaExhausted) {
      setShowStructuredFields(true);
      openQuotaModal("parse");
      return;
    }
    setIsAnalyzing(true);
    setErrorMsg(null);
    setAiStatusNote(null);

    try {
      const vaultSummary = buildVaultMatchSummary(vault, { offerText: rawText });
      const result = await parseJobOfferWithAi({
        rawText,
        capturedAt: new Date().toISOString().slice(0, 10),
        vaultSummary,
      });

      const {
        offer,
        alignment: aiAlignment,
        tailoredSummary: aiTailoredSummary,
        quota: nextQuota,
        cached,
        usage,
      } = result;

      updateQuota(nextQuota);
      setLastAiOffer(offer);
      setLastAiAlignment(aiAlignment || null);
      setTailoredSummaryDraft(aiTailoredSummary || "");
      if (usage) {
        setLastAiUsage((prev) =>
          buildOfferAiUsage(prev ?? undefined, usage, "parse_and_match")
        );
      }
      setHasAiResult(true);
      setShowStructuredFields(true);

      setPublishedAt(offer.publishedAt || "");
      setOverrideRole(offer.role || "");
      setOverrideCompany(offer.company || "");
      setOverrideLocation(offer.locations.join(", "));
      setOverrideModality(mapWorkModeToOfferModality(offer.workMode));
      setSalaryRaw(formatParsedSalaryLabel(offer.salary));
      setSeniority(offer.seniority || "unknown");
      setStackCore(offer.stack.core);
      setStackNice(offer.stack.niceToHave);
      setStackAi(offer.stack.aiTools);
      setBenefitsText(offer.benefits.join("\n"));
      setHighlightsText(offer.highlights.join("\n"));
      setRedFlags(offer.redFlags);

      setAiStatusNote(
        cached
          ? isEn
            ? "Fields & tailored summary loaded from cache (0 quota used). Review before saving."
            : "Campos y resumen adaptado cargados desde caché (0 cuota consumida). Revisa antes de guardar."
          : isEn
            ? "Fields & tailored summary auto-filled. Review and edit anything before saving."
            : "Campos y resumen adaptado autorrellenados. Revisa y edita lo que necesites antes de guardar."
      );
    } catch (err) {
      if (err instanceof OfferAiParseError && err.quota) {
        updateQuota(err.quota);
      }
      if (err instanceof OfferAiParseError && err.code === "MONTHLY_QUOTA_EXCEEDED") {
        setShowStructuredFields(true);
        openQuotaModal("parse");
        setErrorMsg(
          formatMonthlyQuotaExceededMessage({
            quota: err.quota ?? quota,
            fallbackMessage: err.message,
            language,
            context: "parse",
          })
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : isEn
              ? "Could not analyze offer. You can still fill fields manually."
              : "No se pudo analizar la oferta. Puedes completar los campos manualmente."
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const splitLines = (value: string): string[] =>
    value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnySavableContent || isSaving) return;

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const resolvedCompany = overrideCompany.trim() || parsedDraft.company;
      const resolvedRole =
        overrideRole.trim() ||
        parsedDraft.role ||
        (stackCore.length > 0 || stackNice.length > 0 || stackAi.length > 0
          ? isEn
            ? "Unspecified role"
            : "Rol sin especificar"
          : undefined);
      const resolvedLocation = overrideLocation.trim() || parsedDraft.location;
      const resolvedModality = (overrideModality || parsedDraft.modality) as
        | OfferModality
        | undefined;
      const resolvedContract = (overrideContract || parsedDraft.contractType) as
        | OfferContractType
        | undefined;

      const hasEditedStack =
        stackCore.length > 0 || stackNice.length > 0 || stackAi.length > 0;

      const resolvedRequirements = hasEditedStack
        ? buildRequirementsFromParsedOffer({
            publishedAt: publishedAt.trim() || null,
            company: resolvedCompany || null,
            role: resolvedRole || "Rol sin especificar",
            seniority: (seniority || "unknown") as ParsedOfferSeniority,
            workMode: "unknown",
            locations: resolvedLocation ? [resolvedLocation] : [],
            salary: lastAiOffer?.salary || {
              min: null,
              max: null,
              currency: null,
              period: null,
              raw: salaryRaw.trim() || null,
            },
            stack: {
              core: stackCore,
              niceToHave: stackNice,
              aiTools: stackAi,
            },
            benefits: splitLines(benefitsText),
            highlights: splitLines(highlightsText),
            redFlags,
          })
        : parsedDraft.requirements;

      const { alignment: deterministicAlignment, suggestedSelection } =
        evaluateOfferAlignment(resolvedRequirements, vault, { role: resolvedRole });
      const alignment = lastAiAlignment || deterministicAlignment;

      const salaryExpectation = lastAiOffer
        ? mapParsedSalaryToExpectation(lastAiOffer.salary)
        : parsedDraft.salaryExpectation;

      const benefitsList = splitLines(benefitsText);
      const highlightsList = splitLines(highlightsText);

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
        salaryExpectation,
        salaryRaw: salaryRaw.trim() || undefined,
        publishedAt: publishedAt.trim() || undefined,
        seniority: seniority || undefined,
        stack: hasEditedStack
          ? { core: stackCore, niceToHave: stackNice, aiTools: stackAi }
          : undefined,
        benefits: benefitsList.length > 0 ? benefitsList : undefined,
        highlights: highlightsList.length > 0 ? highlightsList : undefined,
        redFlags: redFlags.length > 0 ? redFlags : undefined,
        summary:
          highlightsList.length > 0
            ? highlightsList.join(" · ")
            : parsedDraft.summary,
        status: "saved",
        requirements: resolvedRequirements,
        honestAlignment: alignment,
        tailoredSummary: tailoredSummaryDraft.trim() || undefined,
        tailoredSelection: suggestedSelection,
        aiUsage: lastAiUsage || undefined,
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
      className="fixed inset-0 z-[60] isolate flex items-center justify-center p-3 sm:p-4 bg-[#2B1810]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-elevated border border-border rounded-[12px] max-w-2xl w-full shadow-lg max-h-[90vh] overflow-hidden flex flex-col">
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-4 border-b border-border bg-panel">
          <div className="space-y-1">
            <h3 className="font-heading text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
              {isEn ? "Add Job Opportunity" : "Ingresar oferta laboral"}
            </h3>
            <p className="text-[13px] sm:text-[14px] text-text-secondary leading-[1.45]">
              {isEn
                ? "Paste the job text to analyze it automatically or fill in the fields manually."
                : "Pega el texto de la oferta para analizarla automáticamente o completa los campos manualmente."}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving || isAnalyzing}
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary p-1 -mr-1 disabled:opacity-40 shrink-0"
            aria-label={isEn ? "Close" : "Cerrar"}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 space-y-4">
          {/* Top AI Offer Extraction Block */}
          <div className="p-4 rounded-[9px] bg-panel border border-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-text-primary">
                {isEn
                  ? "Paste job posting text"
                  : "Texto de la oferta"}
              </span>
              <OfferQuotaBadge
                quota={quota}
                language={language}
                onOpenDetails={() => openQuotaModal("parse")}
                onRefresh={() => void handleRefreshQuota()}
                isRefreshing={isRefreshingQuota}
              />
            </div>

            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isEn
                  ? "Paste the full job posting (title, responsibilities, stack, salary, benefits)..."
                  : "Pega aquí el texto completo de la oferta (rol, requisitos, stack, salario, beneficios)..."
              }
              className="w-full px-3 py-2.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] text-text-secondary font-mono tabular-nums">
                <span>
                  {rawText.length.toLocaleString()} / {OFFER_TEXT_MAX_CHARS.toLocaleString()}{" "}
                  {isEn ? "chars" : "caracteres"}
                </span>
                {isOverLimitChars && (
                  <span className="ml-2 text-accent font-sans">
                    {isEn
                      ? "· Text exceeds 10,000 chars and will be trimmed keeping start & end."
                      : "· Supera 10.000 caracteres; se recortará preservando inicio y final."}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleAnalyzeWithAi()}
                disabled={!canAnalyze}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {isAnalyzing
                    ? isEn
                      ? "Parsing & matching..."
                      : "Analizando y haciendo match..."
                    : isEn
                      ? "Parse & match with AI"
                      : "Analizar y hacer match con IA"}
                </span>
              </button>
            </div>

            {quotaExhausted && (
              <p className="text-[12px] text-text-secondary">
                {formatMonthlyQuotaExceededMessage({
                  quota,
                  language,
                  context: "parse",
                })}
              </p>
            )}

            {aiStatusNote && (
              <p className="text-[12px] text-accent font-medium">{aiStatusNote}</p>
            )}
          </div>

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

          {/* Collapsible / Auto-expanded Structured Editable Fields */}
          <div>
            <button
              type="button"
              onClick={() => setShowStructuredFields((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary transition-colors"
            >
              {showStructuredFields ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>
                {hasAiResult
                  ? isEn
                    ? "Extracted offer fields (editable)"
                    : "Campos estructurados de la oferta (editables)"
                  : isEn
                    ? "Manual offer fields (role, company, modality, stack)"
                    : "Completar campos manualmente (rol, empresa, modalidad, stack)"}
              </span>
            </button>

            {showStructuredFields && (
              <div className="mt-3 space-y-4 pt-3 border-t border-border">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Role" : "Rol / Cargo"}
                    </label>
                    <input
                      type="text"
                      value={overrideRole}
                      onChange={(e) => setOverrideRole(e.target.value)}
                      placeholder={parsedDraft.role || (isEn ? "e.g. Senior Frontend Engineer" : "Ej. Senior Frontend Engineer")}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Company" : "Empresa"}
                    </label>
                    <input
                      type="text"
                      value={overrideCompany}
                      onChange={(e) => setOverrideCompany(e.target.value)}
                      placeholder={parsedDraft.company || (isEn ? "Optional" : "Opcional")}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Published date" : "Fecha de publicación"}
                    </label>
                    <input
                      type="text"
                      value={publishedAt}
                      onChange={(e) => setPublishedAt(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Modality" : "Modalidad"}
                    </label>
                    <select
                      value={overrideModality}
                      onChange={(e) =>
                        setOverrideModality(e.target.value as "" | OfferModality)
                      }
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
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Location" : "Ubicación"}
                    </label>
                    <input
                      type="text"
                      value={overrideLocation}
                      onChange={(e) => setOverrideLocation(e.target.value)}
                      placeholder={parsedDraft.location || (isEn ? "e.g. Madrid, Remote LATAM" : "Ej. Madrid, Remoto LATAM")}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Salary" : "Salario"}
                    </label>
                    <input
                      type="text"
                      value={salaryRaw}
                      onChange={(e) => setSalaryRaw(e.target.value)}
                      placeholder={isEn ? "e.g. USD 60k - 80k / year" : "Ej. USD 60k - 80k / año"}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                </div>

                {/* Tailored Profile Summary Draft */}
                <div className="space-y-1.5 p-3 rounded-[8px] bg-panel border border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block font-mono text-[12px] text-text-secondary">
                      {isEn
                        ? "Tailored profile summary draft (optional)"
                        : "Borrador de resumen de perfil adaptado a la oferta (opcional)"}
                    </label>
                    <span className="font-mono text-[11px] tabular-nums text-text-muted">
                      {tailoredSummaryDraft.length} / 800 rec.
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={tailoredSummaryDraft}
                    onChange={(e) => setTailoredSummaryDraft(e.target.value)}
                    placeholder={
                      isEn
                        ? "2–4 concise ATS sentences connecting your real vault evidence to this role (does not modify your base profile)..."
                        : "2–4 oraciones concisas orientadas a ATS conectando tu historial real con la vacante (no altera tu perfil base)..."
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-canvas border border-border text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.45]"
                  />
                </div>

                {/* Editable Stack Tags */}
                <div className="grid grid-cols-1 gap-3 p-3 rounded-[8px] bg-panel border border-border">
                  <EditableTagGroup
                    label={isEn ? "Core Stack" : "Stack principal"}
                    tags={stackCore}
                    onChange={setStackCore}
                    placeholder={isEn ? "Add technology + Enter" : "Añadir tecnología + Enter"}
                  />
                  <EditableTagGroup
                    label={isEn ? "Nice to have" : "Deseables (Nice to have)"}
                    tags={stackNice}
                    onChange={setStackNice}
                    placeholder={isEn ? "Add optional skill + Enter" : "Añadir skill deseable + Enter"}
                  />
                  <EditableTagGroup
                    label={isEn ? "AI Tools" : "Herramientas IA"}
                    tags={stackAi}
                    onChange={setStackAi}
                    placeholder={isEn ? "Add AI tool + Enter" : "Añadir herramienta IA + Enter"}
                  />
                </div>

                {/* Benefits & Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Benefits (one per line)" : "Beneficios (uno por línea)"}
                    </label>
                    <textarea
                      rows={3}
                      value={benefitsText}
                      onChange={(e) => setBenefitsText(e.target.value)}
                      placeholder={isEn ? "Health insurance\nRemote stipend" : "Seguro médico\nBono equipamiento"}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[13px] text-text-primary focus:outline-none focus:border-border-strong leading-[1.4]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[12px] text-text-secondary mb-1">
                      {isEn ? "Key highlights (one per line)" : "Puntos clave / Highlights (uno por línea)"}
                    </label>
                    <textarea
                      rows={3}
                      value={highlightsText}
                      onChange={(e) => setHighlightsText(e.target.value)}
                      placeholder={isEn ? "Greenfield product\nDirect contract" : "Producto desde cero\nContrato directo"}
                      className="w-full px-3 py-1.5 rounded-[6px] bg-canvas border border-border text-[13px] text-text-primary focus:outline-none focus:border-border-strong leading-[1.4]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-panel space-y-3">
            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary text-[13px] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isSaving || isAnalyzing}
                onClick={onClose}
                className="px-4 py-2 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors disabled:opacity-40"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
              <button
                type="submit"
                disabled={!hasAnySavableContent || isSaving || isAnalyzing}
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
          </div>
        </form>
      </div>

      <AiQuotaModal
        isOpen={isQuotaModalOpen}
        onClose={closeQuotaModal}
        quota={quota}
        context={quotaModalContext}
        userPlan={vault.user?.plan}
        userEmail={vault.user?.email}
        language={language}
        onRefresh={() => void handleRefreshQuota()}
        isRefreshing={isRefreshingQuota}
      />
    </div>
  );
};
