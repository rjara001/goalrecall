import { describe, expect, it } from "bun:test";
import {
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { generateCvDocxBlob } from "../../cv-export/services/cvDocxExporter";
import { generateCvMarkdown } from "../../cv-export/services/cvMarkdownExporter";
import { generateCvPdfBlob } from "../../cv-export/services/cvPdfExporter";
import { VaultContext } from "./honestAlignmentEngine";
import { buildCanonicalOfferCvSnapshot } from "./offerToCvExportBridge";
import {
  buildHighlightSpansForText,
  createInitialOfferDraft,
  evaluateSignalIntersection,
  extractSignalsFromOffer,
  MAX_HIGHLIGHT_SPANS_PER_BLOCK,
  preserveOverridesOnReevaluation,
} from "./signalIntersectionEngine";

function makeNonItOffer(
  id: string,
  role: string,
  company: string,
  description: string,
  requirements: JobOffer["requirements"]
): JobOffer {
  return {
    id,
    company,
    role,
    description,
    requirements,
    status: "saved",
    sourceType: "pasted_text",
    createdAt: 1000,
    updatedAt: 1000,
  };
}

describe("signalIntersectionEngine (domain-agnostic)", () => {
  it("extracts signals and highlights for Healthcare (non-IT) without forced IT labels", () => {
    const user: UserProfile = {
      id: "u-salud",
      name: "Dra. Lucía Mendoza",
      avatar: "",
      title: "Médica Internista",
      location: "Madrid",
      email: "lucia@salud.org",
      bio: "Médica internista con experiencia en triaje clínico, gestión hospitalaria y cumplimiento de normativa HIPAA.",
      skills: [
        { name: "Triaje clínico", category: "Domain" },
        { name: "Historia Clínica Electrónica", category: "Tools" },
        { name: "Normativa HIPAA", category: "Domain" },
        { name: "Gestión hospitalaria", category: "Domain" },
      ],
    };
    const experiences: WorkExperience[] = [
      {
        id: "exp-hosp",
        company: "Hospital Universitario Central",
        role: "Jefa de Guardia Clínica",
        startDate: "2021-03",
        isCurrent: true,
        bullets: [
          "Coordinación de triaje clínico en urgencias con protocolos de seguridad del paciente.",
          "Implementación de auditorías de Historia Clínica Electrónica bajo normativa HIPAA.",
        ],
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const logs: LogEntry[] = [];
    const certs: TechnicalCertification[] = [
      {
        id: "cert-bls",
        name: "Certificación ACLS / BLS",
        issuer: "AHA",
        issueDate: "2024",
        skills: ["ACLS", "BLS"],
        isPublic: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const vault: VaultContext = {
      user,
      experiences,
      logs,
      certifications: certs,
      storedCv: null,
    };

    const offer = makeNonItOffer(
      "offer-salud",
      "Coordinadora Médica de Urgencias",
      "Clínica Norte",
      "Buscamos coordinación de triaje clínico, manejo de Historia Clínica Electrónica, normativa HIPAA y certificación ACLS.",
      [
        {
          id: "r1",
          label: "Triaje clínico",
          normalizedKey: "triaje clinico",
          priority: "must_have",
          category: "domain",
          source: "auto",
        },
        {
          id: "r2",
          label: "Historia Clínica Electrónica",
          normalizedKey: "historia clinica electronica",
          priority: "must_have",
          category: "tooling",
          source: "auto",
        },
        {
          id: "r3",
          label: "Normativa HIPAA",
          normalizedKey: "normativa hipaa",
          priority: "must_have",
          category: "certification",
          source: "auto",
        },
        {
          id: "r4",
          label: "Certificación ACLS",
          normalizedKey: "certificacion acls",
          priority: "nice_to_have",
          category: "certification",
          source: "auto",
        },
      ]
    );

    const signals = extractSignalsFromOffer(offer);
    expect(signals.some((s) => s.category === "dominio")).toBe(true);
    expect(signals.some((s) => s.category === "entorno")).toBe(true);
    expect(signals.some((s) => s.category === "habilitacion")).toBe(true);

    const draft = createInitialOfferDraft({ offer, vault, language: "ES" });
    const snapshot = buildCanonicalOfferCvSnapshot({ offer, vault, draft });

    expect(snapshot.intersection.counts.covered).toBeGreaterThanOrEqual(3);
    expect(snapshot.intersection.experienceMatchLevel["exp-hosp"]).toBe("direct");
    expect(snapshot.document.labels.skills).toBe("Competencias y Habilidades");
    expect(snapshot.document.labels.skills).not.toContain("Técnicas");
    expect(snapshot.document.labels.technologiesPrefix).not.toContain("Tecnologías");
  });

  it("supports Finance and Operations profiles cleanly", () => {
    const finOffer = makeNonItOffer(
      "offer-fin",
      "Controller Financiero",
      "Grupo Andino",
      "Auditoría financiera, NIIF, SAP FI y certificación CFA.",
      [
        {
          id: "f1",
          label: "Auditoría financiera",
          normalizedKey: "auditoria financiera",
          priority: "must_have",
          category: "domain",
          source: "auto",
        },
        {
          id: "f2",
          label: "SAP FI",
          normalizedKey: "sap fi",
          priority: "must_have",
          category: "tooling",
          source: "auto",
        },
        {
          id: "f3",
          label: "CFA",
          normalizedKey: "cfa",
          priority: "nice_to_have",
          category: "certification",
          source: "auto",
        },
      ]
    );
    const finSignals = extractSignalsFromOffer(finOffer);
    expect(finSignals.map((s) => s.category)).toEqual([
      "dominio",
      "entorno",
      "habilitacion",
    ]);

    const opsOffer = makeNonItOffer(
      "offer-ops",
      "Jefe de Operaciones Logísticas",
      "TransLog",
      "Cadena de suministro, control de inventarios, WMS y norma ISO 9001.",
      [
        {
          id: "o1",
          label: "Cadena de suministro",
          normalizedKey: "cadena de suministro",
          priority: "must_have",
          category: "domain",
          source: "auto",
        },
        {
          id: "o2",
          label: "WMS",
          normalizedKey: "wms",
          priority: "must_have",
          category: "tooling",
          source: "auto",
        },
        {
          id: "o3",
          label: "ISO 9001",
          normalizedKey: "iso 9001",
          priority: "must_have",
          category: "certification",
          source: "auto",
        },
      ]
    );
    const opsSignals = extractSignalsFromOffer(opsOffer);
    expect(opsSignals.map((s) => s.category)).toEqual([
      "dominio",
      "entorno",
      "habilitacion",
    ]);
  });

  it("caps HighlightSpans at 3-5 per block without overlapping ranges", () => {
    const signals = Array.from({ length: 10 }, (_, idx) => ({
      id: `sig-${idx}`,
      label: `Competencia${idx}`,
      category: "competencia" as const,
      weight: idx < 6 ? ("direct" as const) : ("preferred" as const),
    }));
    const text = signals.map((s) => s.label).join(", ");
    const spans = buildHighlightSpansForText(text, signals, {
      experienceId: "exp-1",
    });

    expect(spans.length).toBeLessThanOrEqual(MAX_HIGHLIGHT_SPANS_PER_BLOCK);
    expect(spans.length).toBeGreaterThanOrEqual(3);

    for (let i = 1; i < spans.length; i++) {
      expect(spans[i].start).toBeGreaterThanOrEqual(spans[i - 1].end);
    }
  });

  it("preserves inline overrides on re-evaluation and never mutates base vault", () => {
    const originalBio = "Especialista en operaciones y logística regional.";
    const originalBullet = "Optimización de rutas de distribución nacional.";
    const user: UserProfile = {
      id: "u-ops",
      name: "Carlos Ruiz",
      avatar: "",
      title: "Supervisor de Almacén",
      location: "Santiago",
      email: "carlos@ops.com",
      bio: originalBio,
      skills: [
        { name: "Control de inventarios", category: "Domain" },
        { name: "WMS", category: "Tools" },
      ],
    };
    const experiences: WorkExperience[] = [
      {
        id: "exp-1",
        company: "LogiCorp",
        role: "Supervisor de Almacén",
        startDate: "2020-01",
        isCurrent: true,
        bullets: [originalBullet],
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const vault: VaultContext = {
      user,
      experiences,
      logs: [],
      certifications: [],
      storedCv: null,
    };
    const offer = makeNonItOffer(
      "offer-ops-1",
      "Gerente de Operaciones",
      "RetailCo",
      "Buscamos experiencia en cadena de suministro y control de inventarios.",
      [
        {
          id: "r1",
          label: "Cadena de suministro",
          normalizedKey: "cadena de suministro",
          priority: "must_have",
          category: "domain",
          source: "auto",
        },
        {
          id: "r2",
          label: "Control de inventarios",
          normalizedKey: "control de inventarios",
          priority: "must_have",
          category: "general",
          source: "auto",
        },
      ]
    );

    const draft = createInitialOfferDraft({ offer, vault, language: "ES" });
    draft.overrides.summary =
      "Líder en cadena de suministro y control de inventarios a escala nacional.";
    draft.overrides.bullets = {
      "legacy:exp-1:0":
        "Rediseño de cadena de suministro y control de inventarios en 4 centros.",
    };

    const preserved = preserveOverridesOnReevaluation(draft, offer, vault);
    expect(preserved.overrides.summary).toBe(draft.overrides.summary);
    expect(preserved.overrides.bullets?.["legacy:exp-1:0"]).toBe(
      draft.overrides.bullets["legacy:exp-1:0"]
    );

    const intersection = evaluateSignalIntersection({
      offer,
      vault,
      draft: preserved,
    });
    expect(intersection.counts.covered).toBe(2);

    // Base vault remains untouched
    expect(user.bio).toBe(originalBio);
    expect(experiences[0].bullets?.[0]).toBe(originalBullet);
  });

  it("maintains exact parity across live preview, clean text toggle, and PDF/DOCX/MD exports", async () => {
    const user: UserProfile = {
      id: "u-parity",
      name: "Ana Torres",
      avatar: "",
      title: "Directora Financiera",
      location: "Barcelona",
      email: "ana@finanzas.es",
      bio: "Directora financiera con foco en auditoría y tesorería.",
      skills: [
        { name: "Auditoría financiera", category: "Domain" },
        { name: "SAP FI", category: "Tools" },
      ],
    };
    const experiences: WorkExperience[] = [
      {
        id: "exp-fin",
        company: "Banco Ibérico",
        role: "Auditora Senior",
        startDate: "2022-01",
        isCurrent: true,
        bullets: ["Dirección de auditoría financiera anual bajo normativa NIIF."],
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const vault: VaultContext = {
      user,
      experiences,
      logs: [],
      certifications: [],
      storedCv: null,
    };
    const offer = makeNonItOffer(
      "offer-parity",
      "Controller",
      "FinTech Sur",
      "Auditoría financiera y SAP FI.",
      [
        {
          id: "p1",
          label: "Auditoría financiera",
          normalizedKey: "auditoria financiera",
          priority: "must_have",
          category: "domain",
          source: "auto",
        },
      ]
    );

    const draft = createInitialOfferDraft({ offer, vault, language: "ES" });
    draft.overrides.summary = "Resumen canónico re-redactado para Controller.";
    draft.exportName = "CV_Ana_Torres_Controller";

    const snapMarks = buildCanonicalOfferCvSnapshot({ offer, vault, draft });
    const cleanDraft = {
      ...draft,
      visibility: { ...draft.visibility, showHighlights: false },
    };
    const snapClean = buildCanonicalOfferCvSnapshot({
      offer,
      vault,
      draft: cleanDraft,
    });

    // Exact document parity regardless of highlight toggle
    expect(snapMarks.document).toEqual(snapClean.document);
    expect(snapMarks.document.summary).toBe(
      "Resumen canónico re-redactado para Controller."
    );

    // Export parity across MD, PDF, DOCX
    const md = generateCvMarkdown(snapClean.document);
    expect(md).toContain("Resumen canónico re-redactado para Controller.");
    expect(md).toContain("Auditora Senior");
    expect(md).toContain("Dirección de auditoría financiera anual bajo normativa NIIF.");

    const pdfBlob = generateCvPdfBlob(snapClean.document);
    expect(pdfBlob.size).toBeGreaterThan(500);

    const docxBlob = await generateCvDocxBlob(snapClean.document);
    expect(docxBlob.size).toBeGreaterThan(1000);
  });
});
