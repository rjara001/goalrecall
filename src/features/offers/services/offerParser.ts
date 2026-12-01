import {
  JobOffer,
  OfferContractType,
  OfferModality,
  OfferParsedDraft,
  OfferRequirementCategory,
  OfferRequirementItem,
  OfferRequirementPriority,
  OfferSalaryExpectation,
  OfferSourceType,
} from "../../../types/offer";

export function normalizeRequirementKey(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
}

export function createManualRequirement(
  label: string,
  priority: OfferRequirementPriority = "must_have",
  category: OfferRequirementCategory = "general"
): OfferRequirementItem {
  const cleanLabel = label.trim().slice(0, 160);
  const normalizedKey = normalizeRequirementKey(cleanLabel);
  const slug = normalizedKey.replace(/\s+/g, "-").slice(0, 48) || "req";
  return {
    id: `req-${slug}-${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    normalizedKey,
    priority,
    category,
    source: "manual",
  };
}

interface KnownSkillSpec {
  canonical: string;
  category: OfferRequirementCategory;
  patterns: RegExp[];
}

const KNOWN_REQUIREMENT_CATALOG: KnownSkillSpec[] = [
  { canonical: "TypeScript", category: "stack", patterns: [/\btypescript\b/i] },
  { canonical: "JavaScript", category: "stack", patterns: [/\bjavascript\b/i, /\becmascript\b/i] },
  { canonical: "React", category: "stack", patterns: [/\breact(?:\.?js)?\b/i] },
  { canonical: "Next.js", category: "stack", patterns: [/\bnext\.?js\b/i] },
  { canonical: "Vue.js", category: "stack", patterns: [/\bvue(?:\.?js)?\b/i] },
  { canonical: "Angular", category: "stack", patterns: [/\bangular\b/i] },
  { canonical: "Node.js", category: "stack", patterns: [/\bnode(?:\.?js)?\b/i] },
  { canonical: "Python", category: "stack", patterns: [/\bpython\b/i] },
  { canonical: "Go / Golang", category: "stack", patterns: [/\bgolang\b/i, /\bgo\s+(?:lang|backend|microservices|services|developer)\b/i] },
  { canonical: "Java", category: "stack", patterns: [/\bjava\b(?!script)/i] },
  { canonical: "Kotlin", category: "stack", patterns: [/\bkotlin\b/i] },
  { canonical: "Rust", category: "stack", patterns: [/\brust\b/i] },
  { canonical: "C# / .NET", category: "stack", patterns: [/\bc#\b/i, /\b\.net\b/i, /\bdotnet\b/i] },
  { canonical: "Ruby on Rails", category: "stack", patterns: [/\bruby\s+on\s+rails\b/i, /\bruby\b/i] },
  { canonical: "PHP / Laravel", category: "stack", patterns: [/\bphp\b/i, /\blaravel\b/i] },
  { canonical: "SQL", category: "stack", patterns: [/\bsql\b/i] },
  { canonical: "PostgreSQL", category: "stack", patterns: [/\bpostgres(?:ql)?\b/i] },
  { canonical: "MySQL", category: "stack", patterns: [/\bmysql\b/i] },
  { canonical: "MongoDB", category: "stack", patterns: [/\bmongodb\b/i] },
  { canonical: "DynamoDB", category: "stack", patterns: [/\bdynamodb\b/i] },
  { canonical: "Firestore / Firebase", category: "stack", patterns: [/\bfirebase\b/i, /\bfirestore\b/i] },
  { canonical: "Redis", category: "stack", patterns: [/\bredis\b/i] },
  { canonical: "Elasticsearch", category: "stack", patterns: [/\belasticsearch\b/i] },
  { canonical: "Kafka", category: "architecture", patterns: [/\bkafka\b/i] },
  { canonical: "RabbitMQ", category: "architecture", patterns: [/\brabbitmq\b/i] },
  { canonical: "GraphQL", category: "stack", patterns: [/\bgraphql\b/i] },
  { canonical: "REST APIs", category: "architecture", patterns: [/\brest(?:ful)?\s+apis?\b/i, /\bapi\s+rest\b/i] },
  { canonical: "Microservicios", category: "architecture", patterns: [/\bmicroservic(?:es|ios)\b/i] },
  { canonical: "Sistemas Distribuidos", category: "architecture", patterns: [/\bdistributed\s+systems?\b/i, /\bsistemas\s+distribuidos\b/i] },
  { canonical: "AWS", category: "tooling", patterns: [/\baws\b/i, /\bamazon\s+web\s+services\b/i] },
  { canonical: "GCP", category: "tooling", patterns: [/\bgcp\b/i, /\bgoogle\s+cloud\b/i] },
  { canonical: "Azure", category: "tooling", patterns: [/\bazure\b/i] },
  { canonical: "Docker", category: "tooling", patterns: [/\bdocker\b/i] },
  { canonical: "Kubernetes", category: "tooling", patterns: [/\bkubernetes\b/i, /\bk8s\b/i] },
  { canonical: "Terraform", category: "tooling", patterns: [/\bterraform\b/i] },
  { canonical: "CI/CD", category: "tooling", patterns: [/\bci\s*\/\s*cd\b/i, /\bgithub\s+actions\b/i] },
  { canonical: "Tailwind CSS", category: "stack", patterns: [/\btailwind(?:\s*css)?\b/i] },
  { canonical: "Testing Automatizado", category: "tooling", patterns: [/\bjest\b/i, /\bvitest\b/i, /\bplaywright\b/i, /\bcypress\b/i, /\bunit\s+testing\b/i, /\bpruebas\s+unitarias\b/i] },
  { canonical: "Observabilidad", category: "architecture", patterns: [/\bdatadog\b/i, /\bprometheus\b/i, /\bgrafana\b/i, /\bopentelemetry\b/i, /\bobservabilit(?:y|dad)\b/i] },
  { canonical: "Seguridad / Auth", category: "architecture", patterns: [/\boauth\b/i, /\bjwt\b/i, /\bowasp\b/i, /\bsecurity\b/i, /\bseguridad\b/i] },
  { canonical: "Liderazgo Técnico", category: "leadership", patterns: [/\bmentoring\b/i, /\bmentorear\b/i, /\btech(?:nical)?\s+lead\b/i, /\bliderazgo\s+t[eé]cnico\b/i, /\barchitecture\s+reviews?\b/i] },
  { canonical: "Inglés Profesional", category: "language", patterns: [/\benglish\s+(?:fluent|b2|c1|c2|advanced|proficient)\b/i, /\bingl[eé]s\s+(?:avanzado|fluido|b2|c1|t[eé]cnico)\b/i] },
];

const URL_REGEX = /^https?:\/\/[^\s]+$/i;
const INLINE_URL_REGEX = /https?:\/\/[^\s)>]+/i;

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function humanizeSlug(slug: string): string | undefined {
  const cleaned = slug
    .replace(/[-_]+/g, " ")
    .replace(/\bjobs?\b/gi, "")
    .trim();
  if (!cleaned || cleaned.length < 2) return undefined;
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function inferCompanyFromUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split("/").filter(Boolean);

    if (
      (host.includes("greenhouse.io") ||
        host.includes("lever.co") ||
        host.includes("ashbyhq.com") ||
        host.includes("workable.com")) &&
      parts.length >= 1
    ) {
      return humanizeSlug(parts[0]);
    }
    if (host.includes("linkedin.com") || host.includes("wellfound.com")) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function extractExplicitLabel(text: string, labelPattern: RegExp): string | undefined {
  const match = text.match(labelPattern);
  if (!match || !match[1]) return undefined;
  const val = match[1].trim().replace(/\s+/g, " ");
  return val.length >= 2 && val.length <= 160 ? val : undefined;
}

function extractHeadlineRoleAndCompany(text: string): { role?: string; company?: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !URL_REGEX.test(l));

  if (lines.length === 0) return {};

  const first = lines[0];
  if (
    first.length <= 110 &&
    !/^(?:requisitos|requirements|responsabilidades|responsibilities|about us|sobre nosotros|descripción|description)\b/i.test(
      first
    ) &&
    !/^[-*•\d.]+\s+/.test(first)
  ) {
    const atMatch = first.match(/^(.{3,80}?)\s+(?:at|en|@)\s+([A-ZÀ-ÿ][\w.&' -]{1,60})$/i);
    if (atMatch) {
      const candidateRole = atMatch[1].trim();
      const candidateCompany = atMatch[2].replace(/\s*\(.*?\)\s*$/, "").trim();
      if (
        candidateCompany &&
        !/^(?:scale|least|home|production|producción|remoto|remote)$/i.test(candidateCompany)
      ) {
        return { role: candidateRole, company: candidateCompany };
      }
    }

    const pipeMatch = first.match(/^(.{3,80}?)\s+[|\-–]\s+(.{2,60})$/);
    if (pipeMatch) {
      const left = pipeMatch[1].trim();
      const right = pipeMatch[2].trim();
      if (/^(?:remote|remoto|hybrid|híbrido|hibrido|latam|usa|global)$/i.test(right)) {
        return { role: left };
      }
      if (/(?:engineer|developer|architect|lead|manager|designer|product|staff|senior|analyst)/i.test(left)) {
        return { role: left, company: right };
      }
    }

    if (
      /(?:engineer|developer|architect|lead|manager|designer|director|analyst|specialist|ingenier|desarrollador|arquitecto|líder|lider)/i.test(
        first
      )
    ) {
      return { role: first };
    }
  }

  return {};
}

function inferModality(text: string): OfferModality | undefined {
  const lower = text.toLowerCase();
  const hasHybrid = /\b(?:h[ií]brido|hybrid)\b/i.test(lower);
  const hasRemote = /\b(?:100%\s*remoto|fully\s*remote|remote|remoto|teletrabajo)\b/i.test(lower);
  const hasOnsite = /\b(?:presencial|on-?site|in-?office)\b/i.test(lower);

  if (hasHybrid && !hasOnsite) return "Híbrido";
  if (hasRemote && !hasHybrid && !hasOnsite) return "100% Remoto";
  if (hasOnsite && !hasRemote && !hasHybrid) return "Presencial";
  return undefined;
}

function inferContractType(text: string): OfferContractType | undefined {
  if (/\b(?:b2b|contractor)\b/i.test(text)) return "B2B / Contractor";
  if (/\bfreelance\b/i.test(text)) return "Freelance";
  if (/\b(?:indefinido|permanent\s+contract|contrato\s+indefinido)\b/i.test(text)) return "Indefinido";
  if (/\b(?:dependencia\s+directa|n[oó]mina|planilla|w-?2)\b/i.test(text)) return "Dependencia Directa";
  return undefined;
}

function inferSalary(text: string): OfferSalaryExpectation | undefined {
  const rangeMatch = text.match(
    /(USD|EUR|CLP|MXN|\$|€)\s*([\d.,]+)\s*(k)?\s*[-–a]+\s*(?:USD|EUR|CLP|MXN|\$|€)?\s*([\d.,]+)\s*(k)?(?:\s*(?:\/|per|por)?\s*(mes|mensual|month|monthly|año|anual|year|annual|hora|hour|hr))?/i
  );
  if (!rangeMatch) return undefined;

  const parseAmount = (raw: string, hasK?: string): number | undefined => {
    const clean = Number(raw.replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."));
    if (!Number.isFinite(clean) || clean <= 0) return undefined;
    return hasK ? Math.round(clean * 1000) : Math.round(clean);
  };

  const min = parseAmount(rangeMatch[2], rangeMatch[3]);
  const max = parseAmount(rangeMatch[4], rangeMatch[5]);
  if (!min && !max) return undefined;

  const rawCurrency = rangeMatch[1].toUpperCase();
  const currency = rawCurrency === "€" ? "EUR" : rawCurrency === "$" ? "USD" : rawCurrency;

  const unit = (rangeMatch[6] || "").toLowerCase();
  let period: OfferSalaryExpectation["period"] = "mensual";
  if (/año|anual|year|annual/.test(unit) || (min && min >= 30000 && currency !== "CLP")) {
    period = "anual";
  } else if (/hora|hour|hr/.test(unit)) {
    period = "hora";
  }

  return { min, max, currency, period };
}

function inferSummary(text: string): string | undefined {
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 40 && !/^[-*•]\s/.test(p) && !URL_REGEX.test(p));

  if (paragraphs.length === 0) return undefined;
  const candidate = paragraphs[0].replace(/\s+/g, " ").trim();
  return candidate.length > 500 ? `${candidate.slice(0, 497)}...` : candidate;
}

function extractRequirements(text: string): OfferRequirementItem[] {
  if (!text.trim()) return [];

  const found = new Map<string, OfferRequirementItem>();
  const addItem = (
    label: string,
    priority: OfferRequirementPriority,
    category: OfferRequirementCategory
  ) => {
    if (found.size >= 60) return;
    const clean = label.trim().replace(/[.;:,]+$/, "").slice(0, 160);
    if (clean.length < 2) return;
    const key = normalizeRequirementKey(clean);
    if (!key) return;
    const existing = found.get(key);
    if (!existing) {
      found.set(key, {
        id: `req-${key.replace(/\s+/g, "-").slice(0, 40)}-${found.size + 1}`,
        label: clean,
        normalizedKey: key,
        priority,
        category,
        source: "auto",
      });
    } else if (priority === "must_have" && existing.priority === "nice_to_have") {
      existing.priority = "must_have";
    }
  };

  // Pass 1: Scan known technical & architecture catalog with surrounding sentence context for priority
  const lines = text.split(/\r?\n/);
  let currentSectionPriority: OfferRequirementPriority = "must_have";
  let insideRequirementsSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^(?:nice\s*to\s*have|bonus|plus|deseable|opcional|preferred|valoramos)/i.test(line)) {
      currentSectionPriority = "nice_to_have";
      insideRequirementsSection = true;
      continue;
    }
    if (/^(?:requirements|requisitos|must\s*have|qualifications|lo\s+que\s+buscamos|stack|skills|perfil)/i.test(line)) {
      currentSectionPriority = "must_have";
      insideRequirementsSection = true;
      continue;
    }
    if (/^(?:benefits|beneficios|what\s+we\s+offer|ofrecemos|compensation|compensación|about\s+us)/i.test(line)) {
      insideRequirementsSection = false;
      continue;
    }

    const linePriority: OfferRequirementPriority = /\b(?:nice\s*to\s*have|plus|deseable|opcional|preferred)\b/i.test(
      line
    )
      ? "nice_to_have"
      : currentSectionPriority;

    for (const spec of KNOWN_REQUIREMENT_CATALOG) {
      if (spec.patterns.some((re) => re.test(line))) {
        addItem(spec.canonical, linePriority, spec.category);
      }
    }

    // Pass 2: Extract concise non-catalog requirement bullets inside Requirements/Nice-to-have sections
    if (insideRequirementsSection && /^[-*•]\s+/.test(line)) {
      const bullet = line.replace(/^[-*•]\s+/, "").trim();
      const matchedKnown = KNOWN_REQUIREMENT_CATALOG.some((spec) =>
        spec.patterns.some((re) => re.test(bullet))
      );
      if (!matchedKnown && bullet.length >= 6 && bullet.length <= 120) {
        addItem(bullet, linePriority, "general");
      }
    }
  }

  return Array.from(found.values());
}

export function parseOfferInput(input: {
  rawText?: string;
  url?: string;
}): OfferParsedDraft {
  const trimmedRaw = (input.rawText || "").trim();
  const explicitUrl = (input.url || "").trim();

  let detectedUrl: string | undefined =
    explicitUrl && isValidHttpUrl(explicitUrl) ? explicitUrl : undefined;

  let jdBody = trimmedRaw;
  if (!detectedUrl && URL_REGEX.test(trimmedRaw) && isValidHttpUrl(trimmedRaw)) {
    detectedUrl = trimmedRaw;
    jdBody = "";
  } else if (!detectedUrl) {
    const inlineMatch = trimmedRaw.match(INLINE_URL_REGEX);
    if (inlineMatch && isValidHttpUrl(inlineMatch[0])) {
      detectedUrl = inlineMatch[0];
    }
  }

  const hasText = jdBody.length > 0;
  const hasUrl = Boolean(detectedUrl);

  let sourceType: OfferSourceType = "manual";
  if (hasText && hasUrl) sourceType = "mixed";
  else if (hasText) sourceType = "pasted_text";
  else if (hasUrl) sourceType = "url";

  const headlineGuess = hasText ? extractHeadlineRoleAndCompany(jdBody) : {};

  const explicitCompany = hasText
    ? extractExplicitLabel(
        jdBody,
        /^(?:company|empresa|organization|organización|cliente|client)\s*[:\-–]\s*(.+)$/im
      )
    : undefined;
  const company =
    explicitCompany ||
    headlineGuess.company ||
    (detectedUrl ? inferCompanyFromUrl(detectedUrl) : undefined);

  const explicitRole = hasText
    ? extractExplicitLabel(
        jdBody,
        /^(?:role|title|position|puesto|cargo|vacante|job\s+title)\s*[:\-–]\s*(.+)$/im
      )
    : undefined;
  const role = explicitRole || headlineGuess.role;

  const location = hasText
    ? extractExplicitLabel(
        jdBody,
        /^(?:location|ubicaci[oó]n|based\s+in|timezone|zona\s+horaria)\s*[:\-–]\s*(.+)$/im
      )
    : undefined;

  const modality = hasText ? inferModality(jdBody) : undefined;
  const contractType = hasText ? inferContractType(jdBody) : undefined;
  const salaryExpectation = hasText ? inferSalary(jdBody) : undefined;
  const summary = hasText ? inferSummary(jdBody) : undefined;
  const requirements = hasText ? extractRequirements(jdBody) : [];

  const detectedFields: string[] = [];
  if (company) detectedFields.push("company");
  if (role) detectedFields.push("role");
  if (location) detectedFields.push("location");
  if (modality) detectedFields.push("modality");
  if (contractType) detectedFields.push("contractType");
  if (salaryExpectation) detectedFields.push("salaryExpectation");
  if (summary) detectedFields.push("summary");
  if (requirements.length > 0) detectedFields.push("requirements");
  if (detectedUrl) detectedFields.push("url");

  return {
    sourceType,
    rawInput: trimmedRaw,
    description: jdBody,
    url: detectedUrl,
    company,
    role,
    location,
    modality,
    contractType,
    salaryExpectation,
    summary,
    requirements,
    detectedFields,
    hasAnyContent: Boolean(trimmedRaw || detectedUrl),
  };
}

export function getOfferDisplayTitle(
  offer: Pick<JobOffer, "role" | "company" | "url" | "description" | "rawInput">
): { primaryTitle: string; secondarySubtitle?: string } {
  const role = offer.role?.trim();
  const company = offer.company?.trim();

  if (role && company) {
    return { primaryTitle: role, secondarySubtitle: company };
  }
  if (role) {
    return { primaryTitle: role };
  }
  if (company) {
    return { primaryTitle: company };
  }
  if (offer.url?.trim()) {
    try {
      const host = new URL(offer.url.trim()).hostname.replace(/^www\./, "");
      return { primaryTitle: `Vacante en ${host}`, secondarySubtitle: offer.url.trim() };
    } catch {
      return { primaryTitle: offer.url.trim().slice(0, 60) };
    }
  }
  const snippet = (offer.description || offer.rawInput || "")
    .trim()
    .split(/\r?\n/)[0]
    ?.slice(0, 72);
  return {
    primaryTitle: snippet || "Oferta sin título",
  };
}
