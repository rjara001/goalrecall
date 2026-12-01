import { describe, expect, test } from "bun:test";
import { DOCS_LOCALES } from "../../i18n/docsLocales";
import { FEATURES_LOCALES } from "../../i18n/featuresLocales";
import { SUPPORTED_LANGUAGES } from "../../i18n/types";
import { normalizeDocSearchText, searchDocsContent } from "./docsSearch";

describe("Documentation locales & search", () => {
  test("provides all 9 workflow chapters and FAQ entries across all 6 supported languages", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      "es",
      "en",
      "pt",
      "fr",
      "de",
      "ja",
    ]);

    for (const lang of SUPPORTED_LANGUAGES) {
      const locale = DOCS_LOCALES[lang.code];
      expect(locale.chapters.length).toBe(9);
      expect(locale.faq.items.length).toBeGreaterThanOrEqual(6);
      for (const ch of locale.chapters) {
        expect(ch.title.trim().length).toBeGreaterThan(0);
        expect(ch.steps.length).toBeGreaterThanOrEqual(3);
        expect(ch.keyRules.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  test("provides complete feature catalog, 5 simulators, and comparison matrix across all 6 languages", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const fl = FEATURES_LOCALES[lang.code];
      expect(fl.categories.length).toBe(7);
      expect(fl.features.length).toBe(14);
      expect(fl.comparison.rows.length).toBe(6);
      expect(fl.simulators.matchInHistoryItems.length).toBeGreaterThanOrEqual(2);
      expect(fl.simulators.tabMatch.trim().length).toBeGreaterThan(0);
      for (const feat of fl.features) {
        expect(feat.title.trim().length).toBeGreaterThan(0);
        expect(feat.techHighlights.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  test("normalizes accents and finds chapters and FAQs deterministically", () => {
    expect(normalizeDocSearchText("¿Qué es el Banco Q&A?")).toBe("que es el banco q&a");

    const esQaResults = searchDocsContent("banco qa", DOCS_LOCALES.es);
    expect(esQaResults.some((r) => r.chapterId === "qa-bank")).toBe(true);

    const esFreeResults = searchDocsContent("limite free 3", DOCS_LOCALES.es);
    expect(esFreeResults.some((r) => r.type === "faq" && r.faqIndex === 0)).toBe(true);

    const enExportResults = searchDocsContent("vector pdf", DOCS_LOCALES.en);
    expect(enExportResults.some((r) => r.chapterId === "cv-export")).toBe(true);

    const jaResults = searchDocsContent("Q&A", DOCS_LOCALES.ja);
    expect(jaResults.some((r) => r.chapterId === "qa-bank")).toBe(true);
  });
});
