import { GoogleGenAI, Type } from "@google/genai";
import type {
  AuditDimension,
  AuditEntityKind,
  AuditEntityRef,
  AuditFinding,
  AuditSeverity,
} from "../../src/types";
import { resolveConfiguredGeminiApiKey } from "./geminiCvService";

export const GEMINI_AUDIT_MODEL = "gemini-4-hydrogen";

export interface SemanticAuditSnapshotInput {
  language?: string;
  profile: {
    id: string;
    name: string;
    title: string;
    bio: string;
    skills: string[];
  };
  experiences: Array<{
    id: string;
    company: string;
    role: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    summary: string;
    technologies: string[];
  }>;
  logs: Array<{
    id: string;
    experienceId?: string;
    date: string;
    client: string;
    project: string;
    title: string;
    impact: string;
    tags: string[];
    includeInCv?: boolean;
  }>;
  products: Array<{
    id: string;
    title: string;
    tagline: string;
    description: string;
    techStack: string[];
    isPublic: boolean;
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuer: string;
    issueDate: string;
    expirationDate?: string;
    skills: string[];
  }>;
  careerGoals: Array<{
    id: string;
    title: string;
    status: string;
    whyImportant?: string;
  }>;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getAuditGeminiClient(): GoogleGenAI {
  const apiKey = resolveConfiguredGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

const AUDIT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          severity: { type: Type.STRING },
          dimension: { type: Type.STRING },
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          recommendation: { type: Type.STRING },
          entityRefs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                kind: { type: Type.STRING },
                id: { type: Type.STRING },
              },
              required: ["kind", "id"],
            },
          },
        },
        required: ["severity", "dimension", "title", "explanation", "recommendation", "entityRefs"],
      },
    },
  },
  required: ["findings"],
};

const VALID_SEVERITIES = new Set<AuditSeverity>(["critical", "warning", "suggestion"]);
const VALID_DIMENSIONS = new Set<AuditDimension>(["dates", "achievements", "concepts", "links"]);

function hashShort(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export async function runSemanticAuditWithGemini(
  snapshot: SemanticAuditSnapshotInput
): Promise<AuditFinding[]> {
  const ai = getAuditGeminiClient();

  const knownEntities = new Map<string, AuditEntityRef>();
  knownEntities.set(`profile:${snapshot.profile.id}`, {
    kind: "profile",
    id: snapshot.profile.id,
    label: snapshot.profile.title || snapshot.profile.name || "Perfil profesional",
  });
  for (const exp of snapshot.experiences) {
    knownEntities.set(`experience:${exp.id}`, {
      kind: "experience",
      id: exp.id,
      label: `${exp.company} · ${exp.role}`,
      sublabel: exp.startDate || undefined,
    });
  }
  for (const log of snapshot.logs) {
    knownEntities.set(`log:${log.id}`, {
      kind: "log",
      id: log.id,
      label: log.title.slice(0, 72),
      sublabel: [log.client, log.date].filter(Boolean).join(" · ") || undefined,
    });
  }
  for (const prod of snapshot.products) {
    knownEntities.set(`product:${prod.id}`, {
      kind: "product",
      id: prod.id,
      label: prod.title,
    });
  }
  for (const cert of snapshot.certifications) {
    knownEntities.set(`certification:${cert.id}`, {
      kind: "certification",
      id: cert.id,
      label: cert.name,
      sublabel: cert.issuer,
    });
  }
  for (const goal of snapshot.careerGoals) {
    knownEntities.set(`career_goal:${goal.id}`, {
      kind: "career_goal",
      id: goal.id,
      label: goal.title,
    });
  }

  const language = snapshot.language === "en" ? "en" : "es";
  const systemInstruction =
    language === "en"
      ? `You are a strict career narrative & technical consistency auditor. Inspect the structured career vault JSON and identify ONLY real semantic, conceptual, seniority, terminology, or achievement-clarity inconsistencies that cannot be caught by simple math checks.
STRICT RULES:
1. NEVER invent entity IDs. Only reference exact (kind, id) pairs present in the input JSON.
2. NEVER flag intentional parallel work (e.g. consulting alongside a main job) or career gaps as errors.
3. Experiences define the timeline: ONLY compare experience ranges for timeline overlaps, NEVER flag achievement (log) dates as overlaps.
4. Logs without an experienceId are NOT part of the exported CV (deterministic rules already warn about this): do NOT treat unlinked logs as CV content.
5. NEVER rewrite achievements or invent metrics. Explain concisely what conflicts and how the user can verify it.
6. Keep findings high-signal (at most 8 findings). If everything is coherent, return an empty findings array.`
      : `Eres un auditor estricto de coherencia narrativa y consistencia técnica profesional. Analiza el JSON estructurado de la bóveda profesional e identifica ÚNICAMENTE contradicciones semánticas, conceptuales, de seniority, terminología o falta de claridad/respaldo real en los logros que no detecta una regla matemática simple.
REGLAS ESTRICTAS:
1. JAMÁS inventes IDs de registros. Cada hallazgo debe citar pares exactos (kind, id) presentes en el JSON recibido.
2. NUNCA marques como error el trabajo paralelo intencional (ej. consultoría + empleo principal) ni las pausas o brechas entre empleos.
3. La experiencia manda en la línea de tiempo: SOLO las experiencias definen solapamientos temporales; NUNCA señales fechas de logros como solapamientos.
4. Los logros sin experienceId NO forman parte del CV exportado (la regla determinista ya lo advierte): NO los trates como contenido del CV.
5. NUNCA inventes métricas ni reescribas la historia; describe con precisión qué concepto o relato entra en tensión y qué debería revisar el usuario.
6. Devuelve solo hallazgos de alto valor (máximo 8). Si todo es coherente, devuelve findings: []. Responde siempre en español claro.`;

  const response = await ai.models.generateContent({
    model: GEMINI_AUDIT_MODEL,
    contents: `Audita la coherencia conceptual, de seniority, de stack y de narrativa del siguiente historial:\n\n${JSON.stringify(
      snapshot
    )}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: AUDIT_RESPONSE_SCHEMA,
    },
  });

  const rawText = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawText) as {
    findings?: Array<{
      severity?: string;
      dimension?: string;
      title?: string;
      explanation?: string;
      recommendation?: string;
      entityRefs?: Array<{ kind?: string; id?: string }>;
    }>;
  };

  const rawFindings = Array.isArray(parsed.findings) ? parsed.findings : [];
  const results: AuditFinding[] = [];

  for (const item of rawFindings.slice(0, 8)) {
    const title = String(item.title || "").trim();
    const explanation = String(item.explanation || "").trim();
    const recommendation = String(item.recommendation || "").trim();
    if (!title || !explanation) continue;

    const severity: AuditSeverity = VALID_SEVERITIES.has(item.severity as AuditSeverity)
      ? (item.severity as AuditSeverity)
      : "suggestion";
    const dimension: AuditDimension = VALID_DIMENSIONS.has(item.dimension as AuditDimension)
      ? (item.dimension as AuditDimension)
      : "concepts";

    const verifiedRefs: AuditEntityRef[] = [];
    const seenKeys = new Set<string>();
    for (const ref of item.entityRefs || []) {
      const key = `${String(ref.kind || "")}:${String(ref.id || "")}`;
      const matched = knownEntities.get(key);
      if (matched && !seenKeys.has(key)) {
        seenKeys.add(key);
        verifiedRefs.push(matched);
      }
    }

    if (verifiedRefs.length === 0) {
      const profileRef = knownEntities.get(`profile:${snapshot.profile.id}`);
      if (profileRef) verifiedRefs.push(profileRef);
    }

    const entitySignature = verifiedRefs
      .map((r) => `${r.kind}:${r.id}`)
      .sort()
      .join("+");
    const ruleId = `ai_semantic_${hashShort(title.toLowerCase())}`;
    const findingKey = `${ruleId}__${entitySignature || "global"}`;
    const fingerprint = hashShort(`${findingKey}|${explanation}`);

    results.push({
      id: `${findingKey}__${fingerprint}`,
      ruleId,
      findingKey,
      fingerprint,
      severity,
      dimension,
      source: "ai",
      title,
      explanation,
      recommendation:
        recommendation ||
        "Revisa los registros citados en su editor correspondiente para confirmar la coherencia.",
      entities: verifiedRefs,
    });
  }

  return results;
}
