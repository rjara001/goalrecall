import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Edit3,
  Plus,
  Search,
  X,
} from "lucide-react";
import { JobOffer } from "../../../types/offer";
import {
  CreateQaEntryInput,
  QaEntry,
  UpdateQaEntryInput,
} from "../../../types/qaBank";
import {
  findMatchingQa,
  normalizeQuestion,
} from "../../../services/qaBankService";
import { getOfferDisplayTitle } from "../services/offerParser";

export interface OfferQaTabPanelProps {
  offer: JobOffer;
  qaEntries: QaEntry[];
  onCreateQaEntry: (input: CreateQaEntryInput) => Promise<QaEntry>;
  onUpdateQaEntry: (
    entryId: string,
    patch: UpdateQaEntryInput
  ) => Promise<QaEntry>;
  onIncrementQaUsage: (entryId: string) => Promise<void>;
  onOpenGlobalBank?: () => void;
  language: string;
}

function parseTagsInput(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "absolute";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export const OfferQaTabPanel: React.FC<OfferQaTabPanelProps> = ({
  offer,
  qaEntries,
  onCreateQaEntry,
  onUpdateQaEntry,
  onIncrementQaUsage,
  onOpenGlobalBank,
  language,
}) => {
  const isEn = language === "en";
  const { primaryTitle, secondarySubtitle } = getOfferDisplayTitle(offer);
  const resolvedOfferTitle =
    offer.role && offer.company
      ? `${offer.role} · ${offer.company}`
      : offer.company || offer.role || primaryTitle || secondarySubtitle || "";

  const [questionDraft, setQuestionDraft] = useState("");
  const [answerDraft, setAnswerDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [linkOfferOrigin, setLinkOfferOrigin] = useState(true);

  const [adjustingEntryId, setAdjustingEntryId] = useState<string | null>(null);
  const [adjustedAnswer, setAdjustedAnswer] = useState("");
  const [adjustedTagsText, setAdjustedTagsText] = useState("");

  const [bankScope, setBankScope] = useState<"all" | "this_offer">("all");
  const [bankFilter, setBankFilter] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setAdjustingEntryId(null);
    setErrorMsg(null);
  }, [offer.id]);

  const matchResult = useMemo(
    () => findMatchingQa(questionDraft, qaEntries),
    [questionDraft, qaEntries]
  );

  const offerLinkedCount = useMemo(
    () => qaEntries.filter((e) => e.sourceOfferId === offer.id).length,
    [qaEntries, offer.id]
  );

  const browsableEntries = useMemo(() => {
    const q = bankFilter.trim().toLowerCase();
    const normQ = normalizeQuestion(bankFilter);

    return qaEntries.filter((entry) => {
      if (bankScope === "this_offer" && entry.sourceOfferId !== offer.id) {
        return false;
      }
      if (!q) return true;
      const hay = [
        entry.question,
        entry.answer,
        entry.sourceOfferTitle || "",
        ...(entry.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q) || (normQ ? entry.normalizedQuestion.includes(normQ) : false);
    });
  }, [qaEntries, bankScope, bankFilter, offer.id]);

  const handleCopyEntry = async (entry: QaEntry) => {
    const ok = await copyTextToClipboard(entry.answer);
    if (!ok) return;
    setCopiedId(entry.id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === entry.id ? null : curr));
    }, 1800);
    await onIncrementQaUsage(entry.id);
  };

  const handleSaveNewQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const question = questionDraft.trim();
    const answer = answerDraft.trim();
    if (!question || !answer) return;

    setIsBusy(true);
    setErrorMsg(null);
    try {
      const tags = parseTagsInput(tagsDraft);
      await onCreateQaEntry({
        question,
        answer,
        tags: tags.length > 0 ? tags : undefined,
        sourceOfferId: linkOfferOrigin ? offer.id : undefined,
        sourceOfferTitle:
          linkOfferOrigin && resolvedOfferTitle ? resolvedOfferTitle : undefined,
      });
      setAnswerDraft("");
      setTagsDraft("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not save Q&A entry."
            : "No se pudo guardar en el Banco Q&A."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const startAdjustingEntry = (entry: QaEntry) => {
    setAdjustingEntryId(entry.id);
    setAdjustedAnswer(entry.answer);
    setAdjustedTagsText((entry.tags || []).join(", "));
    setErrorMsg(null);
  };

  const handleUpdateGlobalEntry = async (entry: QaEntry) => {
    if (isBusy || !adjustedAnswer.trim()) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const tags = parseTagsInput(adjustedTagsText);
      await onUpdateQaEntry(entry.id, {
        answer: adjustedAnswer.trim(),
        tags,
      });
      setAdjustingEntryId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not update global Q&A entry."
            : "No se pudo actualizar la respuesta global."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveVariantFromExact = async (baseEntry: QaEntry) => {
    if (isBusy || !adjustedAnswer.trim()) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const tags = parseTagsInput(adjustedTagsText);
      const questionToSave = questionDraft.trim() || baseEntry.question;
      await onCreateQaEntry({
        question: questionToSave,
        answer: adjustedAnswer.trim(),
        tags: tags.length > 0 ? tags : baseEntry.tags,
        sourceOfferId: linkOfferOrigin ? offer.id : undefined,
        sourceOfferTitle:
          linkOfferOrigin && resolvedOfferTitle ? resolvedOfferTitle : undefined,
      });
      setAdjustingEntryId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not save variant."
            : "No se pudo guardar la variante."
      );
    } finally {
      setIsBusy(false);
    }
  };

  const exactAndVariants = matchResult.exactMatch
    ? [matchResult.exactMatch, ...matchResult.exactVariants]
    : [];

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-[13px] text-text-primary flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Ask / Check / Capture Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
              {isEn
                ? "Check or save a question for this opportunity"
                : "Consultar o guardar una pregunta de esta vacante"}
            </h2>
            <p className="text-[14px] text-text-secondary mt-1">
              {isEn
                ? "Paste a question from the application form or interview. Saved entries live globally across all offers."
                : "Pega o escribe la pregunta del formulario o entrevista. Se consulta al instante contra tu banco global."}
            </p>
          </div>
          {onOpenGlobalBank && (
            <button
              type="button"
              onClick={onOpenGlobalBank}
              className="inline-flex items-center gap-1.5 text-[13px] text-accent hover:text-accent-hover font-semibold whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {isEn ? "Open full Q&A Bank" : "Abrir Banco Q&A completo"}
              </span>
            </button>
          )}
        </div>

        <div className="relative">
          <textarea
            rows={2}
            value={questionDraft}
            onChange={(e) => {
              setQuestionDraft(e.target.value);
              setAdjustingEntryId(null);
              setErrorMsg(null);
            }}
            placeholder={
              isEn
                ? "Paste or type the question here (e.g. What is your expected salary or availability?)..."
                : "Pega o escribe aquí la pregunta (ej. ¿Cuál es tu disponibilidad? o ¿Cuál es tu tarifa esperada?)..."
            }
            className="w-full px-3.5 py-2.5 pr-9 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
          />
          {questionDraft && (
            <button
              type="button"
              onClick={() => {
                setQuestionDraft("");
                setAnswerDraft("");
                setAdjustingEntryId(null);
              }}
              className="absolute top-2.5 right-2.5 text-text-muted hover:text-text-primary p-0.5"
              aria-label={isEn ? "Clear question" : "Limpiar pregunta"}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Exact Match Results */}
        {exactAndVariants.length > 0 && (
          <div className="space-y-3">
            {exactAndVariants.map((entry, idx) => {
              const isCopied = copiedId === entry.id;
              const isAdjusting = adjustingEntryId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="p-4 rounded-[9px] bg-canvas border border-border shadow-sm space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <span className="inline-block font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-accent">
                        {idx === 0
                          ? isEn
                            ? "Exact match found in your Q&A Bank"
                            : "Ya tienes una respuesta guardada"
                          : isEn
                            ? `Saved variant #${idx + 1}`
                            : `Variante guardada #${idx + 1}`}
                      </span>
                      <p className="font-sans text-[14px] font-semibold text-text-primary leading-[1.5]">
                        {entry.question}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[12px] text-text-secondary">
                        {entry.tags &&
                          entry.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full px-[9px] py-[3px] bg-border text-text-primary font-mono text-[12px] leading-none"
                            >
                              {tag}
                            </span>
                          ))}
                        {entry.sourceOfferTitle && (
                          <span>
                            {isEn ? "Origin:" : "Origen:"}{" "}
                            {entry.sourceOfferTitle}
                          </span>
                        )}
                        {entry.sourceOfferTitle && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span className="tabular-nums">
                          {entry.usageCount}{" "}
                          {isEn
                            ? entry.usageCount === 1
                              ? "use"
                              : "uses"
                            : entry.usageCount === 1
                              ? "uso"
                              : "usos"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyEntry(entry)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isCopied
                            ? "bg-accent text-accent-text"
                            : "bg-accent hover:bg-accent-hover text-accent-text"
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{isEn ? "Copied" : "Copiada"}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>
                              {isEn ? "Copy answer" : "Copiar respuesta"}
                            </span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isAdjusting
                            ? setAdjustingEntryId(null)
                            : startAdjustingEntry(entry)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>
                          {isAdjusting
                            ? isEn
                              ? "Cancel"
                              : "Cancelar"
                            : isEn
                              ? "Adjust answer"
                              : "Ajustar respuesta"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {!isAdjusting ? (
                    <p className="text-[14px] text-text-primary leading-[1.5] whitespace-pre-wrap">
                      {entry.answer}
                    </p>
                  ) : (
                    <div className="pt-3 border-t border-border space-y-3">
                      <div>
                        <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary mb-1">
                          {isEn
                            ? "Edit answer or adapt as a variant"
                            : "Editar respuesta o crear variante"}
                        </label>
                        <textarea
                          rows={4}
                          value={adjustedAnswer}
                          onChange={(e) => setAdjustedAnswer(e.target.value)}
                          className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong leading-[1.5]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary mb-1">
                          {isEn
                            ? "Tags (optional, comma-separated)"
                            : "Etiquetas (opcional, separadas por coma)"}
                        </label>
                        <input
                          type="text"
                          value={adjustedTagsText}
                          onChange={(e) => setAdjustedTagsText(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 text-[13px] text-text-secondary cursor-pointer">
                          <input
                            type="checkbox"
                            checked={linkOfferOrigin}
                            onChange={(e) =>
                              setLinkOfferOrigin(e.target.checked)
                            }
                            className="rounded border-border-strong accent-[#E85D2A]"
                          />
                          <span>
                            {isEn
                              ? "Tag variant with this offer origin"
                              : "Guardar origen de esta vacante si creo variante"}
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy || !adjustedAnswer.trim()}
                            onClick={() => void handleUpdateGlobalEntry(entry)}
                            className="px-3.5 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            {isEn
                              ? "Update global answer"
                              : "Actualizar respuesta global"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || !adjustedAnswer.trim()}
                            onClick={() =>
                              void handleSaveVariantFromExact(entry)
                            }
                            className="px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            {isEn
                              ? "Save as new variant"
                              : "Guardar como nueva variante"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Similar Matches */}
        {matchResult.similarMatches.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
              {isEn
                ? `Similar questions in your bank (${matchResult.similarMatches.length})`
                : `Preguntas similares en tu banco (${matchResult.similarMatches.length})`}
            </h3>
            <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas overflow-hidden">
              {matchResult.similarMatches.map((sim) => {
                const isCopied = copiedId === sim.id;
                return (
                  <div key={sim.id} className="p-3.5 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <p className="font-sans text-[14px] font-semibold text-text-primary">
                          {sim.question}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[12px] text-text-secondary">
                          {sim.tags &&
                            sim.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full px-[9px] py-[3px] bg-border text-text-primary font-mono text-[12px] leading-none"
                              >
                                {tag}
                              </span>
                            ))}
                          {sim.sourceOfferTitle && (
                            <span>{sim.sourceOfferTitle}</span>
                          )}
                          {sim.sourceOfferTitle && (
                            <span aria-hidden="true">·</span>
                          )}
                          <span className="tabular-nums">
                            {sim.usageCount}{" "}
                            {isEn
                              ? sim.usageCount === 1
                                ? "use"
                                : "uses"
                              : sim.usageCount === 1
                                ? "uso"
                                : "usos"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyEntry(sim)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isCopied
                              ? "bg-accent text-accent-text"
                              : "bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{isEn ? "Copied" : "Copiada"}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{isEn ? "Copy" : "Copiar"}</span>
                            </>
                          )}
                        </button>
                        {!matchResult.exactMatch && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnswerDraft(sim.answer);
                              if (!tagsDraft && sim.tags?.length) {
                                setTagsDraft(sim.tags.join(", "));
                              }
                            }}
                            className="px-2.5 py-1 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                          >
                            {isEn ? "Use as base" : "Usar como base"}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[14px] text-text-secondary leading-[1.5] whitespace-pre-wrap">
                      {sim.answer}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* New Question Capture Form */}
        {questionDraft.trim().length > 0 && !matchResult.exactMatch && (
          <form
            onSubmit={handleSaveNewQuestion}
            className="p-4 rounded-[9px] bg-canvas border border-border shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                {isEn
                  ? "New question — save your answer to the global bank"
                  : "Pregunta nueva — guarda tu respuesta en el Banco Q&A"}
              </span>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-text-primary mb-1">
                {isEn ? "Your real answer *" : "Tu respuesta real *"}
              </label>
              <textarea
                rows={4}
                required
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder={
                  isEn
                    ? "Write your honest answer so you can reuse it in future applications..."
                    : "Escribe tu respuesta real para reutilizarla en futuras postulaciones..."
                }
                className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block font-mono text-[12px] text-text-secondary mb-1">
                  {isEn
                    ? "Tags (optional, comma-separated)"
                    : "Etiquetas (opcional, separadas por coma)"}
                </label>
                <input
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  placeholder={
                    isEn
                      ? "availability, rate, technical"
                      : "disponibilidad, tarifa, técnica"
                  }
                  className="w-full px-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                />
              </div>

              {resolvedOfferTitle && (
                <label className="inline-flex items-center gap-2 text-[13px] text-text-secondary pb-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={linkOfferOrigin}
                    onChange={(e) => setLinkOfferOrigin(e.target.checked)}
                    className="rounded border-border-strong accent-[#E85D2A]"
                  />
                  <span className="truncate">
                    {isEn
                      ? `Record origin: ${resolvedOfferTitle}`
                      : `Registrar origen: ${resolvedOfferTitle}`}
                  </span>
                </label>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isBusy || !answerDraft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {isEn ? "Save to global bank" : "Guardar en Banco Q&A"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Quick Global Bank Reference List Inside Offer */}
      <div className="pt-4 border-t border-border space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-[6px] bg-canvas border border-border w-fit">
            <button
              type="button"
              onClick={() => setBankScope("all")}
              className={`px-3 py-1 rounded-[4px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                bankScope === "all"
                  ? "bg-accent-subtle text-accent"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {isEn ? "Global bank" : "Todo el banco"} ({qaEntries.length})
            </button>
            <button
              type="button"
              onClick={() => setBankScope("this_offer")}
              className={`px-3 py-1 rounded-[4px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                bankScope === "this_offer"
                  ? "bg-accent-subtle text-accent"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {isEn ? "Saved from this offer" : "De esta oferta"} (
              {offerLinkedCount})
            </button>
          </div>

          {qaEntries.length > 0 && (
            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                placeholder={isEn ? "Filter saved Q&A..." : "Filtrar banco..."}
                className="w-full pl-8 pr-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          )}
        </div>

        {browsableEntries.length === 0 ? (
          <p className="text-[14px] text-text-secondary py-3">
            {bankScope === "this_offer"
              ? isEn
                ? "No Q&A entries were saved with this offer as origin yet. You can still search your entire global bank above."
                : "Aún no registraste preguntas con esta oferta como origen. Cambia a «Todo el banco» para consultar tus respuestas globales."
              : isEn
                ? "No saved Q&A entries yet. Type a question above to add your first reusable answer."
                : "Aún no tienes preguntas guardadas. Escribe una pregunta arriba para guardar tu primera respuesta reutilizable."}
          </p>
        ) : (
          <div className="divide-y divide-border border border-border rounded-[9px] bg-canvas overflow-hidden">
            {browsableEntries.map((entry) => {
              const isCopied = copiedId === entry.id;
              return (
                <div key={entry.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="font-sans text-[14px] font-semibold text-text-primary leading-[1.5]">
                        {entry.question}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[12px] text-text-secondary">
                        {entry.tags &&
                          entry.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full px-[9px] py-[3px] bg-border text-text-primary font-mono text-[12px] leading-none"
                            >
                              {tag}
                            </span>
                          ))}
                        {entry.sourceOfferTitle && (
                          <span>{entry.sourceOfferTitle}</span>
                        )}
                        {entry.sourceOfferTitle && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span className="tabular-nums">
                          {entry.usageCount}{" "}
                          {isEn
                            ? entry.usageCount === 1
                              ? "use"
                              : "uses"
                            : entry.usageCount === 1
                              ? "uso"
                              : "usos"}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyEntry(entry)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isCopied
                          ? "bg-accent text-accent-text"
                          : "bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle"
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{isEn ? "Copied" : "Copiada"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{isEn ? "Copy" : "Copiar"}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[14px] text-text-secondary leading-[1.5] whitespace-pre-wrap">
                    {entry.answer}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
