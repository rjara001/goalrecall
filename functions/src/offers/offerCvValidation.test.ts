import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAndValidateCvValidation,
  sanitizeCvSnapshotForValidation,
} from "./offerAiInfra";
import {
  buildValidateCvPromptPayload,
  VALIDATE_CV_SYSTEM_INSTRUCTION,
} from "./validateCvAgainstOffer";

describe("sanitizeCvSnapshotForValidation", () => {
  it("returns null when snapshot has no meaningful content", () => {
    assert.equal(sanitizeCvSnapshotForValidation(null), null);
    assert.equal(
      sanitizeCvSnapshotForValidation({ language: "es", experiences: [], skills: [] }),
      null
    );
  });

  it("clamps and preserves valid CV snapshot fields", () => {
    const result = sanitizeCvSnapshotForValidation({
      language: "en",
      headline: "Senior Full-Stack Engineer",
      summary: "Built customer-facing SaaS platforms.",
      experiences: [
        {
          company: "Acme",
          role: "Tech Lead",
          period: "2023 - Present",
          bullets: ["Led 5 engineers", "Shipped v2"],
          technologies: ["React", "TypeScript"],
        },
      ],
      skills: ["React", "TypeScript"],
      certifications: ["AWS Solutions Architect"],
      education: ["BSc Computer Science"],
      languages: ["English (C1)", "Spanish (Native)"],
    });

    assert.ok(result);
    assert.equal(result.language, "en");
    assert.equal(result.experiences.length, 1);
    assert.deepEqual(result.experiences[0].bullets, ["Led 5 engineers", "Shipped v2"]);
  });

  it("does not truncate long bullets, summaries, or >60 skills, and strips control chars", () => {
    const longBullet = `${"Architected distributed event-driven pipelines ".repeat(10)}end-to-end.`;
    const longExpSummary = `${"Owned platform reliability and observability ".repeat(12)}across regions.`;
    const manySkills = Array.from({ length: 85 }, (_, i) => `Skill-${i + 1}`);
    manySkills.push("Python", "TypeScript", "MCP");

    const result = sanitizeCvSnapshotForValidation({
      language: "es",
      summary: `  Lead\u200B Engineer\u0007  `,
      experiences: [
        {
          company: "Acme",
          role: "Staff Engineer",
          period: "2024 - Actualidad",
          parallelRoleLabel: "Asesoría técnica",
          summary: longExpSummary,
          bullets: [longBullet],
        },
      ],
      skills: manySkills,
      skillGroups: [
        { category: "Backend & AI", items: ["Python", "TypeScript", "MCP"] },
      ],
    });

    assert.ok(result);
    assert.equal(result.summary, "Lead Engineer");
    assert.equal(result.experiences[0].bullets[0], longBullet);
    assert.equal(result.experiences[0].summary, longExpSummary);
    assert.equal(result.experiences[0].parallelRoleLabel, "Asesoría técnica");
    assert.equal(result.skills.length, 88);
    assert.ok(result.skills.includes("TypeScript"));
    assert.deepEqual(result.skillGroups, [
      { category: "Backend & AI", items: ["Python", "TypeScript", "MCP"] },
    ]);
  });

  it("sanitizes dirty skills and deduplicates/filters truncated bullets in backend parity", () => {
    const result = sanitizeCvSnapshotForValidation({
      language: "en",
      experiences: [
        {
          company: "Chambers & Partners",
          role: "JavaScript Developer",
          period: "2022-01 — 2024-03",
          bullets: [
            "Built GraphQL services in Node.js.",
            "Built GraphQL services in Node.js.",
            "Cut off bullet fragment...",
          ],
          technologies: [" Backend: Node.js (7+ yrs)", "Tech Stack : ..."],
        },
      ],
      skills: [
        " Backend: Node.js (7+ yrs)",
        "(Claude Code",
        "(12+ yrs)",
        "Java 8+ (Maven",
        "Tech Stack : ...",
        "node.js",
      ],
    });

    assert.ok(result);
    assert.deepEqual(result.skills, ["Node.js", "Claude Code", "Java 8+", "Maven"]);
    assert.deepEqual(result.experiences[0].bullets, ["Built GraphQL services in Node.js."]);
    assert.deepEqual(result.experiences[0].technologies, ["Node.js"]);
  });
});

describe("validateCvAgainstOffer prompt & TODAY_DATE", () => {
  it("injects TODAY_DATE into prompt payload and enforces chronology/parallel/severity rules", () => {
    const cvSnapshot = sanitizeCvSnapshotForValidation({
      language: "es",
      summary: "Senior Engineer",
      experiences: [
        {
          company: "Acme",
          role: "Lead",
          period: "2024 - Actualidad",
          bullets: ["Delivered AI workflows"],
        },
      ],
      skills: ["TypeScript"],
    });

    const payload = buildValidateCvPromptPayload({
      uiLanguage: "es",
      todayDate: "2026-12-16",
      offerRole: "Staff AI Engineer",
      requirements: [{ label: "TypeScript", priority: "must" }],
      offerText: "Looking for Staff AI Engineer with TypeScript.",
      cvSnapshot,
    });

    assert.equal(payload.TODAY_DATE, "2026-12-16");
    assert.match(VALIDATE_CV_SYSTEM_INSTRUCTION, /TODAY_DATE/);
    assert.match(VALIDATE_CV_SYSTEM_INSTRUCTION, /reverse chronological order/i);
    assert.match(VALIDATE_CV_SYSTEM_INSTRUCTION, /parallelRoleLabel/);
    assert.match(VALIDATE_CV_SYSTEM_INSTRUCTION, /Return \[\] \(empty array\)/);
  });
});

describe("normalizeAndValidateCvValidation", () => {
  it("enforces max item bounds and deduplicates observations", () => {
    const manyObs = Array.from({ length: 14 }, (_, i) => ({
      category: "formatting",
      severity: "warning",
      location: `Exp ${i}`,
      issue: `Truncated bullet ${i}...`,
      suggestion: `Complete bullet ${i}`,
    }));

    const manyStrengths = Array.from({ length: 10 }, (_, i) => ({
      severity: "info",
      requirementOrAspect: `Strength ${i}`,
      evidenceInCv: `Evidence ${i}`,
      observation: `Observation ${i}`,
      action: `Keep ${i}`,
    }));

    const result = normalizeAndValidateCvValidation(
      {
        formatAndStyle: {
          summary: "Needs cleanup",
          observations: [...manyObs, manyObs[0]],
        },
        offerAlignment: {
          summary: "Strong technical fit",
          strengths: manyStrengths,
          narrativeGaps: [
            {
              severity: "warning",
              requirementOrAspect: "Customer-facing delivery",
              evidenceInCv: "Led B2B onboarding",
              observation: "Buried in internal architecture wording",
              action: "Highlight client discovery and rollout impact",
            },
          ],
          experienceGaps: [],
          hardFilters: [],
        },
      },
      { cvLanguage: "es", snapshotHash: "abc123" }
    );

    assert.equal(result.snapshotHash, "abc123");
    assert.equal(result.formatAndStyle.observations.length, 8);
    assert.equal(result.offerAlignment.strengths.length, 6);
    assert.equal(result.offerAlignment.narrativeGaps.length, 1);
    assert.equal(result.offerAlignment.narrativeGaps[0].kind, "narrative_gap");
  });
});
