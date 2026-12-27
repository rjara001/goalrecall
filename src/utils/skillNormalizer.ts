/**
 * Shared skill normalization, cleaning, and deduplication utilities.
 * Keeps imported, curated, exported, and AI-validated skill lists clean and consistent.
 * NOTE: Mirror changes in functions/src/offers/offerAiInfra.ts (functions compiles separately).
 */

const SKILL_PREFIX_REGEX =
  /^(?:tech\s*stack|stack|lenguajes(?:\s+de\s+programaci[oó]n)?|languages?|frameworks?(?:\s*(?:&|y|\/)\s*librer[ií]as)?|libraries|librer[ií]as|herramientas|tools?(?:\s*(?:&|\/)\s*cloud)?|cloud(?:\s*(?:&|\/)\s*devops)?|devops|metodolog[ií]as|methodologies|skills?|habilidades(?:\s+t[eé]cnicas)?|backend|frontend|full[\s-]?stack|database|databases|bases?\s+de\s+datos|testing|qa|ai|ml|infra(?:estructura)?)\s*:\s*/i;

const DURATION_ANNOTATION_REGEX =
  /\(\s*\d+\+?\s*(?:yrs?|years?|a[nñ]os?|mos?|months?|meses?)\s*\)/gi;

const PURE_DURATION_REGEX =
  /^\(?\s*\d+\+?\s*(?:yrs?|years?|a[nñ]os?|mos?|months?|meses?)\s*\)?$/i;

const INVALID_LABEL_ONLY_REGEX =
  /^(?:tech\s*stack|stack|skills?|habilidades|lenguajes|herramientas|tools?|n\/a|none|ninguno|other|otros|etc\.?)$/i;

const SINGLE_CHAR_VALID_SKILLS = new Set(["C", "R", "c", "r"]);

/**
 * Splits a raw delimited skill string outside of parentheses so that
 * "Java 8+ (Maven, Gradle), Node.js" stays ["Java 8+ (Maven, Gradle)", "Node.js"].
 */
export function splitSkillListOutsideParens(raw: string): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const tokens: string[] = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      if (depth > 0) depth--;
      current += ch;
    } else if (depth === 0 && /[,|•·;]/.test(ch)) {
      if (current.trim()) tokens.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) tokens.push(current.trim());
  return tokens;
}

function stripLeadingSkillDecorations(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}]/gu, " ")
    .replace(/^[•●○▪■◆\-*–—›]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isInvalidSkillToken(token: string): boolean {
  if (!token) return true;
  if (token.length === 1 && !SINGLE_CHAR_VALID_SKILLS.has(token)) return true;
  if (token.length > 55) return true;
  if (/(?:\.\.\.|…)$/.test(token)) return true;
  if (/^[\s.,;:!?()[\]{}\-–—/\\+*_#@]+$/.test(token)) return true;
  if (/^\d+$/.test(token)) return true;
  if (PURE_DURATION_REGEX.test(token)) return true;
  if (INVALID_LABEL_ONLY_REGEX.test(token)) return true;
  return false;
}

function balanceOrSplitUnpairedParens(token: string): string[] {
  const openCount = (token.match(/\(/g) || []).length;
  const closeCount = (token.match(/\)/g) || []).length;

  if (openCount === closeCount) {
    // Strip empty parens left behind after removing duration annotations
    const cleaned = token.replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
    return cleaned ? [cleaned] : [];
  }

  // Starts with orphan "(" and has no ")" -> e.g. "(Claude Code" -> "Claude Code"
  if (token.startsWith("(") && closeCount === 0) {
    return [token.slice(1).trim()].filter(Boolean);
  }

  // Ends with orphan ")" and has no "(" -> e.g. "Gradle)" -> "Gradle"
  if (token.endsWith(")") && openCount === 0) {
    return [token.slice(0, -1).trim()].filter(Boolean);
  }

  // Unclosed "(" mid-string -> e.g. "Java 8+ (Maven" -> ["Java 8+", "Maven"]
  if (openCount > closeCount) {
    const idx = token.lastIndexOf("(");
    if (idx > 0) {
      const before = token.slice(0, idx).trim();
      const inside = token.slice(idx + 1).replace(/\)+$/, "").trim();
      return [before, inside].filter(Boolean);
    }
    return [token.replace(/[()]/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean);
  }

  // Extra ")" mid-string
  return [token.replace(/[()]/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean);
}

/**
 * Normalizes a single raw skill entry into 0, 1, or more clean skill tokens.
 */
export function normalizeSkillTokens(raw?: string | null): string[] {
  if (typeof raw !== "string") return [];
  let text = stripLeadingSkillDecorations(raw);
  if (!text) return [];

  // Strip repeated category prefixes (e.g. "Tech Stack : Backend: Node.js")
  for (let i = 0; i < 3; i++) {
    const next = text.replace(SKILL_PREFIX_REGEX, "").trim();
    if (next === text) break;
    text = next;
  }

  // Remove duration annotations like "(7+ yrs)" or "(12+ yrs)"
  text = text.replace(DURATION_ANNOTATION_REGEX, "").replace(/\s+/g, " ").trim();
  if (!text || isInvalidSkillToken(text)) return [];

  const parts = balanceOrSplitUnpairedParens(text);
  const out: string[] = [];

  for (const part of parts) {
    let clean = stripLeadingSkillDecorations(part)
      .replace(/^[:;,.\s]+|[:;,.\s]+$/g, "")
      .trim();

    // Re-strip prefix if splitting exposed one
    clean = clean.replace(SKILL_PREFIX_REGEX, "").trim();
    clean = clean.replace(DURATION_ANNOTATION_REGEX, "").replace(/\s+/g, " ").trim();

    if (!isInvalidSkillToken(clean)) {
      out.push(clean);
    }
  }

  return out;
}

/**
 * Normalizes and deduplicates an array of raw skill strings, preserving order.
 */
export function sanitizeSkillList(rawSkills: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of rawSkills) {
    for (const token of normalizeSkillTokens(raw)) {
      const key = token.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(token);
      }
    }
  }

  return result;
}
