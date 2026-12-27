import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import {
  OfferAlignmentGap,
  OfferAlignmentMatch,
  OfferAlignmentPartial,
  OfferEvidenceRef,
  OfferHonestAlignment,
  OfferRequirementItem,
  OfferTailoredSelection,
} from "../../../types/offer";
import {
  compareLogEntriesByOrder,
  doesLogBelongToExperience,
  findLegacyUnlinkedBullets,
  isLogIncludedInCv,
} from "../../../utils/bulletToLogMapper";
import { normalizeSkillTokens } from "../../../utils/skillNormalizer";
import { collectAllCertifications } from "../../cv-export/services/cvExportBuilder";
import { normalizeRequirementKey } from "./offerParser";

export interface VaultContext {
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
}

const CANONICAL_ALIASES: Record<string, string[]> = {
  typescript: ["ts", "type script"],
  javascript: ["js", "ecmascript", "es6"],
  react: ["reactjs", "react.js"],
  "next.js": ["nextjs", "next"],
  "vue.js": ["vuejs", "vue"],
  "node.js": ["nodejs", "node"],
  "go / golang": ["golang", "go"],
  "c# / .net": ["c#", ".net", "dotnet", "asp.net"],
  "ruby on rails": ["rails", "ruby"],
  "php / laravel": ["php", "laravel"],
  postgresql: ["postgres", "psql", "pg"],
  "firestore / firebase": ["firebase", "firestore"],
  "rest apis": ["rest", "restful", "rest api", "api rest"],
  microservicios: ["microservices", "microservice", "microservicio"],
  "sistemas distribuidos": ["distributed systems", "distributed system", "alta concurrencia"],
  aws: ["amazon web services", "ec2", "s3", "lambda"],
  gcp: ["google cloud", "google cloud platform"],
  kubernetes: ["k8s"],
  "ci/cd": ["cicd", "github actions", "gitlab ci", "jenkins"],
  "tailwind css": ["tailwind", "tailwindcss"],
  "testing automatizado": ["jest", "vitest", "playwright", "cypress", "unit testing", "tdd"],
  observabilidad: ["datadog", "prometheus", "grafana", "opentelemetry", "observability"],
  "seguridad / auth": ["oauth", "jwt", "owasp", "security", "seguridad"],
  "liderazgo tecnico": ["tech lead", "technical lead", "mentoring", "mentorear", "liderazgo"],
  "ingles profesional": ["english", "ingles", "b2", "c1", "c2"],
  llms: [
    "llm",
    "large language model",
    "large language models",
    "modelos de lenguaje",
    "gemini",
    "gemini api",
    "genai",
    "openai",
    "anthropic",
    "claude",
    "litellm",
    "ai gateway",
  ],
  "agent development": [
    "ai agents",
    "ai agent",
    "multi-agent",
    "multi agent",
    "multiagent",
    "agentic",
    "google adk",
    "adk",
    "mcp",
    "model context protocol",
    "tool calling",
    "function calling",
    "langgraph",
    "agentes ia",
  ],
  "prompt engineering": [
    "system instructions",
    "system instruction",
    "system prompt",
    "prompt design",
    "prompting",
    "structured outputs",
    "responseschema",
    "few-shot",
  ],
};

interface TransferableRule {
  fromAny: string[];
  reason: string;
  residualGap: string;
}

const TRANSFERABLE_RULES: Record<string, TransferableRule[]> = {
  kafka: [
    {
      fromAny: ["rabbitmq", "redis", "sqs", "pubsub", "event driven"],
      reason: "Experiencia previa con mensajería asíncrona y colas distribuidas",
      residualGap: "No hay evidencia directa operando clusters de Apache Kafka",
    },
  ],
  dynamodb: [
    {
      fromAny: ["firestore / firebase", "firestore", "firebase", "mongodb", "nosql"],
      reason: "Experiencia práctica en bases de datos NoSQL orientadas a documentos/clave-valor",
      residualGap: "Falta modelado específico de particiones y GSI en DynamoDB",
    },
  ],
  mysql: [
    {
      fromAny: ["postgresql", "sql"],
      reason: "Base sólida en modelado relacional y optimización SQL",
      residualGap: "Sin mención explícita de administración o tuning específico de MySQL",
    },
  ],
  postgresql: [
    {
      fromAny: ["mysql", "sql"],
      reason: "Base sólida en bases relacionales y consultas SQL",
      residualGap: "Sin mención explícita de PostgreSQL en tu historial",
    },
  ],
  gcp: [
    {
      fromAny: ["aws", "azure", "firestore / firebase"],
      reason: "Experiencia equivalente operando infraestructura en nube pública",
      residualGap: "Sin evidencia directa con servicios administrados de Google Cloud",
    },
  ],
  aws: [
    {
      fromAny: ["gcp", "azure"],
      reason: "Experiencia equivalente operando arquitecturas en nube pública",
      residualGap: "Sin evidencia directa en servicios IAM/EC2/ECS de AWS",
    },
  ],
  azure: [
    {
      fromAny: ["aws", "gcp"],
      reason: "Experiencia equivalente en plataformas cloud",
      residualGap: "Sin evidencia directa en ecosistema Microsoft Azure",
    },
  ],
  "next.js": [
    {
      fromAny: ["react"],
      reason: "Dominio comprobado de React sobre el cual corre Next.js",
      residualGap: "No figura uso explícito de SSR/App Router en Next.js",
    },
  ],
  graphql: [
    {
      fromAny: ["rest apis", "api"],
      reason: "Experiencia diseñando e integrando contratos de APIs",
      residualGap: "No aparece diseño de schemas/resolvers GraphQL en la bóveda",
    },
  ],
  kubernetes: [
    {
      fromAny: ["docker", "ci/cd"],
      reason: "Experiencia con contenedores y automatización de despliegues",
      residualGap: "No hay evidencia operando orquestación directa en Kubernetes",
    },
  ],
  terraform: [
    {
      fromAny: ["docker", "kubernetes", "aws", "gcp", "ci/cd"],
      reason: "Experiencia en infraestructura cloud y automatización de entornos",
      residualGap: "No consta uso directo de módulos HCL en Terraform",
    },
  ],
  java: [
    {
      fromAny: ["kotlin"],
      reason: "Experiencia previa dentro del ecosistema JVM con Kotlin",
      residualGap: "No hay evidencia directa programando en Java",
    },
  ],
  "agent development": [
    {
      fromAny: ["llms", "rag", "ai gateway", "litellm", "gemini api"],
      reason: "Experiencia integrando LLMs, RAG o AI Gateways en flujos de producción",
      residualGap: "Sin mención explícita de orquestación o desarrollo de agentes bajo ese término",
    },
  ],
  "prompt engineering": [
    {
      fromAny: ["llms", "gemini api", "litellm", "rag", "ai gateway"],
      reason: "Experiencia práctica integrando LLMs y diseñando contexto o flujos de inferencia",
      residualGap: "Sin evidencia directa documentada de optimización/evaluación formal de prompts",
    },
  ],
  llms: [
    {
      fromAny: ["rag", "ai gateway", "mcp", "google adk", "multi-agent"],
      reason: "Experiencia construyendo arquitecturas y servicios sobre modelos generativos",
      residualGap: "Sin mención explícita de 'LLMs' en los términos registrados",
    },
  ],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsTerm(haystackNormalized: string, termNormalized: string): boolean {
  if (!haystackNormalized || !termNormalized) return false;
  if (termNormalized.length <= 2) {
    const regex = new RegExp(`(?:^|\\s)${escapeRegExp(termNormalized)}(?:$|\\s)`, "i");
    return regex.test(haystackNormalized);
  }
  const regex = new RegExp(`(?:^|\\s)${escapeRegExp(termNormalized)}(?:$|\\s)`, "i");
  if (regex.test(haystackNormalized)) return true;
  return termNormalized.length >= 5 && haystackNormalized.includes(termNormalized);
}

function resolveEffectiveRequirementKey(req: OfferRequirementItem): string {
  const fromLabel = normalizeRequirementKey(req.label || "");
  if (fromLabel) return fromLabel;
  return normalizeRequirementKey(req.normalizedKey || "");
}

function getSearchTermsForKey(normalizedKey: string): string[] {
  const terms = new Set<string>([normalizedKey]);
  const directAliases = CANONICAL_ALIASES[normalizedKey];
  if (directAliases) {
    directAliases.forEach((a) => terms.add(normalizeRequirementKey(a)));
  }
  for (const [canonical, aliases] of Object.entries(CANONICAL_ALIASES)) {
    const canonicalNorm = normalizeRequirementKey(canonical);
    if (
      canonicalNorm === normalizedKey ||
      aliases.some((a) => normalizeRequirementKey(a) === normalizedKey)
    ) {
      terms.add(canonicalNorm);
      aliases.forEach((a) => terms.add(normalizeRequirementKey(a)));
    }
  }
  return Array.from(terms).filter(Boolean);
}

interface IndexedVault {
  skills: { name: string; norm: string; source: "skill" | "cv" }[];
  experiences: { exp: WorkExperience; normText: string }[];
  logs: { log: LogEntry; normText: string }[];
  certs: { id: string; name: string; normText: string }[];
  allNormalizedTerms: Set<string>;
}

function buildVaultIndex(vault: VaultContext): IndexedVault {
  const skillsByLower = new Map<string, { name: string; norm: string; source: "skill" | "cv" }>();
  const addSkill = (raw: string | undefined, source: "skill" | "cv") => {
    for (const clean of normalizeSkillTokens(raw)) {
      const lower = clean.toLowerCase();
      if (!skillsByLower.has(lower)) {
        skillsByLower.set(lower, { name: clean, norm: normalizeRequirementKey(clean), source });
      }
    }
  };

  vault.user?.skills?.forEach((s) => addSkill(s.name, "skill"));
  vault.storedCv?.skills?.technical?.forEach((s) => addSkill(s, "cv"));
  vault.storedCv?.skills?.frameworks?.forEach((s) => addSkill(s, "cv"));
  vault.storedCv?.skills?.toolsCloud?.forEach((s) => addSkill(s, "cv"));
  vault.storedCv?.skills?.softSkills?.forEach((s) => addSkill(s, "cv"));

  const activeExps = vault.experiences.filter((e) => !e.deletedAt);
  activeExps.forEach((e) => e.technologies?.forEach((t) => addSkill(t, "skill")));

  const activeLogs = vault.logs.filter((l) => !l.deletedAt);
  const indexedExps = activeExps.map((exp) => {
    const unlinked = findLegacyUnlinkedBullets(
      exp,
      activeLogs.filter((l) => doesLogBelongToExperience(l, exp))
    );
    const fullText = [
      exp.role,
      exp.company,
      exp.summary,
      ...(exp.technologies || []),
      ...unlinked,
    ]
      .filter(Boolean)
      .join(" ");
    return { exp, normText: normalizeRequirementKey(fullText) };
  });

  const indexedLogs = activeLogs.map((log) => {
    const fullText = [
      log.project,
      log.title,
      log.logro,
      log.impact,
      log.howApplied,
      log.whatWasSought,
      log.whyImportant,
      log.description,
      ...(log.tags || []),
    ]
      .filter(Boolean)
      .join(" ");
    return { log, normText: normalizeRequirementKey(fullText) };
  });

  const indexedCerts = collectAllCertifications(vault.certifications, vault.storedCv).map(
    (c) => ({
      id: c.rawId || c.id,
      name: c.name,
      normText: normalizeRequirementKey(`${c.name} ${c.issuer}`),
    })
  );

  const allNormalizedTerms = new Set<string>();
  skillsByLower.forEach((s) => allNormalizedTerms.add(s.norm));

  return {
    skills: Array.from(skillsByLower.values()),
    experiences: indexedExps,
    logs: indexedLogs,
    certs: indexedCerts,
    allNormalizedTerms,
  };
}

function findDirectEvidence(
  req: OfferRequirementItem,
  index: IndexedVault
): OfferEvidenceRef[] {
  const effectiveKey = resolveEffectiveRequirementKey(req);
  const searchTerms = getSearchTermsForKey(effectiveKey);
  const refs: OfferEvidenceRef[] = [];

  for (const s of index.skills) {
    if (searchTerms.some((term) => s.norm === term || textContainsTerm(s.norm, term))) {
      refs.push({ kind: s.source, label: s.name });
      break;
    }
  }

  for (const cert of index.certs) {
    if (searchTerms.some((term) => textContainsTerm(cert.normText, term))) {
      refs.push({ kind: "certification", id: cert.id, label: cert.name });
    }
  }

  for (const item of index.logs) {
    if (searchTerms.some((term) => textContainsTerm(item.normText, term))) {
      refs.push({
        kind: "log",
        id: item.log.id,
        label: item.log.title || item.log.logro || item.log.project,
      });
    }
  }

  for (const item of index.experiences) {
    if (searchTerms.some((term) => textContainsTerm(item.normText, term))) {
      refs.push({
        kind: "experience",
        id: item.exp.id,
        label: `${item.exp.role} en ${item.exp.company}`,
      });
    }
  }

  return refs;
}

function findTransferableEvidence(
  req: OfferRequirementItem,
  index: IndexedVault
): { refs: OfferEvidenceRef[]; reason: string; residualGap: string } | null {
  const effectiveKey = resolveEffectiveRequirementKey(req);
  const rules = TRANSFERABLE_RULES[effectiveKey] ?? TRANSFERABLE_RULES[req.normalizedKey];
  if (!rules || rules.length === 0) return null;

  for (const rule of rules) {
    const refs: OfferEvidenceRef[] = [];
    for (const candidateKey of rule.fromAny) {
      const candidateTerms = getSearchTermsForKey(normalizeRequirementKey(candidateKey));

      for (const s of index.skills) {
        if (candidateTerms.some((term) => s.norm === term || textContainsTerm(s.norm, term))) {
          refs.push({ kind: s.source, label: s.name });
        }
      }
      for (const item of index.logs) {
        if (candidateTerms.some((term) => textContainsTerm(item.normText, term))) {
          refs.push({
            kind: "log",
            id: item.log.id,
            label: item.log.title || item.log.logro || item.log.project,
          });
        }
      }
      for (const item of index.experiences) {
        if (candidateTerms.some((term) => textContainsTerm(item.normText, term))) {
          refs.push({
            kind: "experience",
            id: item.exp.id,
            label: `${item.exp.role} en ${item.exp.company}`,
          });
        }
      }
    }

    if (refs.length > 0) {
      const uniqueRefs = refs.slice(0, 4);
      return {
        refs: uniqueRefs,
        reason: rule.reason,
        residualGap: rule.residualGap,
      };
    }
  }

  return null;
}

export function evaluateOfferAlignment(
  requirements: OfferRequirementItem[],
  vault: VaultContext,
  existingOffer?: Pick<JobOffer, "role" | "tailoredSelection" | "tailoredCv">
): {
  alignment: OfferHonestAlignment;
  suggestedSelection: OfferTailoredSelection;
} {
  const now = Date.now();
  const index = buildVaultIndex(vault);

  const matched: OfferAlignmentMatch[] = [];
  const partial: OfferAlignmentPartial[] = [];
  const gap: OfferAlignmentGap[] = [];

  const expHitScores = new Map<string, number>();
  const logHitScores = new Map<string, number>();
  const matchedSkillLabels: string[] = [];

  for (const req of requirements) {
    const directRefs = findDirectEvidence(req, index);
    if (directRefs.length > 0) {
      matched.push({
        requirementId: req.id,
        requirementLabel: req.label,
        priority: req.priority,
        matchedVia: directRefs.slice(0, 6),
        explanation: `Respaldado por ${directRefs.length} ${
          directRefs.length === 1 ? "evidencia real" : "evidencias reales"
        } en tu bóveda.`,
      });

      directRefs.forEach((ref) => {
        if (ref.kind === "experience" && ref.id) {
          expHitScores.set(ref.id, (expHitScores.get(ref.id) || 0) + 2);
        }
        if (ref.kind === "log" && ref.id) {
          logHitScores.set(ref.id, (logHitScores.get(ref.id) || 0) + 2);
        }
        if (ref.kind === "skill" || ref.kind === "cv") {
          matchedSkillLabels.push(ref.label);
        }
      });
      continue;
    }

    const transferable = findTransferableEvidence(req, index);
    if (transferable) {
      partial.push({
        requirementId: req.id,
        requirementLabel: req.label,
        priority: req.priority,
        transferableVia: transferable.refs,
        reason: transferable.reason,
        residualGap: transferable.residualGap,
      });
      transferable.refs.forEach((ref) => {
        if (ref.kind === "experience" && ref.id) {
          expHitScores.set(ref.id, (expHitScores.get(ref.id) || 0) + 1);
        }
        if (ref.kind === "log" && ref.id) {
          logHitScores.set(ref.id, (logHitScores.get(ref.id) || 0) + 1);
        }
      });
      continue;
    }

    gap.push({
      requirementId: req.id,
      requirementLabel: req.label,
      priority: req.priority,
      reason: `Sin evidencia registrada de "${req.label}" en tus experiencias, logros, skills o certificaciones.`,
    });
  }

  const alignment: OfferHonestAlignment = {
    evaluatedAt: now,
    matched,
    partial,
    gap,
    counts: {
      matched: matched.length,
      partial: partial.length,
      gap: gap.length,
      total: requirements.length,
    },
  };

  // Build non-mutating tailoredSelection strictly backed by real vault items (NEVER gaps)
  const activeExps = vault.experiences.filter((e) => !e.deletedAt);
  const activeLogs = vault.logs
    .filter((l) => !l.deletedAt)
    .sort(compareLogEntriesByOrder);

  const rankedExperiences = [...activeExps].sort((a, b) => {
    const scoreDiff = (expHitScores.get(b.id) || 0) - (expHitScores.get(a.id) || 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0);
  });

  const selectedExperienceIds = existingOffer?.tailoredSelection?.selectedExperienceIds
    ?.filter((id) => activeExps.some((e) => e.id === id))
    ?? rankedExperiences.map((e) => e.id);

  const defaultSelectedLogs = activeLogs
    .filter((l) => {
      if (requirements.length === 0) return isLogIncludedInCv(l);
      return (logHitScores.get(l.id) || 0) > 0 || isLogIncludedInCv(l);
    })
    .sort((a, b) => (logHitScores.get(b.id) || 0) - (logHitScores.get(a.id) || 0))
    .map((l) => l.id);

  const selectedLogIds = existingOffer?.tailoredSelection?.selectedLogIds
    ?.filter((id) => activeLogs.some((l) => l.id === id))
    ?? defaultSelectedLogs;

  const vaultSkillAllowlist = new Map<string, string>();
  index.skills.forEach((s) => vaultSkillAllowlist.set(s.name.toLowerCase(), s.name));

  const orderedRealSkills: string[] = [];
  const seenSkillLower = new Set<string>();
  const pushVaultSkill = (candidate: string) => {
    const realName = vaultSkillAllowlist.get(candidate.trim().toLowerCase());
    if (!realName) return;
    const key = realName.toLowerCase();
    if (!seenSkillLower.has(key)) {
      seenSkillLower.add(key);
      orderedRealSkills.push(realName);
    }
  };

  if (existingOffer?.tailoredSelection?.highlightedSkillNames?.length) {
    existingOffer.tailoredSelection.highlightedSkillNames.forEach(pushVaultSkill);
  } else {
    matchedSkillLabels.forEach(pushVaultSkill);
    index.skills.forEach((s) => pushVaultSkill(s.name));
  }

  const allCerts = collectAllCertifications(vault.certifications, vault.storedCv);

  const suggestedSelection: OfferTailoredSelection = {
    headline:
      existingOffer?.tailoredSelection?.headline ||
      existingOffer?.tailoredCv?.headline ||
      existingOffer?.role ||
      vault.user?.title ||
      vault.storedCv?.contact?.headline ||
      undefined,
    targetSummary:
      existingOffer?.tailoredSelection?.targetSummary ||
      existingOffer?.tailoredCv?.targetSummary ||
      undefined,
    selectedExperienceIds,
    selectedLogIds,
    selectedAchievementIds: [...selectedLogIds],
    parallelHandlingMode: existingOffer?.tailoredSelection?.parallelHandlingMode,
    experienceOrder:
      existingOffer?.tailoredSelection?.experienceOrder ||
      rankedExperiences.map((e) => e.id),
    logOrderByExperience: existingOffer?.tailoredSelection?.logOrderByExperience,
    highlightedSkillNames: orderedRealSkills.slice(0, 18),
    selectedCertificationIds:
      existingOffer?.tailoredSelection?.selectedCertificationIds ||
      allCerts.map((c) => c.id),
    updatedAt: now,
  };

  return { alignment, suggestedSelection };
}

/**
 * Filters a VaultContext down to the exact curated subset of experiences, logs,
 * skills, and certifications selected for an offer (mirroring CvExportDocument).
 */
export function filterVaultContextForSelection(
  vault: VaultContext,
  selection?: OfferTailoredSelection | null
): VaultContext {
  if (!selection) return vault;

  const activeExps = vault.experiences.filter((e) => !e.deletedAt);
  const selectedExpSet =
    selection.selectedExperienceIds !== undefined
      ? new Set(selection.selectedExperienceIds)
      : null;

  const filteredExperiences = selectedExpSet
    ? activeExps.filter((e) => selectedExpSet.has(e.id))
    : activeExps;

  const selectedExpIdSet = new Set(filteredExperiences.map((e) => e.id));

  const rawSelectedLogIds =
    selection.selectedLogIds !== undefined
      ? selection.selectedLogIds
      : selection.selectedAchievementIds;
  const selectedLogSet =
    rawSelectedLogIds !== undefined ? new Set(rawSelectedLogIds) : null;

  const filteredLogs = vault.logs.filter((l) => {
    if (l.deletedAt) return false;
    if (selectedLogSet && !selectedLogSet.has(l.id)) return false;
    if (selectedExpSet) {
      return filteredExperiences.some((exp) => doesLogBelongToExperience(l, exp));
    }
    return true;
  });

  const highlightedSkillSet =
    selection.highlightedSkillNames !== undefined
      ? new Set(
          selection.highlightedSkillNames
            .flatMap((s) => normalizeSkillTokens(s))
            .map((s) => s.toLowerCase())
        )
      : null;

  const filterSkills = (list: string[] | undefined): string[] => {
    if (!Array.isArray(list)) return [];
    if (!highlightedSkillSet) return list;
    return list.filter((raw) =>
      normalizeSkillTokens(raw).some((t) => highlightedSkillSet.has(t.toLowerCase()))
    );
  };

  const filteredUser: UserProfile | null = vault.user
    ? {
        ...vault.user,
        skills: highlightedSkillSet
          ? (vault.user.skills || []).filter((s) =>
              normalizeSkillTokens(s.name).some((t) =>
                highlightedSkillSet.has(t.toLowerCase())
              )
            )
          : vault.user.skills,
      }
    : null;

  const selectedCertSet =
    selection.selectedCertificationIds !== undefined
      ? new Set(selection.selectedCertificationIds)
      : null;

  const filteredCerts = selectedCertSet
    ? vault.certifications.filter(
        (c) => selectedCertSet.has(`cert:${c.id}`) || selectedCertSet.has(c.id)
      )
    : vault.certifications;

  const filteredStoredCv: ExtractedCvData | null = vault.storedCv
    ? {
        ...vault.storedCv,
        skills: {
          technical: filterSkills(vault.storedCv.skills?.technical),
          frameworks: filterSkills(vault.storedCv.skills?.frameworks),
          toolsCloud: filterSkills(vault.storedCv.skills?.toolsCloud),
          softSkills: filterSkills(vault.storedCv.skills?.softSkills),
        },
        certifications: selectedCertSet
          ? (vault.storedCv.certifications || []).filter((c, idx) =>
              selectedCertSet.has(`cvcert:${c.id || idx}`)
            )
          : vault.storedCv.certifications,
      }
    : null;

  const scopedExperiences = filteredExperiences.map((exp) =>
    highlightedSkillSet && Array.isArray(exp.technologies)
      ? {
          ...exp,
          technologies: exp.technologies.filter(
            (t) =>
              normalizeSkillTokens(t).some((tok) =>
                highlightedSkillSet.has(tok.toLowerCase())
              ) || selectedExpIdSet.has(exp.id)
          ),
        }
      : exp
  );

  return {
    user: filteredUser,
    experiences: scopedExperiences,
    logs: filteredLogs,
    certifications: filteredCerts,
    storedCv: filteredStoredCv,
  };
}

export function evaluateSelectionAlignment(
  requirements: OfferRequirementItem[],
  vault: VaultContext,
  selection?: OfferTailoredSelection | null
): OfferHonestAlignment {
  const scopedVault = filterVaultContextForSelection(vault, selection);
  return evaluateOfferAlignment(requirements, scopedVault).alignment;
}
