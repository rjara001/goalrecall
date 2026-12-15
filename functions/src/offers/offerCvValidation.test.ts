import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAndValidateCvValidation,
  sanitizeCvSnapshotForValidation,
} from "./offerAiInfra";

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
