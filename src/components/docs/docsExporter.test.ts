import { describe, expect, test } from "bun:test";
import { DOCS_LOCALES } from "../../i18n/docsLocales";
import { DocsViewLocale } from "../../i18n/docs/types";
import { SUPPORTED_LANGUAGES } from "../../i18n/types";
import {
  buildDocsExportFilename,
  buildDocsMarkdown,
  buildDocsPdf,
  generateDocsMarkdownBlob,
  generateDocsPdfBlob,
} from "./docsExporter";

describe("Dynamic Docs Exporter (MD & PDF)", () => {
  test("generates complete Markdown covering all chapters, matrices, and FAQs for every language", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const locale = DOCS_LOCALES[lang.code];
      const md = buildDocsMarkdown(locale, lang.code);

      expect(md).toContain(locale.download.tocHeading);
      for (const ch of locale.chapters) {
        expect(md).toContain(`## ${ch.number}. ${ch.title}`);
        expect(md).toContain(ch.whatItSolves);
      }
      for (const faqItem of locale.faq.items) {
        expect(md).toContain(faqItem.q);
        expect(md).toContain(faqItem.a);
      }
      expect(md).toContain(locale.offersMatrix.freePlanNote);
      expect(buildDocsExportFilename(lang.code, "md")).toBe(`goalrecall-docs-${lang.code}.md`);
      expect(buildDocsExportFilename(lang.code, "pdf")).toBe(`goalrecall-docs-${lang.code}.pdf`);
    }
  });

  test("reflects future documentation updates transitively in both Markdown and PDF outputs", () => {
    const base = DOCS_LOCALES.es;
    const sentinel = "SENTINEL_FEATURE_UPDATED_2027_XYZ";
    const cloned: DocsViewLocale = {
      ...base,
      chapters: base.chapters.map((ch, idx) =>
        idx === 0
          ? {
              ...ch,
              steps: [...ch.steps, { title: "Nuevo paso futuro", desc: sentinel }],
            }
          : ch
      ),
      faq: {
        ...base.faq,
        items: [...base.faq.items, { q: "Pregunta futura?", a: sentinel }],
      },
    };

    const md = buildDocsMarkdown(cloned, "es");
    expect(md).toContain("Nuevo paso futuro");
    expect(md).toContain(sentinel);

    const pdf = buildDocsPdf(cloned, "es");
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    // Inspect internal PDF text streams to ensure the live sentinel was written
    const pageTextDump = JSON.stringify(
      (pdf as unknown as { internal: { pages: unknown } }).internal.pages
    );
    expect(pageTextDump).toContain(sentinel);
  });

  test("produces valid Markdown and PDF binary blobs", async () => {
    const mdBlob = generateDocsMarkdownBlob(DOCS_LOCALES.en, "en");
    const mdText = await mdBlob.text();
    expect(mdText).toContain("Master GoalRecall");

    const pdfBlob = generateDocsPdfBlob(DOCS_LOCALES.es, "es");
    const pdfHeader = await pdfBlob.slice(0, 5).text();
    expect(pdfHeader).toBe("%PDF-");
  });
});
