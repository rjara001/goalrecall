import React, { useState, useEffect } from "react";
import { 
  X, 
  Share2, 
  Copy, 
  Check, 
  ExternalLink, 
  ShieldCheck, 
  Sparkles, 
  Eye, 
  Lock, 
  Linkedin, 
  MessageSquare,
  Bot,
  Trash2,
  AlertTriangle,
  Loader2,
  Github
} from "lucide-react";
import { LogEntry, Product, TechnicalCertification, UserProfile } from "../types";
import { generatePublicDeckShareUrl } from "../utils/publicDeckShare";
import {
  checkUsernameAvailabilityFirestore,
  deletePublicShowcaseFirestore,
  getPublicShowcaseFirestore,
  saveUserProfileFirestore,
  syncPublicShowcaseFirestore,
} from "../utils/firestore/repository";
import { sanitizeUsernameHandle } from "../utils/firestore/sanitizer";
import {
  deactivateMyfeedinAgent,
  syncPublicPortfolioToMyfeedin,
} from "../services/myfeedinService";
import { formatFirestoreUiError } from "../utils/firestore/errors";
import { GitHubProfileExportPanel } from "./share/GitHubProfileExportPanel";

interface ShareDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications?: TechnicalCertification[];
  onShowcaseStatusChange?: (isActive: boolean) => void;
}

const EMPTY_CERTIFICATIONS: TechnicalCertification[] = [];

export const ShareDeckModal: React.FC<ShareDeckModalProps> = ({
  isOpen,
  onClose,
  user,
  logs,
  products,
  certifications = EMPTY_CERTIFICATIONS,
  onShowcaseStatusChange,
}) => {
  const [shareUrl, setShareUrl] = useState<string>("");
  const [cleanHandleUrl, setCleanHandleUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCleanLink, setCopiedCleanLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [isGenerating, setIsGenerating] = useState(true);

  // Showcase link existence state
  const [isLinkCreated, setIsLinkCreated] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(true);
  const [isHandleTakenByOther, setIsHandleTakenByOther] = useState<boolean>(false);
  const [handleSuggestions, setHandleSuggestions] = useState<string[]>([]);
  const [editableHandle, setEditableHandle] = useState<string>("");
  const [isCheckingEditable, setIsCheckingEditable] = useState<boolean>(false);
  const [editableHandleAvailable, setEditableHandleAvailable] = useState<boolean | null>(null);
  const [editableHandleReason, setEditableHandleReason] = useState<string | null>(null);
  const [isOperating, setIsOperating] = useState<boolean>(false);
  const [operateError, setOperateError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [activeShareTab, setActiveShareTab] = useState<"recruiter" | "github">("recruiter");

  const publicLogs = logs.filter((l) => l.isPublic);
  const privateLogsCount = logs.filter((l) => !l.isPublic).length;
  const publicProducts = products.filter((p) => p.isPublic !== false);
  const publicCertifications = certifications.filter((c) => c.isPublic !== false);

  const defaultUserHandle = sanitizeUsernameHandle(
    user.username || (user.email ? user.email.split("@")[0] : "")
  ) || "usuario";
  const activeHandle = sanitizeUsernameHandle(editableHandle) || defaultUserHandle;

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsGenerating(true);
    setIsCheckingStatus(true);
    setIsHandleTakenByOther(false);
    setHandleSuggestions([]);
    setEditableHandle(defaultUserHandle);
    setEditableHandleAvailable(null);
    setEditableHandleReason(null);
    setShowDeleteConfirm(false);
    setOperateError(null);

    const origin = typeof window !== "undefined" ? window.location.origin : "https://goalrecall.com";
    setCleanHandleUrl(`${origin}/u/${defaultUserHandle}`);

    generatePublicDeckShareUrl(user, logs, products, certifications)
      .then((url) => {
        if (isMounted) {
          setShareUrl(url);
          setIsGenerating(false);
        }
      })
      .catch((err) => {
        console.error("Error generating share url:", err);
        if (isMounted) {
          setShareUrl(`${origin}/u/${defaultUserHandle}`);
          setIsGenerating(false);
        }
      });

    getPublicShowcaseFirestore(defaultUserHandle)
      .then(async (showcase) => {
        if (!isMounted) return;
        const isOwnShowcase = Boolean(showcase && showcase.ownerId === user.id);
        const takenByOther = Boolean(showcase && showcase.ownerId !== user.id);
        setIsLinkCreated(isOwnShowcase);
        setIsHandleTakenByOther(takenByOther);

        if (takenByOther) {
          setEditableHandleAvailable(false);
          setEditableHandleReason(`El enlace /u/${defaultUserHandle} ya pertenece a otra cuenta.`);
          try {
            const avail = await checkUsernameAvailabilityFirestore(defaultUserHandle, user.id);
            if (isMounted && avail.suggestions) {
              setHandleSuggestions(avail.suggestions);
            }
          } catch {
            // Non-blocking suggestion lookup
          }
        }
        if (isMounted) {
          setIsCheckingStatus(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsLinkCreated(false);
          setIsHandleTakenByOther(false);
          setIsCheckingStatus(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, user, logs, products, certifications, defaultUserHandle]);

  useEffect(() => {
    if (!isOpen || isCheckingStatus || isLinkCreated) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://goalrecall.com";
    const clean = sanitizeUsernameHandle(editableHandle);
    setCleanHandleUrl(`${origin}/u/${clean || defaultUserHandle}`);

    if (!clean || clean.length < 3) {
      setEditableHandleAvailable(false);
      setEditableHandleReason("Mínimo 3 caracteres alfanuméricos.");
      setIsCheckingEditable(false);
      return;
    }

    let cancelled = false;
    setIsCheckingEditable(true);
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailabilityFirestore(clean, user.id);
        if (!cancelled) {
          setEditableHandleAvailable(res.available);
          setEditableHandleReason(res.available ? null : res.reason || "Esta URL no está disponible.");
          if (res.suggestions && res.suggestions.length > 0) {
            setHandleSuggestions(res.suggestions);
          }
        }
      } catch {
        if (!cancelled) {
          setEditableHandleAvailable(null);
          setEditableHandleReason(null);
        }
      } finally {
        if (!cancelled) {
          setIsCheckingEditable(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, isCheckingStatus, isLinkCreated, editableHandle, defaultUserHandle, user.id]);

  if (!isOpen) return null;

  const activePrimaryUrl = cleanHandleUrl || shareUrl;

  const handleCopyCleanLink = () => {
    if (!activePrimaryUrl) return;
    navigator.clipboard.writeText(activePrimaryUrl);
    setCopiedCleanLink(true);
    setTimeout(() => setCopiedCleanLink(false), 2500);
  };

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const recruiterMessage = `Hola, te comparto mi vitrina técnica interactiva en GoalRecall:
${activePrimaryUrl}

Aquí puedes revisar mis logros y productos con métricas verificadas, tecnologías y consultar a mi asistente First Mate AI sobre cualquier detalle de mi trayectoria.

Quedo a tu disposición para conversar sobre la oportunidad.
Saludos,
${user.name || "Usuario"}`;

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(recruiterMessage);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
  };

  const handleOpenPreview = () => {
    if (!shareUrl) return;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const handleCreateLink = async () => {
    setIsOperating(true);
    setOperateError(null);
    try {
      const targetHandle = activeHandle;
      const updatedUser: UserProfile = {
        ...user,
        username: targetHandle,
      };
      if (updatedUser.username !== user.username) {
        await saveUserProfileFirestore(updatedUser);
      }
      const published = await syncPublicShowcaseFirestore({
        username: targetHandle,
        userProfile: updatedUser,
        logs,
        products,
        certifications,
        createIfMissing: true,
      });

      if (published) {
        setIsLinkCreated(true);
        setIsHandleTakenByOther(false);
        if (onShowcaseStatusChange) onShowcaseStatusChange(true);
        syncPublicPortfolioToMyfeedin({
          slug: targetHandle,
          userProfile: updatedUser,
          logs,
          products,
          certifications,
        }).catch((err) => {
          console.warn("[Myfeedin] CustomAgent sync notice:", err);
        });
      }
    } catch (err) {
      console.error("Error creating showcase link:", err);
      setOperateError(
        formatFirestoreUiError(err, "No se pudo publicar tu vitrina pública.")
      );
    } finally {
      setIsOperating(false);
    }
  };

  const handleDeleteLink = async () => {
    setIsOperating(true);
    setOperateError(null);
    try {
      await deletePublicShowcaseFirestore(activeHandle);
      setIsLinkCreated(false);
      setShowDeleteConfirm(false);
      if (onShowcaseStatusChange) onShowcaseStatusChange(false);
      deactivateMyfeedinAgent(activeHandle).catch((err) => {
        console.warn("[Myfeedin] CustomAgent deactivate notice:", err);
      });
    } catch (err) {
      console.error("Error deleting showcase link:", err);
      setOperateError(
        formatFirestoreUiError(err, "No se pudo despublicar la vitrina.")
      );
    } finally {
      setIsOperating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-deck-title"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border flex items-center justify-between bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shadow-sm">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="share-deck-title" className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary flex items-center gap-2 flex-wrap">
                <span>Compartir Vitrina con Recruiter</span>
                <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-accent-subtle text-accent border border-border-strong">
                  Enlace Público Directo
                </span>
              </h2>
              <p className="text-[13px] text-text-secondary mt-0.5">
                Comparte tus logros verificados y portafolio sin exponer tu Bóveda Privada
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 sm:px-6 pt-3 pb-2.5 border-b border-border bg-canvas flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveShareTab("recruiter")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
              activeShareTab === "recruiter"
                ? "bg-accent-subtle text-accent border-border-strong"
                : "text-text-secondary border-transparent hover:text-text-primary hover:bg-accent-subtle"
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Enlace para Recruiter</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveShareTab("github")}
            className={`px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
              activeShareTab === "github"
                ? "bg-accent-subtle text-accent border-border-strong"
                : "text-text-secondary border-transparent hover:text-text-primary hover:bg-accent-subtle"
            }`}
          >
            <Github className="w-3.5 h-3.5" />
            <span>Exportar para GitHub Profile</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
          {activeShareTab === "github" ? (
            <GitHubProfileExportPanel
              user={user}
              logs={logs}
              products={products}
              certifications={certifications}
            />
          ) : (
            <>
          
          {/* 1. Clean Direct URL Box (/u/:username) */}
          <div className="space-y-3 p-4 rounded-[9px] bg-panel border border-border shadow-sm">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" />
                <span>Enlace Directo de Usuario (Recomendado)</span>
              </label>
              <span className={`text-[12px] font-mono px-[9px] py-[3px] rounded-full border ${
                isLinkCreated
                  ? "bg-accent-subtle text-accent border-border-strong font-medium"
                  : "bg-elevated text-text-secondary border-border"
              }`}>
                {isCheckingStatus ? "Verificando..." : isLinkCreated ? "Activo & Público" : "No Publicado"}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  readOnly
                  value={cleanHandleUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className={`w-full bg-elevated border rounded-[6px] px-3.5 py-2.5 text-[13px] font-mono focus:outline-none selection:bg-accent-subtle selection:text-text-primary truncate font-medium ${
                    isLinkCreated ? "border-border-strong text-text-primary" : "border-border text-text-secondary"
                  }`}
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isCheckingStatus ? (
                  <div className="px-4 py-2.5 bg-elevated border border-border text-text-secondary text-[13px] rounded-[6px] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Cargando</span>
                  </div>
                ) : !isLinkCreated ? (
                  /* Botón Crear Link si no existe */
                  <button
                    type="button"
                    disabled={isOperating || isCheckingEditable || editableHandleAvailable === false}
                    onClick={handleCreateLink}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isOperating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Publicando...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Crear Link</span>
                      </>
                    )}
                  </button>
                ) : (
                  /* Botón Copiar Link + Abrir + Eliminar si existe */
                  <>
                    <button
                      type="button"
                      onClick={handleCopyCleanLink}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-colors flex items-center justify-center gap-1.5"
                    >
                      {copiedCleanLink ? (
                        <>
                          <Check className="w-4 h-4 stroke-[2.5]" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copiar Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => window.open(cleanHandleUrl, "_blank", "noopener,noreferrer")}
                      title="Abrir vitrina pública en nueva pestaña"
                      className="p-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isOperating}
                      onClick={() => setShowDeleteConfirm(true)}
                      title="Eliminar / despublicar enlace de vitrina"
                      className="p-2.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-secondary hover:text-text-primary rounded-[6px] text-[13px] transition-colors flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Confirmation Box for Deletion */}
            {showDeleteConfirm && (
              <div className="p-3.5 bg-elevated border border-border-strong rounded-[9px] text-[13px] space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-text-primary font-semibold">
                  <AlertTriangle className="w-4 h-4 text-accent" />
                  <span>¿Despublicar vitrina pública?</span>
                </div>
                <p className="text-text-secondary text-[13px] leading-[1.5]">
                  El enlace <strong className="text-text-primary font-mono">{cleanHandleUrl}</strong> dejará de ser accesible para reclutadores. Tus logros en la Bóveda Privada seguirán intactos.
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isOperating}
                    onClick={handleDeleteLink}
                    className="px-3 py-1.5 bg-text-primary hover:bg-accent-hover text-text-inverse font-semibold text-[13px] rounded-[6px] transition-colors flex items-center gap-1.5"
                  >
                    {isOperating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    <span>Sí, Eliminar Link</span>
                  </button>
                </div>
              </div>
            )}

            {!isCheckingStatus && !isLinkCreated && (
              <div className="p-3.5 rounded-[9px] bg-elevated border border-border-strong space-y-2.5">
                {isHandleTakenByOther ? (
                  <div className="flex items-start gap-2 text-[13px] text-text-primary">
                    <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span>
                      El identificador <strong className="font-mono">/u/{defaultUserHandle}</strong> ya está en uso por otra cuenta. Elige otro enlace para tu vitrina:
                    </span>
                  </div>
                ) : (
                  <p className="text-[12px] font-medium text-text-secondary">
                    Personaliza tu identificador público antes de publicar:
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-mono text-text-secondary shrink-0">goalrecall.com/u/</span>
                  <input
                    type="text"
                    value={editableHandle}
                    onChange={(e) => setEditableHandle(sanitizeUsernameHandle(e.target.value))}
                    placeholder="tu-handle"
                    aria-label="Nuevo identificador público"
                    className="flex-1 bg-canvas border border-border-strong rounded-[6px] px-2.5 py-1.5 text-[13px] font-mono text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                {isCheckingEditable ? (
                  <p className="text-[12px] text-text-secondary flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Verificando disponibilidad...</span>
                  </p>
                ) : editableHandleAvailable === false && editableHandleReason ? (
                  <p className="text-[12px] text-text-secondary">{editableHandleReason}</p>
                ) : editableHandleAvailable === true ? (
                  <p className="text-[12px] text-accent font-medium">
                    Disponible: goalrecall.com/u/{activeHandle}
                  </p>
                ) : null}
                {handleSuggestions.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[12px] text-text-secondary">Sugerencias:</span>
                    {handleSuggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setEditableHandle(sug)}
                        className="px-2 py-0.5 text-[12px] font-mono rounded-full bg-canvas border border-border hover:border-accent text-text-primary transition-colors"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {operateError && (
              <div
                role="alert"
                className="p-3 rounded-[9px] bg-elevated border border-border-strong text-text-primary text-[13px] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{operateError}</span>
              </div>
            )}

            <p className="text-[13px] text-text-secondary">
              {isLinkCreated ? (
                <span>Quien abra este enlace verá únicamente tus logros y productos públicos en <strong className="text-text-primary font-mono">goalrecall/u/{activeHandle}</strong>.</span>
              ) : (
                <span>Tu enlace aún no está publicado. Haz clic en <strong className="text-text-primary">Crear Link</strong> para activar tu vitrina pública interactiva.</span>
              )}
            </p>
          </div>

          {/* 1.1 Snapshot URL Box (Compressed Payload Fallback) */}
          <div className="space-y-2">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center justify-between">
              <span>Enlace Snapshot Independiente (Offline/Backup)</span>
              {publicLogs.length > 0 ? (
                <span className="text-[12px] text-text-secondary font-mono">
                  {publicLogs.length} logro(s) público(s)
                </span>
              ) : (
                <span className="text-[12px] text-text-muted font-mono">
                  0 logros públicos
                </span>
              )}
            </label>

            <div className="flex flex-col sm:flex-row items-stretch gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  readOnly
                  value={isGenerating ? "Generando..." : shareUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[12px] font-mono text-text-secondary focus:outline-none truncate"
                />
              </div>

              <button
                type="button"
                disabled={isGenerating || !shareUrl}
                onClick={handleCopyLink}
                className="px-3 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors flex items-center justify-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? "Copiado" : "Copiar"}</span>
              </button>
            </div>
          </div>

          {/* 2. Message Template for LinkedIn / Email */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-accent" />
                <span>Mensaje Listo para Recruiter (LinkedIn o Email)</span>
              </label>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="text-[13px] font-semibold text-accent hover:text-accent-hover flex items-center gap-1"
              >
                {copiedMessage ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-accent" />
                    <span>¡Mensaje Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Texto Completo</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-3.5 bg-panel border border-border rounded-[9px] font-mono text-[12px] text-text-secondary leading-[1.5] space-y-2">
              <p className="text-text-muted">// Mensaje preformateado con enlace directo:</p>
              <div className="bg-elevated p-3 rounded-[6px] border border-border text-text-primary whitespace-pre-wrap select-all">
                {recruiterMessage}
              </div>
            </div>
          </div>

          {/* 3. Security & Privacy Audit */}
          <div className="p-4 rounded-[9px] bg-panel border border-border space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>Garantía de Privacidad en este Enlace</span>
              </span>
              <span className="text-[12px] font-mono text-accent bg-accent-subtle px-[9px] py-[3px] rounded-full border border-border-strong">
                100% Sin Fuga de Datos
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
              <div className="flex items-start gap-2 text-text-secondary">
                <Eye className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <strong className="text-text-primary block">
                    Vitrina Pública: {publicLogs.length} logros · {publicCertifications.length} cert(s)
                  </strong>
                  <span className="text-[12px] text-text-secondary">
                    Solo los logros, productos y certificaciones públicas se incluyen; tu Plan de Carrera permanece privado.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-text-secondary">
                <Lock className="w-4 h-4 text-text-secondary shrink-0 mt-0.5" />
                <div>
                  <strong className="text-text-primary block">Bóveda Privada: {privateLogsCount} protegidos</strong>
                  <span className="text-[12px] text-text-secondary">
                    Tus notas de trabajo, métricas internas y datos bajo NDA no se comparten.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-text-secondary">
                <Bot className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <strong className="text-text-primary block">First Mate AI Aislado</strong>
                  <span className="text-[12px] text-text-secondary">
                    El agente responde dudas del recruiter citando solo tus logros públicos.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-text-secondary">
                <Linkedin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <strong className="text-text-primary block">Contacto & Recados</strong>
                  <span className="text-[12px] text-text-secondary">
                    El recruiter puede contactarte directo o dejar notas en tu buzón privado.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Practical Instructions */}
          <div className="p-4 rounded-[9px] bg-panel border border-border text-[13px] space-y-2">
            <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-accent" />
              <span>¿Dónde y cómo usar este enlace?</span>
            </h4>
            <ul className="space-y-1.5 text-text-secondary text-[13px] list-disc list-inside leading-[1.5]">
              <li>
                <strong className="text-text-primary">En tu CV / Currículum:</strong> Colócalo en la cabecera como <em>"Vitrina Técnica Interactiva: [enlace]"</em>.
              </li>
              <li>
                <strong className="text-text-primary">En LinkedIn:</strong> Agrégalo en tu sección <em>"Destacados"</em> o en tu titular profesional.
              </li>
              <li>
                <strong className="text-text-primary">Respuestas a Reclutadores:</strong> Cuando un recruiter te escriba preguntando por tu experiencia o proyectos, envíale el mensaje preformateado.
              </li>
            </ul>
          </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-panel flex items-center justify-between">
          <span className="text-[12px] text-text-secondary font-mono">
            GoalRecall · Executive Showcase Share
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
