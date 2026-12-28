import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { GoogleGenAI, Type } from "@google/genai";
import * as dotenv from "dotenv";
import {
  fetchAgentTickets,
  MyfeedinSyncInput,
  removeCustomAgent,
  syncCustomAgent,
  validateAgentId,
} from "./myfeedinClient";
import {
  AI_KEY_SECRETS,
  isGeminiRateLimitError,
  resolveGeminiApiKeyForPlan,
  resolveUserPlanQuotaLimits,
} from "./offers/offerAiInfra";

dotenv.config();

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "goalrecall-bb4d0" });
}

interface CvContact {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

interface CvExperience {
  id: string;
  company: string;
  role: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
  bullets: string[];
  technologies: string[];
  category: string;
}

interface CvEducation {
  id: string;
  degree: string;
  institution: string;
  year?: string;
  status?: string;
}

interface CvCertification {
  id: string;
  name: string;
  issuer: string;
  year?: string;
  credentialId?: string;
}

interface CvProject {
  id: string;
  name: string;
  role?: string;
  description: string;
  technologies: string[];
  url?: string;
}

interface CvLanguage {
  id: string;
  language: string;
  level: string;
}

interface ExtractedCvData {
  contact: CvContact;
  summary: string;
  skills: {
    technical: string[];
    frameworks: string[];
    toolsCloud: string[];
    softSkills: string[];
  };
  experiences: CvExperience[];
  education: CvEducation[];
  certifications: CvCertification[];
  projects: CvProject[];
  languages: CvLanguage[];
  rawTextPreview?: string;
}

interface CvPendingField {
  id: string;
  section: "contact" | "summary" | "skills" | "experiences" | "education" | "certifications" | "projects" | "languages";
  fieldName: string;
  label: string;
  description: string;
  severity: "high" | "medium" | "low";
  suggestedPrompt: string;
}

interface ExtractedAchievementItem {
  id: string;
  client: string;
  project: string;
  title: string;
  description: string;
  impact: string;
  whatWasSought?: string;
  whyImportant?: string;
  howApplied?: string;
  category: string;
  tags: string[];
  xyzScore: number;
  metricHighlight?: string;
}

function calculateCvAudit(cv: ExtractedCvData): {
  pendingFields: CvPendingField[];
  completedCount: number;
  totalChecks: number;
  completenessScore: number;
} {
  const pendingFields: CvPendingField[] = [];
  let checksPassed = 0;
  const totalChecks = 13;

  if (cv.contact?.name && cv.contact.name.trim().length > 1) checksPassed++;
  else pendingFields.push({ id: "pending-name", section: "contact", fieldName: "name", label: "Nombre Completo", description: "No se identificó el nombre en el documento.", severity: "high", suggestedPrompt: "Ej: Rodrigo Jara" });

  if (cv.contact?.headline && cv.contact.headline.trim().length > 2) checksPassed++;
  else pendingFields.push({ id: "pending-headline", section: "contact", fieldName: "headline", label: "Titular Profesional / Cargo Principal", description: "No se identificó el titular profesional.", severity: "high", suggestedPrompt: "Ej: Senior Full Stack Developer" });

  if (cv.contact?.email && cv.contact.email.includes("@")) checksPassed++;
  else pendingFields.push({ id: "pending-email", section: "contact", fieldName: "email", label: "Correo Electrónico de Contacto", description: "No se encontró correo electrónico.", severity: "high", suggestedPrompt: "Ej: usuario@gmail.com" });

  if (cv.contact?.phone && cv.contact.phone.trim().length >= 6) checksPassed++;
  else pendingFields.push({ id: "pending-phone", section: "contact", fieldName: "phone", label: "Teléfono / WhatsApp", description: "No se detectó número telefónico.", severity: "medium", suggestedPrompt: "Ej: +56 9 1234 5678" });

  if (cv.contact?.location && cv.contact.location.trim().length > 2) checksPassed++;
  else pendingFields.push({ id: "pending-location", section: "contact", fieldName: "location", label: "Ubicación & Modalidad", description: "Falta ciudad o modalidad de trabajo.", severity: "medium", suggestedPrompt: "Ej: Santiago, Chile / Remoto" });

  if (cv.contact?.linkedin && cv.contact.linkedin.trim().length > 5) checksPassed++;
  else pendingFields.push({ id: "pending-linkedin", section: "contact", fieldName: "linkedin", label: "Enlace a LinkedIn", description: "No se encontró perfil de LinkedIn.", severity: "medium", suggestedPrompt: "Ej: linkedin.com/in/tu-usuario" });

  if (cv.contact?.github && cv.contact.github.trim().length > 4) checksPassed++;
  else pendingFields.push({ id: "pending-github", section: "contact", fieldName: "github", label: "Repositorio GitHub", description: "No se detectó enlace a GitHub.", severity: "low", suggestedPrompt: "Ej: github.com/tu-usuario" });

  if (cv.summary && cv.summary.trim().length > 25) checksPassed++;
  else pendingFields.push({ id: "pending-summary", section: "summary", fieldName: "summary", label: "Resumen Profesional", description: "El CV carece de un párrafo de síntesis.", severity: "medium", suggestedPrompt: "Redacta 2-3 líneas resumiendo tu especialidad." });

  if (cv.experiences && cv.experiences.length > 0) checksPassed++;
  else pendingFields.push({ id: "pending-experiences", section: "experiences", fieldName: "experiences", label: "Historial de Experiencia Laboral", description: "No se reconocieron puestos de trabajo.", severity: "high", suggestedPrompt: "Agrega al menos una experiencia relevante." });

  const totalSkills = (cv.skills?.technical?.length || 0) + (cv.skills?.frameworks?.length || 0) + (cv.skills?.toolsCloud?.length || 0);
  if (totalSkills >= 3) checksPassed++;
  else pendingFields.push({ id: "pending-skills", section: "skills", fieldName: "technical", label: "Habilidades Técnicas", description: "Se detectaron muy pocas tecnologías.", severity: "high", suggestedPrompt: "Ej: TypeScript, React, Node.js" });

  if (cv.education && cv.education.length > 0) checksPassed++;
  else pendingFields.push({ id: "pending-education", section: "education", fieldName: "education", label: "Formación Académica", description: "No se identificaron estudios superiores.", severity: "medium", suggestedPrompt: "Ej: Ingeniería en Computación" });

  if (cv.certifications && cv.certifications.length > 0) checksPassed++;
  else pendingFields.push({ id: "pending-certifications", section: "certifications", fieldName: "certifications", label: "Certificaciones Técnicas", description: "No se detectaron certificaciones de industria.", severity: "low", suggestedPrompt: "Ej: AWS Certified Developer" });

  if (cv.languages && cv.languages.length > 0) checksPassed++;
  else pendingFields.push({ id: "pending-languages", section: "languages", fieldName: "languages", label: "Idiomas", description: "No se especificaron idiomas.", severity: "low", suggestedPrompt: "Ej: Español (Nativo), Inglés (C1)" });

  const completenessScore = Math.round((checksPassed / totalChecks) * 100);
  return { pendingFields, completedCount: checksPassed, totalChecks, completenessScore };
}

function cvToAchievements(cv: ExtractedCvData, fileName?: string): ExtractedAchievementItem[] {
  const achievements: ExtractedAchievementItem[] = [];

  if (Array.isArray(cv.experiences)) {
    cv.experiences.forEach((exp, expIdx) => {
      const company = exp.company?.trim() || "Empresa";
      const project = exp.role?.trim() || "Ingeniería";

      if (Array.isArray(exp.bullets) && exp.bullets.length > 0) {
        exp.bullets.forEach((bullet, bIdx) => {
          if (!bullet || bullet.trim().length < 8) return;
          const cleanBullet = bullet.trim();
          const metricMatch = cleanBullet.match(/(\d+[%$kMBxsminhrreqGBTrps]+|[0-9]+[.,][0-9]+%|redujo|aumentó|disminuyó|mejoró|saving|saved|reduced|increased)[^,.;]*/i);

          const tags: string[] = [];
          if (Array.isArray(exp.technologies)) {
            exp.technologies.slice(0, 4).forEach((tech) => {
              if (tech && !tags.includes(`#${tech.replace(/[\s.]/g, "")}`)) {
                tags.push(`#${tech.replace(/[\s.]/g, "")}`);
              }
            });
          }
          if (tags.length === 0) tags.push("#Logro", "#Trayectoria");

          let bulletCategory: string = exp.category || "Feature ✨";
          const lowerBullet = cleanBullet.toLowerCase();
          if (/growth|marketing|campaña|cac|ltv|leads|conversion|conversi[oó]n|roas|seo|sem/i.test(lowerBullet)) {
            bulletCategory = "Growth & Marketing 📈";
          } else if (/ventas|sales|arr|mrr|deals|pipeline|cuentas enterprise|b2b/i.test(lowerBullet)) {
            bulletCategory = "Negocios & Ventas 💼";
          } else if (/diseño|design|ux|ui|figma|prototip|onboarding/i.test(lowerBullet)) {
            bulletCategory = "Diseño & Producto 🎨";
          } else if (/liderazgo|management|team lead|contrataci[oó]n|mentoring|cultura|scrum/i.test(lowerBullet)) {
            bulletCategory = "Liderazgo & Gestión 👥";
          } else if (/operacion|operaciones|procesos|log[ií]stica|compliance/i.test(lowerBullet)) {
            bulletCategory = "Operaciones & Procesos ⚙️";
          } else if (/arquitect|architec|migra|monolit|distribuid|cloud|kafka|microserv|federation|microfrontend/i.test(lowerBullet)) {
            bulletCategory = "Architecture 🏗️";
          } else if (/ci\/cd|pipeline|docker|kubernetes|k8s|devops|terraform|aks|aws|azure|gcp/i.test(lowerBullet)) {
            bulletCategory = "Infra/DevOps 🚀";
          } else if (/refactor|optimiz|rendimient|latenc|p99|speed|performance/i.test(lowerBullet)) {
            bulletCategory = "Refactor 🧹";
          } else if (/bug|fix|error|vulnerab|security|seguridad/i.test(lowerBullet)) {
            bulletCategory = "Fix 🐛";
          } else if (/spike|poc|r&d|evalu|investig|prototip/i.test(lowerBullet)) {
            bulletCategory = "Spike/R&D 🔬";
          }

          achievements.push({
            id: `ach-${Date.now()}-${expIdx}-${bIdx}`,
            client: company,
            project: project,
            title: cleanBullet,
            description: `Documento fuente: ${fileName || "CV"}. Rol: ${exp.role || "Profesional"}.`,
            impact: cleanBullet,
            whatWasSought: `Entrega de capacidades vinculadas a: ${cleanBullet.slice(0, 100)}`,
            whyImportant: `Alineado con los objetivos del rol en ${company}.`,
            howApplied: exp.technologies?.length ? `Implementado con ${exp.technologies.slice(0, 6).join(", ")}.` : undefined,
            category: bulletCategory,
            tags: tags,
            xyzScore: metricMatch ? 92 : 82,
            metricHighlight: metricMatch ? metricMatch[0].trim().substring(0, 24) : undefined,
          });
        });
      }
    });
  }

  return achievements;
}

export const apiExtractCv = onRequest(
  {
    cors: true,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 60,
    memory: "256MiB",
    secrets: AI_KEY_SECRETS,
  },
  async (req, res) => {
    // 1. Mandatory Firebase Auth verification
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        error: "Acceso no autorizado. Se requiere iniciar sesión.",
      });
      return;
    }

    const idToken = authHeader.split("Bearer ")[1].trim();
    let uid: string;
    try {
      const decoded = await admin.auth().verifyIdToken(idToken);
      uid = decoded.uid;
    } catch (authErr) {
      res.status(401).json({
        error: "Token de autenticación inválido o expirado.",
      });
      return;
    }

    const textContent: string = (req.body?.textContent || "").trim();
    const fileName: string = req.body?.fileName || "cv.txt";

    if (!textContent) {
      res.status(400).json({
        error: "Se requiere el contenido del CV en texto plano extraído previamente por el cliente.",
      });
      return;
    }

    const cleanText = textContent.length > 15000 ? textContent.substring(0, 15000) : textContent;
    const db = getFirestore(FIRESTORE_DATABASE_ID);
    const { effectivePlan } = await resolveUserPlanQuotaLimits(db, uid);
    const { apiKey, keyTier } = resolveGeminiApiKeyForPlan(effectivePlan);

    if (!apiKey) {
      res.status(keyTier === "free" ? 429 : 503).json({
        code: keyTier === "free" ? "AI_RATE_LIMITED" : "GEMINI_API_KEY_MISSING",
        error:
          keyTier === "free"
            ? "La cuota gratuita de IA está temporalmente saturada. Puedes usar el lector local o actualizar a Pro/Power."
            : "La clave del análisis inteligente no está configurada. Revísala en Settings > Secrets.",
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });

    const promptInstructions = `Eres un Auditor y Extractor Profesional y Técnico de CVs de Máxima Fidelidad (Strict Truthfulness Engine) capacitado para perfiles multidisciplinarios.

DIRECTIVA SUPREMA: FIDELIDAD ESTRICTA Y VERACIDAD ABSOLUTA (CERO INVENCIÓN):
1. Lee minuciosamente el texto proporcionado.
2. Extrae ÚNICAMENTE información real, verídica y explícitamente presente en el documento.
3. ESTRICTAMENTE PROHIBIDO INVENTAR empresas, cargos, fechas o métricas no presentes.
4. MANEJO DE CAMPOS FALTANTES: Si falta un campo, déjalo como null o cadena vacía "".

ESTRUCTURA A EXTRAER:
- contact: name, headline, email, phone, location, linkedin, github, portfolio.
- summary: perfil o resumen profesional.
- skills: technical, frameworks, toolsCloud, softSkills.
- experiences: company, role, location, startDate, endDate, isCurrent, bullets, technologies, category.
- education: degree, institution, year, status.
- certifications: name, issuer, year, credentialId.
- projects: name, role, description, technologies, url.
- languages: language, level.

Devuelve estrictamente un JSON válido y conciso conforme al schema.`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              text: `--- CONTENIDO DEL CV ORIGINAL ---\n${cleanText}\n--- FIN DEL CV ---`,
            },
          ],
        },
        config: {
          systemInstruction: promptInstructions,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contact: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  email: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  location: { type: Type.STRING },
                  linkedin: { type: Type.STRING },
                  github: { type: Type.STRING },
                  portfolio: { type: Type.STRING },
                },
              },
              summary: { type: Type.STRING },
              skills: {
                type: Type.OBJECT,
                properties: {
                  technical: { type: Type.ARRAY, items: { type: Type.STRING } },
                  frameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
                  toolsCloud: { type: Type.ARRAY, items: { type: Type.STRING } },
                  softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
              experiences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    company: { type: Type.STRING },
                    role: { type: Type.STRING },
                    location: { type: Type.STRING },
                    startDate: { type: Type.STRING },
                    endDate: { type: Type.STRING },
                    isCurrent: { type: Type.BOOLEAN },
                    description: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                    category: { type: Type.STRING },
                  },
                  required: ["company", "role", "bullets"],
                },
              },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    degree: { type: Type.STRING },
                    institution: { type: Type.STRING },
                    year: { type: Type.STRING },
                    status: { type: Type.STRING },
                  },
                  required: ["degree"],
                },
              },
              certifications: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    issuer: { type: Type.STRING },
                    year: { type: Type.STRING },
                    credentialId: { type: Type.STRING },
                  },
                  required: ["name"],
                },
              },
              projects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    role: { type: Type.STRING },
                    description: { type: Type.STRING },
                    technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                    url: { type: Type.STRING },
                  },
                  required: ["name"],
                },
              },
              languages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    language: { type: Type.STRING },
                    level: { type: Type.STRING },
                  },
                  required: ["language"],
                },
              },
            },
            required: ["contact", "experiences"],
          },
        },
      });

      const outputText = response.text?.trim() || "{}";
      const parsedData: ExtractedCvData = JSON.parse(outputText);

      const cleanCvData: ExtractedCvData = {
        contact: {
          name: parsedData.contact?.name || "",
          headline: parsedData.contact?.headline || "",
          email: parsedData.contact?.email || "",
          phone: parsedData.contact?.phone || "",
          location: parsedData.contact?.location || "",
          linkedin: parsedData.contact?.linkedin || "",
          github: parsedData.contact?.github || "",
          portfolio: parsedData.contact?.portfolio || "",
        },
        summary: parsedData.summary || "",
        skills: {
          technical: parsedData.skills?.technical || [],
          frameworks: parsedData.skills?.frameworks || [],
          toolsCloud: parsedData.skills?.toolsCloud || [],
          softSkills: parsedData.skills?.softSkills || [],
        },
        experiences: (parsedData.experiences || []).map((exp, idx) => ({
          ...exp,
          id: exp.id || `exp-${Date.now()}-${idx}`,
          category: exp.category || "Feature ✨",
          bullets: Array.isArray(exp.bullets) ? exp.bullets : [],
          technologies: exp.technologies || [],
        })),
        education: (parsedData.education || []).map((edu, idx) => ({
          ...edu,
          id: edu.id || `edu-${Date.now()}-${idx}`,
        })),
        certifications: (parsedData.certifications || []).map((cert, idx) => ({
          ...cert,
          id: cert.id || `cert-${Date.now()}-${idx}`,
        })),
        projects: (parsedData.projects || []).map((proj, idx) => ({
          ...proj,
          id: proj.id || `proj-${Date.now()}-${idx}`,
          technologies: proj.technologies || [],
        })),
        languages: (parsedData.languages || []).map((lang, idx) => ({
          ...lang,
          id: lang.id || `lang-${Date.now()}-${idx}`,
        })),
        rawTextPreview: cleanText.substring(0, 300),
      };

      const audit = calculateCvAudit(cleanCvData);
      const achievements = cvToAchievements(cleanCvData, fileName);

      res.json({
        cvData: cleanCvData,
        achievements,
        pendingFields: audit.pendingFields,
        completedCount: audit.completedCount,
        totalChecks: audit.totalChecks,
        completenessScore: audit.completenessScore,
        engine: "gemini-4-hydrogen-function",
        fileName: fileName,
      });
    } catch (geminiErr: unknown) {
      const msg = geminiErr instanceof Error ? geminiErr.message : String(geminiErr || "");
      const upper = msg.toUpperCase();
      const isAuth =
        upper.includes("UNAUTHENTICATED") ||
        upper.includes("API_KEY_INVALID") ||
        upper.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") ||
        upper.includes("API KEY NOT VALID");
      const status = isAuth
        ? 401
        : upper.includes("PERMISSION_DENIED")
          ? 403
          : isGeminiRateLimitError(geminiErr)
            ? 429
            : upper.includes("NOT_FOUND")
              ? 404
              : 502;
      console.warn(`Error en Gemini AI Cloud Function (HTTP ${status}):`, msg.slice(0, 240));
      res.status(status).json({
        code: isAuth
          ? "GEMINI_API_KEY_INVALID"
          : status === 429
            ? "AI_RATE_LIMITED"
            : "GEMINI_UPSTREAM_ERROR",
        error: isAuth
          ? "La clave configurada para el análisis inteligente no es válida. Verifícala en Settings > Secrets."
          : status === 429
            ? "Se alcanzó el límite temporal de peticiones de IA. Espera unos instantes o usa el lector local."
            : "Error en el servicio de análisis inteligente. Puedes reintentar o usar el lector local.",
      });
    }
  }
);

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";

async function resolveVerifiedSlugOwner(uid: string, requestedSlug?: string): Promise<string> {
  const db = getFirestore(admin.app(), FIRESTORE_DATABASE_ID);
  const userSnap = await db.collection("users").doc(uid).get();
  const profileUsername =
    typeof userSnap.data()?.username === "string"
      ? userSnap.data()!.username.trim().toLowerCase()
      : "";

  const cleanRequested = typeof requestedSlug === "string" ? requestedSlug.trim().toLowerCase() : "";
  const candidate = cleanRequested || profileUsername;
  if (!candidate) {
    throw new Error("MISSING_SLUG: Configura tu slug público antes de sincronizar con Myfeedin.");
  }

  const validSlug = validateAgentId(candidate);
  if (profileUsername && profileUsername === validSlug) {
    return validSlug;
  }

  const showcaseSnap = await db.collection("publicShowcases").doc(validSlug).get();
  const showcaseData = showcaseSnap.data();
  if (showcaseData && (showcaseData.ownerId === uid || showcaseData.userId === uid)) {
    return validSlug;
  }

  throw new Error("FORBIDDEN_SLUG: No tienes permiso para gestionar este slug público.");
}

export const apiMyfeedin = onRequest(
  {
    cors: true,
    invoker: "public",
    maxInstances: 10,
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Acceso no autorizado. Se requiere iniciar sesión." });
      return;
    }

    const idToken = authHeader.split("Bearer ")[1].trim();
    let uid = "";
    try {
      const decoded = await admin.auth().verifyIdToken(idToken);
      uid = decoded.uid;
    } catch {
      res.status(401).json({ error: "Token de autenticación inválido o expirado." });
      return;
    }

    const path = (req.path || "").replace(/\/+$/, "");

    try {
      if ((req.method === "PUT" || req.method === "POST") && path.endsWith("/sync")) {
        const body = (req.body || {}) as Partial<MyfeedinSyncInput>;
        const slug = await resolveVerifiedSlugOwner(uid, body.slug);
        const agent = await syncCustomAgent({
          ...body,
          slug,
          displayName: typeof body.displayName === "string" ? body.displayName : slug,
        });
        res.status(200).json({ ok: true, agent });
        return;
      }

      if (req.method === "DELETE" && path.endsWith("/agent")) {
        const requestedSlug =
          (typeof req.query?.slug === "string" ? req.query.slug : "") ||
          (typeof req.body?.slug === "string" ? req.body.slug : "");
        const slug = await resolveVerifiedSlugOwner(uid, requestedSlug);
        const hard = req.query?.hard === "true";
        await removeCustomAgent(slug, hard);
        res.status(200).json({ ok: true, agentId: slug, status: hard ? "deleted" : "inactive" });
        return;
      }

      if (req.method === "GET" && path.endsWith("/tickets")) {
        const requestedSlug = typeof req.query?.slug === "string" ? req.query.slug : "";
        const slug = await resolveVerifiedSlugOwner(uid, requestedSlug);
        const status = typeof req.query?.status === "string" ? req.query.status : undefined;
        const limit = req.query?.limit ? Number(req.query.limit) : undefined;
        const offset = req.query?.offset ? Number(req.query.offset) : undefined;
        const result = await fetchAgentTickets(slug, { status, limit, offset });
        res.status(200).json(result);
        return;
      }

      res.status(404).json({ error: "Ruta de Myfeedin no encontrada." });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error interno en Myfeedin API.";
      const status = message.startsWith("FORBIDDEN_SLUG")
        ? 403
        : message.startsWith("INVALID_AGENT_ID") || message.startsWith("MISSING_SLUG")
          ? 400
          : message.startsWith("MYFEEDIN_CONFIG_MISSING")
            ? 503
            : 502;
      res.status(status).json({ error: message });
    }
  }
);

export { sendAuthEmail } from "./email/sendAuthEmail";
export { linkedinAuth } from "./auth/linkedinAuth";
export { parseJobOffer } from "./offers/parseJobOffer";
export { matchJobOffer } from "./offers/matchJobOffer";
export { validateCvAgainstOffer } from "./offers/validateCvAgainstOffer";
export {
  stripeCheckoutSession,
  stripeBillingPortal,
  stripeSyncSubscription,
  stripeWebhook,
} from "./billing/stripeBilling";



