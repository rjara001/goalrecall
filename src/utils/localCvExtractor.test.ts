import { describe, it, expect } from "bun:test";
import { extractCvDataLocally } from "./localCvExtractor";

describe("extractCvDataLocally - location", () => {
  it("does not infer 'Santiago, Chile' from education/experience mentions", () => {
    const rawText = [
      "Jane Doe",
      "Senior Backend Engineer",
      "jane@example.com",
      "linkedin.com/in/janedoe",
      "",
      "EXPERIENCIA",
      "Acme Cloud — Staff Engineer",
      "2021 — Presente",
      "Lideré la migración de servicios en la oficina de Santiago.",
      "",
      "EDUCACIÓN",
      "Universidad Central de Chile",
      "Ingeniería Civil Informática, 2010 — 2015",
    ].join("\n");

    const { cvData } = extractCvDataLocally(rawText, "jane.pdf");

    expect(cvData.contact.location).not.toBe("Santiago, Chile");
    expect(cvData.contact.location).toBe("");
  });

  it("still detects an explicit 'City, Country' header line", () => {
    const rawText = [
      "Jane Doe",
      "Senior Backend Engineer",
      "Valparaíso, Chile",
      "jane@example.com",
    ].join("\n");

    const { cvData } = extractCvDataLocally(rawText, "jane.pdf");

    expect(cvData.contact.location).toBe("Valparaíso, Chile");
  });
});
