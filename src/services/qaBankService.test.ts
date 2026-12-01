import { describe, expect, it } from "bun:test";
import { deleteField } from "firebase/firestore";
import { QaEntry } from "../types/qaBank";
import {
  buildQaEntryCreatePayload,
  buildQaEntryUpdatePayload,
  docToQaEntry,
} from "../utils/firestore/sanitizer";
import {
  findMatchingQa,
  normalizeQuestion,
  tokenizeQuestion,
} from "./qaBankService";

const makeEntry = (
  id: string,
  question: string,
  answer: string,
  overrides: Partial<QaEntry> = {}
): QaEntry => ({
  id,
  userId: "user-1",
  question,
  normalizedQuestion: normalizeQuestion(question),
  answer,
  usageCount: 0,
  createdAt: "2026-11-25T10:00:00.000Z",
  updatedAt: "2026-11-25T10:00:00.000Z",
  ...overrides,
});

describe("qaBankMatcher (deterministic local Q&A detection)", () => {
  it("normalizes diacritics, punctuation, casing, and whitespace identically", () => {
    expect(normalizeQuestion("¿Cuál es tu disponibilidad?")).toBe(
      "cual es tu disponibilidad"
    );
    expect(normalizeQuestion("  cual   es tu   disponibilidad  ")).toBe(
      "cual es tu disponibilidad"
    );
    expect(normalizeQuestion("¡What's your expected compensation (USD)?!")).toBe(
      "what s your expected compensation usd"
    );
  });

  it("ignores common Spanish and English stopwords when extracting tokens", () => {
    expect(tokenizeQuestion("¿Qué nivel de inglés tienes?")).toEqual([
      "nivel",
      "ingles",
    ]);
    expect(tokenizeQuestion("What do you have for Kubernetes experience?")).toEqual([
      "kubernetes",
      "experience",
    ]);
  });

  it("detects exact match instantly across different punctuation/casing and supports variants", () => {
    const entries: QaEntry[] = [
      makeEntry(
        "qa-1",
        "¿Cuál es tu disponibilidad?",
        "Disponibilidad inmediata para remoto B2B.",
        {
          tags: ["disponibilidad"],
          sourceOfferId: "offer-a",
          sourceOfferTitle: "Staff Backend · Stripe",
          usageCount: 4,
        }
      ),
      makeEntry(
        "qa-1-var",
        "Cual es tu disponibilidad",
        "Aviso previo de 15 días para contrato directo.",
        {
          tags: ["disponibilidad"],
          sourceOfferId: "offer-b",
          sourceOfferTitle: "Tech Lead · Acme",
          usageCount: 1,
        }
      ),
      makeEntry(
        "qa-2",
        "¿Cuál es tu tarifa esperada por hora en USD?",
        "Entre USD 65 y 80 / hora según alcance.",
        { tags: ["tarifa"], usageCount: 2 }
      ),
    ];

    const result = findMatchingQa("cual es tu disponibilidad", entries);
    expect(result.exactMatch?.id).toBe("qa-1");
    expect(result.exactMatch?.sourceOfferId).toBe("offer-a");
    expect(result.exactVariants.map((v) => v.id)).toEqual(["qa-1-var"]);
  });

  it("ranks similar questions by relevant keyword overlap", () => {
    const entries: QaEntry[] = [
      makeEntry(
        "qa-rate",
        "¿Cuál es tu tarifa esperada en USD por hora?",
        "USD 70/hora B2B",
        { tags: ["tarifa"] }
      ),
      makeEntry(
        "qa-eng",
        "¿Cuál es tu nivel de inglés conversacional?",
        "C1 fluido en reuniones técnicas diarias.",
        { tags: ["idioma"] }
      ),
      makeEntry(
        "qa-k8s",
        "¿Tienes experiencia administrando Kubernetes en producción?",
        "Sí, 4 años operando clusters EKS y observabilidad.",
        { tags: ["técnica"] }
      ),
    ];

    const rateMatch = findMatchingQa(
      "¿Qué tarifa por hora manejas?",
      entries
    );
    expect(rateMatch.exactMatch).toBeNull();
    expect(rateMatch.similarMatches.map((m) => m.id)).toContain("qa-rate");
    expect(rateMatch.similarMatches[0].id).toBe("qa-rate");

    const englishMatch = findMatchingQa(
      "¿Cómo describirías tu nivel de ingles?",
      entries
    );
    expect(englishMatch.similarMatches[0].id).toBe("qa-eng");
  });
});

describe("qaBank Firestore sanitizer payloads", () => {
  it("requires only question and answer while omitting optional fields cleanly", () => {
    const payload = buildQaEntryCreatePayload(
      {
        question: "  ¿Cuál es tu disponibilidad? ",
        answer: "  Disponible en 2 semanas. ",
      },
      "uid-1",
      "qa-100"
    );

    expect(payload.id).toBe("qa-100");
    expect(payload.userId).toBe("uid-1");
    expect(payload.question).toBe("¿Cuál es tu disponibilidad?");
    expect(payload.normalizedQuestion).toBe("cual es tu disponibilidad");
    expect(payload.answer).toBe("Disponible en 2 semanas.");
    expect(payload.usageCount).toBe(0);
    expect("tags" in payload).toBe(false);
    expect("sourceOfferId" in payload).toBe(false);
    expect("sourceOfferTitle" in payload).toBe(false);

    const hydrated = docToQaEntry(
      {
        ...payload,
        createdAt: "2026-11-25T12:00:00.000Z",
        updatedAt: "2026-11-25T12:00:00.000Z",
      },
      "qa-100"
    );
    expect(hydrated.question).toBe("¿Cuál es tu disponibilidad?");
    expect(hydrated.normalizedQuestion).toBe("cual es tu disponibilidad");
    expect(hydrated.tags).toBeUndefined();
    expect(hydrated.usageCount).toBe(0);
  });

  it("rejects blank question or answer and supports clearing optional fields on update", () => {
    expect(() =>
      buildQaEntryCreatePayload({ question: "  ", answer: "Sí" }, "uid-1", "qa-1")
    ).toThrow();
    expect(() =>
      buildQaEntryCreatePayload({ question: "¿Disponible?", answer: "  " }, "uid-1", "qa-1")
    ).toThrow();

    const updatePayload = buildQaEntryUpdatePayload({
      question: "¿Cuál es tu tarifa?",
      answer: "USD 75/h",
      tags: [],
      sourceOfferId: "",
      sourceOfferTitle: "",
    });
    expect(updatePayload.normalizedQuestion).toBe("cual es tu tarifa");
    expect(updatePayload.tags).toEqual(deleteField());
    expect(updatePayload.sourceOfferId).toEqual(deleteField());
    expect(updatePayload.sourceOfferTitle).toEqual(deleteField());
  });
});
