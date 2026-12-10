const MAX_CONTEXT_CHARS = 24_000;
const AGENT_ID_REGEX = /^[a-zA-Z0-9_-]{2,64}$/;

export interface MyfeedinServerConfig {
  apiBase: string;
  projectId: string;
  apiKey: string;
}

export interface MyfeedinSyncSkill {
  name: string;
  category?: string;
}

export interface MyfeedinSyncLog {
  date: string;
  client: string;
  project: string;
  category: string;
  title: string;
  impact: string;
  tags: string[];
  howApplied?: string;
}

export interface MyfeedinSyncProduct {
  title: string;
  tagline: string;
  description: string;
  liveUrl?: string;
  repoUrl?: string;
  techStack: string[];
  badge?: string;
}

export interface MyfeedinSyncCertification {
  name: string;
  issuer: string;
  issueDate: string;
  skills: string[];
}

export interface MyfeedinSyncInput {
  slug: string;
  displayName: string;
  role?: string;
  bio?: string;
  location?: string;
  availabilityStatus?: string;
  skills?: MyfeedinSyncSkill[];
  socialLinks?: Record<string, string | undefined>;
  logs?: MyfeedinSyncLog[];
  products?: MyfeedinSyncProduct[];
  certifications?: MyfeedinSyncCertification[];
}

export interface MyfeedinAgentTicket {
  id: string;
  projectId: string;
  agentId: string | null;
  agentName: string | null;
  type: string;
  title: string;
  description: string;
  userEmail: string;
  status: string;
  originUrl: string;
  createdAt: string;
  updatedAt: string;
}

function cleanEnvValue(raw: string | undefined): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Resolves Myfeedin server credentials strictly from server environment variables.
 */
export function resolveMyfeedinServerConfig(): MyfeedinServerConfig {
  const rawBaseUrl = cleanEnvValue(process.env.MYFEEDIN_BASE_URL) || "https://myfeedin.com";
  const normalizedBase = rawBaseUrl.replace(/\/+$/, "");
  const apiBase = normalizedBase.endsWith("/api/v1")
    ? normalizedBase
    : `${normalizedBase}/api/v1`;

  const projectId = cleanEnvValue(process.env.MYFEEDIN_PROJECT_ID);
  const apiKey = cleanEnvValue(process.env.MYFEEDIN_API_KEY);

  if (!projectId) {
    throw new Error("MYFEEDIN_CONFIG_MISSING: Falta configurar MYFEEDIN_PROJECT_ID en el servidor.");
  }
  if (!apiKey) {
    throw new Error("MYFEEDIN_CONFIG_MISSING: Falta configurar MYFEEDIN_API_KEY en el servidor.");
  }

  return { apiBase, projectId, apiKey };
}

export function validateAgentId(rawSlug: string): string {
  const slug = rawSlug.trim().toLowerCase();
  if (!AGENT_ID_REGEX.test(slug)) {
    throw new Error(
      "INVALID_AGENT_ID: El slug público debe tener entre 2 y 64 caracteres alfanuméricos, guiones o guiones bajos."
    );
  }
  return slug;
}

/**
 * Serializes a public GoalRecall portfolio into compact Markdown under 24,000 chars.
 */
export function serializePortfolioToMarkdown(input: MyfeedinSyncInput): string {
  const lines: string[] = [];
  const name = input.displayName.trim() || input.slug;

  lines.push(`# ${name}`);
  if (input.role?.trim()) lines.push(`**Rol:** ${input.role.trim()}`);
  if (input.location?.trim()) lines.push(`**Ubicación:** ${input.location.trim()}`);
  if (input.availabilityStatus?.trim()) {
    lines.push(`**Disponibilidad:** ${input.availabilityStatus.trim()}`);
  }

  if (input.bio?.trim()) {
    lines.push("", "## Resumen Profesional", input.bio.trim());
  }

  const skills = (input.skills || []).filter((s) => s.name?.trim());
  if (skills.length > 0) {
    lines.push("", "## Habilidades");
    lines.push(skills.map((s) => s.name.trim()).join(", "));
  }

  const products = input.products || [];
  if (products.length > 0) {
    lines.push("", "## Productos y Proyectos");
    for (const p of products) {
      const badge = p.badge ? ` [${p.badge}]` : "";
      lines.push(`### ${p.title}${badge}`);
      if (p.tagline?.trim()) lines.push(p.tagline.trim());
      if (p.description?.trim()) lines.push(p.description.trim());
      if (p.techStack?.length) lines.push(`- Stack: ${p.techStack.join(", ")}`);
      if (p.liveUrl?.trim()) lines.push(`- Demo/Web: ${p.liveUrl.trim()}`);
      if (p.repoUrl?.trim()) lines.push(`- Repo: ${p.repoUrl.trim()}`);
    }
  }

  const logs = input.logs || [];
  if (logs.length > 0) {
    lines.push("", "## Logros y Experiencia Verificada");
    for (const log of logs) {
      const header = `- **[${log.date || "s/f"}] ${log.client || "Proyecto"} — ${log.project || log.category}:** ${log.title}`;
      lines.push(header);
      if (log.impact?.trim()) lines.push(`  - Impacto: ${log.impact.trim()}`);
      if (log.howApplied?.trim()) lines.push(`  - Ejecución: ${log.howApplied.trim()}`);
      if (log.tags?.length) lines.push(`  - Tags: ${log.tags.join(", ")}`);
    }
  }

  const certs = input.certifications || [];
  if (certs.length > 0) {
    lines.push("", "## Certificaciones");
    for (const c of certs) {
      const skillsText = c.skills?.length ? ` (${c.skills.join(", ")})` : "";
      lines.push(`- **${c.name}** — ${c.issuer} (${c.issueDate})${skillsText}`);
    }
  }

  const socialEntries = Object.entries(input.socialLinks || {}).filter(
    ([, val]) => typeof val === "string" && val.trim().length > 0
  );
  if (socialEntries.length > 0) {
    lines.push("", "## Enlaces Públicos");
    for (const [key, val] of socialEntries) {
      lines.push(`- ${key}: ${val!.trim()}`);
    }
  }

  const fullMarkdown = lines.join("\n").trim();
  if (fullMarkdown.length <= MAX_CONTEXT_CHARS) {
    return fullMarkdown;
  }

  const suffix = "\n\n...(contexto compactado al límite de 24,000 caracteres)";
  return fullMarkdown.slice(0, MAX_CONTEXT_CHARS - suffix.length) + suffix;
}

export async function syncCustomAgent(input: MyfeedinSyncInput): Promise<unknown> {
  const config = resolveMyfeedinServerConfig();
  const agentId = validateAgentId(input.slug);
  const displayName = input.displayName.trim() || agentId;
  const structuredContext = serializePortfolioToMarkdown(input);

  const res = await fetch(
    `${config.apiBase}/projects/${encodeURIComponent(config.projectId)}/agents/${encodeURIComponent(agentId)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": config.apiKey,
      },
      body: JSON.stringify({
        displayName,
        role: input.role?.trim() || "Asistente de Portafolio",
        greeting: `¡Hola! Soy el asistente de ${displayName}. Pregúntame sobre sus logros, proyectos o déjale un recado directo.`,
        suggestions: [
          "¿Cuáles son sus logros más recientes?",
          "¿Qué proyectos o productos ha construido?",
          "Quiero dejarle un recado de contacto",
        ],
        systemInstructions:
          "Responde de forma natural, concisa y directa en el idioma del visitante, basándote exclusivamente en la información del portafolio Markdown sincronizado. No repitas párrafos ni resúmenes duplicados, y no inventes herramientas, enlaces, métricas ni capacidades que no aparezcan en el contexto. Si el visitante desea contactar o dejar un recado, ayúdalo amablemente a enviarlo desde este chat.",
        contextFormat: "markdown",
        structuredContext,
        inheritProjectKnowledge: false,
        status: "active",
        themeColor: "#E85D2A",
      }),
    }
  );

  const data = (await res.json().catch(() => ({}))) as {
    agent?: unknown;
    code?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      `Myfeedin Push API error (${res.status} ${data.code || ""}): ${data.error || res.statusText}`
    );
  }

  return data.agent ?? { agentId, status: "active" };
}

export async function removeCustomAgent(rawSlug: string, hard = false): Promise<void> {
  const config = resolveMyfeedinServerConfig();
  const agentId = validateAgentId(rawSlug);

  const res = await fetch(
    `${config.apiBase}/projects/${encodeURIComponent(config.projectId)}/agents/${encodeURIComponent(agentId)}${hard ? "?hard=true" : ""}`,
    {
      method: "DELETE",
      headers: {
        "X-API-Key": config.apiKey,
      },
    }
  );

  if (!res.ok && res.status !== 404) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      `Myfeedin Delete API error (${res.status}): ${data.error || res.statusText}`
    );
  }
}

export async function fetchAgentTickets(
  rawSlug: string,
  options?: { status?: string; limit?: number; offset?: number }
): Promise<{ tickets: MyfeedinAgentTicket[]; total: number; agentId: string }> {
  const config = resolveMyfeedinServerConfig();
  const agentId = validateAgentId(rawSlug);

  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));

  const qs = params.toString();
  const url = `${config.apiBase}/projects/${encodeURIComponent(config.projectId)}/agents/${encodeURIComponent(agentId)}/tickets${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, {
    headers: {
      "X-API-Key": config.apiKey,
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    tickets?: MyfeedinAgentTicket[];
    total?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      `Myfeedin Pull API error (${res.status}): ${data.error || res.statusText}`
    );
  }

  return {
    tickets: Array.isArray(data.tickets) ? data.tickets : [],
    total: typeof data.total === "number" ? data.total : 0,
    agentId,
  };
}
