import React from "react";
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ConsistencyAuditView } from "./ConsistencyAuditView";
import { runConsistencyAudit } from "../utils/consistencyAudit";
import {
  AuditDismissal,
  CareerGoal,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../types";

const baseUser: UserProfile = {
  id: "usr-1",
  name: "Rodrigo Jara",
  email: "rodrigo@example.com",
  avatar: "",
  title: "Senior Full-Stack Engineer",
  bio: "Arquitectura web y TypeScript",
  location: "Santiago",
  skills: [{ name: "TypeScript", category: "Languages" }],
  authProvider: "google",
  plan: "free",
  createdAt: 1700000000000,
};

describe("ConsistencyAuditView SSR render", () => {
  it("renders findings, quick-fix CTA, entity links, and AI review strip", () => {
    const experiences: WorkExperience[] = [
      {
        id: "exp-1",
        company: "Acme Corp",
        role: "Backend Engineer",
        startDate: "2024-06",
        endDate: "2024-01", // inverted dates -> critical
        isCurrent: false,
        technologies: ["TypeScript"],
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const logs: LogEntry[] = [
      {
        id: "log-orphan",
        date: "2024-03-10",
        experienceId: "exp-missing",
        client: "Otra",
        project: "API",
        category: "Architecture 🏗️",
        title: "Migración de base de datos SQL en 3 nodos críticos con cero downtime",
        impact: "Redujo errores 95%",
        tags: [],
        isPublic: false,
        includeInCv: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const products: Product[] = [];
    const certifications: TechnicalCertification[] = [];
    const careerGoals: CareerGoal[] = [];

    const html = renderToStaticMarkup(
      <ConsistencyAuditView
        user={baseUser}
        experiences={experiences}
        deletedExperiences={[]}
        logs={logs}
        deletedLogs={[]}
        products={products}
        certifications={certifications}
        careerGoals={careerGoals}
        jobOffers={[]}
        storedCv={null}
        dismissals={[]}
        auditAiQuota={{ monthKey: "2026-12", count: 1, lastUsed: 0 }}
        onDismissFinding={async () => {}}
        onRestoreDismissal={async () => {}}
        onApplyQuickFix={async () => {}}
        onRecordAuditAiUsage={async () => ({ monthKey: "2026-12", count: 2, lastUsed: Date.now() })}
        onNavigateEntity={() => {}}
      />
    );

    expect(html).toContain("Validador de Consistencia");
    expect(html).toContain("Revisión conceptual con IA");
    expect(html).toContain("1/3 mes");
    expect(html).toContain("Limpiar vínculo roto");
    expect(html).toContain("Silenciar aviso");
    expect(html).toContain("Acme Corp");
  });

  it("hides dismissed findings from active list and shows healthy state when all resolved or silenced", () => {
    const experiences: WorkExperience[] = [
      {
        id: "exp-ok",
        company: "Acme Corp",
        role: "Senior Engineer",
        startDate: "2023-01",
        endDate: "2024-01",
        isCurrent: false,
        technologies: ["TypeScript"],
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const findings = runConsistencyAudit({
      user: baseUser,
      experiences,
      logs: [],
      products: [],
      certifications: [],
      careerGoals: [],
    });

    const dismissals: AuditDismissal[] = findings.map((f, i) => ({
      id: `d-${i}`,
      userId: baseUser.id,
      findingKey: f.findingKey,
      fingerprint: f.fingerprint,
      title: f.title,
      dimension: f.dimension,
      severity: f.severity,
      createdAt: 1700000000000,
    }));

    const html = renderToStaticMarkup(
      <ConsistencyAuditView
        user={baseUser}
        experiences={experiences}
        deletedExperiences={[]}
        logs={[]}
        deletedLogs={[]}
        products={[]}
        certifications={[]}
        careerGoals={[]}
        jobOffers={[]}
        storedCv={null}
        dismissals={dismissals}
        auditAiQuota={null}
        onDismissFinding={async () => {}}
        onRestoreDismissal={async () => {}}
        onApplyQuickFix={async () => {}}
        onRecordAuditAiUsage={async () => ({ monthKey: "2026-12", count: 1, lastUsed: Date.now() })}
        onNavigateEntity={() => {}}
      />
    );

    expect(html).toContain("Bóveda consistente");
  });
});
