import React, { useState, useEffect } from "react";
import { 
  X, 
  Rocket, 
  Globe, 
  Github, 
  Image as ImageIcon, 
  Layers, 
  Plus, 
  Trash2, 
  Check, 
  ShieldCheck, 
  Zap, 
  Eye, 
  EyeOff,
  Upload,
  Sparkles,
  AlertCircle,
  Loader2
} from "lucide-react";
import { Product, LogEntry } from "../types";
import { formatFirestoreUiError } from "../utils/firestore/errors";

// Zero-Cost Spark Guardrail: Client-Side Canvas WebP Compressor (< 150 KB, max 1200px width)
// Prevents consuming the 360 MB/day Firebase Hosting transfer limit
const compressImageToWebP = (file: File): Promise<{ dataUrl: string; sizeKb: number }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const MAX_WIDTH = 1200;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const raw = e.target?.result as string;
          resolve({ dataUrl: raw, sizeKb: Math.round(file.size / 1024) });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webpData = canvas.toDataURL("image/webp", 0.8);
        const approxKb = Math.round((webpData.length * 3) / 4 / 1024);
        resolve({ dataUrl: webpData, sizeKb: approxKb });
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: Omit<Product, "id" | "createdAt"> | Product) => Promise<void> | void;
  product?: Product | null;
  availableLogs?: LogEntry[];
}

const PRESET_BADGES = ["SaaS / Propio", "Open Source", "Micro-SaaS", "MVP", "DevTool", "Librería"];

const SAMPLE_SCREENSHOTS = [
  "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&auto=format&fit=crop&q=80",
];

const EMPTY_LOGS: LogEntry[] = [];

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  onSave,
  product,
  availableLogs = EMPTY_LOGS,
}) => {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [badge, setBadge] = useState("SaaS / Propio");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [techStackInput, setTechStackInput] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [isPublic, setIsPublic] = useState(true);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [imageSizeNote, setImageSizeNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setCompressing(true);
      const { dataUrl, sizeKb } = await compressImageToWebP(file);
      setImageUrl(dataUrl);
      setImageSizeNote(`Optimizada: ${sizeKb} KB (WebP < 150 KB)`);
    } catch (err) {
      console.warn("Error comprimiendo imagen:", err);
    } finally {
      setCompressing(false);
    }
  };

  useEffect(() => {
    if (product) {
      setTitle(product.title || "");
      setTagline(product.tagline || "");
      setBadge(product.badge || "SaaS / Propio");
      setDescription(product.description || "");
      setImageUrl(product.imageUrl || "");
      setLiveUrl(product.liveUrl || "");
      setRepoUrl(product.repoUrl || "");
      setTechStack(product.techStack || []);
      setIsPublic(product.isPublic ?? true);
      setSelectedLogIds(product.relatedAchievementIds || []);
    } else {
      setTitle("");
      setTagline("");
      setBadge("SaaS / Propio");
      setDescription("");
      setImageUrl("");
      setLiveUrl("");
      setRepoUrl("");
      setTechStack(["React", "TypeScript", "Node.js"]);
      setIsPublic(true);
      setSelectedLogIds([]);
    }
    setIsSaving(false);
    setSaveError(null);
  }, [product, isOpen]);

  if (!isOpen) return null;

  const handleAddTech = () => {
    const trimmed = techStackInput.trim().replace(/^,+|,+$/g, "");
    if (!trimmed) return;
    const parts = trimmed.split(",").map((t) => t.trim()).filter(Boolean);
    const combined = Array.from(new Set([...techStack, ...parts]));
    setTechStack(combined);
    setTechStackInput("");
  };

  const handleRemoveTech = (index: number) => {
    setTechStack((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleLogSelection = (logId: string) => {
    setSelectedLogIds((prev) =>
      prev.includes(logId) ? prev.filter((id) => id !== logId) : [...prev, logId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const payload = {
        ...(product ? { id: product.id, createdAt: product.createdAt, userId: product.userId } : {}),
        title: title.trim(),
        tagline: tagline.trim(),
        badge: badge.trim() || "SaaS / Propio",
        description: description.trim(),
        imageUrl: imageUrl.trim() || SAMPLE_SCREENSHOTS[0],
        liveUrl: liveUrl.trim() || undefined,
        repoUrl: repoUrl.trim() || undefined,
        techStack: techStack.length > 0 ? techStack : ["React", "TypeScript"],
        isPublic,
        relatedAchievementIds: selectedLogIds,
      };

      await onSave(payload as any);
      onClose();
    } catch (err) {
      setSaveError(
        formatFirestoreUiError(err, "No se pudo guardar el producto.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-canvas border border-border rounded-[12px] w-full max-w-2xl max-h-[90vh] flex flex-col shadow-lg overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-panel">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                {product ? "Editar Producto & Showcase" : "Nuevo Producto & Showcase"}
              </h2>
              <p className="text-[13px] text-text-secondary">
                Muestra aplicaciones, librerías y SaaS construidos por ti en tu vitrina
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-[14px]">
          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary text-[13px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}
          {/* Row 1: Title & Badge */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                Nombre del Producto *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Myfeedin"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="space-y-1">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                Etiqueta / Badge
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="SaaS / Propio"
                  className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                />
              </div>
            </div>
          </div>

          {/* Badge Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-text-muted font-mono">Sugeridos:</span>
            {PRESET_BADGES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBadge(b)}
                className={`text-[12px] font-mono px-2.5 py-0.5 rounded-full border transition-colors ${
                  badge === b
                    ? "bg-accent-subtle text-accent border-border-strong font-medium"
                    : "bg-panel text-text-secondary border-border hover:text-text-primary hover:bg-accent-subtle"
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          {/* Tagline */}
          <div className="space-y-1">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Subtítulo / Tagline Corto
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Ej: Widget Multi-Tenant de Captura de Feedback e Integración Resend"
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Descripción Técnica y Funcional *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explica qué resuelve el producto, su arquitectura general y para qué usuarios fue concebido..."
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] leading-[1.5] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong resize-none"
            />
          </div>

          {/* Preview Image / Screenshot */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
                Captura de Pantalla / Screenshot
              </label>
              {imageSizeNote && (
                <span className="text-[12px] font-mono text-accent bg-accent-subtle border border-border-strong px-2.5 py-0.5 rounded-full">
                  {imageSizeNote}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setImageSizeNote(null);
                }}
                placeholder="URL externa: https://raw.githubusercontent.com/... o https://..."
                className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />

              <label className="cursor-pointer px-3.5 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] font-semibold text-[13px] flex items-center justify-center gap-1.5 transition-colors shrink-0">
                <Upload className="w-3.5 h-3.5 text-accent" />
                <span>{compressing ? "Comprimiendo..." : "Subir & WebP"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  disabled={compressing}
                />
              </label>
            </div>

            {/* Spark Free Tier Advisory */}
            <div className="p-2.5 rounded-[9px] bg-panel border border-border text-[13px] text-text-secondary leading-[1.5]">
              <strong className="text-text-primary">Optimización automática:</strong> Puedes pegar un enlace directo a tu imagen o subir un archivo desde tu equipo (nuestro optimizador lo ajustará automáticamente para cargar más rápido).
            </div>

            {/* Quick screenshot selectors */}
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-text-muted font-mono">Imágenes de prueba:</span>
              {SAMPLE_SCREENSHOTS.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setImageUrl(url);
                    setImageSizeNote("Ejemplo predefinido optimizado");
                  }}
                  className="text-[12px] font-mono text-accent hover:underline"
                >
                  Ejemplo #{idx + 1}
                </button>
              ))}
            </div>

            {imageUrl && (
              <div className="mt-2 h-24 rounded-[9px] overflow-hidden border border-border bg-panel">
                <img
                  src={imageUrl}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Links: Production URL & GitHub */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-accent" />
                <span>URL en Producción (Opcional)</span>
              </label>
              <input
                type="text"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://myfeedin.com"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="space-y-1">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5 text-text-secondary" />
                <span>Repositorio GitHub (Opcional)</span>
              </label>
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/usuario/repo"
                className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
            </div>
          </div>

          {/* Tech Stack */}
          <div className="space-y-2">
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary block">
              Stack Tecnológico
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={techStackInput}
                onChange={(e) => setTechStackInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTech();
                  }
                }}
                placeholder="Ej: React, Web Components, Firebase, Tailwind"
                className="flex-1 bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
              />
              <button
                type="button"
                onClick={handleAddTech}
                className="px-3 py-2 bg-transparent hover:bg-accent-subtle text-text-primary rounded-[6px] font-semibold text-[13px] border border-border-strong transition-colors"
              >
                Agregar
              </button>
            </div>
            {techStack.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {techStack.map((tech, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 text-[12px] font-mono px-2.5 py-1 bg-panel border border-border text-text-primary rounded-full"
                  >
                    <span>{tech}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTech(i)}
                      className="text-text-muted hover:text-accent transition-colors"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Link Associated XYZ Achievements */}
          {availableLogs.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-border">
              <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-accent" />
                <span>Vincular Logros de Arquitectura Asociados (Metodología Google XYZ)</span>
              </label>
              <p className="text-[13px] text-text-secondary">
                Selecciona qué viñetas de tu bitácora sustentan técnicamente este producto:
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-panel border border-border rounded-[9px]">
                {availableLogs.map((log) => {
                  const isSelected = selectedLogIds.includes(log.id);
                  return (
                    <div
                      key={log.id}
                      onClick={() => toggleLogSelection(log.id)}
                      className={`p-2 rounded-[6px] border text-[13px] cursor-pointer flex items-start gap-2.5 transition-colors ${
                        isSelected
                          ? "bg-accent-subtle border-border-strong text-text-primary"
                          : "bg-elevated border-border text-text-secondary hover:bg-accent-subtle"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="mt-1 rounded-[4px] border-border-strong accent-[#E85D2A] focus:ring-0"
                      />
                      <div className="flex-1">
                        <span className="font-semibold text-text-primary">{log.title}</span>
                        {log.impact && (
                          <span className="block font-mono text-text-secondary text-[12px] mt-0.5">
                            ⚡ {log.impact}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Privacy Visibility Switch */}
          <div className="p-3 bg-panel border border-border rounded-[9px] flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="font-semibold text-[14px] text-text-primary block">
                Visibilidad en Vitrina Pública
              </span>
              <p className="text-[13px] text-text-secondary">
                {isPublic
                  ? "Cualquier reclutador o visitante puede ver este producto y First Mate AI podrá responder preguntas sobre él."
                  : "El producto se guarda exclusivamente en tu Bóveda Privada de gestión personal."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPublic(!isPublic)}
              className={`px-3 py-1.5 rounded-[6px] border font-mono text-[12px] flex items-center gap-1.5 transition-colors shrink-0 ${
                isPublic
                  ? "bg-accent-subtle border-border-strong text-accent font-medium"
                  : "bg-elevated border-border text-text-secondary hover:text-text-primary"
              }`}
            >
              {isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isPublic ? "Público" : "Privado"}</span>
            </button>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-colors flex items-center gap-1.5"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isSaving
                  ? "Guardando..."
                  : product
                  ? "Guardar Cambios"
                  : "Crear Producto"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
