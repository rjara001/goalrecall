import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCompositeHash,
  hasVaultEvidence,
  MAX_AI_TAILORED_SUMMARY_CHARS,
  normalizeTailoredSummary,
} from "./offerAiInfra";
import {
  OFFER_MATCH_SCHEMA_VERSION,
  OFFER_PARSE_AND_MATCH_SCHEMA_VERSION,
  VaultMatchSummary,
} from "./offerSchema";

const sampleVault: VaultMatchSummary = {
  skills: ["TypeScript", "Node.js", "PostgreSQL"],
  experiences: [
    {
      id: "exp-1",
      company: "Fintech Alpha",
      role: "Senior Backend Engineer",
      startDate: "2023-01",
      isCurrent: true,
      summary: "Distributed payment APIs",
    },
  ],
  logs: [
    {
      id: "log-1",
      experienceId: "exp-1",
      title: "Reduced checkout p99 latency by 65%",
      impact: "65% lower p99 latency",
      tags: ["PostgreSQL", "Redis"],
      category: "Architecture",
    },
  ],
  certifications: [],
  cvSummary: "Backend engineer focused on distributed systems.",
};

const emptyVault: VaultMatchSummary = {
  skills: [],
  experiences: [],
  logs: [],
  certifications: [],
};

describe("offerTailoredSummary (anti-hallucination, ATS bounds & SHA-256 cache keys)", () => {
  it("rejects any AI tailoredSummary when the user vault has zero verified evidence", () => {
    assert.equal(hasVaultEvidence(emptyVault), false);
    assert.equal(
      normalizeTailoredSummary(
        "Senior Backend Engineer with 8 years scaling PostgreSQL and TypeScript microservices.",
        emptyVault
      ),
      undefined
    );
  });

  it("normalizes whitespace, strips outer quotes, and rejects overly short strings", () => {
    assert.equal(normalizeTailoredSummary("Too short", sampleVault), undefined);

    const raw =
      '  "Ingeniero Backend Senior con experiencia comprobada en TypeScript, Node.js y PostgreSQL.\n\nRedujo la latencia p99 en 65% en sistemas de pagos distribuidos."  ';
    const clean = normalizeTailoredSummary(raw, sampleVault);
    assert.equal(
      clean,
      "Ingeniero Backend Senior con experiencia comprobada en TypeScript, Node.js y PostgreSQL. Redujo la latencia p99 en 65% en sistemas de pagos distribuidos."
    );
  });

  it("enforces strict concise ATS cap (<= 800 chars) cutting cleanly at sentence boundary", () => {
    const sentence =
      "Ingeniero de software orientado a sistemas distribuidos en TypeScript, Node.js y PostgreSQL con reducción verificada del 65% en latencia p99.";
    const longRaw = Array.from({ length: 8 }, () => sentence).join(" ");
    assert.ok(longRaw.length > MAX_AI_TAILORED_SUMMARY_CHARS);

    const clamped = normalizeTailoredSummary(longRaw, sampleVault);
    assert.ok(clamped);
    assert.ok(clamped.length <= MAX_AI_TAILORED_SUMMARY_CHARS);
    assert.ok(clamped.endsWith("."));
  });

  it("computes deterministic SHA-256 composite cache hashes sensitive to offer context, vaultSummary, and schemaVersion", () => {
    const basePayload = {
      mode: "match",
      schemaVersion: OFFER_MATCH_SCHEMA_VERSION,
      offerRole: "Staff Backend Engineer",
      offerSummary: "High-throughput payments platform",
      requirements: [
        { id: "r1", label: "TypeScript", priority: "must_have" },
        { id: "r2", label: "PostgreSQL", priority: "must_have" },
      ],
      vaultSummary: sampleVault,
    };

    // Repeating with identical inputs yields a cache hit regardless of manual client edits on offer.tailoredSummary
    const h1 = computeCompositeHash(basePayload);
    const h2 = computeCompositeHash({ ...basePayload });
    assert.equal(h1, h2);
    assert.equal(h1.length, 64);

    // Changing role, vault evidence, or schema version invalidates cache
    const hDiffRole = computeCompositeHash({
      ...basePayload,
      offerRole: "Frontend Architect",
    });
    const hDiffVault = computeCompositeHash({
      ...basePayload,
      vaultSummary: {
        ...sampleVault,
        skills: [...sampleVault.skills, "Kubernetes"],
      },
    });
    const hDiffSchema = computeCompositeHash({
      ...basePayload,
      schemaVersion: OFFER_PARSE_AND_MATCH_SCHEMA_VERSION,
    });

    assert.notEqual(h1, hDiffRole);
    assert.notEqual(h1, hDiffVault);
    assert.notEqual(h1, hDiffSchema);
  });
});
