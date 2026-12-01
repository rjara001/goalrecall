import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CreateQaEntryInput,
  QaEntry,
  UpdateQaEntryInput,
} from "../../../types/qaBank";
import {
  findMatchingQa,
  normalizeQuestion,
} from "../../../services/qaBankService";

export interface QaBankGlobalViewProps {
  entries: QaEntry[];
  onCreateEntry: (input: CreateQaEntryInput) => Promise<QaEntry>;
  onUpdateEntry: (
    entryId: string,
    patch: UpdateQaEntryInput
  ) => Promise<QaEntry>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onIncrementUsage: (entryId: string) => Promise<void>;
  language: string;
}

function parseTagsInput(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatShortDate(iso: string, isEn: boolean): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  try {
    return new Intl.DateTimeFormat(isEn ? "en-US" : "es-ES", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return iso.slice(0, 10);
  }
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

export const QaBankGlobalView: React.FC<QaBankGlobalViewProps> = ({
  entries,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onIncrementUsage,
  language,
}) => {
  const isEn = language === "en";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("all");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftTagsText, setDraftTagsText] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableTags = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      for (const tag of entry.tags || []) {
        const key = tag.toLowerCase();
        if (!map.has(key)) map.set(key, tag);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const rawQuery = searchQuery.trim().toLowerCase();
    const normQuery = normalizeQuestion(searchQuery);

    return entries.filter((entry) => {
      if (selectedTag !== "all") {
        const hasTag = (entry.tags || []).some(
          (t) => t.toLowerCase() === selectedTag.toLowerCase()
        );
        if (!hasTag) return false;
      }

      if (!rawQuery) return true;

      const haystack = [
        entry.question,
        entry.answer,
        entry.sourceOfferTitle || "",
        ...(entry.tags || []),
      ]
        .join(" ")
        .toLowerCase();

      if (haystack.includes(rawQuery)) return true;
      if (normQuery && entry.normalizedQuestion.includes(normQuery)) return true;
      return false;
    });
  }, [entries, searchQuery, selectedTag]);

  const liveMatchWhileDrafting = useMemo(() => {
    if (!isFormOpen || !draftQuestion.trim()) {
      return { exactMatch: null, exactVariants: [], similarMatches: [] };
    }
    const others = editingEntryId
      ? entries.filter((e) => e.id !== editingEntryId)
      : entries;
    return findMatchingQa(draftQuestion, others);
  }, [isFormOpen, draftQuestion, editingEntryId, entries]);

  const openNewForm = () => {
    setEditingEntryId(null);
    setDraftQuestion("");
    setDraftAnswer("");
    setDraftTagsText("");
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (entry: QaEntry) => {
    setEditingEntryId(entry.id);
    setDraftQuestion(entry.question);
    setDraftAnswer(entry.answer);
    setDraftTagsText((entry.tags || []).join(", "));
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingEntryId(null);
    setFormError(null);
  };

  const handleSaveNewOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const question = draftQuestion.trim();
    const answer = draftAnswer.trim();
    if (!question || !answer) {
      setFormError(
        isEn
          ? "Both question and answer are required."
          : "Tanto la pregunta como la respuesta son obligatorias."
      );
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const tags = parseTagsInput(draftTagsText);
      if (editingEntryId) {
        await onUpdateEntry(editingEntryId, {
          question,
          answer,
          tags,
        });
      } else {
        await onCreateEntry({
          question,
          answer,
          tags: tags.length > 0 ? tags : undefined,
        });
      }
      closeForm();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not save Q&A entry."
            : "No se pudo guardar la pregunta."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateExistingMatch = async (targetEntry: QaEntry) => {
    if (isSaving) return;
    const question = draftQuestion.trim();
    const answer = draftAnswer.trim();
    if (!question || !answer) {
      setFormError(
        isEn
          ? "Both question and answer are required."
          : "Tanto la pregunta como la respuesta son obligatorias."
      );
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      const tags = parseTagsInput(draftTagsText);
      await onUpdateEntry(targetEntry.id, {
        question,
        answer,
        tags: tags.length > 0 ? tags : targetEntry.tags || [],
      });
      closeForm();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not update existing Q&A entry."
            : "No se pudo actualizar la entrada existente."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async (entry: QaEntry) => {
    const ok = await copyTextToClipboard(entry.answer);
    if (!ok) return;
    setCopiedId(entry.id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === entry.id ? null : curr));
    }, 1800);
    await onIncrementUsage(entry.id);
  };

  const handleDelete = async (entryId: string) => {
    setConfirmDeleteId(null);
    await onDeleteEntry(entryId);
  };

  return (
    <div className="space-y-5">
      {/* Global Q&A Card Container */}
      <section className="border border-border rounded-[9px] bg-panel shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-heading text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-text-primary">
                {isEn
                  ? "Global Q&A Bank"
                  : "Banco Global de Preguntas y Respuestas"}
              </h1>
              <p className="text-[14px] text-text-secondary leading-[1.5]">
                {isEn
                  ? "Permanent answers in your own words. Saved independently of offers so you never write the same answer twice."
                  : "Tus respuestas reales guardadas de forma permanente e independiente de cada vacante para no repetir trabajo."}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[12px] text-text-secondary font-mono tabular-nums whitespace-nowrap">
                {entries.length}{" "}
                {isEn
                  ? entries.length === 1
                    ? "entry"
                    : "entries"
                  : entries.length === 1
                    ? "pregunta"
                    : "preguntas"}
              </span>
              <button
                type="button"
                onClick={isFormOpen ? closeForm : openNewForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {isFormOpen ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>{isEn ? "Close form" : "Cerrar"}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? "Add question" : "Nueva pregunta"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Search & Optional Tag Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? "Search by question, answer, tag, or offer..."
                    : "Buscar por pregunta, respuesta, etiqueta u oferta..."
                }
                className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>

            {availableTags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedTag("all")}
                  className={`px-3 py-1 rounded-full font-mono text-[12px] transition-colors whitespace-nowrap shrink-0 ${
                    selectedTag === "all"
                      ? "bg-accent-subtle text-accent font-medium"
                      : "bg-border text-text-primary hover:bg-accent-subtle"
                  }`}
                >
                  {isEn ? "All" : "Todas"}
                </button>
                {availableTags.map((tag) => {
                  const active = selectedTag.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className={`px-3 py-1 rounded-full font-mono text-[12px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-accent-subtle text-accent font-medium"
                          : "bg-border text-text-primary hover:bg-accent-subtle"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Inline Quick Create / Edit Form */}
        {isFormOpen && (
          <form
            onSubmit={handleSaveNewOrEdit}
            className="p-5 sm:p-6 border-b border-border bg-canvas space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
                {editingEntryId
                  ? isEn
                    ? "Edit Q&A entry"
                    : "Editar pregunta y respuesta"
                  : isEn
                    ? "Add to Q&A Bank"
                    : "Agregar al Banco Q&A"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                className="text-[13px] font-semibold text-text-secondary hover:text-text-primary"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-[13px] text-text-primary flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-[13px] font-semibold text-text-primary mb-1">
                  {isEn ? "Question *" : "Pregunta *"}
                </label>
                <input
                  type="text"
                  required
                  value={draftQuestion}
                  onChange={(e) => setDraftQuestion(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g. What is your notice period or availability?"
                      : "Ej. ¿Cuál es tu disponibilidad de inicio o tarifa esperada?"
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                />
              </div>

              {liveMatchWhileDrafting.exactMatch && !editingEntryId && (
                <div className="p-4 rounded-[9px] bg-panel border border-border space-y-2">
                  <p className="font-mono text-[12px] font-medium text-accent">
                    {isEn
                      ? "An identical normalized question already exists in your bank:"
                      : "Ya existe una pregunta equivalente en tu banco:"}
                  </p>
                  <p className="text-[14px] text-text-primary whitespace-pre-wrap leading-[1.5]">
                    {liveMatchWhileDrafting.exactMatch.answer}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSaving || !draftAnswer.trim()}
                      onClick={() =>
                        void handleUpdateExistingMatch(
                          liveMatchWhileDrafting.exactMatch!
                        )
                      }
                      className="px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      {isEn
                        ? "Update existing entry"
                        : "Actualizar entrada existente"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftAnswer(
                          liveMatchWhileDrafting.exactMatch!.answer
                        )
                      }
                      className="px-3 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      {isEn
                        ? "Load saved answer"
                        : "Cargar respuesta guardada"}
                    </button>
                  </div>
                </div>
              )}

              {!liveMatchWhileDrafting.exactMatch &&
                liveMatchWhileDrafting.similarMatches.length > 0 && (
                  <div className="p-3.5 rounded-[9px] bg-panel border border-border space-y-1.5">
                    <p className="font-mono text-[12px] font-medium text-text-secondary">
                      {isEn
                        ? "Similar questions already saved:"
                        : "Preguntas similares ya guardadas:"}
                    </p>
                    <ul className="space-y-1">
                      {liveMatchWhileDrafting.similarMatches
                        .slice(0, 3)
                        .map((sim) => (
                          <li
                            key={sim.id}
                            className="text-[14px] text-text-primary flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{sim.question}</span>
                            <button
                              type="button"
                              onClick={() => setDraftAnswer(sim.answer)}
                              className="text-[13px] font-semibold text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
                            >
                              {isEn ? "Use as base" : "Usar como base"}
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

              <div>
                <label className="block text-[13px] font-semibold text-text-primary mb-1">
                  {isEn ? "Your real answer *" : "Tu respuesta real *"}
                </label>
                <textarea
                  rows={4}
                  required
                  value={draftAnswer}
                  onChange={(e) => setDraftAnswer(e.target.value)}
                  placeholder={
                    isEn
                      ? "Write your honest, reusable answer..."
                      : "Escribe tu respuesta real y directa..."
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
                />
              </div>

              <div>
                <label className="block font-mono text-[12px] text-text-secondary mb-1">
                  {isEn
                    ? "Tags (optional, comma-separated)"
                    : "Etiquetas (opcional, separadas por coma)"}
                </label>
                <input
                  type="text"
                  value={draftTagsText}
                  onChange={(e) => setDraftTagsText(e.target.value)}
                  placeholder={
                    isEn
                      ? "availability, rate, technical, language"
                      : "disponibilidad, tarifa, técnica, idioma"
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-elevated border border-border text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={
                  isSaving || !draftQuestion.trim() || !draftAnswer.trim()
                }
                className="px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {editingEntryId
                  ? isEn
                    ? "Save changes"
                    : "Guardar cambios"
                  : liveMatchWhileDrafting.exactMatch
                    ? isEn
                      ? "Save as new variant"
                      : "Guardar como nueva variante"
                    : isEn
                      ? "Save to Q&A Bank"
                      : "Guardar en Banco Q&A"}
              </button>
            </div>
          </form>
        )}

        {/* Entries List / Empty States */}
        {entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <BookOpen className="w-7 h-7 text-accent mx-auto" />
            <h2 className="font-heading text-[22px] font-semibold tracking-[-0.01em] leading-[1.2] text-text-primary">
              {isEn
                ? "Your Q&A Bank is empty"
                : "Aún no tienes preguntas guardadas"}
            </h2>
            <p className="text-[14px] text-text-secondary max-w-md mx-auto leading-[1.5]">
              {isEn
                ? "Save recurring application or interview questions once with your real answers, and reuse them across every opportunity."
                : "Guarda aquí las preguntas frecuentes de entrevistas o formularios con tus respuestas reales para reutilizarlas en cualquier vacante."}
            </p>
            {!isFormOpen && (
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {isEn ? "Add first question" : "Agregar primera pregunta"}
                </span>
              </button>
            )}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-[14px] text-text-secondary">
              {isEn
                ? "No Q&A entries match your current filter."
                : "No hay preguntas que coincidan con tu búsqueda."}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedTag("all");
              }}
              className="text-[13px] text-accent hover:text-accent-hover font-semibold"
            >
              {isEn ? "Clear filters" : "Limpiar filtros"}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredEntries.map((entry) => {
              const isCopied = copiedId === entry.id;
              const updatedLabel = formatShortDate(entry.updatedAt, isEn);

              return (
                <article
                  key={entry.id}
                  className="p-5 sm:p-6 space-y-3 hover:bg-canvas/60 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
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
                            {isEn ? "From:" : "Origen:"}{" "}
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
                        {updatedLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{updatedLabel}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(entry)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isCopied
                            ? "bg-accent text-accent-text"
                            : "bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle"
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
                        onClick={() => openEditForm(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-transparent border border-border-strong text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                        aria-label={isEn ? "Edit" : "Editar"}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEn ? "Edit" : "Editar"}</span>
                      </button>

                      {confirmDeleteId !== entry.id ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                          aria-label={isEn ? "Delete" : "Eliminar"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDelete(entry.id)}
                            className="px-2.5 py-1.5 rounded-[6px] bg-accent-subtle text-accent border border-border-strong text-[13px] font-semibold whitespace-nowrap shrink-0"
                          >
                            {isEn ? "Confirm" : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary whitespace-nowrap shrink-0"
                          >
                            {isEn ? "Cancel" : "Cancelar"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-[14px] text-text-secondary leading-[1.5] whitespace-pre-wrap">
                    {entry.answer}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
