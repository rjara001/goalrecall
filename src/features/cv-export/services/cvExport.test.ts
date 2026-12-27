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
  buildCvExportDocument,
  buildCvExportFilename,
  buildInitialCvExportDraft,
} from "./cvExportBuilder";
import { generateCvDocxBlob } from "./cvDocxExporter";
import { generateCvMarkdown } from "./cvMarkdownExporter";
import {
  buildCvPdfDocument,
  generateCvPdfBlob,
  sanitizePdfText,
} from "./cvPdfExporter";

const sampleUser: UserProfile = {
  id: "u1",
  name: "Nicolás Jara",
  email: "nicolas@example.com",
  avatar: "",
  title: "Staff Frontend Engineer",
  bio: "Ingeniero de software con enfoque en arquitectura web y rendimiento.",
  location: "Santiago, Chile",
  linkedin: "https://linkedin.com/in/nicolasjara",
  github: "https://github.com/nicolasjara",
  socialLinks: {
    portfolio: "https://nicolasjara.dev",
  },
  skills: [
    { name: "TypeScript", category: "Languages" },
    { name: "React", category: "Frameworks" },
    { name: "Firebase", category: "Cloud/DevOps" },
  ],
};

const sampleExperiences: WorkExperience[] = [
  {
    id: "exp-1",
    company: "Acme Cloud",
    role: "Senior Frontend Engineer",
    startDate: "2023-01",
    endDate: "",
    isCurrent: true,
    location: "Remoto",
    summary: "Liderazgo técnico del portal B2B.",
    bullets: ["Legacy bullet ya cubierto"],
    technologies: ["React", "TypeScript", "Vite"],
    createdAt: 1000,
    updatedAt: 1000,
  },
  {
    id: "exp-2",
    company: "Beta Fintech",
    role: "Frontend Developer",
    startDate: "Sep 2021 – Dec 2022",
    endDate: "",
    isCurrent: false,
    location: "Santiago",
    bullets: ["Optimicé checkout reduciendo latencia 35%"],
    technologies: ["Next.js", "Tailwind CSS"],
    createdAt: 900,
    updatedAt: 900,
  },
  {
    id: "exp-deleted",
    company: "Old Deleted Co",
    role: "Intern",
    startDate: "2019",
    endDate: "2020",
    deletedAt: 5000,
    createdAt: 500,
    updatedAt: 500,
  },
];

const sampleLogs: LogEntry[] = [
  {
    id: "log-1",
    experienceId: "exp-1",
    date: "2024-04-01",
    client: "Acme Cloud",
    project: "Core UI",
    category: "Architecture 🏗️",
    title: "Rediseñé arquitectura de microfrontends reduciendo LCP en 42%",
    includeInCv: true,
    impact: "42% menos LCP",
    tags: ["React", "Performance"],
    isPublic: true,
    createdAt: 1100,
    updatedAt: 1100,
  },
  {
    id: "log-2",
    experienceId: "exp-1",
    date: "2024-05-01",
    client: "Acme Cloud",
    project: "Internal",
    category: "Fix 🐛",
    title: "Nota interna de bitácora fuera del CV",
    includeInCv: false,
    impact: "0 incidentes",
    tags: [],
    isPublic: false,
    createdAt: 1200,
    updatedAt: 1200,
  },
  {
    id: "log-deleted",
    experienceId: "exp-1",
    date: "2024-06-01",
    client: "Acme Cloud",
    project: "Deleted",
    category: "Feature ✨",
    title: "Log eliminado que no debe aparecer",
    includeInCv: true,
    impact: "",
    tags: [],
    isPublic: true,
    deletedAt: 9999,
    createdAt: 1300,
    updatedAt: 1300,
  },
];

const sampleCerts: TechnicalCertification[] = [
  {
    id: "cert-1",
    name: "AWS Certified Developer",
    issuer: "Amazon Web Services",
    issueDate: "2024-02",
    credentialId: "AWS-1234",
    skills: ["AWS"],
    isPublic: true,
    createdAt: 1000,
    updatedAt: 1000,
  },
];

const sampleStoredCv: ExtractedCvData = {
  contact: {
    name: "Nicolás Jara",
    headline: "Frontend Engineer",
    email: "nicolas@example.com",
    phone: "+56 9 1111 2222",
    location: "Santiago, Chile",
    linkedin: "",
    github: "",
    portfolio: "",
  },
  summary: "Resumen base",
  skills: {
    technical: ["JavaScript"],
    frameworks: [],
    toolsCloud: ["Docker"],
    softSkills: [],
  },
  experiences: [],
  education: [
    {
      id: "edu-1",
      degree: "Ingeniería Civil en Computación",
      institution: "Universidad de Chile",
      year: "2020",
    },
  ],
  certifications: [],
  projects: [],
  languages: [
    { id: "lang-1", language: "Español", level: "Nativo" },
    { id: "lang-2", language: "Inglés", level: "C1 Avanzado" },
  ],
};

describe("CV Export Module", () => {
  it("builds initial draft from experiences and omits deleted records & private logs by default", () => {
    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      defaultLanguage: "es",
    });

    expect(draft.includedExperienceIds).toEqual(["exp-1", "exp-2"]);
    expect(draft.includedBulletIdsByExp["exp-1"]).toContain("log:log-1");
    expect(draft.includedBulletIdsByExp["exp-1"]).not.toContain("log:log-2");
    expect(draft.includedBulletIdsByExp["exp-1"]).not.toContain("log:log-deleted");
    expect(draft.contact.phone).toBe("+56 9 1111 2222");
    expect(draft.includeEducation).toBe(true);
    expect(draft.includeLanguages).toBe(true);
  });

  it("pre-fills headline, summary, experiences and highlighted skills from a JobOffer", () => {
    const offer: JobOffer = {
      id: "offer-1",
      company: "Stripe",
      role: "Senior UI Engineer",
      description: "Payments UI",
      modality: "100% Remoto",
      contractType: "Indefinido",
      status: "applied",
      tailoredCv: {
        headline: "Staff UI & Payments Engineer",
        targetSummary: "Especialista en interfaces financieras de alta disponibilidad.",
        selectedLogIds: ["log-2"],
        selectedExperienceIds: ["exp-1"],
        highlightedSkills: ["TypeScript", "React", "Firebase", "GraphQL"],
      },
      createdAt: 1000,
      updatedAt: 1000,
    };

    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      offer,
      defaultLanguage: "en",
    });

    expect(draft.language).toBe("en");
    expect(draft.contact.headline).toBe("Staff UI & Payments Engineer");
    expect(draft.summary).toBe("Especialista en interfaces financieras de alta disponibilidad.");
    expect(draft.includedExperienceIds).toEqual(["exp-1"]);
    expect(draft.includedBulletIdsByExp["exp-1"]).toEqual(["log:log-2"]);
    expect(draft.includedSkills).toEqual(["TypeScript", "React", "Firebase"]);
    expect(draft.includedSkills).not.toContain("GraphQL");
    expect(draft.offerContext).toEqual({
      offerId: "offer-1",
      company: "Stripe",
      role: "Senior UI Engineer",
    });
  });

  it("builds normalized CvExportDocument with clean date ranges and localized labels", () => {
    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      defaultLanguage: "en",
    });

    const doc = buildCvExportDocument({
      draft,
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });

    expect(doc.labels.experiences).toBe("Work Experience");
    expect(doc.experiences).toHaveLength(2);
    expect(doc.experiences[0].period).toBe("2023-01 — Present");
    expect(doc.experiences[1].period).toBe("2021-09 — 2022-12");
    expect(doc.experiences[0].bullets).toContain(
      "Rediseñé arquitectura de microfrontends reduciendo LCP en 42%"
    );
    expect(doc.skillGroups.length).toBeGreaterThan(1);
    expect(buildCvExportFilename(doc, "pdf")).toMatch(
      /^Nicolas_Jara_ATS_\d{4}-\d{2}\.pdf$/
    );
  });

  it("generates clean Markdown output", () => {
    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      defaultLanguage: "es",
    });
    const doc = buildCvExportDocument({
      draft,
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });

    const md = generateCvMarkdown(doc);
    expect(md).toContain("# Nicolás Jara");
    expect(md).toContain("## Experiencia Laboral");
    expect(md).toContain("### Senior Frontend Engineer — Acme Cloud");
    expect(md).toContain("- Rediseñé arquitectura de microfrontends reduciendo LCP en 42%");
    expect(md).toContain("## Certificaciones");
    expect(md).toContain("## Educación");
    expect(md).toContain("## Idiomas");
  });

  it("generates a valid .docx Blob for Microsoft Word / Google Docs", async () => {
    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      defaultLanguage: "es",
    });
    draft.template = "executive";

    const doc = buildCvExportDocument({
      draft,
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });

    const blob = await generateCvDocxBlob(doc);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1000);
    // DOCX is a ZIP container starting with 'PK'
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it("generates valid vector PDF output for both ATS and Executive templates", async () => {
    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      defaultLanguage: "es",
    });

    for (const template of ["ats", "executive"] as const) {
      draft.template = template;
      const doc = buildCvExportDocument({
        draft,
        user: sampleUser,
        experiences: sampleExperiences,
        logs: sampleLogs,
        certifications: sampleCerts,
        storedCv: sampleStoredCv,
      });

      const pdfInstance = buildCvPdfDocument(doc);
      expect(pdfInstance.getNumberOfPages()).toBeGreaterThanOrEqual(1);

      const blob = generateCvPdfBlob(doc);
      const header = await blob.slice(0, 5).text();
      expect(header).toBe("%PDF-");
    }
  });

  it("hydrates parallelHandlingMode from JobOffer and renders inline parallelRoleLabel across Markdown, DOCX, and PDF", async () => {
    const overlappingOffer: JobOffer = {
      id: "offer-parallel",
      company: "TargetCorp",
      role: "Staff Engineer",
      description: "Frontend",
      modality: "100% Remoto",
      contractType: "Indefinido",
      status: "saved",
      tailoredSelection: {
        selectedLogIds: ["log-1"],
        selectedAchievementIds: ["log-1"],
        selectedExperienceIds: ["exp-1", "exp-2"],
        highlightedSkillNames: ["TypeScript"],
        selectedCertificationIds: ["cert-1"],
        updatedAt: 2000,
        parallelHandlingMode: {
          strategy: "explicit_parallel",
          parallelOrganizationKeys: ["beta fintech"],
          parallelExperienceIds: ["exp-2"],
          resolutionsByConflict: {
            "overlap_24250_24275_acme cloud__beta fintech": {
              conflictId: "overlap_24250_24275_acme cloud__beta fintech",
              periodLabel: "Sep 2021 – Dec 2022",
              mode: "explicit_parallel",
              primaryOrganizationKey: "acme cloud",
              parallelOrganizationKeys: ["beta fintech"],
              resolvedAt: 2000,
            },
          },
        },
      },
      createdAt: 1000,
      updatedAt: 1000,
    };

    const draftEs = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      offer: overlappingOffer,
      defaultLanguage: "es",
    });

    expect(draftEs.parallelHandlingMode?.strategy).toBe("explicit_parallel");
    expect(draftEs.includedExperienceIds).toEqual(["exp-1", "exp-2"]);

    const docEs = buildCvExportDocument({
      draft: draftEs,
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });

    expect(docEs.experiences[0].parallelRoleLabel).toBeUndefined();
    expect(docEs.experiences[1].parallelRoleLabel).toBe("Consultoría / Actividad paralela");

    const mdEs = generateCvMarkdown(docEs);
    expect(mdEs).toContain("Consultoría / Actividad paralela");

    const docxBlob = await generateCvDocxBlob(docEs);
    expect(docxBlob.size).toBeGreaterThan(1000);

    const pdfBlob = generateCvPdfBlob(docEs);
    expect(await pdfBlob.slice(0, 5).text()).toBe("%PDF-");

    // Verify EN label switches cleanly
    const docEn = buildCvExportDocument({
      draft: { ...draftEs, language: "en" },
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });
    expect(docEn.experiences[1].parallelRoleLabel).toBe("Consulting / Parallel Activity");
    expect(generateCvMarkdown(docEn)).toContain("Consulting / Parallel Activity");
  });

  it("sanitizePdfText strips emojis and variation selectors while preserving WinAnsi Spanish/English characters", () => {
    expect(sanitizePdfText("🛠️ Tools\uFE0F & Cloud")).toBe("Tools & Cloud");
    expect(sanitizePdfText("🎓 Ingeniería Civil — Universidad · 2020")).toBe(
      "Ingeniería Civil — Universidad · 2020"
    );
    expect(sanitizePdfText("🌐 Español (Nativo) · Inglés (C1)")).toBe(
      "Español (Nativo) · Inglés (C1)"
    );
    expect(sanitizePdfText("á, é, í, ó, ú, ñ, Ñ, ü, —, –, ·, •")).toBe(
      "á, é, í, ó, ú, ñ, Ñ, ü, —, –, ·, •"
    );
    expect(sanitizePdfText("TypeScript ● React ▪ Vue\u200B\u200D → Next.js")).toBe(
      "TypeScript • React • Vue -> Next.js"
    );
    expect(sanitizePdfText("“Smart”\u00A0‘quotes’…   spaced")).toBe(
      '"Smart" \'quotes\'... spaced'
    );
  });

  it("renders PDF without WinAnsi encoding corruption (%Ï or spaced letters) and wraps long skills/languages", () => {
    const draft = buildInitialCvExportDraft({
      user: {
        ...sampleUser,
        skills: [
          { name: "🛠️ TypeScript", category: "🛠️ Languages" },
          { name: "React ● Hooks", category: "🛠️ Languages" },
          { name: "JavaScript", category: "🛠️ Languages" },
          { name: "HTML5 & CSS3", category: "🛠️ Languages" },
          { name: "Tailwind CSS", category: "🛠️ Languages" },
          { name: "GraphQL Federation", category: "🛠️ Languages" },
          { name: "Node.js", category: "Frameworks" },
          { name: "Next.js", category: "Frameworks" },
        ],
      },
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: {
        ...sampleStoredCv,
        education: [
          {
            id: "edu-emoji",
            degree: "🎓 Ingeniería Civil en Computación",
            institution: "Universidad de Chile",
            year: "2020",
          },
        ],
        languages: [
          { id: "l1", language: "🌐 Español", level: "Nativo" },
          { id: "l2", language: "🌐 Inglés", level: "C1 Avanzado Profesional" },
          { id: "l3", language: "Portugués", level: "B2 Intermedio Alto" },
          { id: "l4", language: "Francés", level: "B1 Intermedio Conversacional" },
          { id: "l5", language: "Alemán", level: "A2 Básico Técnico" },
        ],
      },
      defaultLanguage: "en",
    });

    const doc = buildCvExportDocument({
      draft,
      user: {
        ...sampleUser,
        skills: [
          { name: "🛠️ TypeScript", category: "🛠️ Languages" },
          { name: "React ● Hooks", category: "🛠️ Languages" },
          { name: "JavaScript", category: "🛠️ Languages" },
          { name: "HTML5 & CSS3", category: "🛠️ Languages" },
          { name: "Tailwind CSS", category: "🛠️ Languages" },
          { name: "GraphQL Federation", category: "🛠️ Languages" },
          { name: "Node.js", category: "Frameworks" },
          { name: "Next.js", category: "Frameworks" },
        ],
      },
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: {
        ...sampleStoredCv,
        education: [
          {
            id: "edu-emoji",
            degree: "🎓 Ingeniería Civil en Computación",
            institution: "Universidad de Chile",
            year: "2020",
          },
        ],
        languages: [
          { id: "l1", language: "🌐 Español", level: "Nativo" },
          { id: "l2", language: "🌐 Inglés", level: "C1 Avanzado Profesional" },
          { id: "l3", language: "Portugués", level: "B2 Intermedio Alto" },
          { id: "l4", language: "Francés", level: "B1 Intermedio Conversacional" },
          { id: "l5", language: "Alemán", level: "A2 Básico Técnico" },
        ],
      },
    });

    const pdf = buildCvPdfDocument(doc);
    const rawPdf = pdf.output();

    // No UTF-16BE corruption artifacts (%Ï or null-byte spaced letters)
    expect(rawPdf).not.toContain("%Ï");
    expect(rawPdf).not.toContain("\u0000T\u0000y\u0000p\u0000e");
    expect(rawPdf).toContain("Languages: TypeScript");
    expect(rawPdf).toContain("Ingeniería Civil en Computación");
    // PDF literal strings escape parentheses as \( and \)
    expect(rawPdf).toContain("Español \\(Nativo\\)");
    expect(rawPdf).toContain("Alemán \\(A2 Básico Técnico\\)");
  });

  it("prevents orphan LANGUAGES header at the bottom of page 1 by moving header + content together to page 2", () => {
    const manyExps: WorkExperience[] = Array.from({ length: 6 }, (_, idx) => ({
      id: `exp-fill-${idx}`,
      company: `Company ${idx + 1}`,
      role: `Senior Software Engineer ${idx + 1}`,
      startDate: `202${idx}-01`,
      endDate: `202${idx}-12`,
      isCurrent: false,
      location: "Remote",
      bullets: [
        `Designed and scaled distributed frontend platform module ${idx + 1} reducing bundle size by 30%.`,
        `Mentored team of 5 engineers and established automated testing pipelines for project ${idx + 1}.`,
      ],
      technologies: ["TypeScript", "React", "Firebase"],
      createdAt: 1000 + idx,
      updatedAt: 1000 + idx,
    }));

    const draft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: manyExps,
      logs: [],
      certifications: [],
      storedCv: sampleStoredCv,
      defaultLanguage: "en",
    });

    const doc = buildCvExportDocument({
      draft,
      user: sampleUser,
      experiences: manyExps,
      logs: [],
      certifications: [],
      storedCv: sampleStoredCv,
    });

    const pdf = buildCvPdfDocument(doc);
    const totalPages = pdf.getNumberOfPages();
    expect(totalPages).toBeGreaterThanOrEqual(2);

    // Find which page has the LANGUAGES header and verify its content is on that same page
    const pages = (pdf.internal as unknown as { pages: string[][] }).pages;
    let languagesHeaderPage = -1;
    let languagesContentPage = -1;
    for (let p = 1; p <= totalPages; p++) {
      const pageStream = (pages[p] || []).join("\n");
      if (pageStream.includes("(LANGUAGES) Tj")) {
        languagesHeaderPage = p;
      }
      if (pageStream.includes("Espa") && pageStream.includes("Nativo")) {
        languagesContentPage = p;
      }
    }

    expect(languagesHeaderPage).toBeGreaterThan(0);
    expect(languagesContentPage).toBe(languagesHeaderPage);
  });

  it("exposes offer.tailoredSummary as a non-destructive suggestion in CvExportDraft while keeping base summary intact by default", () => {
    const originalUserBio = sampleUser.bio;
    const originalCvSummary = sampleStoredCv.summary;
    const aiSuggested =
      "Ingeniero Frontend Senior especializado en React, TypeScript y optimización de Core Web Vitals (42% menos LCP en portales B2B).";

    const offer: JobOffer = {
      id: "offer-tailored-1",
      company: "CloudTech",
      role: "Staff Frontend Engineer",
      description: "React + TypeScript + Performance",
      status: "saved",
      tailoredSummary: aiSuggested,
      createdAt: 2000,
      updatedAt: 2000,
    };

    const defaultDraft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      offer,
      defaultLanguage: "es",
    });

    // Base summary stays intact unless user applies the tailored summary
    expect(defaultDraft.summary).toBe(originalUserBio);
    expect(defaultDraft.tailoredSummarySuggestion).toBe(aiSuggested);
    expect(defaultDraft.baseSummary).toBe(originalUserBio);

    // Simulating 1-click apply in CvExportModal or useTailoredSummary=true
    const appliedDraft = buildInitialCvExportDraft({
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
      offer,
      defaultLanguage: "es",
      useTailoredSummary: true,
    });
    const exportedDoc = buildCvExportDocument({
      draft: appliedDraft,
      user: sampleUser,
      experiences: sampleExperiences,
      logs: sampleLogs,
      certifications: sampleCerts,
      storedCv: sampleStoredCv,
    });

    expect(exportedDoc.summary).toBe(aiSuggested);
    expect(sampleUser.bio).toBe(originalUserBio);
    expect(sampleStoredCv.summary).toBe(originalCvSummary);
  });

  it("cleans dirty skills, deduplicates bullets, recovers full text over truncated log titles, unifies dates, and localizes skill categories", () => {
    const dirtyUser: UserProfile = {
      ...sampleUser,
      skills: [
        { name: " Backend: Node.js (7+ yrs)", category: "Languages" },
        { name: "(Claude Code", category: "Tools" },
        { name: "(12+ yrs)", category: "General" },
        { name: "Java 8+ (Maven", category: "Languages" },
        { name: "Tech Stack : ...", category: "General" },
        { name: "node.js", category: "Languages" },
      ],
    };
    const dirtyStoredCv: ExtractedCvData = {
      ...sampleStoredCv,
      skills: {
        technical: ["TypeScript"],
        frameworks: ["React"],
        toolsCloud: ["Docker"],
        softSkills: ["Scrum"],
      },
    };
    const expChambers: WorkExperience = {
      id: "exp-chambers",
      company: "Chambers & Partners",
      role: "JavaScript Developer",
      startDate: "Enero 2022",
      endDate: "Mar 2024",
      isCurrent: false,
      bullets: [
        "Built high-traffic GraphQL APIs for legal rankings platform.",
        "Built high-traffic GraphQL APIs for legal rankings platform.",
        "Truncated bullet fragment that should not be exported...",
      ],
      technologies: [" Backend: Node.js (7+ yrs)", "Tech Stack : ..."],
      createdAt: 1,
      updatedAt: 1,
    };
    const chambersLogs: LogEntry[] = [
      {
        id: "log-chambers-1",
        experienceId: "exp-chambers",
        date: "2023-05-01",
        client: "Chambers & Partners",
        project: "Platform",
        category: "Feature ✨",
        title: "Architected micro-frontend migration across five editorial portals reducing bundle size...",
        originalBullet:
          "Architected micro-frontend migration across five editorial portals reducing bundle size by 42% in production.",
        impact:
          "Architected micro-frontend migration across five editorial portals reducing bundle size by 42% in production.",
        tags: [],
        isPublic: false,
        includeInCv: true,
        createdAt: 10,
        updatedAt: 10,
      },
      {
        id: "log-chambers-dup",
        experienceId: "exp-chambers",
        date: "2023-06-01",
        client: "Chambers & Partners",
        project: "Platform",
        category: "Feature ✨",
        title:
          "Architected micro-frontend migration across five editorial portals reducing bundle size by 42% in production.",
        impact: "",
        tags: [],
        isPublic: false,
        includeInCv: true,
        createdAt: 11,
        updatedAt: 11,
      },
      {
        id: "log-chambers-only-trunc",
        experienceId: "exp-chambers",
        date: "2023-07-01",
        client: "Chambers & Partners",
        project: "Platform",
        category: "Feature ✨",
        title: "Cut-off fragment with no full text...",
        impact: "",
        tags: [],
        isPublic: false,
        includeInCv: true,
        createdAt: 12,
        updatedAt: 12,
      },
    ];

    const draftEn = buildInitialCvExportDraft({
      user: dirtyUser,
      experiences: [expChambers],
      logs: chambersLogs,
      certifications: [],
      storedCv: dirtyStoredCv,
      defaultLanguage: "en",
    });
    const docEn = buildCvExportDocument({
      draft: draftEn,
      user: dirtyUser,
      experiences: [expChambers],
      logs: chambersLogs,
      certifications: [],
      storedCv: dirtyStoredCv,
    });

    expect(docEn.flatSkills).not.toContain("(12+ yrs)");
    expect(docEn.flatSkills).not.toContain("Tech Stack : ...");
    expect(docEn.flatSkills).toContain("Node.js");
    expect(docEn.flatSkills).toContain("Claude Code");
    expect(docEn.flatSkills).toContain("Java 8+");
    expect(docEn.flatSkills).toContain("Maven");
    expect(docEn.flatSkills.filter((s) => s.toLowerCase() === "node.js")).toHaveLength(1);

    // Skill categories must not mix Spanish "Metodologías" into an English CV
    expect(docEn.skillGroups.some((g) => g.category === "Metodologías")).toBe(false);
    expect(docEn.skillGroups.some((g) => g.category === "Methodologies")).toBe(true);

    // Unified dates (no Spanish "Enero" in English export)
    expect(docEn.experiences[0].period).toBe("2022-01 — 2024-03");

    // Full bullet recovered over truncated title, duplicates collapsed, and truncated fragments omitted
    expect(docEn.experiences[0].bullets).toEqual([
      "Architected micro-frontend migration across five editorial portals reducing bundle size by 42% in production.",
      "Built high-traffic GraphQL APIs for legal rankings platform.",
    ]);
  });
});

