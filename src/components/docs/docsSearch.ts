import { DocChapterId, DocsViewLocale } from "../../i18n/docs/types";

export interface DocsSearchResult {
  id: string;
  type: "chapter" | "faq";
  chapterId: DocChapterId;
  chapterNumber: string;
  title: string;
  snippet: string;
  faqIndex?: number;
  score: number;
}

export function normalizeDocSearchText(text: string): string {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s/+&.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function searchDocsContent(
  query: string,
  locale: DocsViewLocale
): DocsSearchResult[] {
  const normalizedQuery = normalizeDocSearchText(query);
  if (!normalizedQuery) return [];

  const tokens = normalizedQuery.split(" ").filter((t) => t.length > 0);
  if (tokens.length === 0) return [];

  const results: DocsSearchResult[] = [];

  for (const chapter of locale.chapters) {
    const titleNorm = normalizeDocSearchText(chapter.title);
    const subtitleNorm = normalizeDocSearchText(chapter.subtitle);
    const summaryNorm = normalizeDocSearchText(chapter.summary);
    const keywordsNorm = normalizeDocSearchText(chapter.keywords.join(" "));
    const stepsNorm = normalizeDocSearchText(
      chapter.steps.map((s) => `${s.title} ${s.desc}`).join(" ")
    );
    const rulesNorm = normalizeDocSearchText(
      `${chapter.whatItSolves} ${chapter.keyRules.join(" ")}`
    );

    const combined = `${titleNorm} ${subtitleNorm} ${summaryNorm} ${keywordsNorm} ${stepsNorm} ${rulesNorm}`;

    const matchesAllTokens = tokens.every((token) => combined.includes(token));
    if (!matchesAllTokens) continue;

    let score = 0;
    for (const token of tokens) {
      if (titleNorm.includes(token)) score += 10;
      if (keywordsNorm.includes(token)) score += 7;
      if (subtitleNorm.includes(token)) score += 5;
      if (summaryNorm.includes(token)) score += 3;
      if (stepsNorm.includes(token) || rulesNorm.includes(token)) score += 2;
    }

    results.push({
      id: `chapter-${chapter.id}`,
      type: "chapter",
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      title: chapter.title,
      snippet: chapter.subtitle || chapter.summary,
      score,
    });
  }

  const faqChapter =
    locale.chapters.find((c) => c.id === "privacy-backup-faq") ||
    locale.chapters[locale.chapters.length - 1];

  locale.faq.items.forEach((item, idx) => {
    const qNorm = normalizeDocSearchText(item.q);
    const aNorm = normalizeDocSearchText(item.a);
    const combined = `${qNorm} ${aNorm}`;

    const matchesAllTokens = tokens.every((token) => combined.includes(token));
    if (!matchesAllTokens) return;

    let score = 0;
    for (const token of tokens) {
      if (qNorm.includes(token)) score += 9;
      if (aNorm.includes(token)) score += 3;
    }

    results.push({
      id: `faq-${idx}`,
      type: "faq",
      chapterId: faqChapter.id,
      chapterNumber: faqChapter.number,
      title: item.q,
      snippet: item.a,
      faqIndex: idx,
      score,
    });
  });

  return results.sort((a, b) => b.score - a.score);
}
