import { describe, expect, it } from "bun:test";
import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import {
  buildJobOfferCreatePayload,
  docToJobOffer,
} from "../../../utils/firestore/sanitizer";
import { createManualRequirement, parseOfferInput } from "./offerParser";
import { buildRequirementsFromParsedOffer } from "./offerAiParser";
import {
  evaluateOfferAlignment,
  evaluateSelectionAlignment,
  VaultContext,
} from "./honestAlignmentEngine";
import { getOfferEntitlements, MAX_FREE_FOCUSED_OFFERS } from "./offerEntitlements";
import { buildCanonicalCvDocumentForOffer } from "./offerToCvExportBridge";
import {
  buildCvValidationSnapshotFromDocument,
  buildOfferAiUsage,
  buildVaultMatchSummary,
} from "./offerAiParser";
import type { CvExportDocument } from "../../cv-export/types";
import { ALL_OFFER_STATUSES, getOfferStatusLabel } from "../components/OfferStatusMeta";

const mockUser: UserProfile = {
  id: "user-1",
  name: "Rafael Jara",
  email: "rafa@example.com",
  avatar: "",
  title: "Senior Backend Engineer",
  bio: "Backend engineer focused on distributed APIs and PostgreSQL.",
  location: "Santiago, CL",
  skills: [
    { name: "TypeScript", category: "Languages" },
    { name: "Node.js", category: "Frameworks" },
    { name: "PostgreSQL", category: "Languages" },
    { name: "Redis", category: "Cloud/DevOps" },
    { name: "RabbitMQ", category: "Architecture" },
  ],
  plan: "free",
};

const mockExperiences: WorkExperience[] = [
  {
    id: "exp-1",
    company: "Fintech Alpha",
    role: "Lead Backend Developer",
    startDate: "2023-01",
    isCurrent: true,
    technologies: ["TypeScript", "Node.js", "PostgreSQL", "Docker"],
    bullets: ["Designed idempotent payment pipeline using RabbitMQ and Redis"],
    createdAt: 1000,
    updatedAt: 1000,
  },
  {
    id: "exp-2",
    company: "Retail Beta",
    role: "Full Stack Engineer",
    startDate: "2020-03",
    endDate: "2022-12",
    technologies: ["React", "TypeScript", "SQL"],
    bullets: ["Built analytics portal in React"],
    createdAt: 900,
    updatedAt: 900,
  },
];

const mockLogs: LogEntry[] = [
  {
    id: "log-1",
    experienceId: "exp-1",
    date: "2025-05-10",
    client: "Fintech Alpha",
    project: "Payments Core",
    category: "Architecture 🏗️",
    title: "Reduced checkout p99 latency by 65% with Redis caching and PostgreSQL indexing",
    impact: "65% lower p99 latency",
    tags: ["#Redis", "#PostgreSQL", "#TypeScript"],
    isPublic: false,
    includeInCv: true,
    createdAt: 1000,
    updatedAt: 1000,
  },
  {
    id: "log-2",
    experienceId: "exp-2",
    date: "2022-04-01",
    client: "Retail Beta",
    project: "Storefront",
    category: "Feature ✨",
    title: "Implemented React dashboard with real-time filters",
    impact: "2x faster reporting",
    tags: ["#React", "#TypeScript"],
    isPublic: true,
    includeInCv: true,
    createdAt: 900,
    updatedAt: 900,
  },
];

const mockCerts: TechnicalCertification[] = [
  {
    id: "cert-1",
    name: "AWS Certified Developer Associate",
    issuer: "Amazon Web Services",
    issueDate: "2024",
    skills: ["AWS"],
    isPublic: true,
    createdAt: 1000,
    updatedAt: 1000,
  },
];

const mockVault: VaultContext = {
  user: mockUser,
  experiences: mockExperiences,
  logs: mockLogs,
  certifications: mockCerts,
  storedCv: null as ExtractedCvData | null,
};

describe("Offers Sanitizer (zero invented defaults)", () => {
  it("allows creating an offer with only a URL and no company/role/modality", () => {
    const payload = buildJobOfferCreatePayload(
      {
        description: "",
        url: "https://boards.greenhouse.io/acme/jobs/123",
        sourceType: "url",
        status: "saved",
      },
      "user-1",
      "offer-1"
    ) as Record<string, unknown>;

    expect(payload.company).toBeUndefined();
    expect(payload.role).toBeUndefined();
    expect(payload.modality).toBeUndefined();
    expect(payload.contractType).toBeUndefined();
    expect(payload.status).toBe("saved");

    const hydrated = docToJobOffer(
      { ...payload, createdAt: 1000, updatedAt: 1000 },
      "offer-1"
    );
    expect(hydrated.company).toBeUndefined();
    expect(hydrated.role).toBeUndefined();
    expect(hydrated.modality).toBeUndefined();
    expect(hydrated.contractType).toBeUndefined();
  });

  it("rejects completely empty offers", () => {
    expect(() =>
      buildJobOfferCreatePayload({ description: "   ", status: "saved" }, "user-1", "offer-empty")
    ).toThrow();
  });

  it("exposes the 6 pipeline statuses and normalizes legacy offered/accepted statuses to advanced", () => {
    expect(ALL_OFFER_STATUSES).toEqual([
      "saved",
      "applied",
      "interviewing",
      "advanced",
      "rejected",
      "archived",
    ]);
    expect(ALL_OFFER_STATUSES.map((s) => getOfferStatusLabel(s, "es"))).toEqual([
      "Guardada",
      "Enviada",
      "En entrevistas",
      "Avanzada",
      "Rechazada",
      "Archivada",
    ]);

    const legacyOffered = docToJobOffer(
      { description: "Role", status: "offered", createdAt: 1000, updatedAt: 1000 },
      "offer-legacy-1"
    );
    const legacyAccepted = docToJobOffer(
      { description: "Role", status: "accepted", createdAt: 1000, updatedAt: 1000 },
      "offer-legacy-2"
    );
    expect(legacyOffered.status).toBe("advanced");
    expect(legacyAccepted.status).toBe("advanced");
  });
});

describe("offerParser (tolerant ingestion)", () => {
  it("extracts fields when present and leaves ambiguous metadata undefined", () => {
    const draft = parseOfferInput({
      rawText: `Staff Backend Engineer at Stripe
Location: LatAm
Modalidad: 100% Remoto
USD 8000 - 10500 / mes

Requirements:
- Strong experience in TypeScript, Node.js, PostgreSQL and Kafka.
- Java microservices is required.
Nice to have:
- Terraform experience.`,
    });

    expect(draft.hasAnyContent).toBe(true);
    expect(draft.role).toBe("Staff Backend Engineer");
    expect(draft.company).toBe("Stripe");
    expect(draft.modality).toBe("100% Remoto");
    expect(draft.contractType).toBeUndefined();
    expect(draft.salaryExpectation?.min).toBe(8000);
    expect(draft.salaryExpectation?.max).toBe(10500);
    expect(draft.salaryExpectation?.currency).toBe("USD");
    const keys = draft.requirements.map((r) => r.label);
    expect(keys).toContain("TypeScript");
    expect(keys).toContain("Java");
    const tf = draft.requirements.find((r) => r.label === "Terraform");
    expect(tf?.priority).toBe("nice_to_have");
  });

  it("handles sparse URL or short note cleanly with empty requirements and no errors", () => {
    const urlOnly = parseOfferInput({ url: "https://www.linkedin.com/jobs/view/987654" });
    expect(urlOnly.hasAnyContent).toBe(true);
    expect(urlOnly.requirements).toEqual([]);
    expect(urlOnly.company).toBeUndefined();
    expect(urlOnly.role).toBeUndefined();

    const sparseText = parseOfferInput({ rawText: "Oportunidad recomendada por contacto" });
    expect(sparseText.hasAnyContent).toBe(true);
    expect(sparseText.requirements).toEqual([]);
    expect(sparseText.company).toBeUndefined();
    expect(sparseText.role).toBeUndefined();

    const empty = parseOfferInput({ rawText: "   ", url: "" });
    expect(empty.hasAnyContent).toBe(false);
  });
});

describe("honestAlignmentEngine (cero humo)", () => {
  it("separates matched, partial transferable, and explicit gaps without ever injecting gaps into tailoredSelection", () => {
    const reqs = [
      createManualRequirement("TypeScript"),
      createManualRequirement("PostgreSQL"),
      createManualRequirement("Kafka"), // transferable via RabbitMQ + Redis
      createManualRequirement("Java"),  // absent -> strict gap!
    ];

    const { alignment, suggestedSelection } = evaluateOfferAlignment(reqs, mockVault);

    expect(alignment.matched.map((m) => m.requirementLabel)).toEqual([
      "TypeScript",
      "PostgreSQL",
    ]);
    expect(alignment.partial.map((p) => p.requirementLabel)).toEqual(["Kafka"]);
    expect(alignment.partial[0].residualGap).toContain("Kafka");
    expect(alignment.gap.map((g) => g.requirementLabel)).toEqual(["Java"]);
    expect(alignment.counts).toEqual({
      matched: 2,
      partial: 1,
      gap: 1,
      total: 4,
    });

    const skillsLower = suggestedSelection.highlightedSkillNames.map((s) => s.toLowerCase());
    expect(skillsLower).toContain("typescript");
    expect(skillsLower).toContain("postgresql");
    expect(skillsLower).not.toContain("java");
    expect(skillsLower).not.toContain("kafka");
  });

  it("returns empty alignment without throwing when requirements list is empty", () => {
    const { alignment, suggestedSelection } = evaluateOfferAlignment([], mockVault);
    expect(alignment.counts).toEqual({ matched: 0, partial: 0, gap: 0, total: 0 });
    expect(suggestedSelection.selectedExperienceIds.length).toBeGreaterThan(0);
    expect(suggestedSelection.selectedLogIds.length).toBeGreaterThan(0);
  });

  it("normalizes AI stack keys with spaces and matches AI/agent/LLM equivalents including legacy unspaced keys", () => {
    const builtReqs = buildRequirementsFromParsedOffer({
      publishedAt: null,
      company: "Anthropic",
      role: "Forward Deployed Engineer",
      seniority: "senior",
      workMode: "hybrid",
      locations: ["San Francisco"],
      salary: { min: null, max: null, currency: null, period: null, raw: null },
      stack: {
        core: ["Python", "LLMs"],
        aiTools: ["Agent development", "Prompt engineering"],
        niceToHave: [],
      },
      benefits: [],
      highlights: [],
      redFlags: [],
    });

    expect(builtReqs.map((r) => r.normalizedKey)).toEqual([
      "python",
      "llms",
      "agent development",
      "prompt engineering",
    ]);

    const aiVault: VaultContext = {
      user: { ...mockUser, skills: [{ name: "Python", category: "Languages" }] },
      experiences: [
        {
          id: "exp-ai",
          company: "GoalRecall Labs",
          role: "AI Engineer",
          startDate: "2025-01",
          endDate: "",
          isCurrent: true,
          summary: "Orquestación multi-agente con Google ADK y MCP.",
          bullets: [],
          technologies: ["Python", "Google ADK", "MCP", "LiteLLM"],
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      logs: [
        {
          id: "log-gateway",
          experienceId: "exp-ai",
          date: "2025-06-01",
          client: "GoalRecall Labs",
          project: "AI Gateway",
          category: "Architecture",
          title: "Router unificado sobre Gemini API y LiteLLM",
          howApplied: "Definición de system instructions y structured outputs",
          impact: "-40% latencia",
          tags: ["Gemini API", "RAG", "Multi-Agent"],
          isPublic: true,
          createdAt: 2000,
          updatedAt: 2000,
        },
        {
          id: "log-rag",
          experienceId: "exp-ai",
          date: "2025-07-01",
          client: "GoalRecall Labs",
          project: "Knowledge RAG",
          category: "Feature",
          title: "Pipeline RAG con embeddings y recuperación híbrida",
          impact: "+25% precisión",
          tags: ["RAG", "LiteLLM"],
          isPublic: true,
          createdAt: 3000,
          updatedAt: 3000,
        },
      ],
      certifications: [],
      storedCv: null,
    };

    // Simula también una oferta ya guardada en Firestore con normalizedKey sin espacios
    const legacySavedReqs = [
      { ...builtReqs[0] },
      { ...builtReqs[1] },
      { ...builtReqs[2], normalizedKey: "agentdevelopment" },
      { ...builtReqs[3], normalizedKey: "promptengineering" },
    ];

    const { alignment } = evaluateOfferAlignment(legacySavedReqs, aiVault);
    expect(alignment.counts).toEqual({ matched: 4, partial: 0, gap: 0, total: 4 });
    const llmsMatch = alignment.matched.find((m) => m.requirementLabel === "LLMs");
    expect(llmsMatch?.matchedVia.filter((v) => v.kind === "log").length).toBeGreaterThanOrEqual(2);
  });

  it("classifies Agent development and Prompt engineering as partial (transferable) when only RAG/LLM gateway exists", () => {
    const ragOnlyVault: VaultContext = {
      user: { ...mockUser, skills: [] },
      experiences: [],
      logs: [
        {
          id: "log-rag-only",
          date: "2025-05-01",
          client: "Acme",
          project: "AI Gateway",
          category: "Architecture",
          title: "Integración de RAG con Gemini API",
          impact: "100% cobertura",
          tags: ["RAG", "Gemini API"],
          isPublic: true,
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      certifications: [],
      storedCv: null,
    };

    const reqs = [
      createManualRequirement("Agent development"),
      createManualRequirement("Prompt engineering"),
    ];
    const { alignment } = evaluateOfferAlignment(reqs, ragOnlyVault);
    expect(alignment.matched.length).toBe(0);
    expect(alignment.partial.map((p) => p.requirementLabel)).toEqual([
      "Agent development",
      "Prompt engineering",
    ]);
    expect(alignment.gap.length).toBe(0);
  });
});

describe("offerEntitlements (free creation + graceful downgrade)", () => {
  const makeCuratedOffer = (id: string, status: JobOffer["status"] = "saved"): JobOffer => ({
    id,
    description: "Backend role",
    status,
    tailoredSelection: {
      selectedExperienceIds: ["exp-1"],
      selectedLogIds: ["log-1"],
      highlightedSkillNames: ["TypeScript"],
      updatedAt: 1000,
    },
    createdAt: 1000,
    updatedAt: 1000,
  });

  it("never blocks creating offers or reading gaps on free plan even after downgrade", () => {
    const offers = Array.from({ length: MAX_FREE_FOCUSED_OFFERS + 2 }, (_, i) =>
      makeCuratedOffer(`offer-${i}`)
    );

    const ent = getOfferEntitlements({
      plan: "free",
      offers,
      targetOfferId: "offer-extra",
    });

    expect(ent.canCreateOffer).toBe(true);
    expect(ent.canReadGaps).toBe(true);
    expect(ent.canEditRequirements).toBe(true);
    expect(ent.isGracefulDowngrade).toBe(true);
    expect(ent.downgradeNotice).toBeTruthy();
    expect(ent.canLaunchFocusedExportForOffer).toBe(false);
  });
});

describe("offerToCvExportBridge -> canonical CvExportDocument", () => {
  it("feeds canonical CvExportDocument respecting per-offer order and excluding unverified/gap skills without mutating vault", () => {
    const originalExpOrder = mockExperiences.map((e) => e.id);
    const offer: JobOffer = {
      id: "offer-react-focus",
      company: "Retail Co",
      role: "Frontend Architect",
      description: "React + TypeScript + Java",
      status: "saved",
      honestAlignment: {
        evaluatedAt: 1000,
        matched: [],
        partial: [],
        gap: [
          {
            requirementId: "r-java",
            requirementLabel: "Java",
            priority: "must_have",
            reason: "Missing",
          },
        ],
        counts: { matched: 0, partial: 0, gap: 1, total: 1 },
      },
      tailoredSelection: {
        headline: "Frontend Architect",
        targetSummary: "Focused summary for Retail Co",
        selectedExperienceIds: ["exp-2", "exp-1"],
        experienceOrder: ["exp-2", "exp-1"],
        selectedLogIds: ["log-2"],
        highlightedSkillNames: ["TypeScript", "Java", "InventedSkill"],
        updatedAt: 1000,
      },
      createdAt: 1000,
      updatedAt: 1000,
    };

    const doc = buildCanonicalCvDocumentForOffer({
      offer,
      user: mockUser,
      experiences: mockExperiences,
      logs: mockLogs,
      certifications: mockCerts,
      storedCv: null,
      language: "es",
    });

    expect(doc.contact.headline).toBe("Frontend Architect");
    expect(doc.summary).toBe("Focused summary for Retail Co");
    expect(doc.experiences.map((e) => e.id)).toEqual(["exp-2", "exp-1"]);
    expect(doc.experiences[0].bullets).toEqual([
      "Implemented React dashboard with real-time filters",
    ]);
    expect(doc.flatSkills).toEqual(["TypeScript"]);
    expect(doc.flatSkills).not.toContain("Java");
    expect(doc.flatSkills).not.toContain("InventedSkill");

    // Vault order remains untouched
    expect(mockExperiences.map((e) => e.id)).toEqual(originalExpOrder);
  });

  it("keeps base profile bio intact when offer.tailoredSummary is unapplied, and applies it only when opted in without mutating user", () => {
    const userClone: UserProfile = { ...mockUser };
    const offerWithSuggestionOnly: JobOffer = {
      id: "offer-tailored-suggestion",
      company: "Payments Corp",
      role: "Staff Backend Engineer",
      description: "TypeScript, Node.js, PostgreSQL",
      status: "saved",
      tailoredSummary:
        "Staff Backend Engineer especializado en APIs distribuidas con TypeScript, Node.js y PostgreSQL, logrando 65% menos latencia p99.",
      createdAt: 1000,
      updatedAt: 1000,
    };

    const { suggestedSelection } = evaluateOfferAlignment(
      [createManualRequirement("TypeScript")],
      mockVault,
      offerWithSuggestionOnly
    );
    expect(suggestedSelection.targetSummary).toBeUndefined();

    // Default export keeps user's base bio intact when tailoredSummary was not explicitly applied
    const baseDoc = buildCanonicalCvDocumentForOffer({
      offer: { ...offerWithSuggestionOnly, tailoredSelection: suggestedSelection },
      user: userClone,
      experiences: mockExperiences,
      logs: mockLogs,
      certifications: mockCerts,
      storedCv: null,
      language: "es",
    });
    expect(baseDoc.summary).toBe(mockUser.bio);

    // Explicit opt-in uses tailoredSummary without altering userClone.bio
    const optedInDoc = buildCanonicalCvDocumentForOffer({
      offer: { ...offerWithSuggestionOnly, tailoredSelection: suggestedSelection },
      user: userClone,
      experiences: mockExperiences,
      logs: mockLogs,
      certifications: mockCerts,
      storedCv: null,
      language: "es",
      useTailoredSummary: true,
    });
    expect(optedInDoc.summary).toBe(offerWithSuggestionOnly.tailoredSummary!);
    expect(userClone.bio).toBe(mockUser.bio);
  });
});

describe("offerAiParser -> VaultMatchSummary & aiUsage telemetry", () => {
  it("builds deterministic VaultMatchSummary excluding deleted logs and deduping skills", () => {
    const deletedLog = { ...mockLogs[0], id: "log-deleted", deletedAt: 999999 };
    const summary = buildVaultMatchSummary({
      user: mockUser,
      experiences: mockExperiences,
      logs: [...mockLogs, deletedLog],
      certifications: mockCerts,
      storedCv: null,
    });

    expect(summary.logs.some((l) => l.id === "log-deleted")).toBe(false);
    expect(summary.experiences.map((e) => e.id)).toEqual(["exp-1", "exp-2"]);
    expect(summary.certifications.map((c) => c.id)).toEqual(["cert-1"]);
    expect(summary.skills).toContain("TypeScript");
  });

  it("includes user.bio as fallback cvSummary in VaultMatchSummary when storedCv is null", () => {
    const summary = buildVaultMatchSummary({
      user: mockUser,
      experiences: mockExperiences,
      logs: mockLogs,
      certifications: [],
      storedCv: null,
    });
    expect(summary.cvSummary).toBe(mockUser.bio);
  });

  it("accumulates cumulativeTokens on non-cached runs and adds 0 on cache hits", () => {
    const first = buildOfferAiUsage(
      undefined,
      {
        model: "gemini-3.5-flash-lite",
        cached: false,
        promptTokens: 400,
        outputTokens: 120,
        totalTokens: 520,
      },
      "parse_and_match"
    );
    expect(first.lastOperation).toBe("parse_and_match");
    expect(first.cumulativeTokens).toBe(520);

    const cacheHit = buildOfferAiUsage(
      first,
      {
        model: "gemini-3.5-flash-lite",
        cached: true,
        promptTokens: 999,
        outputTokens: 999,
        totalTokens: 1998,
      },
      "match"
    );
    expect(cacheHit.cached).toBe(true);
    expect(cacheHit.lastTotalTokens).toBe(0);
    expect(cacheHit.cumulativeTokens).toBe(520);

    const secondRun = buildOfferAiUsage(
      cacheHit,
      {
        model: "gemini-3.5-flash-lite",
        cached: false,
        promptTokens: 300,
        outputTokens: 100,
        totalTokens: 400,
      },
      "match"
    );
    expect(secondRun.cached).toBe(false);
    expect(secondRun.lastTotalTokens).toBe(400);
    expect(secondRun.cumulativeTokens).toBe(920);
  });

  it("prioritizes offer-matching skills and logs without dropping items at 60", () => {
    const fillerSkills = Array.from({ length: 75 }, (_, i) => ({
      name: `AA-Skill-${String(i).padStart(2, "0")}`,
      category: "Technical" as const,
    }));
    const targetSkills = [
      { name: "Python", category: "Technical" as const },
      { name: "TypeScript", category: "Technical" as const },
      { name: "LLMs", category: "Technical" as const },
      { name: "Claude", category: "Technical" as const },
      { name: "MCP", category: "Technical" as const },
    ];
    const fillerLogs = Array.from({ length: 75 }, (_, i) => ({
      ...mockLogs[0],
      id: `00-log-${String(i).padStart(2, "0")}`,
      title: `Routine task ${i}`,
      impact: "Maintained internal dashboard",
      tags: ["internal"],
      date: "2024-01-01",
    }));
    const targetLog = {
      ...mockLogs[0],
      id: "zz-log-mcp",
      title: "Built MCP server with Python and Claude",
      impact: "Automated LLM workflows in TypeScript",
      tags: ["Python", "MCP", "Claude"],
      date: "2025-05-01",
    };

    const summary = buildVaultMatchSummary(
      {
        user: { ...mockUser, skills: [...fillerSkills, ...targetSkills] },
        experiences: mockExperiences,
        logs: [...fillerLogs, targetLog],
        certifications: mockCerts,
        storedCv: null,
      },
      {
        offerText: "Senior AI Engineer with Python, TypeScript, LLMs, Claude and MCP.",
      }
    );

    expect(summary.skills.length).toBeGreaterThan(60);
    expect(summary.skills.slice(0, 5)).toEqual(
      expect.arrayContaining(["Python", "TypeScript", "LLMs", "Claude", "MCP"])
    );
    expect(summary.logs[0].id).toBe("zz-log-mcp");
  });

  it("includes skillGroups in CV validation snapshot only when groupSkillsByCategory is active", () => {
    const baseDoc: CvExportDocument = {
      template: "ats",
      language: "es",
      contact: {
        name: "Ana Dev",
        headline: "AI Engineer",
        email: "ana@example.com",
        phone: "",
        location: "Madrid",
        linkedin: "",
        github: "",
        portfolio: "",
      },
      summary: "Built LLM systems.",
      experiences: [],
      skillGroups: [
        { category: "Lenguajes", items: ["Python", "TypeScript"] },
        { category: "AI", items: ["LLMs", "MCP"] },
      ],
      flatSkills: ["Python", "TypeScript", "LLMs", "MCP"],
      certifications: [],
      education: [],
      languages: [],
      sectionOrder: ["summary", "experiences", "skills", "certifications", "education", "languages"],
      showTechnologiesPerRole: true,
      groupSkillsByCategory: true,
      labels: {
        summary: "Resumen",
        experiences: "Experiencia",
        skills: "Habilidades",
        certifications: "Certificaciones",
        education: "Educación",
        languages: "Idiomas",
        technologiesPrefix: "Tecnologías:",
        present: "Actualidad",
      },
    };

    const grouped = buildCvValidationSnapshotFromDocument(baseDoc);
    expect(grouped.skillGroups).toEqual(baseDoc.skillGroups);

    const ungrouped = buildCvValidationSnapshotFromDocument({
      ...baseDoc,
      groupSkillsByCategory: false,
    });
    expect(ungrouped.skillGroups).toBeUndefined();
  });

  it("evaluates match counts coherently against the filtered selection feeding CvExportDocument", () => {
    const vault: VaultContext = {
      user: {
        id: "u1",
        name: "Tulsi Virani",
        email: "tulsi@example.com",
        title: "JavaScript Developer",
        avatar: "",
        bio: "",
        location: "",
        skills: [
          { name: "Node.js", category: "Languages" },
          { name: "GraphQL", category: "Frameworks" },
        ],
      },
      experiences: [
        {
          id: "exp-1",
          company: "Chambers & Partners",
          role: "JavaScript Developer",
          startDate: "2022-01",
          isCurrent: true,
          technologies: ["Node.js", "GraphQL"],
          bullets: ["Built GraphQL Federation services in Node.js"],
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "exp-2",
          company: "Legacy Co",
          role: "Java Developer",
          startDate: "2018-01",
          endDate: "2021-12",
          isCurrent: false,
          technologies: ["Java"],
          bullets: ["Maintained Java 8 monoliths"],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      logs: [],
      certifications: [],
      storedCv: null,
    };

    const requirements = [
      {
        id: "r1",
        label: "Node.js",
        normalizedKey: "node.js",
        priority: "must_have" as const,
        category: "stack" as const,
        source: "auto" as const,
      },
      {
        id: "r2",
        label: "Java",
        normalizedKey: "java",
        priority: "nice_to_have" as const,
        category: "stack" as const,
        source: "auto" as const,
      },
    ];

    const fullAlignment = evaluateSelectionAlignment(requirements, vault, null);
    expect(fullAlignment.counts).toEqual({ matched: 2, partial: 0, gap: 0, total: 2 });

    const filteredAlignment = evaluateSelectionAlignment(requirements, vault, {
      selectedExperienceIds: ["exp-1"],
      selectedLogIds: [],
      highlightedSkillNames: ["Node.js"],
      updatedAt: 1,
    });
    expect(filteredAlignment.counts).toEqual({ matched: 1, partial: 0, gap: 1, total: 2 });
    expect(filteredAlignment.matched.map((m) => m.requirementLabel)).toEqual(["Node.js"]);
    expect(filteredAlignment.gap.map((g) => g.requirementLabel)).toEqual(["Java"]);
  });
});
