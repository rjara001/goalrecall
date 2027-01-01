import { describe, expect, it } from "bun:test";
import {
  computeAuditSummaryStats,
  isFindingDismissed,
  runConsistencyAudit,
} from "./consistencyAudit";
import type {
  AuditDismissal,
  CareerGoal,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../types";

const BASE_USER: UserProfile = {
  id: "usr-1",
  name: "Ana Dev",
  email: "ana@example.com",
  avatar: "",
  title: "Senior Backend Engineer",
  bio: "Ingeniera de software con 4 años de experiencia en sistemas distribuidos.",
  location: "Santiago",
  skills: [
    { name: "TypeScript", category: "Languages" },
    { name: "PostgreSQL", category: "Architecture" },
  ],
};

function makeExp(overrides: Partial<WorkExperience> = {}): WorkExperience {
  return {
    id: "exp-1",
    company: "Acme Corp",
    role: "Backend Engineer",
    startDate: "2023-01",
    endDate: "2024-12",
    isCurrent: false,
    technologies: ["TypeScript", "PostgreSQL"],
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

function makeLog(overrides: Partial<LogEntry> = {}): LogEntry {
  return {
    id: "log-1",
    experienceId: "exp-1",
    date: "2024-06-15",
    client: "Acme Corp",
    project: "Payments API",
    category: "Architecture 🏗️",
    title: "Optimicé el pipeline de pagos reduciendo latencia p95 en 38% mediante caché distribuida",
    impact: "Redujo latencia p95 en 38% y ahorró 14 horas semanales de soporte",
    tags: ["TypeScript", "PostgreSQL"],
    isPublic: true,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe("consistencyAudit deterministic engine", () => {
  const refDate = new Date("2026-06-15T12:00:00.000Z");

  it("detects inverted experience dates and out-of-range logs while keeping employment gaps as suggestion", () => {
    const expInverted = makeExp({
      id: "exp-inv",
      company: "Invertida SA",
      startDate: "2024-10",
      endDate: "2023-01",
    });
    const expOlder = makeExp({
      id: "exp-old",
      company: "Old Tech",
      startDate: "2020-01",
      endDate: "2020-12",
    });
    const expNewer = makeExp({
      id: "exp-new",
      company: "New Tech",
      startDate: "2022-01",
      endDate: "2023-06",
    });
    const logOutOfRange = makeLog({
      id: "log-oor",
      experienceId: "exp-old",
      client: "Old Tech",
      date: "2025-05-01",
    });

    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [expInverted, expOlder, expNewer],
      logs: [logOutOfRange],
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: refDate,
    });

    const inverted = findings.find((f) => f.ruleId === "exp_inverted_dates");
    expect(inverted?.severity).toBe("critical");
    expect(inverted?.dimension).toBe("dates");

    const gap = findings.find((f) => f.ruleId === "timeline_employment_gap");
    expect(gap).toBeDefined();
    expect(gap?.severity).toBe("suggestion"); // Must NEVER be warning or critical

    const outOfRange = findings.find((f) => f.ruleId === "log_outside_experience_range");
    expect(outOfRange?.severity).toBe("warning");
  });

  it("respects parallel curation on overlaps and treats uncurated overlaps strictly as suggestion", () => {
    const expA = makeExp({
      id: "exp-a",
      company: "Empresa Alpha",
      startDate: "2024-01",
      endDate: "2024-12",
    });
    const expB = makeExp({
      id: "exp-b",
      company: "Consultora Beta",
      startDate: "2024-06",
      endDate: "2024-11",
    });

    const uncurated = runConsistencyAudit({
      user: BASE_USER,
      experiences: [expA, expB],
      logs: [],
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: refDate,
    });

    const overlapFinding = uncurated.find((f) => f.ruleId === "timeline_parallel_overlap");
    expect(overlapFinding).toBeDefined();
    expect(overlapFinding?.severity).toBe("suggestion");
  });

  it("does NOT emit quickFix to overwrite external client names on logs, and flags duplicates/vague impacts", () => {
    const expConsulting = makeExp({
      id: "exp-cons",
      company: "Consultora Global",
      startDate: "2023-01",
      endDate: "2025-12",
    });
    const logExternalClient = makeLog({
      id: "log-ext",
      experienceId: "exp-cons",
      client: "Banco Externo S.A.",
      title: "Implementación corta",
      impact: "TBD",
    });
    const logDup1 = makeLog({
      id: "log-d1",
      experienceId: "exp-cons",
      client: "Consultora Global",
      title: "Migré el monolito a microservicios escalables en producción",
    });
    const logDup2 = makeLog({
      id: "log-d2",
      experienceId: "exp-cons",
      client: "Consultora Global",
      title: "Migré el monolito a microservicios escalables en producción",
    });

    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [expConsulting],
      logs: [logExternalClient, logDup1, logDup2],
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: refDate,
    });

    expect(findings.some((f) => f.ruleId === "log_duplicate_achievement")).toBe(true);
    expect(findings.some((f) => f.ruleId === "log_vague_title")).toBe(true);
    expect(findings.some((f) => f.ruleId === "log_missing_measurable_impact")).toBe(true);
    // Ensure client field is never mutated by a quick fix
    expect(findings.every((f) => !f.quickFix || f.dimension === "links")).toBe(true);
  });

  it("detects broken links across logs, products, and career goals with safe referential quick fixes only", () => {
    const brokenLog = makeLog({
      id: "log-broken",
      experienceId: "exp-deleted-99",
    });
    const brokenProduct: Product = {
      id: "prod-1",
      userId: "usr-1",
      title: "Myfeedin",
      tagline: "Feedback widget",
      description: "Widget SaaS",
      imageUrl: "",
      techStack: ["React", "Docker", "Kubernetes"],
      isPublic: true,
      createdAt: "2025-01-01",
      relatedAchievementIds: ["log-broken", "log-missing-404"],
    };
    const brokenGoal: CareerGoal = {
      id: "goal-1",
      title: "AWS Solutions Architect",
      category: "certification",
      status: "achieved",
      linkedCertificationId: "cert-deleted-7",
      createdAt: 1000,
      updatedAt: 1000,
    };
    const invertedCert: TechnicalCertification = {
      id: "cert-1",
      name: "Cloud Pro",
      issuer: "AWS",
      issueDate: "2025-06",
      expirationDate: "2024-01",
      skills: ["Kubernetes"],
      isPublic: true,
      createdAt: 1000,
      updatedAt: 1000,
    };

    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [makeExp()],
      deletedExperiences: [makeExp({ id: "exp-deleted-99", deletedAt: 2000 })],
      logs: [brokenLog],
      deletedLogs: [makeLog({ id: "log-missing-404", deletedAt: 2000 })],
      products: [brokenProduct],
      certifications: [invertedCert],
      careerGoals: [brokenGoal],
      referenceDate: refDate,
    });

    const logLinkFix = findings.find((f) => f.ruleId === "link_log_broken_experience");
    expect(logLinkFix?.quickFix?.action).toEqual({
      type: "unlink_log_experience",
      logId: "log-broken",
    });

    const prodFix = findings.find((f) => f.ruleId === "link_product_broken_achievements");
    expect(prodFix?.quickFix?.action).toEqual({
      type: "prune_product_achievements",
      productId: "prod-1",
      validAchievementIds: ["log-broken"],
    });

    const goalFix = findings.find((f) => f.ruleId === "link_goal_broken_certification");
    expect(goalFix?.quickFix?.action).toEqual({
      type: "unlink_goal_certification",
      goalId: "goal-1",
    });

    expect(findings.some((f) => f.ruleId === "cert_inverted_dates")).toBe(true);
    expect(findings.some((f) => f.ruleId === "stack_orphan_evidence_not_in_profile")).toBe(true);
  });

  it("matches dismissals by findingKey + fingerprint and excludes silenced items from summary counts", () => {
    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [makeExp({ startDate: "2025-05", endDate: "2024-01" })],
      logs: [],
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: refDate,
    });

    const target = findings.find((f) => f.ruleId === "exp_inverted_dates")!;
    const dismissals: AuditDismissal[] = [
      {
        id: "dis-1",
        userId: "usr-1",
        findingKey: target.findingKey,
        fingerprint: target.fingerprint,
        title: target.title,
        dimension: target.dimension,
        severity: target.severity,
        createdAt: 1000,
      },
    ];

    expect(isFindingDismissed(target, dismissals)).toBe(true);
    const stats = computeAuditSummaryStats(findings, dismissals);
    expect(stats.dismissedCount).toBe(1);
    expect(stats.criticalCount).toBe(0);
  });

  it("groups multiple out-of-range logs under the same experience and clusters 3+ duplicate logs into a single finding", () => {
    const expAndBank = makeExp({
      id: "exp-andbank",
      company: "AndBank.com",
      startDate: "2022-08",
      endDate: "2023-09",
    });

    const logs = [
      makeLog({
        id: "log-1",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2026-11-18",
        title: "Increased mobile engagement across Android and iOS by 34% via offline sync",
      }),
      makeLog({
        id: "log-2",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2026-11-18",
        title: "Improved background data loading and UI responsiveness by 42% in core app",
      }),
      makeLog({
        id: "log-3",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2026-11-18",
        title: "Streamlined mobile release workflows reducing deploy cycle by 50% across teams",
      }),
      makeLog({
        id: "log-dup-a",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2023-03-10",
        title: "Automatizamos pipelines de release móvil reduciendo errores en 40%",
      }),
      makeLog({
        id: "log-dup-b",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2023-04-10",
        title: "Automatizamos pipelines de release móvil reduciendo errores en 40%",
      }),
      makeLog({
        id: "log-dup-c",
        experienceId: "exp-andbank",
        client: "AndBank.com",
        date: "2023-05-10",
        title: "Automatizamos pipelines de release móvil reduciendo errores en 40%",
      }),
    ];

    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [expAndBank],
      logs,
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: new Date("2026-12-08T12:00:00.000Z"),
    });

    const outOfRangeFindings = findings.filter(
      (f) => f.ruleId === "log_outside_experience_range"
    );
    expect(outOfRangeFindings).toHaveLength(1);
    expect(outOfRangeFindings[0].title).toContain("3 logros con fecha fuera del rango de AndBank.com");
    expect(outOfRangeFindings[0].entities).toHaveLength(4); // 1 experience + 3 logs
    expect(outOfRangeFindings[0].quickFix?.action.type).toBe("align_logs_to_experience_range");
    if (outOfRangeFindings[0].quickFix?.action.type === "align_logs_to_experience_range") {
      const updates = outOfRangeFindings[0].quickFix.action.updates;
      expect(updates).toHaveLength(3);
      expect(updates[0].targetDate).toBe("2022-08-18");
      expect(updates[1].targetDate).toBe("2023-03-18");
      expect(updates[2].targetDate).toBe("2023-09-18");

      // Apply quick fix dates and verify the out-of-range warning disappears
      const dateById = new Map(updates.map((u) => [u.logId, u.targetDate]));
      const updatedLogs = logs.map((l) =>
        dateById.has(l.id) ? { ...l, date: dateById.get(l.id)! } : l
      );
      const reAudit = runConsistencyAudit({
        user: BASE_USER,
        experiences: [expAndBank],
        logs: updatedLogs,
        products: [],
        certifications: [],
        careerGoals: [],
        referenceDate: new Date("2026-12-08T12:00:00.000Z"),
      });
      expect(
        reAudit.some((f) => f.ruleId === "log_outside_experience_range")
      ).toBe(false);
    }

    const duplicateFindings = findings.filter(
      (f) => f.ruleId === "log_duplicate_achievement"
    );
    expect(duplicateFindings).toHaveLength(1);
    expect(duplicateFindings[0].title).toContain("3 logros duplicados detectados");
    expect(duplicateFindings[0].entities).toHaveLength(3);
  });

  it("excludes unlinked logs from timeline overlaps and warns they will not be part of the CV", () => {
    const expMain = makeExp({
      id: "exp-main",
      company: "ParserDigital",
      startDate: "2025-10",
      endDate: "2026-10",
      isCurrent: false,
    });
    const unlinkedLog = makeLog({
      id: "log-unlinked",
      experienceId: undefined,
      client: "Otra Empresa",
      date: "2026-03-15",
      title: "Implementé arquitectura modular reduciendo acoplamiento en 30%",
    });

    const findings = runConsistencyAudit({
      user: BASE_USER,
      experiences: [expMain],
      logs: [unlinkedLog],
      products: [],
      certifications: [],
      careerGoals: [],
      referenceDate: new Date("2026-12-30T12:00:00.000Z"),
    });

    expect(findings.some((f) => f.ruleId === "timeline_parallel_overlap")).toBe(false);

    const withoutExpFindings = findings.filter(
      (f) => f.ruleId === "link_log_without_experience"
    );
    expect(withoutExpFindings).toHaveLength(1);
    expect(withoutExpFindings[0].severity).toBe("warning");
    expect(withoutExpFindings[0].explanation).toContain("no formará parte del CV");
    expect(withoutExpFindings[0].quickFix?.action.type).toBe("reassign_log_experience");
  });
});
