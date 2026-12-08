import type {
  AuditFinding,
  CareerGoal,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../types";

export interface SemanticAuditRequestInput {
  user: UserProfile;
  experiences: WorkExperience[];
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
  careerGoals: CareerGoal[];
  language?: string;
}

export interface SemanticAuditResponse {
  findings: AuditFinding[];
  engine: string;
  cooldownMs: number;
}

export class SemanticAuditError extends Error {
  code?: string;
  status: number;
  cooldownRemainingMs?: number;

  constructor(
    message: string,
    status: number,
    code?: string,
    cooldownRemainingMs?: number
  ) {
    super(message);
    this.name = "SemanticAuditError";
    this.status = status;
    this.code = code;
    this.cooldownRemainingMs = cooldownRemainingMs;
  }
}

export async function runSemanticAuditRequest(
  input: SemanticAuditRequestInput,
  fetcher: typeof fetch = fetch
): Promise<SemanticAuditResponse> {
  const snapshot = {
    language: input.language === "en" ? "en" : "es",
    profile: {
      id: input.user.id,
      name: input.user.name,
      title: input.user.title || "",
      bio: input.user.bio || "",
      skills: (input.user.skills || []).map((s) => s.name),
    },
    experiences: input.experiences
      .filter((e) => !e.deletedAt)
      .slice(0, 20)
      .map((e) => ({
        id: e.id,
        company: e.company,
        role: e.role,
        startDate: e.startDate || "",
        endDate: e.endDate || "",
        isCurrent: Boolean(e.isCurrent),
        summary: e.summary || "",
        technologies: e.technologies || [],
      })),
    logs: input.logs
      .filter((l) => !l.deletedAt)
      .slice(0, 45)
      .map((l) => ({
        id: l.id,
        experienceId: l.experienceId,
        date: l.date,
        client: l.client,
        project: l.project,
        title: l.title,
        impact: l.impact,
        tags: l.tags || [],
        includeInCv: l.includeInCv,
      })),
    products: input.products.slice(0, 15).map((p) => ({
      id: p.id,
      title: p.title,
      tagline: p.tagline,
      description: p.description,
      techStack: p.techStack || [],
      isPublic: Boolean(p.isPublic),
    })),
    certifications: input.certifications.slice(0, 15).map((c) => ({
      id: c.id,
      name: c.name,
      issuer: c.issuer,
      issueDate: c.issueDate,
      expirationDate: c.expirationDate,
      skills: c.skills || [],
    })),
    careerGoals: input.careerGoals.slice(0, 15).map((g) => ({
      id: g.id,
      title: g.title,
      status: g.status,
      whyImportant: g.whyImportant,
    })),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  try {
    const res = await fetcher("/api/audit/semantic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: input.user.id,
        snapshot,
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      findings?: AuditFinding[];
      engine?: string;
      cooldownMs?: number;
      error?: string;
      code?: string;
      cooldownRemainingMs?: number;
    };

    if (!res.ok) {
      throw new SemanticAuditError(
        data.error || "No se pudo completar la revisión conceptual con IA.",
        res.status,
        data.code,
        data.cooldownRemainingMs
      );
    }

    return {
      findings: Array.isArray(data.findings) ? data.findings : [],
      engine: data.engine || "gemini-4-hydrogen",
      cooldownMs: Number(data.cooldownMs) || 25_000,
    };
  } catch (err) {
    if (err instanceof SemanticAuditError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new SemanticAuditError(
        "La revisión conceptual excedió el tiempo máximo de espera.",
        408,
        "AUDIT_TIMEOUT"
      );
    }
    throw new SemanticAuditError(
      "Error de red al conectar con el servicio de revisión semántica.",
      502,
      "AUDIT_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
