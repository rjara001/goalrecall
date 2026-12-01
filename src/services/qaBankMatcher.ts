import { QaEntry, QaMatchResult } from "../types/qaBank";

const BILINGUAL_STOPWORDS = new Set<string>([
  // Español (normalizado sin tildes)
  "a", "acerca", "al", "algo", "algun", "alguna", "algunos", "ante", "aqui",
  "asi", "aun", "bajo", "bien", "como", "con", "contra", "cual", "cuales",
  "cuando", "cuanta", "cuantas", "cuanto", "cuantos", "cuentame", "de", "del",
  "desde", "dime", "donde", "durante", "e", "el", "ella", "ellas", "ellos",
  "en", "entre", "era", "eres", "es", "esa", "esas", "ese", "eso", "esos",
  "esta", "estaba", "estan", "estar", "estas", "este", "esto", "estos",
  "estoy", "explica", "explicame", "favor", "fue", "fueron", "gracias", "ha",
  "haber", "habia", "hace", "hacen", "hacer", "haces", "hacia", "han", "has",
  "hasta", "hay", "hola", "la", "las", "le", "les", "lo", "los", "mas", "me",
  "mi", "mis", "mismo", "mucho", "muy", "ni", "no", "nos", "nosotros", "o",
  "otra", "otro", "para", "pero", "poco", "poder", "por", "porfa", "porfavor",
  "porque", "puede", "pueden", "puedes", "puedo", "que", "quien", "quienes",
  "se", "sea", "ser", "si", "sin", "sobre", "somos", "son", "soy", "su",
  "sus", "tal", "tambien", "te", "tener", "tengo", "ti", "tiene", "tienen",
  "tienes", "tu", "tus", "u", "un", "una", "unas", "uno", "unos", "usted",
  "ustedes", "ya", "yo",
  // English
  "a", "about", "above", "after", "again", "all", "am", "an", "and", "any",
  "are", "as", "at", "be", "because", "been", "before", "being", "between",
  "both", "but", "by", "can", "could", "describe", "did", "do", "does",
  "doing", "down", "during", "each", "explain", "few", "for", "from",
  "further", "had", "has", "have", "having", "he", "her", "here", "hers",
  "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "just",
  "me", "more", "most", "my", "no", "nor", "not", "now", "of", "off", "on",
  "once", "only", "or", "other", "our", "ours", "out", "over", "own",
  "please", "same", "shall", "she", "should", "so", "some", "such", "tell",
  "than", "that", "the", "their", "theirs", "them", "then", "there", "these",
  "they", "this", "those", "through", "to", "too", "under", "until", "up",
  "us", "very", "was", "we", "were", "what", "when", "where", "which",
  "while", "who", "whom", "whose", "why", "will", "with", "would", "you",
  "your", "yours",
]);

/**
 * Normalizes a question deterministically:
 * - NFKD / NFD Unicode decomposition + strip combining diacritical marks
 * - Lowercase
 * - Strip punctuation / question marks / symbols
 * - Collapse whitespace
 */
export function normalizeQuestion(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts unique meaningful keywords from a question in Spanish or English,
 * ignoring common interrogative/auxiliary stopwords.
 */
export function tokenizeQuestion(text: string): string[] {
  const normalized = normalizeQuestion(text);
  if (!normalized) return [];

  const tokens = normalized.split(" ").filter((token) => {
    if (!token) return false;
    if (BILINGUAL_STOPWORDS.has(token)) return false;
    if (token.length === 1 && !/^\d$/.test(token)) return false;
    return true;
  });

  if (tokens.length > 0) {
    return Array.from(new Set(tokens));
  }

  // Fallback if the query consisted exclusively of stopwords
  return Array.from(
    new Set(normalized.split(" ").filter((token) => token.length >= 2))
  );
}

function tokenMatchStrength(queryToken: string, candidateTokens: string[]): number {
  if (candidateTokens.includes(queryToken)) return 1;
  if (queryToken.length >= 5) {
    const prefix = queryToken.slice(0, 5);
    for (const candidate of candidateTokens) {
      if (candidate.length >= 5 && candidate.slice(0, 5) === prefix) {
        return 0.7;
      }
    }
  }
  return 0;
}

/**
 * Deterministically finds exact and similar Q&A entries for a given query.
 */
export function findMatchingQa(query: string, entries: QaEntry[]): QaMatchResult {
  const normalizedQuery = normalizeQuestion(query);
  if (!normalizedQuery || entries.length === 0) {
    return { exactMatch: null, exactVariants: [], similarMatches: [] };
  }

  const exactMatches: QaEntry[] = [];
  const candidates: QaEntry[] = [];

  for (const entry of entries) {
    const entryNorm = entry.normalizedQuestion || normalizeQuestion(entry.question);
    if (entryNorm === normalizedQuery) {
      exactMatches.push(entry);
    } else {
      candidates.push(entry);
    }
  }

  exactMatches.sort((a, b) => {
    const usageDiff = (b.usageCount || 0) - (a.usageCount || 0);
    if (usageDiff !== 0) return usageDiff;
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });

  const exactMatch = exactMatches[0] ?? null;
  const exactVariants = exactMatches.slice(1);

  const queryTokens = tokenizeQuestion(query);
  const scored: { entry: QaEntry; score: number }[] = [];

  for (const entry of candidates) {
    const entryNorm = entry.normalizedQuestion || normalizeQuestion(entry.question);
    const entryTokens = tokenizeQuestion(entry.question);
    const tagTokens = (entry.tags || []).flatMap((t) => tokenizeQuestion(t));
    const combinedTokens = Array.from(new Set([...entryTokens, ...tagTokens]));

    let matchedWeight = 0;
    let exactTokenHits = 0;

    for (const qt of queryTokens) {
      const strength = tokenMatchStrength(qt, entryTokens);
      if (strength > 0) {
        matchedWeight += strength;
        if (strength === 1) exactTokenHits += 1;
        continue;
      }
      const tagStrength = tokenMatchStrength(qt, tagTokens);
      if (tagStrength > 0) {
        matchedWeight += tagStrength * 0.6;
      }
    }

    const queryCoverage =
      queryTokens.length > 0 ? matchedWeight / queryTokens.length : 0;
    const unionCount = new Set([...queryTokens, ...combinedTokens]).size || 1;
    const jaccard = matchedWeight / unionCount;

    const hasSubstringMatch =
      normalizedQuery.length >= 5 &&
      (entryNorm.includes(normalizedQuery) || normalizedQuery.includes(entryNorm));

    const qualifiesSingleToken =
      queryTokens.length === 1 && matchedWeight >= 0.6;
    const qualifiesMultiToken =
      queryTokens.length >= 2 &&
      (exactTokenHits >= 2 || matchedWeight >= 1.4 || (matchedWeight >= 1 && queryCoverage >= 0.34));

    if (!qualifiesSingleToken && !qualifiesMultiToken && !hasSubstringMatch) {
      continue;
    }

    const score =
      queryCoverage * 0.6 +
      jaccard * 0.3 +
      (hasSubstringMatch ? 0.25 : 0);

    scored.push({ entry, score });
  }

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.001) return b.score - a.score;
    const usageDiff = (b.entry.usageCount || 0) - (a.entry.usageCount || 0);
    if (usageDiff !== 0) return usageDiff;
    return String(b.entry.updatedAt || "").localeCompare(String(a.entry.updatedAt || ""));
  });

  return {
    exactMatch,
    exactVariants,
    similarMatches: scored.slice(0, 8).map((item) => item.entry),
  };
}
