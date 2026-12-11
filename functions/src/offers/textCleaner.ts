import { createHash } from "node:crypto";

export const MIN_OFFER_TEXT_LENGTH = 80;
export const MAX_OFFER_TEXT_LENGTH = 10_000;
const HEAD_SLICE_LENGTH = 8_000;
const TAIL_SLICE_LENGTH = 1_995;
const TRUNCATION_MARKER = "\n...\n";

export interface CleanOfferTextResult {
  cleanedText: string;
  originalLength: number;
  cleanedLength: number;
  wasTruncated: boolean;
  isTooShort: boolean;
}

const ZERO_WIDTH_AND_INVISIBLE_RE = /[\u200B-\u200D\u2060\u180E\uFEFF\u00AD]/g;

// Line-level portal UI buttons & repetitive CTAs (LinkedIn, InfoJobs, Wellfound, Greenhouse, Lever, Workday)
const PORTAL_CTA_LINE_RE =
  /^(?:apply(?:\s+now|\s+for\s+this\s+job|\s+on\s+company\s+site)?|easy\s+apply|quick\s+apply|postular(?:me)?(?:\s+ahora)?|solicitar(?:\s+ahora)?|inscribirme(?:\s+en\s+esta\s+oferta)?|save(?:\s+job)?|guardar(?:\s+oferta)?|saved|guardada|share(?:\s+job)?|compartir|report\s+this\s+job|denunciar\s+oferta|show\s+more|show\s+less|ver\s+m[aá]s|ver\s+menos|see\s+who\s+you\s+know|sign\s+in\s+to\s+apply|iniciar\s+sesi[oó]n\s+para\s+postular|powered\s+by\s+(?:greenhouse|lever|workday|ashby|smartrecruiters))$/i;

// Cookie & privacy banner lines
const COOKIE_LINE_RE =
  /(?:we\s+use\s+cookies|this\s+(?:site|website)\s+uses\s+cookies|accept\s+all\s+cookies|manage\s+cookie\s+preferences|cookie\s+(?:policy|settings|notice)|usamos\s+cookies|este\s+sitio\s+utiliza\s+cookies|aceptar\s+todas\s+las\s+cookies|configurar\s+cookies|pol[ií]tica\s+de\s+cookies)/i;

// Trailing EEO / legal / footer patterns (only stripped when in the tail section of the posting)
const TRAILING_BOILERPLATE_START_RE =
  /^(?:equal\s+opportunity\s+employer|eeo\s+statement|we\s+are\s+an\s+equal\s+opportunity|is\s+an\s+equal\s+opportunity|diversidad\s+e\s+inclusi[oó]n\s*:\s*somos\s+un\s+empleador|aviso\s+legal|pol[ií]tica\s+de\s+privacidad|privacy\s+notice|©\s*\d{4}|all\s+rights\s+reserved|todos\s+los\s+derechos\s+reservados)/i;

const TRAILING_FOOTERS_LINE_RE =
  /^(?:©\s*\d{4}.*|all\s+rights\s+reserved\.?|todos\s+los\s+derechos\s+reservados\.?|linkedin\s+corporation.*|infojobs.*|wellfound.*|powered\s+by\s+(?:greenhouse|lever|workday).*)$/i;

/**
 * Deterministic pre-LLM text cleaner (0 tokens).
 * Normalizes whitespace/invisible characters, strips job-portal boilerplate,
 * and applies a hard 10,000-character cap preserving header + tail.
 */
export function cleanOfferText(rawText: string): CleanOfferTextResult {
  const input = typeof rawText === "string" ? rawText : "";
  const originalLength = input.length;

  const normalized = input
    .replace(ZERO_WIDTH_AND_INVISIBLE_RE, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t+/g, " ");

  const rawLines = normalized.split("\n");
  const filteredLines: string[] = [];

  for (const rawLine of rawLines) {
    const line = rawLine.replace(/[ \u00A0]+/g, " ").trim();
    if (!line) {
      if (filteredLines.length > 0 && filteredLines[filteredLines.length - 1] !== "") {
        filteredLines.push("");
      }
      continue;
    }

    if (PORTAL_CTA_LINE_RE.test(line)) {
      continue;
    }
    if (COOKIE_LINE_RE.test(line) && line.length < 350) {
      continue;
    }
    if (TRAILING_FOOTERS_LINE_RE.test(line)) {
      continue;
    }

    filteredLines.push(line);
  }

  // Strip trailing EEO / legal blocks if they appear in the last 35% of the document
  const eeoThresholdIndex = Math.floor(filteredLines.length * 0.65);
  let cutIndex = filteredLines.length;
  for (let i = eeoThresholdIndex; i < filteredLines.length; i++) {
    if (TRAILING_BOILERPLATE_START_RE.test(filteredLines[i])) {
      cutIndex = i;
      break;
    }
  }

  let cleanedText = filteredLines
    .slice(0, cutIndex)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  let wasTruncated = false;
  if (cleanedText.length > MAX_OFFER_TEXT_LENGTH) {
    wasTruncated = true;
    const head = cleanedText.slice(0, HEAD_SLICE_LENGTH).trimEnd();
    const tail = cleanedText.slice(-TAIL_SLICE_LENGTH).trimStart();
    cleanedText = `${head}${TRUNCATION_MARKER}${tail}`.slice(0, MAX_OFFER_TEXT_LENGTH);
  }

  const cleanedLength = cleanedText.length;
  return {
    cleanedText,
    originalLength,
    cleanedLength,
    wasTruncated,
    isTooShort: cleanedLength < MIN_OFFER_TEXT_LENGTH,
  };
}

/**
 * Computes a deterministic SHA-256 cache key combining cleaned text and schema version.
 */
export function computeOfferHash(cleanedText: string, schemaVersion: string): string {
  return createHash("sha256")
    .update(`${cleanedText}:${schemaVersion}`, "utf8")
    .digest("hex");
}
