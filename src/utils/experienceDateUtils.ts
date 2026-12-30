export interface NormalizedExperiencePeriod {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

const PRESENT_TOKEN_REGEX =
  /^(?:present|presente|actualidad|actual|current|currently|hoy|now|to\s+date|hasta\s+la\s+fecha|hasta\s+hoy)$/i;

const MONTH_NAME_REGEX =
  /\b(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/i;

const DATE_FRAGMENT_REGEX =
  /(?:(?:19|20)\d{2}|\b\d{1,2}[/-](?:19|20)?\d{2,4}\b)/;

export function isPresentDateToken(value?: string | null): boolean {
  if (typeof value !== "string" || !value) return false;
  return PRESENT_TOKEN_REGEX.test(value.trim());
}

function looksLikeDateEndpoint(token: string, allowPresent: boolean): boolean {
  if (typeof token !== "string") return false;
  const clean = token.trim();
  if (!clean) return false;
  if (allowPresent && isPresentDateToken(clean)) return true;
  if (DATE_FRAGMENT_REGEX.test(clean)) return true;
  if (MONTH_NAME_REGEX.test(clean)) return true;
  return false;
}

function stripTrailingNonDateSuffix(raw: string): string {
  if (typeof raw !== "string") return "";
  const parts = raw
    .split(/\s*[·|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return raw.trim();
  const first = parts[0];
  if (
    /[–—]|\s-\s|\s+(?:to|a|al|hasta)\s+/i.test(first) &&
    looksLikeDateEndpoint(first, true)
  ) {
    return first;
  }
  return raw.trim();
}

export function parseExperienceDateRange(
  rawDateRange?: string | null
): NormalizedExperiencePeriod | null {
  if (!rawDateRange) return null;
  const cleaned = stripTrailingNonDateSuffix(rawDateRange);
  if (!cleaned) return null;

  const patterns: RegExp[] = [
    /^(.+?)\s*[–—]\s*(.+)$/,
    /^(.+?)\s+-\s+(.+)$/,
    /^((?:19|20)\d{2})\s*-\s*((?:19|20)\d{2}|present(?:e)?|actualidad|actual|current|hoy|now)$/i,
    /^(.+?)\s+(?:to|a|al|hasta)\s+(.+)$/i,
  ];

  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (!match) continue;
    const left = match[1].trim();
    const right = match[2].trim();
    if (
      looksLikeDateEndpoint(left, false) &&
      looksLikeDateEndpoint(right, true)
    ) {
      if (isPresentDateToken(right)) {
        return {
          startDate: left,
          endDate: "",
          isCurrent: true,
        };
      }
      return {
        startDate: left,
        endDate: right,
        isCurrent: false,
      };
    }
  }

  return null;
}

export function normalizeExperiencePeriod(exp: {
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
}): NormalizedExperiencePeriod {
  let startDate = typeof exp.startDate === "string" ? exp.startDate.trim() : "";
  let endDate = typeof exp.endDate === "string" ? exp.endDate.trim() : "";
  let isCurrent = Boolean(exp.isCurrent);

  if (isPresentDateToken(endDate)) {
    isCurrent = true;
    endDate = "";
  }

  if (startDate && (!endDate || isCurrent)) {
    const parsed = parseExperienceDateRange(startDate);
    if (parsed) {
      startDate = parsed.startDate;
      if (!isCurrent) {
        endDate = parsed.endDate;
        isCurrent = parsed.isCurrent;
      }
    } else if (isPresentDateToken(startDate) && !endDate) {
      startDate = "";
      isCurrent = true;
    }
  }

  if (isCurrent) {
    endDate = "";
  }

  return {
    startDate,
    endDate,
    isCurrent,
  };
}

const MONTH_NUMBER_MAP: Record<string, string> = {
  enero: "01",
  ene: "01",
  january: "01",
  jan: "01",
  febrero: "02",
  feb: "02",
  february: "02",
  marzo: "03",
  mar: "03",
  march: "03",
  abril: "04",
  abr: "04",
  april: "04",
  apr: "04",
  mayo: "05",
  may: "05",
  junio: "06",
  jun: "06",
  june: "06",
  julio: "07",
  jul: "07",
  july: "07",
  agosto: "08",
  ago: "08",
  august: "08",
  aug: "08",
  septiembre: "09",
  setiembre: "09",
  sep: "09",
  sept: "09",
  september: "09",
  octubre: "10",
  oct: "10",
  october: "10",
  noviembre: "11",
  nov: "11",
  november: "11",
  diciembre: "12",
  dic: "12",
  december: "12",
  dec: "12",
};

export function formatUnifiedDateToken(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";

  // Already YYYY-MM or YYYY-MM-DD -> YYYY-MM
  const isoMatch = clean.match(/^((?:19|20)\d{2})-(\d{1,2})(?:-\d{1,2})?$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}`;
  }

  // MM/YYYY or MM-YYYY
  const slashMatch = clean.match(/^(\d{1,2})[/-]((?:19|20)\d{2})$/);
  if (slashMatch) {
    const m = Number(slashMatch[1]);
    if (m >= 1 && m <= 12) {
      return `${slashMatch[2]}-${String(m).padStart(2, "0")}`;
    }
  }

  // Bare YYYY
  if (/^(?:19|20)\d{2}$/.test(clean)) {
    return clean;
  }

  // Month name + Year (e.g. "Enero 2022", "Mar. 2021", "Septiembre de 2020")
  const monthYearMatch = clean.match(
    /^([a-záéíóúñ]+)\.?\s+(?:de\s+|of\s+)?((?:19|20)\d{2})$/i
  );
  if (monthYearMatch) {
    const monthNum = MONTH_NUMBER_MAP[monthYearMatch[1].toLowerCase()];
    if (monthNum) {
      return `${monthYearMatch[2]}-${monthNum}`;
    }
  }

  // Year + Month name (e.g. "2022 Enero")
  const yearMonthMatch = clean.match(
    /^((?:19|20)\d{2})\s+([a-záéíóúñ]+)\.?$/i
  );
  if (yearMonthMatch) {
    const monthNum = MONTH_NUMBER_MAP[yearMonthMatch[2].toLowerCase()];
    if (monthNum) {
      return `${yearMonthMatch[1]}-${monthNum}`;
    }
  }

  return clean;
}

export interface FormatExperiencePeriodOptions {
  language?: string;
  emptyLabel?: string;
  unifiedFormat?: boolean;
}

export function formatExperiencePeriod(
  exp: {
    startDate?: string;
    endDate?: string;
    isCurrent?: boolean;
  },
  options: FormatExperiencePeriodOptions = {}
): string {
  const { startDate: rawStart, endDate: rawEnd, isCurrent } =
    normalizeExperiencePeriod(exp);
  const startDate = options.unifiedFormat
    ? formatUnifiedDateToken(rawStart)
    : rawStart;
  const endDate = options.unifiedFormat
    ? formatUnifiedDateToken(rawEnd)
    : rawEnd;
  const isEn = options.language === "en";
  const presentLabel = isEn ? "Present" : "Actualidad";
  const emptyLabel =
    options.emptyLabel !== undefined
      ? options.emptyLabel
      : isEn
        ? "Dates not specified"
        : "Sin fechas definidas";

  if (startDate && isCurrent) {
    return `${startDate} — ${presentLabel}`;
  }
  if (startDate && endDate) {
    return `${startDate} — ${endDate}`;
  }
  if (startDate) {
    return startDate;
  }
  if (isCurrent) {
    return presentLabel;
  }
  if (endDate) {
    return endDate;
  }
  return emptyLabel;
}

export interface ExperienceDateBounds {
  minIso?: string;
  maxIso?: string;
}

function formatUtcIsoDay(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getLastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parseTokenToIsoDay(
  raw: string | undefined | null,
  boundary: "start" | "end"
): string | undefined {
  if (typeof raw !== "string") return undefined;
  const clean = raw.trim();
  if (!clean) return undefined;

  // Full ISO YYYY-MM-DD
  const fullIsoMatch = clean.match(/^((?:19|20)\d{2})-(\d{1,2})-(\d{1,2})$/);
  if (fullIsoMatch) {
    const year = Number(fullIsoMatch[1]);
    const month = Number(fullIsoMatch[2]);
    const day = Number(fullIsoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1) {
      const maxDay = getLastDayOfMonth(year, month);
      const clampedDay = Math.min(day, maxDay);
      return `${fullIsoMatch[1]}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    }
  }

  const unified = formatUnifiedDateToken(clean);

  // YYYY-MM
  const ymMatch = unified.match(/^((?:19|20)\d{2})-(\d{2})$/);
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);
    if (month >= 1 && month <= 12) {
      const day = boundary === "end" ? getLastDayOfMonth(year, month) : 1;
      return `${ymMatch[1]}-${ymMatch[2]}-${String(day).padStart(2, "0")}`;
    }
  }

  // Bare YYYY
  if (/^(?:19|20)\d{2}$/.test(unified)) {
    return boundary === "end" ? `${unified}-12-31` : `${unified}-01-01`;
  }

  return undefined;
}

export function resolveExperienceDateBounds(
  exp?: {
    startDate?: string;
    endDate?: string;
    isCurrent?: boolean;
  } | null,
  referenceDate: Date = new Date()
): ExperienceDateBounds {
  if (!exp) return {};

  const { startDate, endDate, isCurrent } = normalizeExperiencePeriod(exp);
  const minIso = parseTokenToIsoDay(startDate, "start");
  let maxIso = isCurrent
    ? formatUtcIsoDay(referenceDate)
    : parseTokenToIsoDay(endDate, "end");

  if (minIso && maxIso && minIso > maxIso) {
    maxIso = minIso;
  }

  return { minIso, maxIso };
}

export function clampDateToExperienceRange(
  candidateDate?: string | null,
  exp?: {
    startDate?: string;
    endDate?: string;
    isCurrent?: boolean;
  } | null,
  referenceDate: Date = new Date()
): string {
  const todayIso = formatUtcIsoDay(referenceDate);
  const { minIso, maxIso } = resolveExperienceDateBounds(exp, referenceDate);
  const normalizedCandidate = parseTokenToIsoDay(candidateDate, "start");

  if (!normalizedCandidate) {
    return maxIso || minIso || todayIso;
  }

  if (minIso && normalizedCandidate < minIso) {
    return minIso;
  }
  if (maxIso && normalizedCandidate > maxIso) {
    return maxIso;
  }
  return normalizedCandidate;
}
