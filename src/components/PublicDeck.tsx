import React, { useState, useMemo } from "react";
import { 
  Building, 
  Calendar, 
  Tag, 
  Zap, 
  Eye, 
  Mail, 
  Send, 
  Github, 
  Linkedin, 
  MapPin, 
  CheckCircle2, 
  Bot, 
  Filter, 
  MessageSquare,
  ShieldCheck,
  Compass,
  Target,
  HelpCircle,
  Layers,
  FileText,
  Globe,
  Code2,
  Rocket,
  BookOpen,
  Twitter,
  Plus,
  Minus,
  Palette,
  Share2,
  Award,
  ExternalLink,
  Pencil,
  Trash2,
  EyeOff,
  AlertCircle,
  Loader2
} from "lucide-react";
import { LogCategory, LogEntry, UserProfile, VisitorMessage, Product, TechnicalCertification } from "../types";
import { FirstMateChat } from "./FirstMateChat";
import { ProductCard } from "./ProductCard";
import { ShareDeckModal } from "./ShareDeckModal";
import { getCertificationValidityStatus } from "../utils/storage/certificationsStorage";
import { formatFirestoreUiError } from "../utils/firestore/errors";
import { useI18n } from "../i18n";

interface PublicDeckProps {
  logs: LogEntry[];
  products?: Product[];
  certifications?: TechnicalCertification[];
  userProfile: UserProfile;
  onSendVisitorMessage: (msg: Omit<VisitorMessage, "id" | "date" | "read" | "replied">) => Promise<void> | void;
  onBackToLanding?: () => void;
  onOpenAuth?: () => void;
  isVisitorPreview?: boolean;
  isOwner?: boolean;
  onOpenNewProduct?: () => void;
  onEditProduct?: (product: Product) => void;
  onDeleteProduct?: (id: string) => Promise<void> | void;
  onToggleProductPublic?: (id: string) => Promise<void> | void;
  onOpenNewCertification?: () => void;
  onEditCertification?: (cert: TechnicalCertification) => void;
  onDeleteCertification?: (id: string) => Promise<void> | void;
  onToggleCertificationPublic?: (id: string) => Promise<void> | void;
}

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_CERTIFICATIONS: TechnicalCertification[] = [];

export const PublicDeck: React.FC<PublicDeckProps> = ({
  logs,
  products = EMPTY_PRODUCTS,
  certifications = EMPTY_CERTIFICATIONS,
  userProfile,
  onSendVisitorMessage,
  onBackToLanding,
  onOpenAuth,
  isVisitorPreview,
  isOwner = false,
  onOpenNewProduct,
  onEditProduct,
  onDeleteProduct,
  onToggleProductPublic,
  onOpenNewCertification,
  onEditCertification,
  onDeleteCertification,
  onToggleCertificationPublic,
}) => {
  const { t } = useI18n();

  // Owner preview mode toggle: "public_only" (default, strict visitor view) vs "all_owner_audit"
  const [ownerViewMode, setOwnerViewMode] = useState<"public_only" | "all_owner_audit">("public_only");

  // CRITICAL PRIVACY ISOLATION: Strict filter for public entries ONLY (Bóveda Privada is NEVER exposed by default)
  const publicLogs = useMemo(() => {
    if (isOwner && ownerViewMode === "all_owner_audit") {
      return logs;
    }
    return logs.filter((l) => l.isPublic);
  }, [logs, isOwner, ownerViewMode]);

  const publicProducts = useMemo(() => {
    if (isOwner && ownerViewMode === "all_owner_audit") {
      return products;
    }
    return products.filter((p) => p.isPublic !== false);
  }, [products, isOwner, ownerViewMode]);

  const publicCertifications = useMemo(() => {
    if (isOwner && ownerViewMode === "all_owner_audit") {
      return certifications;
    }
    return certifications.filter((c) => c.isPublic !== false);
  }, [certifications, isOwner, ownerViewMode]);

  const [activeTab, setActiveTab] = useState<"achievements" | "products" | "certifications">("achievements");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [selectedTech, setSelectedTech] = useState<string>("all");
  const [highlightedLogId, setHighlightedLogId] = useState<string | null>(null);
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const [expandedFields, setExpandedFields] = useState<Record<string, boolean>>({});
  const [showOtherNetworks, setShowOtherNetworks] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  // Compute secondary employment networks
  const secondaryNetworks = useMemo(() => {
    const list: { name: string; url: string; icon: React.ReactNode }[] = [];
    const s = userProfile.socialLinks;
    if (s?.portfolio?.trim()) {
      list.push({ name: "Portafolio", url: s.portfolio.trim(), icon: <Globe className="w-3.5 h-3.5 text-accent" /> });
    }
    if (s?.behance?.trim()) {
      list.push({ name: "Behance / Portafolio", url: s.behance.trim(), icon: <Palette className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    if (s?.leetcode?.trim()) {
      list.push({ name: "LeetCode", url: s.leetcode.trim(), icon: <Code2 className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    if (s?.wellfound?.trim()) {
      list.push({ name: "Wellfound", url: s.wellfound.trim(), icon: <Rocket className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    if (s?.stackoverflow?.trim()) {
      list.push({ name: "Stack Overflow", url: s.stackoverflow.trim(), icon: <Layers className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    if (s?.techBlog?.trim()) {
      list.push({ name: "Blog Técnico", url: s.techBlog.trim(), icon: <BookOpen className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    if (s?.twitter?.trim()) {
      list.push({ name: "X (Twitter)", url: s.twitter.trim(), icon: <Twitter className="w-3.5 h-3.5 text-text-secondary" /> });
    }
    return list;
  }, [userProfile.socialLinks]);

  const primaryLinkedin = userProfile.socialLinks?.linkedin || userProfile.linkedin;
  const primaryGithub = userProfile.socialLinks?.github || userProfile.github;

  const toggleField = (key: string) => {
    setExpandedFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Form State for "Leave a Note for the Captain"
  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorOrg, setVisitorOrg] = useState("");
  const [visitorMessage, setVisitorMessage] = useState("");
  const [noteSent, setNoteSent] = useState(false);
  const [isSendingNote, setIsSendingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [ownerActionError, setOwnerActionError] = useState<string | null>(null);

  const runOwnerAction = async (fn: (() => Promise<void> | void) | undefined, fallbackMsg: string) => {
    if (!fn) return;
    setOwnerActionError(null);
    try {
      await fn();
    } catch (err) {
      setOwnerActionError(formatFirestoreUiError(err, fallbackMsg));
    }
  };

  // Unique categories and tags across public logs only
  const categories = useMemo(() => Array.from(new Set(publicLogs.map((l) => l.category))), [publicLogs]);
  const tags = useMemo(() => Array.from(new Set(publicLogs.flatMap((l) => l.tags))), [publicLogs]);

  // Unique tech stacks across public products
  const allTechList = useMemo(() => {
    const set = new Set<string>();
    publicProducts.forEach((p) => {
      p.techStack?.forEach((t) => set.add(t));
    });
    return Array.from(set).sort();
  }, [publicProducts]);

  // Filtered public logs
  const filteredPublicLogs = useMemo(() => {
    return publicLogs.filter((log) => {
      if (selectedCategory !== "all" && log.category !== selectedCategory) return false;
      if (selectedTag !== "all" && !log.tags.includes(selectedTag)) return false;
      return true;
    });
  }, [publicLogs, selectedCategory, selectedTag]);

  // Filtered public products
  const filteredPublicProducts = useMemo(() => {
    return publicProducts.filter((prod) => {
      if (selectedTech !== "all" && !prod.techStack?.includes(selectedTech)) return false;
      return true;
    });
  }, [publicProducts, selectedTech]);

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorEmail.trim() || !visitorMessage.trim() || isSendingNote) return;

    setIsSendingNote(true);
    setNoteError(null);
    try {
      await onSendVisitorMessage({
        name: visitorName.trim(),
        email: visitorEmail.trim(),
        organization: visitorOrg.trim() || undefined,
        message: visitorMessage.trim(),
      });

      setNoteSent(true);
      setVisitorName("");
      setVisitorEmail("");
      setVisitorOrg("");
      setVisitorMessage("");

      setTimeout(() => {
        setNoteSent(false);
      }, 5000);
    } catch (err) {
      setNoteError(
        formatFirestoreUiError(
          err,
          "No se pudo enviar el recado. Requiere sesión autenticada."
        )
      );
    } finally {
      setIsSendingNote(false);
    }
  };

  const handleSelectFromChat = (log: LogEntry) => {
    setActiveTab("achievements");
    setHighlightedLogId(log.id);
    setTimeout(() => {
      const element = document.getElementById(`public-log-${log.id}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  const handleSelectProductFromChat = (prod: Product) => {
    setActiveTab("products");
    setHighlightedProductId(prod.id);
    setTimeout(() => {
      const element = document.getElementById(`public-product-${prod.id}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  return (
    <div className="space-y-10 max-w-7xl mx-auto pb-16">
      
      {/* Visitor Preview Guidance Banner */}
      {isVisitorPreview && (
        <div className="bg-panel border border-border rounded-[9px] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 text-left">
            <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <p className="font-heading font-semibold text-text-primary text-[16px] leading-[1.3] flex items-center gap-2">
                <span>{t.publicDeck.badge}</span>
              </p>
              <p className="text-[13px] text-text-secondary">
                {t.publicDeck.subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-end">
            {onBackToLanding && (
              <button
                onClick={onBackToLanding}
                className="px-3.5 py-2 text-[13px] font-semibold text-text-primary bg-transparent hover:bg-accent-subtle border border-border-strong rounded-[6px] transition-all"
              >
                {t.common.back}
              </button>
            )}
            {onOpenAuth && (
              <button
                onClick={onOpenAuth}
                className="px-4 py-2 text-[13px] font-semibold text-accent-text bg-accent hover:bg-accent-hover rounded-[6px] shadow-sm transition-all"
              >
                {t.nav.signIn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Owner Guidance Banner with View Mode Switch */}
      {isOwner && !isVisitorPreview && (
        <div className="bg-panel border border-border rounded-[9px] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <p className="font-heading font-semibold text-text-primary text-[16px] leading-[1.3] flex flex-wrap items-center gap-2">
                <span>Vitrina Pública (Vista de Propietario)</span>
                <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-elevated text-text-secondary border border-border font-medium">
                  {logs.filter((l) => l.isPublic).length} público(s) de {logs.length} en bitácora
                </span>
              </p>
              <p className="text-[13px] text-text-secondary mt-0.5">
                {ownerViewMode === "public_only"
                  ? "Estás viendo tu vitrina exactamente como la ven reclutadores y visitantes (solo logros con estado público)."
                  : "Modo Auditoría de Dueño: Mostrando todos tus logros con su etiqueta de visibilidad (Público vs Bóveda Privada)."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-all active:scale-95 shrink-0"
              title="Generar enlace seguro de tu vitrina para enviar a reclutadores"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir con Recruiter</span>
            </button>

            <div className="flex items-center p-1 bg-canvas border border-border rounded-[9px] text-[13px]">
              <button
                type="button"
                onClick={() => setOwnerViewMode("public_only")}
                className={`px-3 py-1.5 rounded-[6px] font-medium transition-all ${
                  ownerViewMode === "public_only"
                    ? "bg-accent-subtle text-accent font-semibold"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Solo Públicos ({logs.filter((l) => l.isPublic).length})
              </button>
              <button
                type="button"
                onClick={() => setOwnerViewMode("all_owner_audit")}
                className={`px-3 py-1.5 rounded-[6px] font-medium transition-all ${
                  ownerViewMode === "all_owner_audit"
                    ? "bg-accent-subtle text-accent font-semibold"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Auditar Todos ({logs.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Header: Executive Profile */}
      <div className="relative overflow-hidden bg-panel border border-border rounded-[12px] p-6 sm:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <img
              src={userProfile.avatar}
              alt={userProfile.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-[12px] object-cover border border-border-strong shadow-sm"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-[28px] sm:text-[36px] font-semibold text-text-primary tracking-[-0.02em] leading-[1.2]">
                  {userProfile.name}
                </h1>
                <span className="inline-flex items-center gap-1 text-[12px] font-mono font-medium text-accent bg-accent-subtle border border-border-strong px-[9px] py-[3px] rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {t.publicDeck.verifiedBadge}
                </span>
                {userProfile.availabilityStatus && (
                  <span className="inline-flex items-center gap-1 text-[12px] font-mono font-medium text-text-secondary bg-elevated border border-border px-[9px] py-[3px] rounded-full">
                    {userProfile.availabilityStatus}
                  </span>
                )}
              </div>

              <p className="text-[16px] font-semibold text-accent">
                {userProfile.title}
              </p>

              <p className="text-[12px] font-mono text-text-secondary flex flex-wrap items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-text-muted" />
                <span>{userProfile.location}</span>
                <span className="text-border-strong">·</span>
                <span className="tabular-nums text-text-primary">{publicLogs.length} logros</span>
                <span className="text-border-strong">·</span>
                <span className="tabular-nums text-text-primary">{publicProducts.length} productos</span>
                <span className="text-border-strong">·</span>
                <span className="tabular-nums text-text-primary">{publicCertifications.length} certificaciones</span>
              </p>
            </div>
          </div>

          {/* Social Links & Quick Contact */}
          <div className="flex flex-col sm:items-end gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Primary LinkedIn */}
              {primaryLinkedin && (
                <a
                  href={primaryLinkedin.startsWith("http") ? primaryLinkedin : `https://${primaryLinkedin}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 bg-elevated hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold transition-all"
                  title="Perfil Profesional en LinkedIn"
                >
                  <Linkedin className="w-4 h-4 text-accent" />
                  <span>LinkedIn</span>
                </a>
              )}

              {/* Primary GitHub */}
              {primaryGithub && (
                <a
                  href={primaryGithub.startsWith("http") ? primaryGithub : `https://${primaryGithub}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold transition-all"
                  title="Código & Repositorios en GitHub"
                >
                  <Github className="w-4 h-4" />
                  <span>GitHub</span>
                </a>
              )}

              {/* Secondary networks toggle */}
              {secondaryNetworks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowOtherNetworks(!showOtherNetworks)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] text-[13px] font-semibold transition-colors"
                  title="Ver otras redes de empleo y presencia técnica"
                >
                  <span className="font-mono text-accent font-semibold text-[13px]">
                    {showOtherNetworks ? "−" : "+"}
                  </span>
                  <span>Otras Redes</span>
                  <span className="text-[12px] font-mono px-1.5 py-0.5 bg-elevated border border-border rounded text-text-secondary">
                    {secondaryNetworks.length}
                  </span>
                </button>
              )}

              {/* Share with recruiter button */}
              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] shadow-sm transition-all active:scale-95"
                title="Generar enlace seguro de tu vitrina para enviar a reclutadores"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Compartir Vitrina</span>
              </button>

              <a
                href="#leave-note"
                className="flex items-center gap-1.5 px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold rounded-[6px] text-[13px] transition-all"
              >
                <Mail className="w-4 h-4" />
                <span>Dejar un Recado</span>
              </a>
            </div>

            {/* Secondary networks expandable bar */}
            {showOtherNetworks && secondaryNetworks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 p-2 bg-elevated border border-border rounded-[9px] animate-in fade-in slide-in-from-top-1 duration-150">
                {secondaryNetworks.map((net) => (
                  <a
                    key={net.name}
                    href={net.url.startsWith("http") ? net.url : `https://${net.url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-panel hover:bg-accent-subtle border border-border text-text-primary rounded-[6px] text-[12px] font-medium transition-colors"
                  >
                    {net.icon}
                    <span>{net.name}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bio Text */}
        <div className="mt-5 pt-5 border-t border-border">
          <p className="text-[14px] text-text-primary leading-[1.5] max-w-4xl">
            {userProfile.bio}
          </p>
        </div>

        {/* Skills Matrix */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {userProfile.skills.map((skill) => (
            <span
              key={skill.name}
              className="text-[12px] px-[9px] py-[3px] bg-border text-text-primary rounded-full font-mono font-medium"
            >
              {skill.name}
            </span>
          ))}
        </div>
      </div>

      {/* Main Two-Column Layout: Public Showcase Tabs + First Mate Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Showcase Container (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {ownerActionError && (
            <div
              role="alert"
              className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary text-[13px] flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <span>{ownerActionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setOwnerActionError(null)}
                className="text-[12px] font-semibold text-text-secondary hover:text-text-primary shrink-0"
              >
                Ocultar
              </button>
            </div>
          )}
          
          {/* Navigation Tabs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-3 p-3 bg-panel border border-border rounded-[9px] shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-canvas border border-border rounded-[9px]">
              <button
                type="button"
                onClick={() => setActiveTab("achievements")}
                className={`flex items-center gap-2 px-3 py-2 rounded-[6px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                  activeTab === "achievements"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <span className="text-accent">★</span>
                <span>Logros</span>
                <span className="font-mono tabular-nums text-[12px] px-1.5 py-0.5 rounded-full bg-elevated text-text-secondary border border-border">
                  {publicLogs.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("products")}
                className={`flex items-center gap-2 px-3 py-2 rounded-[6px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                  activeTab === "products"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Rocket className="w-3.5 h-3.5 text-accent" />
                <span>Productos</span>
                <span className="font-mono tabular-nums text-[12px] px-1.5 py-0.5 rounded-full bg-elevated text-text-secondary border border-border">
                  {publicProducts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("certifications")}
                className={`flex items-center gap-2 px-3 py-2 rounded-[6px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                  activeTab === "certifications"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Award className="w-3.5 h-3.5 text-accent" />
                <span>Certificaciones</span>
                <span className="font-mono tabular-nums text-[12px] px-1.5 py-0.5 rounded-full bg-elevated text-text-secondary border border-border">
                  {publicCertifications.length}
                </span>
              </button>
            </div>

            {/* Right side filter based on active tab */}
            {activeTab === "achievements" ? (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              >
                <option value="all">{t.publicDeck.filterAll}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            ) : activeTab === "products" ? (
              <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                <select
                  value={selectedTech}
                  onChange={(e) => setSelectedTech(e.target.value)}
                  className="bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                >
                  <option value="all">Todas las tecnologías ({allTechList.length})</option>
                  {allTechList.map((tech) => (
                    <option key={tech} value={tech}>{tech}</option>
                  ))}
                </select>

                {isOwner && onOpenNewProduct && (
                  <button
                    type="button"
                    onClick={onOpenNewProduct}
                    className="flex items-center gap-1 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] whitespace-nowrap transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nuevo Producto</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                {isOwner && onOpenNewCertification && (
                  <button
                    type="button"
                    onClick={onOpenNewCertification}
                    className="flex items-center gap-1 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] whitespace-nowrap transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva Certificación</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tab 1: Public Achievements */}
          {activeTab === "achievements" && (
            <>
              {filteredPublicLogs.length === 0 ? (
                <div className="p-12 text-center border border-dashed border-border-strong rounded-[9px] bg-panel space-y-2">
                  <ShieldCheck className="w-8 h-8 text-text-muted mx-auto" />
                  <p className="font-heading text-[16px] font-semibold text-text-primary">
                    {t.publicDeck.emptyPublicLogsTitle}
                  </p>
                  {isOwner && (
                    <p className="text-[13px] text-text-secondary max-w-sm mx-auto leading-[1.5]">
                      Tus logros están en la Bóveda Privada por seguridad. Para exhibirlos aquí, ve a tu Cronología y activa el ícono de ojo en los logros que desees mostrar a reclutadores.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredPublicLogs.map((log) => {
                    const isHighlighted = highlightedLogId === log.id;
                    return (
                      <div
                        id={`public-log-${log.id}`}
                        key={log.id}
                        className={`p-5 rounded-[9px] border shadow-sm transition-all ${
                          isHighlighted
                            ? "bg-elevated border-accent ring-2 ring-accent/20"
                            : "bg-panel hover:bg-elevated border-border"
                        }`}
                      >
                        {/* Top Row: Unboxed Metadata */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono mb-2">
                          <div className="flex items-center gap-2 text-text-secondary font-medium">
                            <span className="text-text-primary font-semibold">{log.client}</span>
                            <span>·</span>
                            <span>{log.project}</span>
                            <span>·</span>
                            <span>{log.date}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isOwner && ownerViewMode === "all_owner_audit" && (
                              <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full border border-border bg-elevated text-text-secondary font-medium">
                                {log.isPublic ? "Público" : "Bóveda Privada"}
                              </span>
                            )}
                            <span className="text-[12px] font-mono text-text-primary bg-border px-[9px] py-[3px] rounded-full font-medium">
                              {log.category}
                            </span>
                          </div>
                        </div>

                        {/* Headline - Logro (Multilínea) */}
                        <div className="mb-2.5">
                          <span className="text-[12px] font-mono text-text-secondary font-medium tracking-[0.08em] uppercase block mb-1">
                            Logro Verificado (Viñeta CV)
                          </span>
                          <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3] whitespace-pre-wrap">
                            {log.title}
                          </h3>
                        </div>

                        {/* Impact Metric Box */}
                        <div className="p-3 bg-elevated border border-border rounded-[6px] mb-3 flex items-start gap-2.5">
                          <Zap className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary font-medium block">
                              Impacto Medible
                            </span>
                            <p className="text-[13px] text-text-primary font-mono font-medium whitespace-pre-wrap">
                              {log.impact}
                            </p>
                          </div>
                        </div>

                        {/* Breakdown Accordions for Recruiters & Visitors */}
                        {(log.whatWasSought || log.whyImportant || log.howApplied || log.description) && (
                          <div className="space-y-1.5 mb-3">
                            {log.whatWasSought && (
                              <div className="border border-border rounded-[6px] overflow-hidden bg-elevated">
                                <button
                                  type="button"
                                  onClick={() => toggleField(`${log.id}-what`)}
                                  className="w-full px-3 py-1.5 flex items-center justify-between text-[13px] text-text-primary hover:bg-accent-subtle transition-colors text-left"
                                >
                                  <span className="flex items-center gap-1.5 font-medium">
                                    <Target className="w-3.5 h-3.5 text-accent" />
                                    <span>{expandedFields[`${log.id}-what`] ? "−" : "+"} ¿Qué se buscaba lograr?</span>
                                  </span>
                                  <span className="text-[12px] font-mono text-text-secondary">
                                    {expandedFields[`${log.id}-what`] ? "Cerrar" : "Ver"}
                                  </span>
                                </button>
                                {expandedFields[`${log.id}-what`] && (
                                  <p className="px-3 pb-2 pt-1 text-[14px] text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap">
                                    {log.whatWasSought}
                                  </p>
                                )}
                              </div>
                            )}

                            {log.whyImportant && (
                              <div className="border border-border rounded-[6px] overflow-hidden bg-elevated">
                                <button
                                  type="button"
                                  onClick={() => toggleField(`${log.id}-why`)}
                                  className="w-full px-3 py-1.5 flex items-center justify-between text-[13px] text-text-primary hover:bg-accent-subtle transition-colors text-left"
                                >
                                  <span className="flex items-center gap-1.5 font-medium">
                                    <HelpCircle className="w-3.5 h-3.5 text-accent" />
                                    <span>{expandedFields[`${log.id}-why`] ? "−" : "+"} ¿Por qué era importante?</span>
                                  </span>
                                  <span className="text-[12px] font-mono text-text-secondary">
                                    {expandedFields[`${log.id}-why`] ? "Cerrar" : "Ver"}
                                  </span>
                                </button>
                                {expandedFields[`${log.id}-why`] && (
                                  <p className="px-3 pb-2 pt-1 text-[14px] text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap">
                                    {log.whyImportant}
                                  </p>
                                )}
                              </div>
                            )}

                            {log.howApplied && (
                              <div className="border border-border rounded-[6px] overflow-hidden bg-elevated">
                                <button
                                  type="button"
                                  onClick={() => toggleField(`${log.id}-how`)}
                                  className="w-full px-3 py-1.5 flex items-center justify-between text-[13px] text-text-primary hover:bg-accent-subtle transition-colors text-left"
                                >
                                  <span className="flex items-center gap-1.5 font-medium">
                                    <Layers className="w-3.5 h-3.5 text-accent" />
                                    <span>{expandedFields[`${log.id}-how`] ? "−" : "+"} ¿Cómo se aplicó la solución?</span>
                                  </span>
                                  <span className="text-[12px] font-mono text-text-secondary">
                                    {expandedFields[`${log.id}-how`] ? "Cerrar" : "Ver"}
                                  </span>
                                </button>
                                {expandedFields[`${log.id}-how`] && (
                                  <p className="px-3 pb-2 pt-1 text-[14px] text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap">
                                    {log.howApplied}
                                  </p>
                                )}
                              </div>
                            )}

                            {log.description && (
                              <div className="border border-border rounded-[6px] overflow-hidden bg-elevated">
                                <button
                                  type="button"
                                  onClick={() => toggleField(`${log.id}-desc`)}
                                  className="w-full px-3 py-1.5 flex items-center justify-between text-[13px] text-text-primary hover:bg-accent-subtle transition-colors text-left"
                                >
                                  <span className="flex items-center gap-1.5 font-medium">
                                    <FileText className="w-3.5 h-3.5 text-accent" />
                                    <span>{expandedFields[`${log.id}-desc`] ? "−" : "+"} Detalle o Descripción profunda</span>
                                  </span>
                                  <span className="text-[12px] font-mono text-text-secondary">
                                    {expandedFields[`${log.id}-desc`] ? "Cerrar" : "Ver"}
                                  </span>
                                </button>
                                {expandedFields[`${log.id}-desc`] && (
                                  <p className="px-3 pb-2 pt-1 text-[14px] text-text-secondary border-t border-border leading-[1.5] whitespace-pre-wrap">
                                    {log.description}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Tags */}
                        {log.tags && log.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {log.tags.map((t) => (
                              <span
                                key={t}
                                className="text-[12px] font-mono px-[9px] py-[3px] bg-border text-text-primary rounded-full"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Tab 2: Products & Showcase */}
          {activeTab === "products" && (
            <div className="space-y-6">
              {filteredPublicProducts.length === 0 ? (
                <div className="p-12 text-center border border-dashed border-border-strong rounded-[9px] bg-panel space-y-3">
                  <Rocket className="w-9 h-9 text-text-muted mx-auto" />
                  <p className="font-heading text-[16px] font-semibold text-text-primary">
                    No hay productos visibles en el showcase
                  </p>
                  <p className="text-[14px] text-text-secondary max-w-md mx-auto leading-[1.5]">
                    Los productos, librerías, SaaS o herramientas registradas como públicas se exhiben aquí con sus capturas de pantalla, tecnologías y logros de arquitectura asociados.
                  </p>
                  {isOwner && onOpenNewProduct && (
                    <button
                      type="button"
                      onClick={onOpenNewProduct}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] transition-all shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Agregar Primer Producto</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {filteredPublicProducts.map((prod) => {
                    const relatedLogs = publicLogs.filter((l) => prod.relatedAchievementIds?.includes(l.id));
                    const isHighlighted = highlightedProductId === prod.id;
                    return (
                      <div
                        id={`public-product-${prod.id}`}
                        key={prod.id}
                        className={isHighlighted ? "ring-2 ring-accent rounded-[9px]" : ""}
                      >
                        <ProductCard
                          product={prod}
                          relatedLogs={relatedLogs}
                          onSelectLog={handleSelectFromChat}
                          isOwner={isOwner}
                          onEdit={onEditProduct}
                          onDelete={
                            onDeleteProduct
                              ? (id) =>
                                  void runOwnerAction(
                                    () => onDeleteProduct(id),
                                    "No se pudo eliminar el producto."
                                  )
                              : undefined
                          }
                          onTogglePublic={
                            onToggleProductPublic
                              ? (id) =>
                                  void runOwnerAction(
                                    () => onToggleProductPublic(id),
                                    "No se pudo cambiar la visibilidad del producto."
                                  )
                              : undefined
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* Tab 3: Technical Certifications & Credentials */}
          {activeTab === "certifications" && (
            <div className="space-y-4">
              {publicCertifications.length === 0 ? (
                <div className="p-12 text-center border border-dashed border-border-strong rounded-[9px] bg-panel space-y-3">
                  <Award className="w-9 h-9 text-text-muted mx-auto" />
                  <p className="font-heading text-[16px] font-semibold text-text-primary">
                    No hay certificaciones técnicas visibles en la vitrina
                  </p>
                  <p className="text-[14px] text-text-secondary max-w-md mx-auto leading-[1.5]">
                    Las credenciales oficiales AWS, Google Cloud, CNCF o especializaciones públicas aparecen aquí con enlace directo de verificación.
                  </p>
                  {isOwner && onOpenNewCertification && (
                    <button
                      type="button"
                      onClick={onOpenNewCertification}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] transition-all"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Agregar Primera Certificación</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {publicCertifications.map((cert) => {
                    const validity = getCertificationValidityStatus(cert.expirationDate);
                    const validityLabel =
                      validity === "expired"
                        ? "Vencida"
                        : validity === "expiring_soon"
                        ? "Por renovar"
                        : validity === "no_expiration"
                        ? "Permanente"
                        : "Vigente";
                    return (
                      <div
                        key={cert.id}
                        className="p-5 rounded-[9px] border border-border bg-panel hover:bg-elevated shadow-sm transition-colors space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono">
                              <span className="text-accent font-medium">{cert.issuer}</span>
                              <span className="text-border-strong">·</span>
                              <span className="tabular-nums text-text-secondary">
                                {cert.issueDate}
                                {cert.expirationDate ? ` → ${cert.expirationDate}` : ""}
                              </span>
                              <span className="text-border-strong">·</span>
                              <span className="font-mono text-[12px] px-[9px] py-[2px] rounded-full bg-elevated border border-border text-text-secondary">
                                {validityLabel}
                              </span>
                            </div>

                            <h3 className="font-heading text-[16px] font-semibold text-text-primary leading-[1.3]">
                              {cert.name}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isOwner && ownerViewMode === "all_owner_audit" && (
                              <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full border border-border bg-elevated text-text-secondary">
                                {cert.isPublic ? "Pública" : "Privada"}
                              </span>
                            )}
                            {isOwner && onToggleCertificationPublic && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runOwnerAction(
                                    () => onToggleCertificationPublic(cert.id),
                                    "No se pudo cambiar la visibilidad de la certificación."
                                  )
                                }
                                title={cert.isPublic ? "Ocultar" : "Publicar"}
                                className="p-1.5 text-text-secondary hover:text-accent rounded-[6px] hover:bg-accent-subtle transition-colors"
                              >
                                {cert.isPublic ? (
                                  <Eye className="w-3.5 h-3.5 text-accent" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            {isOwner && onEditCertification && (
                              <button
                                type="button"
                                onClick={() => onEditCertification(cert)}
                                title="Editar"
                                className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isOwner && onDeleteCertification && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runOwnerAction(
                                    () => onDeleteCertification(cert.id),
                                    "No se pudo eliminar la certificación."
                                  )
                                }
                                title="Eliminar"
                                className="p-1.5 text-text-secondary hover:text-accent rounded-[6px] hover:bg-accent-subtle transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {cert.summary && (
                          <p className="text-[14px] text-text-secondary leading-[1.5]">{cert.summary}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="text-[12px] font-mono text-text-secondary flex flex-wrap items-center gap-2">
                            {cert.credentialId && (
                              <span className="tabular-nums text-text-primary">
                                Credencial: {cert.credentialId}
                              </span>
                            )}
                            {cert.skills && cert.skills.length > 0 && (
                              <>
                                {cert.credentialId && <span className="text-border-strong">·</span>}
                                <span>{cert.skills.join(" · ")}</span>
                              </>
                            )}
                          </div>

                          {cert.credentialUrl && (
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
                              <span>Validar en emisor</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: First Mate AI Agent & Leave Note Form (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* First Mate AI Widget */}
          <FirstMateChat
            publicLogs={publicLogs}
            publicProducts={publicProducts}
            userProfile={userProfile}
            activeTab={activeTab}
            onSelectLog={handleSelectFromChat}
            onSelectProduct={handleSelectProductFromChat}
            onOpenLeaveNote={() => {
              const el = document.getElementById("leave-note");
              el?.scrollIntoView({ behavior: "smooth" });
            }}
          />

          {/* Contact / Note Form */}
          <div id="leave-note" className="p-6 bg-panel border border-border rounded-[9px] shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[6px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                  {t.publicDeck.recruiterNoteTitle}
                </h3>
                <p className="text-[13px] text-text-secondary">
                  {t.publicDeck.recruiterNoteSubtitle}
                </p>
              </div>
            </div>

            {noteSent ? (
              <div className="p-4 bg-accent-subtle border border-border-strong rounded-[9px] text-center space-y-2 animate-in fade-in">
                <CheckCircle2 className="w-8 h-8 text-accent mx-auto" />
                <p className="text-[14px] font-semibold text-text-primary">{t.publicDeck.noteSentSuccess}</p>
              </div>
            ) : (
              <form onSubmit={handleNoteSubmit} className="space-y-3 text-[13px]">
                {noteError && (
                  <div
                    role="alert"
                    className="p-3 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary text-[13px] flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span>{noteError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-text-primary font-semibold mb-1">{t.common.role} / {t.auth.nameLabel} *</label>
                  <input
                    type="text"
                    required
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder={t.publicDeck.recruiterNamePlaceholder}
                    className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-semibold mb-1">{t.auth.emailLabel} *</label>
                  <input
                    type="email"
                    required
                    value={visitorEmail}
                    onChange={(e) => setVisitorEmail(e.target.value)}
                    placeholder={t.publicDeck.recruiterEmailPlaceholder}
                    className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-semibold mb-1">{t.common.company} ({t.common.optional})</label>
                  <input
                    type="text"
                    value={visitorOrg}
                    onChange={(e) => setVisitorOrg(e.target.value)}
                    placeholder={t.publicDeck.recruiterCompanyPlaceholder}
                    className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-semibold mb-1">{t.common.notes} *</label>
                  <textarea
                    required
                    rows={3}
                    value={visitorMessage}
                    onChange={(e) => setVisitorMessage(e.target.value)}
                    placeholder={t.publicDeck.recruiterMessagePlaceholder}
                    className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSendingNote}
                  className="w-full py-2.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] text-[13px] transition-all shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isSendingNote && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSendingNote ? "Enviando..." : t.publicDeck.sendRecruiterNote}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Share with Recruiter Modal */}
      <ShareDeckModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        user={userProfile}
        logs={logs}
        products={products}
        certifications={certifications}
      />
    </div>
  );
};
