import { describe, expect, it } from "bun:test";
import { JobOffer, LogEntry, WorkExperience } from "../types";
import {
  applyOverlapResolutionToConfig,
  buildOverlapSelectableItems,
  deriveParallelMarkings,
  detectTimelineOverlaps,
  mergeActiveAndPrioritizedConflicts,
  normalizeOrganizationKey,
  parseDateTokenToMonthSpan,
  removeConflictResolutionFromConfig,
} from "./overlapDetector";

const REFERENCE_DATE = new Date(Date.UTC(2025, 4, 15)); // May 2025

describe("Temporal Overlap Detection Engine", () => {
  it("parses Spanish/English months, ISO dates, quarters, and bare years accurately", () => {
    expect(parseDateTokenToMonthSpan("2024-10-12")).toEqual({
      startMonthIndex: 2024 * 12 + 9,
      endMonthIndex: 2024 * 12 + 9,
    });
    expect(parseDateTokenToMonthSpan("Octubre 2024")).toEqual({
      startMonthIndex: 2024 * 12 + 9,
      endMonthIndex: 2024 * 12 + 9,
    });
    expect(parseDateTokenToMonthSpan("Dec 2024")).toEqual({
      startMonthIndex: 2024 * 12 + 11,
      endMonthIndex: 2024 * 12 + 11,
    });
    expect(parseDateTokenToMonthSpan("2024 Q4")).toEqual({
      startMonthIndex: 2024 * 12 + 9,
      endMonthIndex: 2024 * 12 + 11,
    });
    expect(parseDateTokenToMonthSpan("Q1 2025")).toEqual({
      startMonthIndex: 2025 * 12 + 0,
      endMonthIndex: 2025 * 12 + 2,
    });
    expect(parseDateTokenToMonthSpan("2023")).toEqual({
      startMonthIndex: 2023 * 12 + 0,
      endMonthIndex: 2023 * 12 + 11,
    });
    expect(parseDateTokenToMonthSpan("")).toBeNull();
    expect(parseDateTokenToMonthSpan("sin fecha")).toBeNull();
  });

  it("does NOT trigger overlap for multiple logs/roles in the same normalized organization", () => {
    const result = detectTimelineOverlaps(
      [
        {
          id: "exp-1",
          kind: "experience",
          organization: "Acme Tech S.A.",
          roleOrTitle: "Senior Engineer",
          startDate: "2024-01",
          endDate: "2025-03",
        },
        {
          id: "log-1",
          kind: "log",
          organization: "acmé tech s a",
          roleOrTitle: "Migración Cloud",
          experienceId: "exp-1",
          date: "2024-11-10",
        },
        {
          id: "log-2",
          kind: "log",
          organization: "Acme Tech S.A.",
          roleOrTitle: "Reducción de latencia",
          date: "2024-12-01",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );

    expect(normalizeOrganizationKey("acmé tech s a")).toBe("acme tech s a");
    expect(result.hasOverlaps).toBe(false);
    expect(result.conflicts).toHaveLength(0);
  });

  it("excludes personal projects even when dates intersect active employment", () => {
    const experiences: WorkExperience[] = [
      {
        id: "exp-main",
        company: "Acme Corp",
        role: "Tech Lead",
        startDate: "2024-01",
        endDate: "2025-03",
        isCurrent: false,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "exp-personal",
        company: "Proyectos Personales",
        role: "Indie Builder",
        startDate: "2024-06",
        endDate: "2025-02",
        isPersonalProjects: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const logs: LogEntry[] = [
      {
        id: "l-personal",
        experienceId: "exp-personal",
        date: "2024-10-15",
        client: "Proyectos Personales",
        project: "Side App",
        category: "Feature ✨",
        title: "App personal lanzada",
        impact: "500 usuarios",
        tags: [],
        isPublic: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const items = buildOverlapSelectableItems({
      experiences,
      logs,
      selectedExperienceIds: ["exp-main", "exp-personal"],
      selectedLogIds: ["l-personal"],
    });

    const result = detectTimelineOverlaps(items, {
      referenceDate: REFERENCE_DATE,
      language: "es",
    });

    expect(result.hasOverlaps).toBe(false);
  });

  it("detects exact month intersection across two organizations (Oct 2024 – Mar 2025) and formats period", () => {
    const result = detectTimelineOverlaps(
      [
        {
          id: "exp-a",
          kind: "experience",
          organization: "Banco Central",
          roleOrTitle: "Staff Frontend Engineer",
          startDate: "2024-01",
          endDate: "2025-05",
          textForMatching: "React TypeScript Design Systems",
          achievementCountHint: 3,
        },
        {
          id: "exp-b",
          kind: "experience",
          organization: "Consultora Delta",
          roleOrTitle: "Arquitecto Cloud",
          startDate: "2024-10",
          endDate: "2025-03",
          textForMatching: "Kubernetes Terraform AWS",
          achievementCountHint: 1,
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );

    expect(result.hasOverlaps).toBe(true);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].periodLabel).toBe("Oct 2024 – Mar 2025");
    expect(result.conflicts[0].organizations.map((o) => o.displayName)).toEqual([
      "Banco Central",
      "Consultora Delta",
    ]);
    expect(result.conflicts[0].suggestionBasis).toBe("recency_and_completeness");
  });

  it("handles separate non-contiguous overlap windows cleanly as distinct conflicts", () => {
    const result = detectTimelineOverlaps(
      [
        {
          id: "exp-base",
          kind: "experience",
          organization: "Empresa Base",
          roleOrTitle: "Lead",
          startDate: "2023-01",
          endDate: "2025-04",
        },
        {
          id: "exp-c1",
          kind: "experience",
          organization: "Consultora Uno",
          roleOrTitle: "Advisor",
          startDate: "2023-06",
          endDate: "2023-08",
        },
        {
          id: "exp-c2",
          kind: "experience",
          organization: "Consultora Dos",
          roleOrTitle: "Advisor",
          startDate: "2024-11",
          endDate: "2025-01",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );

    expect(result.conflicts).toHaveLength(2);
    expect(result.conflicts[0].periodLabel).toBe("Jun 2023 – Ago 2023");
    expect(result.conflicts[1].periodLabel).toBe("Nov 2024 – Ene 2025");
  });

  it("ranks the higher-coverage organization as suggested when an active JobOffer is provided", () => {
    const offer: JobOffer = {
      id: "offer-k8s",
      company: "CloudScale",
      role: "Platform Engineer",
      description: "Kubernetes and Terraform at scale",
      modality: "100% Remoto",
      contractType: "Indefinido",
      status: "saved",
      requirements: [
        {
          id: "r1",
          label: "Kubernetes",
          normalizedKey: "kubernetes",
          priority: "must_have",
          category: "tooling",
          source: "auto",
        },
        {
          id: "r2",
          label: "Terraform",
          normalizedKey: "terraform",
          priority: "must_have",
          category: "tooling",
          source: "auto",
        },
      ],
      createdAt: 1,
      updatedAt: 1,
    };

    const result = detectTimelineOverlaps(
      [
        {
          id: "exp-a",
          kind: "experience",
          organization: "Retail Corp",
          roleOrTitle: "Frontend Lead",
          startDate: "2024-01",
          endDate: "2025-05",
          textForMatching: "React CSS Figma",
          achievementCountHint: 4,
        },
        {
          id: "exp-b",
          kind: "experience",
          organization: "Cloud Advisory",
          roleOrTitle: "Platform Consultant",
          startDate: "2024-10",
          endDate: "2025-03",
          textForMatching: "Kubernetes clusters with Terraform and AWS EKS",
          technologies: ["Kubernetes", "Terraform"],
          achievementCountHint: 2,
        },
      ],
      { offer, referenceDate: REFERENCE_DATE, language: "es" }
    );

    expect(result.hasOverlaps).toBe(true);
    expect(result.conflicts[0].suggestionBasis).toBe("offer_fit");
    expect(result.conflicts[0].suggestedPrimaryOrgKey).toBe("cloud advisory");
    expect(result.conflicts[0].organizations[0].displayName).toBe("Cloud Advisory");
  });

  it("supports Option A (prioritize_one), Option B (explicit_parallel), Option C (manual), and Reset without mutating vault", () => {
    const experiences: WorkExperience[] = [
      {
        id: "exp-a",
        company: "Fintech Alpha",
        role: "Staff Engineer",
        startDate: "2024-01",
        isCurrent: true,
        bullets: ["Built core ledger"],
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "exp-b",
        company: "Studio Beta",
        role: "Tech Advisor",
        startDate: "2024-10",
        endDate: "2025-03",
        bullets: ["Advised architecture"],
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const logs: LogEntry[] = [
      {
        id: "log-a",
        experienceId: "exp-a",
        date: "2025-01-10",
        client: "Fintech Alpha",
        project: "Ledger",
        category: "Architecture 🏗️",
        title: "Diseñé ledger distribuido",
        includeInCv: true,
        impact: "99.99% uptime",
        tags: [],
        isPublic: false,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "log-b",
        experienceId: "exp-b",
        date: "2024-12-15",
        client: "Studio Beta",
        project: "Audit",
        category: "Strategy 🧭",
        title: "Auditoría de seguridad Cloud",
        includeInCv: true,
        impact: "SOC2 ready",
        tags: [],
        isPublic: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const baselineItems = buildOverlapSelectableItems({
      experiences,
      logs,
      selectedExperienceIds: ["exp-a", "exp-b"],
    });
    const baseline = detectTimelineOverlaps(baselineItems, {
      referenceDate: REFERENCE_DATE,
      language: "es",
    });
    expect(baseline.conflicts).toHaveLength(1);
    const conflict = baseline.conflicts[0];

    // Option B -> marks Studio Beta as explicit parallel
    const configB = applyOverlapResolutionToConfig(
      undefined,
      {
        conflictId: conflict.id,
        periodLabel: conflict.periodLabel,
        mode: "explicit_parallel",
        primaryOrganizationKey: "fintech alpha",
        parallelOrganizationKeys: ["studio beta"],
        resolvedAt: 1000,
      },
      experiences
    );
    const markingsB = deriveParallelMarkings(experiences, configB);
    expect(markingsB.parallelOrganizationKeys).toEqual(["studio beta"]);
    expect(markingsB.parallelExperienceIds).toEqual(["exp-b"]);

    // Option A -> prioritizes Fintech Alpha, clears parallel markings and preserves visible resolution card
    const configA = applyOverlapResolutionToConfig(
      configB,
      {
        conflictId: conflict.id,
        periodLabel: conflict.periodLabel,
        mode: "prioritize_one",
        primaryOrganizationKey: "fintech alpha",
        parallelOrganizationKeys: [],
        excludedOrganizationKeys: ["studio beta"],
        resolvedAt: 2000,
      },
      experiences
    );
    const markingsA = deriveParallelMarkings(experiences, configA);
    expect(markingsA.parallelOrganizationKeys).toEqual([]);
    expect(markingsA.parallelExperienceIds).toEqual([]);

    const activeAfterA = detectTimelineOverlaps(
      buildOverlapSelectableItems({
        experiences,
        logs,
        selectedExperienceIds: ["exp-a"],
        selectedLogIds: ["log-a"],
      }),
      { referenceDate: REFERENCE_DATE }
    );
    expect(activeAfterA.hasOverlaps).toBe(false);

    const mergedAfterA = mergeActiveAndPrioritizedConflicts(
      activeAfterA.conflicts,
      baseline.conflicts,
      configA
    );
    expect(mergedAfterA).toHaveLength(1);
    expect(mergedAfterA[0].isCurrentlyOverlapping).toBe(false);
    expect(mergedAfterA[0].activeResolution?.mode).toBe("prioritize_one");

    // Reset removes resolution cleanly
    const configReset = removeConflictResolutionFromConfig(
      configA,
      conflict.id,
      experiences
    );
    expect(configReset).toBeUndefined();

    // Original vault entities untouched
    expect(experiences).toHaveLength(2);
    expect(logs).toHaveLength(2);
  });

  it("renders TimelineOverlapBanner with required editorial copy and inline parallelRoleLabel in CvPaperPreview", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { TimelineOverlapBanner } = await import("../components/TimelineOverlapBanner");
    const { CvPaperPreview } = await import("../features/cv-export/components/CvPaperPreview");

    const conflictResult = detectTimelineOverlaps(
      [
        {
          id: "exp-a",
          kind: "experience",
          organization: "Fintech Alpha",
          roleOrTitle: "Staff Engineer",
          startDate: "2024-01",
          endDate: "2025-05",
        },
        {
          id: "exp-b",
          kind: "experience",
          organization: "Studio Beta",
          roleOrTitle: "Tech Advisor",
          startDate: "2024-10",
          endDate: "2025-03",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );

    const bannerHtml = renderToStaticMarkup(
      React.createElement(TimelineOverlapBanner, {
        conflicts: [
          {
            conflict: conflictResult.conflicts[0],
            isCurrentlyOverlapping: true,
            granularGroups: [],
          },
        ],
        onPrioritizeOrganization: () => undefined,
        onKeepBothParallel: () => undefined,
        onToggleExperienceItem: () => undefined,
        onToggleAchievementItem: () => undefined,
        language: "es",
      })
    );

    expect(bannerHtml).toContain("Actividad paralela detectada en Oct 2024 – Mar 2025");
    expect(bannerHtml).toContain(
      "Seleccionaste logros de distintas empresas en el mismo periodo (Fintech Alpha y Studio Beta)"
    );
    expect(bannerHtml).toContain("Opción A — Priorizar uno para esta versión");
    expect(bannerHtml).toContain("Opción B — Mantener ambos como actividad paralela");
    expect(bannerHtml).toContain("Opción C — Selección manual granular");

    const previewHtml = renderToStaticMarkup(
      React.createElement(CvPaperPreview, {
        doc: {
          template: "ats",
          language: "es",
          contact: {
            name: "Ana Pérez",
            headline: "Staff Engineer",
            email: "ana@example.com",
            phone: "",
            location: "Santiago",
            linkedin: "",
            github: "",
            portfolio: "",
          },
          summary: "",
          experiences: [
            {
              id: "exp-b",
              company: "Studio Beta",
              role: "Tech Advisor",
              period: "Oct 2024 — Mar 2025",
              location: "Remoto",
              parallelRoleLabel: "Consultoría / Actividad paralela",
              summary: "",
              bullets: ["Auditoría de arquitectura Cloud"],
              technologies: ["AWS"],
            },
          ],
          skillGroups: [],
          flatSkills: [],
          certifications: [],
          education: [],
          languages: [],
          sectionOrder: ["experiences"],
          showTechnologiesPerRole: true,
          groupSkillsByCategory: true,
          labels: {
            summary: "Perfil Profesional",
            experiences: "Experiencia Laboral",
            skills: "Habilidades Técnicas",
            certifications: "Certificaciones",
            education: "Educación",
            languages: "Idiomas",
            technologiesPrefix: "Tecnologías",
            present: "Actualidad",
          },
        },
      })
    );

    expect(previewHtml).toContain("Studio Beta · Remoto · Consultoría / Actividad paralela");
  });

  it("treats single-month boundary transitions (endMonth === next.startMonth) as sequential, not parallel", () => {
    // Aug 2022 – Sep 2023 followed by Sep 2023 – Oct 2024
    const sequentialClosed = detectTimelineOverlaps(
      [
        {
          id: "exp-andbank",
          kind: "experience",
          organization: "AndBank.com",
          roleOrTitle: "Senior Engineer",
          startDate: "Aug 2022",
          endDate: "Sep 2023",
        },
        {
          id: "exp-raisin",
          kind: "experience",
          organization: "Raisin",
          roleOrTitle: "Staff Engineer",
          startDate: "Sep 2023",
          endDate: "Oct 2024",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );
    expect(sequentialClosed.hasOverlaps).toBe(false);
    expect(sequentialClosed.conflicts).toHaveLength(0);

    // Aug 2022 – Sep 2023 followed by Sep 2023 – Present
    const sequentialToCurrent = detectTimelineOverlaps(
      [
        {
          id: "exp-prev",
          kind: "experience",
          organization: "AndBank.com",
          roleOrTitle: "Senior Engineer",
          startDate: "Aug 2022",
          endDate: "Sep 2023",
        },
        {
          id: "exp-curr",
          kind: "experience",
          organization: "Raisin",
          roleOrTitle: "Staff Engineer",
          startDate: "Sep 2023",
          isCurrent: true,
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );
    expect(sequentialToCurrent.hasOverlaps).toBe(false);
  });

  it("still detects genuine 1-month overlaps when contained, both single-month, or both ongoing", () => {
    // 1-month activity contained inside a broader experience
    const containedOneMonth = detectTimelineOverlaps(
      [
        {
          id: "exp-main",
          kind: "experience",
          organization: "AndBank.com",
          roleOrTitle: "Senior Engineer",
          startDate: "Aug 2022",
          endDate: "Oct 2024",
        },
        {
          id: "exp-short",
          kind: "experience",
          organization: "Consultora Express",
          roleOrTitle: "Advisor",
          startDate: "Sep 2023",
          endDate: "Sep 2023",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );
    expect(containedOneMonth.hasOverlaps).toBe(true);
    expect(containedOneMonth.conflicts[0].periodLabel).toBe("Sep 2023");

    // Two 1-month experiences in the exact same month
    const bothSingleMonth = detectTimelineOverlaps(
      [
        {
          id: "exp-s1",
          kind: "experience",
          organization: "Org Uno",
          roleOrTitle: "Role 1",
          startDate: "Sep 2023",
          endDate: "Sep 2023",
        },
        {
          id: "exp-s2",
          kind: "experience",
          organization: "Org Dos",
          roleOrTitle: "Role 2",
          startDate: "Sep 2023",
          endDate: "Sep 2023",
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );
    expect(bothSingleMonth.hasOverlaps).toBe(true);

    // Two ongoing experiences both starting in the reference month (May 2025)
    const bothOngoingSameMonth = detectTimelineOverlaps(
      [
        {
          id: "exp-o1",
          kind: "experience",
          organization: "Org Alpha",
          roleOrTitle: "Role A",
          startDate: "May 2025",
          isCurrent: true,
        },
        {
          id: "exp-o2",
          kind: "experience",
          organization: "Org Beta",
          roleOrTitle: "Role B",
          startDate: "May 2025",
          isCurrent: true,
        },
      ],
      { referenceDate: REFERENCE_DATE, language: "es" }
    );
    expect(bothOngoingSameMonth.hasOverlaps).toBe(true);
    expect(bothOngoingSameMonth.conflicts[0].isOngoing).toBe(true);
  });
});

