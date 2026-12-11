import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cleanOfferText,
  computeOfferHash,
  MAX_OFFER_TEXT_LENGTH,
} from "./textCleaner";

describe("textCleaner", () => {
  it("normalizes whitespace, tabs, line breaks, and zero-width characters", () => {
    const raw =
      "Senior\tReact\u200B Engineer\r\n\r\n\r\nWe   build\uFEFF scalable\u00A0web apps with TypeScript, Next.js, GraphQL, and PostgreSQL for global teams.";
    const result = cleanOfferText(raw);

    assert.equal(result.isTooShort, false);
    assert.equal(result.wasTruncated, false);
    assert.equal(result.cleanedText.includes("\u200B"), false);
    assert.equal(result.cleanedText.includes("\uFEFF"), false);
    assert.equal(result.cleanedText.includes("\r"), false);
    assert.equal(result.cleanedText.includes("\t"), false);
    assert.equal(
      result.cleanedText,
      "Senior React Engineer\n\nWe build scalable web apps with TypeScript, Next.js, GraphQL, and PostgreSQL for global teams."
    );
  });

  it("strips job portal CTAs, cookie banners, and trailing EEO/footer boilerplate", () => {
    const raw = [
      "Staff Backend Engineer",
      "Apply now",
      "Save job",
      "Postularme ahora",
      "We use cookies to improve your experience. Accept all cookies.",
      "Build distributed services in Go, Kafka, and Kubernetes across multi-region clusters.",
      "Requirements: 6+ years of backend engineering experience and strong distributed systems skills.",
      "Equal Opportunity Employer: We are an equal opportunity employer and value diversity.",
      "Powered by Greenhouse",
    ].join("\n");

    const result = cleanOfferText(raw);
    assert.equal(result.isTooShort, false);
    assert.equal(result.cleanedText.includes("Apply now"), false);
    assert.equal(result.cleanedText.includes("Save job"), false);
    assert.equal(result.cleanedText.includes("Postularme ahora"), false);
    assert.equal(result.cleanedText.includes("Accept all cookies"), false);
    assert.equal(result.cleanedText.includes("Equal Opportunity Employer"), false);
    assert.equal(result.cleanedText.includes("Powered by Greenhouse"), false);
    assert.ok(result.cleanedText.includes("Staff Backend Engineer"));
    assert.ok(result.cleanedText.includes("Go, Kafka, and Kubernetes"));
  });

  it("rejects texts shorter than 80 cleaned characters", () => {
    const raw = "Apply now\nFrontend Developer\nSave job\nRemote";
    const result = cleanOfferText(raw);

    assert.equal(result.isTooShort, true);
    assert.ok(result.cleanedLength < 80);
  });

  it("truncates texts exceeding 10,000 characters while preserving head and tail", () => {
    const headMarker = "HEAD_ROLE_TITLE: Principal Platform Engineer";
    const tailMarker = "TAIL_STACK_TAGS: Rust, Kubernetes, Terraform, GCP";
    const middle = "A".repeat(12_000);
    const raw = `${headMarker}\n${middle}\n${tailMarker}`;

    const result = cleanOfferText(raw);
    assert.equal(result.wasTruncated, true);
    assert.ok(result.cleanedLength <= MAX_OFFER_TEXT_LENGTH);
    assert.ok(result.cleanedText.startsWith(headMarker));
    assert.ok(result.cleanedText.endsWith(tailMarker));
  });

  it("computes deterministic SHA-256 hashes sensitive to text and schema version", () => {
    const h1 = computeOfferHash("Senior Engineer at Acme", "2026-12-11.v1");
    const h2 = computeOfferHash("Senior Engineer at Acme", "2026-12-11.v1");
    const h3 = computeOfferHash("Senior Engineer at Acme", "2026-12-11.v2");
    const h4 = computeOfferHash("Staff Engineer at Acme", "2026-12-11.v1");

    assert.equal(h1, h2);
    assert.equal(h1.length, 64);
    assert.notEqual(h1, h3);
    assert.notEqual(h1, h4);
  });
});
