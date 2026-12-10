import React, { useCallback, useEffect, useState } from "react";
import {
  Inbox,
  Trash2,
  Check,
  Copy,
  Building,
  Clock,
  Send,
  ExternalLink,
  GitPullRequest,
  GitBranch,
  Ticket,
  Sparkles,
  Zap,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { MyfeedinTicket, UserProfile, VisitorMessage } from "../types";
import { useI18n } from "../i18n";
import { MODALS_LOCALES } from "../i18n/modalsLocales";
import { formatFirestoreUiError } from "../utils/firestore/errors";
import { EcosystemIngestPanel } from "./inbox/EcosystemIngestPanel";
import { fetchMyfeedinTickets } from "../services/myfeedinService";

interface InboxViewProps {
  messages: VisitorMessage[];
  userProfile?: UserProfile | null;
  onMarkRead: (id: string) => Promise<void> | void;
  onDeleteMessage: (id: string) => Promise<void> | void;
  onIngestSuggestions?: (
    suggestions: VisitorMessage[]
  ) => Promise<{ addedCount: number; skippedCount: number }> | { addedCount: number; skippedCount: number };
  onConvertSuggestionToLog?: (msg: VisitorMessage) => void;
  onQuickSaveSuggestion?: (msg: VisitorMessage) => Promise<void> | void;
}

type InboxFilter = "all" | "ecosystem" | "visitors" | "unread";

export const InboxView: React.FC<InboxViewProps> = ({
  messages,
  userProfile,
  onMarkRead,
  onDeleteMessage,
  onIngestSuggestions,
  onConvertSuggestionToLog,
  onQuickSaveSuggestion,
}) => {
  const { t, language } = useI18n();
  const il = MODALS_LOCALES[language]?.inbox || MODALS_LOCALES.en.inbox;
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const [expandedStarIds, setExpandedStarIds] = useState<Record<string, boolean>>({});
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [myfeedinTickets, setMyfeedinTickets] = useState<MyfeedinTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  const publicSlug =
    userProfile && !userProfile.isDemoUser && typeof userProfile.username === "string"
      ? userProfile.username.trim().toLowerCase()
      : "";

  const loadMyfeedinTickets = useCallback(async () => {
    if (!publicSlug) {
      setMyfeedinTickets([]);
      setTicketsError(null);
      return;
    }
    setTicketsLoading(true);
    setTicketsError(null);
    try {
      const data = await fetchMyfeedinTickets(publicSlug);
      setMyfeedinTickets(data.tickets);
    } catch (err) {
      setTicketsError(err instanceof Error ? err.message : "No se pudieron cargar los recados.");
    } finally {
      setTicketsLoading(false);
    }
  }, [publicSlug]);

  useEffect(() => {
    void loadMyfeedinTickets();
  }, [loadMyfeedinTickets]);

  const runInboxAction = async (id: string, fn: () => Promise<void> | void, fallbackMsg: string) => {
    setBusyMessageId(id);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(formatFirestoreUiError(err, fallbackMsg));
    } finally {
      setBusyMessageId(null);
    }
  };

  const isEcosystemItem = (m: VisitorMessage) =>
    m.sourceType === "git_pr" || m.sourceType === "gitlab_mr" || m.sourceType === "jira_issue";

  const ecosystemCount = messages.filter(isEcosystemItem).length;
  const visitorCount = messages.length - ecosystemCount;
  const unreadCount = messages.filter((m) => !m.read).length;

  const filteredMessages = messages.filter((m) => {
    if (filter === "unread") return !m.read;
    if (filter === "ecosystem") return isEcosystemItem(m);
    if (filter === "visitors") return !isEcosystemItem(m);
    return true;
  });

  const handleCopyEmail = (email: string, id: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmailId(id);
    setTimeout(() => setCopiedEmailId(null), 2000);
  };

  const toggleStarPreview = (id: string) => {
    setExpandedStarIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderItemIcon = (msg: VisitorMessage) => {
    if (msg.sourceType === "git_pr") return <GitPullRequest className="w-4 h-4" />;
    if (msg.sourceType === "gitlab_mr") return <GitBranch className="w-4 h-4" />;
    if (msg.sourceType === "jira_issue") return <Ticket className="w-4 h-4" />;
    return <span>{msg.name.charAt(0).toUpperCase()}</span>;
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Inbox Header */}
      <div className="p-6 bg-panel border border-border rounded-[9px] shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <span className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em]">
            {t.inbox.title}
          </span>
          <h2 className="font-heading text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-text-primary mt-0.5">
            {t.inbox.title}
          </h2>
          <p className="text-[14px] leading-[1.5] text-text-secondary mt-1">{t.inbox.subtitle}</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center p-1 bg-canvas border border-border rounded-[9px] text-[13px] font-medium shrink-0 gap-0.5">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-[6px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === "all"
                ? "bg-accent-subtle text-accent font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {t.common.all} ({messages.length})
          </button>
          <button
            onClick={() => setFilter("ecosystem")}
            className={`px-3 py-1.5 rounded-[6px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === "ecosystem"
                ? "bg-accent-subtle text-accent font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Git / Jira ({ecosystemCount})
          </button>
          <button
            onClick={() => setFilter("visitors")}
            className={`px-3 py-1.5 rounded-[6px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === "visitors"
                ? "bg-accent-subtle text-accent font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Reclutadores ({visitorCount})
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`px-3 py-1.5 rounded-[6px] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
              filter === "unread"
                ? "bg-accent-subtle text-accent font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <span>Sin leer</span>
            {unreadCount > 0 && (
              <span className="px-[9px] py-[2px] bg-accent text-accent-text rounded-full text-[12px] font-mono font-medium tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Dev Ecosystem Ingestion Panel (Paso 4) */}
      {onIngestSuggestions && (
        <EcosystemIngestPanel
          defaultGitHubHandle={userProfile?.socialLinks?.github || userProfile?.github}
          onIngestSuggestions={onIngestSuggestions}
        />
      )}

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary text-[13px] flex items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-[12px] font-semibold text-text-secondary hover:text-text-primary shrink-0"
          >
            Ocultar
          </button>
        </div>
      )}

      {/* Recados / Mensajes recibidos (Myfeedin CustomAgent Pull API) */}
      {publicSlug && (
        <section className="rounded-[9px] border border-border bg-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[7px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-heading text-[16px] font-semibold text-text-primary flex items-center gap-2">
                  <span>Recados / Mensajes recibidos</span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-elevated border border-border text-text-secondary tabular-nums">
                    {myfeedinTickets.length}
                  </span>
                </h3>
                <p className="text-[12px] text-text-secondary">
                  Mensajes dejados por visitantes en tu asistente de vitrina (`/u/{publicSlug}`).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadMyfeedinTickets()}
              disabled={ticketsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-border bg-elevated hover:bg-accent-subtle text-[12px] font-medium text-text-primary transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ticketsLoading ? "animate-spin" : ""}`} />
              <span>Actualizar</span>
            </button>
          </div>

          {ticketsError && (
            <div className="p-3 rounded-[7px] bg-accent-subtle border border-border-strong text-[12px] text-text-primary flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-accent shrink-0" />
              <span>{ticketsError}</span>
            </div>
          )}

          {!ticketsError && ticketsLoading && myfeedinTickets.length === 0 && (
            <div className="py-6 text-center text-[13px] text-text-secondary flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              <span>Cargando recados recibidos...</span>
            </div>
          )}

          {!ticketsError && !ticketsLoading && myfeedinTickets.length === 0 && (
            <div className="py-5 text-center text-[13px] text-text-secondary border border-dashed border-border rounded-[7px] bg-elevated/50">
              Aún no tienes recados recibidos en tu asistente público.
            </div>
          )}

          {myfeedinTickets.length > 0 && (
            <div className="space-y-2.5">
              {myfeedinTickets.map((ticket) => {
                const senderLabel =
                  ticket.agentName?.trim() ||
                  (ticket.userEmail ? ticket.userEmail.split("@")[0] : "Visitante");
                const formattedDate = ticket.createdAt
                  ? new Date(ticket.createdAt).toLocaleString()
                  : "Fecha no disponible";

                return (
                  <article
                    key={ticket.id}
                    className="p-4 rounded-[8px] border border-border bg-elevated space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-text-primary truncate">
                          {senderLabel}
                        </p>
                        <p className="text-[12px] font-mono text-text-secondary truncate">
                          {ticket.userEmail || "Sin email"}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-text-muted flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3" />
                        <span>{formattedDate}</span>
                      </span>
                    </div>
                    {ticket.title && (
                      <p className="text-[13px] font-medium text-text-primary">{ticket.title}</p>
                    )}
                    {ticket.description && (
                      <p className="text-[13px] text-text-secondary whitespace-pre-wrap leading-relaxed">
                        {ticket.description}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Messages List */}
      {filteredMessages.length === 0 ? (
        <div className="text-center py-16 px-4 border border-dashed border-border-strong rounded-[9px] bg-panel">
          <div className="w-12 h-12 rounded-full bg-elevated border border-border text-text-secondary flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="font-heading text-[18px] font-semibold text-text-primary mb-1">
            {t.inbox.emptyTitle}
          </h3>
          <p className="text-[14px] text-text-secondary max-w-sm mx-auto">{t.inbox.emptyDesc}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMessages.map((msg) => {
            const isEco = isEcosystemItem(msg);
            const draft = msg.achievementDraft;
            const isStarExpanded = Boolean(expandedStarIds[msg.id]);

            return (
              <article
                key={msg.id}
                className={`p-5 rounded-[9px] border transition-all shadow-sm ${
                  msg.read
                    ? "bg-panel border-border text-text-secondary"
                    : "bg-elevated border-border-strong text-text-primary"
                }`}
              >
                {/* Top Row: Source / Sender & Date */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold font-mono shrink-0 border ${
                        msg.read
                          ? "bg-elevated border-border text-text-secondary"
                          : "bg-accent-subtle text-accent border-border-strong"
                      }`}
                    >
                      {renderItemIcon(msg)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary truncate">
                          {msg.name}
                        </h4>
                        {msg.convertedLogId && (
                          <span className="text-[12px] font-mono text-accent flex items-center gap-1 whitespace-nowrap shrink-0">
                            <Check className="w-3 h-3" />
                            <span>Convertido a Logro</span>
                          </span>
                        )}
                      </div>
                      {msg.organization && (
                        <p className="text-[12px] font-mono text-text-secondary flex items-center gap-1 truncate">
                          <Building className="w-3 h-3 text-text-muted shrink-0" />
                          <span className="truncate">{msg.organization}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-[12px] text-text-secondary font-mono tabular-nums shrink-0">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {msg.date}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="py-3 border-t border-b border-border space-y-2.5 mb-3">
                  <p className="text-[14px] text-text-primary leading-[1.5] whitespace-pre-wrap">
                    {msg.message}
                  </p>

                  {isEco && draft && (
                    <div className="pt-2 space-y-1.5 text-[13px]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-mono text-text-secondary">
                        <span className="text-text-primary font-medium">{draft.category}</span>
                        <span className="text-text-muted">·</span>
                        <span>{draft.project}</span>
                        {draft.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="text-text-secondary">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <p className="text-text-secondary">
                        <span className="font-semibold text-text-primary">Borrador XYZ:</span> {draft.impact}
                      </p>

                      {draft.starDraft && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => toggleStarPreview(msg.id)}
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:text-accent-hover transition-colors"
                          >
                            <span>{isStarExpanded ? "Ocultar formato STAR" : "Ver borrador STAR"}</span>
                            {isStarExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>

                          {isStarExpanded && (
                            <dl className="mt-2 pt-2 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] text-text-secondary">
                              <div>
                                <dt className="font-mono text-[12px] text-text-secondary uppercase tracking-[0.08em]">
                                  Situación
                                </dt>
                                <dd className="mt-0.5 text-text-primary">{draft.starDraft.situation}</dd>
                              </div>
                              <div>
                                <dt className="font-mono text-[12px] text-text-secondary uppercase tracking-[0.08em]">
                                  Tarea
                                </dt>
                                <dd className="mt-0.5 text-text-primary">{draft.starDraft.task}</dd>
                              </div>
                              <div>
                                <dt className="font-mono text-[12px] text-text-secondary uppercase tracking-[0.08em]">
                                  Acción
                                </dt>
                                <dd className="mt-0.5 text-text-primary">{draft.starDraft.action}</dd>
                              </div>
                              <div>
                                <dt className="font-mono text-[12px] text-text-secondary uppercase tracking-[0.08em]">
                                  Resultado
                                </dt>
                                <dd className="mt-0.5 text-text-primary font-medium">{draft.starDraft.result}</dd>
                              </div>
                            </dl>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  {isEco ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {onConvertSuggestionToLog && (
                        <button
                          type="button"
                          onClick={() => onConvertSuggestionToLog(msg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {msg.convertedLogId ? "Abrir copia en QuickLog" : "Convertir en Logro XYZ"}
                          </span>
                        </button>
                      )}
                      {onQuickSaveSuggestion && !msg.convertedLogId && (
                        <button
                          type="button"
                          disabled={busyMessageId === msg.id}
                          onClick={() =>
                            void runInboxAction(
                              msg.id,
                              () => onQuickSaveSuggestion(msg),
                              "No se pudo guardar la sugerencia."
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle text-text-primary font-semibold text-[13px] border border-border-strong transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {busyMessageId === msg.id ? (
                            <Loader2 className="w-3.5 h-3.5 text-accent animate-spin" />
                          ) : (
                            <Zap className="w-3.5 h-3.5 text-accent" />
                          )}
                          <span>{busyMessageId === msg.id ? "Guardando..." : "Guardar 1-clic"}</span>
                        </button>
                      )}
                      {msg.sourceUrl && (
                        <a
                          href={msg.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary px-2 py-1 whitespace-nowrap shrink-0 font-medium"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Ver fuente</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-text-secondary font-mono text-[12px]">{msg.email}</span>
                      <button
                        onClick={() => handleCopyEmail(msg.email, msg.id)}
                        className="p-1 hover:text-text-primary text-text-secondary transition-colors"
                        title={il.copyEmailTooltip}
                      >
                        {copiedEmailId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-accent" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href={`mailto:${msg.email}?subject=Re:%20Captain's%20Log%20Inquiry`}
                        className="inline-flex items-center gap-1 text-accent hover:text-accent-hover ml-2 font-semibold whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>{t.publicDeck.contactDirectly}</span>
                      </a>
                    </div>
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    {!msg.read && (
                      <button
                        type="button"
                        disabled={busyMessageId === msg.id}
                        onClick={() =>
                          void runInboxAction(
                            msg.id,
                            () => onMarkRead(msg.id),
                            "No se pudo marcar como leído."
                          )
                        }
                        className="px-2.5 py-1 text-[13px] font-semibold bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong rounded-[6px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {il.markAsRead}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyMessageId === msg.id}
                      onClick={() =>
                        void runInboxAction(
                          msg.id,
                          () => onDeleteMessage(msg.id),
                          "No se pudo eliminar el mensaje."
                        )
                      }
                      className="p-1.5 text-text-muted hover:text-accent transition-colors disabled:opacity-50"
                      title={isEco ? "Descartar sugerencia" : t.common.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
