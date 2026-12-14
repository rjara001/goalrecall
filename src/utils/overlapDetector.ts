import {
  JobOffer,
  LogEntry,
  OfferParallelConflictResolution,
  OfferParallelHandlingConfig,
  OfferRequirementItem,
  WorkExperience,
} from "../types";
import { doesLogBelongToExperience } from "./bulletToLogMapper";
import {
  isPresentDateToken,
  normalizeExperiencePeriod,
  parseExperienceDateRange,
} from "./experienceDateUtils";

export interface MonthSpan {
  startMonthIndex: number; // year * 12 + month (0..11)
  endMonthIndex: number;   // inclusive
  isOngoing: boolean;
}

export interface OverlapSelectableItem {
  id: string;
  kind: "experience" | "log";
  organization: string;
  roleOrTitle: string;
  experienceId?: string;
  isPersonalProjects?: boolean;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  date?: string;
  textForMatching?: string;
  technologies?: string[];
  tags?: string[];
  /** Explicit override for counting achievements under an experience when child logs are summarized */
  achievementCountHint?: number;
}

export interface OverlapOrganizationDetail {
  organizationKey: string;
  displayName: string;
  experienceIds: string[];
  logIds: string[];
  itemIds: string[];
  experiences: OverlapSelectableItem[];
  logs: OverlapSelectableItem[];
  isOngoing: boolean;
  latestEndMonthIndex: number;
  achievementCount: number;
  matchedRequirementLabels: string[];
  offerFitScore: number;
  recencyCompletenessScore: number;
}

export interface TimelineOverlapConflict {
  id: string;
  startMonthIndex: number;
  endMonthIndex: number;
  isOngoing: boolean;
  periodLabel: string;
  organizations: OverlapOrganizationDetail[];
  suggestedPrimaryOrgKey: string;
  suggestionReason: string;
  suggestionBasis: "offer_fit" | "recency_and_completeness";
}

export interface DetectTimelineOverlapsOptions {
  offer?: JobOffer | null;
  language?: string;
  referenceDate?: Date;
}

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  // Spanish
  enero: 0, ene: 0,
  febrero: 1, feb: 1,
  marzo: 2, mar: 2,
  abril: 3, abr: 3,
  mayo: 4, may: 4,
  junio: 5, jun: 5,
  julio: 6, jul: 6,
  agosto: 7, ago: 7,
  septiembre: 8, setiembre: 8, sep: 8, sept: 8, set: 8,
  octubre: 9, oct: 9,
  noviembre: 10, nov: 10,
  diciembre: 11, dic: 11,
  // English
  january: 0, jan: 0,
  february: 1,
  march: 2,
  april: 3, apr: 3,
  june: 5,
  july: 6,
  august: 7, aug: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11, dec: 11,
};

const SHORT_MONTHS_ES = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

const SHORT_MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const PERSONAL_PROJECT_ORG_KEYS = new Set([
  "proyectos personales",
  "personal projects",
  "side projects",
  "proyectos propios",
]);

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeOrganizationKey(raw?: string | null): string {
  const cleaned = stripAccents((raw || "").toLowerCase())
    .replace(/[^\p{L}\p{N}\s&+.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned;
}

export function isPersonalProjectsOrganization(
  organization?: string | null,
  isPersonalProjectsFlag?: boolean
): boolean {
  if (isPersonalProjectsFlag) return true;
  const key = normalizeOrganizationKey(organization);
  return PERSONAL_PROJECT_ORG_KEYS.has(key);
}

export function toMonthIndex(year: number, monthZeroBased: number): number {
  return year * 12 + monthZeroBased;
}

export function getReferenceMonthIndex(referenceDate: Date = new Date()): number {
  return toMonthIndex(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth());
}

export function formatMonthIndex(monthIndex: number, language = "es"): string {
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const labels = language === "en" ? SHORT_MONTHS_EN : SHORT_MONTHS_ES;
  return `${labels[month]} ${year}`;
}

export function formatOverlapPeriodLabel(
  startMonthIndex: number,
  endMonthIndex: number,
  isOngoing: boolean,
  language = "es"
): string {
  const isEn = language === "en";
  const startLabel = formatMonthIndex(startMonthIndex, language);
  if (isOngoing) {
    return `${startLabel} – ${isEn ? "Present" : "Actualidad"}`;
  }
  if (startMonthIndex === endMonthIndex) {
    return startLabel;
  }
  return `${startLabel} – ${formatMonthIndex(endMonthIndex, language)}`;
}

/**
 * Parses a single date endpoint into [startMonthIndex, endMonthIndex].
 * Handles YYYY-MM-DD, YYYY-MM, MM/YYYY, YYYY Q1-Q4, "Oct 2024", "Octubre 2024", and bare YYYY.
 */
export function parseDateTokenToMonthSpan(
  raw?: string | null
): { startMonthIndex: number; endMonthIndex: number } | null {
  const text = stripAccents((raw || "").trim())
    .replace(/[.,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;

  // Quarter formats: "2024 Q4", "Q4 2024", "2024-Q4"
  let m = text.match(/^((?:19|20)\d{2})\s*[-]?\s*Q([1-4])$/i);
  if (m) {
    const year = Number(m[1]);
    const q = Number(m[2]);
    const startMonth = (q - 1) * 3;
    return {
      startMonthIndex: toMonthIndex(year, startMonth),
      endMonthIndex: toMonthIndex(year, startMonth + 2),
    };
  }
  m = text.match(/^Q([1-4])\s*[-]?\s*((?:19|20)\d{2})$/i);
  if (m) {
    const q = Number(m[1]);
    const year = Number(m[2]);
    const startMonth = (q - 1) * 3;
    return {
      startMonthIndex: toMonthIndex(year, startMonth),
      endMonthIndex: toMonthIndex(year, startMonth + 2),
    };
  }

  // ISO YYYY-MM-DD or YYYY-MM (or YYYY/MM)
  m = text.match(/^((?:19|20)\d{2})[-/](0?[1-9]|1[0-2])(?:[-/](0?[1-9]|[12]\d|3[01]))?$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const idx = toMonthIndex(year, month);
    return { startMonthIndex: idx, endMonthIndex: idx };
  }

  // MM/YYYY or MM-YYYY
  m = text.match(/^(0?[1-9]|1[0-2])[-/]((?:19|20)\d{2})$/);
  if (m) {
    const month = Number(m[1]) - 1;
    const year = Number(m[2]);
    const idx = toMonthIndex(year, month);
    return { startMonthIndex: idx, endMonthIndex: idx };
  }

  // "Oct 2024" or "Octubre de 2024" or "2024 Oct"
  m = text.match(/^([a-z]+)\s+(?:de\s+)?((?:19|20)\d{2})$/i);
  if (m) {
    const monthIdx = MONTH_NAME_TO_INDEX[m[1].toLowerCase()];
    if (monthIdx !== undefined) {
      const idx = toMonthIndex(Number(m[2]), monthIdx);
      return { startMonthIndex: idx, endMonthIndex: idx };
    }
  }
  m = text.match(/^((?:19|20)\d{2})\s+([a-z]+)$/i);
  if (m) {
    const monthIdx = MONTH_NAME_TO_INDEX[m[2].toLowerCase()];
    if (monthIdx !== undefined) {
      const idx = toMonthIndex(Number(m[1]), monthIdx);
      return { startMonthIndex: idx, endMonthIndex: idx };
    }
  }

  // Bare 4-digit year: spans whole calendar year
  m = text.match(/^((?:19|20)\d{2})$/);
  if (m) {
    const year = Number(m[1]);
    return {
      startMonthIndex: toMonthIndex(year, 0),
      endMonthIndex: toMonthIndex(year, 11),
    };
  }

  return null;
}

export function resolveItemMonthSpan(
  item: Pick<OverlapSelectableItem, "kind" | "startDate" | "endDate" | "isCurrent" | "date">,
  nowMonthIndex: number
): MonthSpan | null {
  if (item.startDate || item.endDate || item.isCurrent) {
    const normalized = normalizeExperiencePeriod({
      startDate: item.startDate,
      endDate: item.endDate,
      isCurrent: item.isCurrent,
    });

    const parsedStart = parseDateTokenToMonthSpan(normalized.startDate);
    if (!parsedStart) {
      return null;
    }

    if (normalized.isCurrent) {
      return {
        startMonthIndex: parsedStart.startMonthIndex,
        endMonthIndex: Math.max(parsedStart.startMonthIndex, nowMonthIndex),
        isOngoing: true,
      };
    }

    if (normalized.endDate) {
      const parsedEnd = parseDateTokenToMonthSpan(normalized.endDate);
      if (parsedEnd) {
        return {
          startMonthIndex: Math.min(parsedStart.startMonthIndex, parsedEnd.endMonthIndex),
          endMonthIndex: Math.max(parsedStart.startMonthIndex, parsedEnd.endMonthIndex),
          isOngoing: false,
        };
      }
    }

    return {
      startMonthIndex: parsedStart.startMonthIndex,
      endMonthIndex: parsedStart.endMonthIndex,
      isOngoing: false,
    };
  }

  if (item.date) {
    if (isPresentDateToken(item.date)) {
      return null;
    }
    const range = parseExperienceDateRange(item.date);
    if (range) {
      return resolveItemMonthSpan(
        {
          kind: item.kind,
          startDate: range.startDate,
          endDate: range.endDate,
          isCurrent: range.isCurrent,
        },
        nowMonthIndex
      );
    }
    const single = parseDateTokenToMonthSpan(item.date);
    if (!single) return null;
    return {
      startMonthIndex: single.startMonthIndex,
      endMonthIndex: single.endMonthIndex,
      isOngoing: false,
    };
  }

  return null;
}

function normalizeMatchText(text: string): string {
  return stripAccents(text.toLowerCase())
    .replace(/[^a-z0-9+#.\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function evaluateOrgOfferCoverage(
  orgItems: OverlapSelectableItem[],
  offer?: JobOffer | null
): { score: number; matchedRequirements: string[] } {
  if (!offer) return { score: 0, matchedRequirements: [] };

  const expIds = new Set(
    orgItems.filter((i) => i.kind === "experience").map((i) => i.id)
  );
  const logIds = new Set(orgItems.filter((i) => i.kind === "log").map((i) => i.id));

  const matchedReqLabels = new Set<string>();
  let score = 0;

  // 1. Direct evidence matches already computed by honestAlignmentEngine
  for (const m of offer.honestAlignment?.matched || []) {
    const hasRef = m.matchedVia.some(
      (ref) =>
        (ref.kind === "experience" && ref.id && expIds.has(ref.id)) ||
        (ref.kind === "log" && ref.id && logIds.has(ref.id))
    );
    if (hasRef) {
      matchedReqLabels.add(m.requirementLabel);
      score += m.priority === "must_have" ? 4 : 2;
    }
  }
  for (const p of offer.honestAlignment?.partial || []) {
    const hasRef = p.transferableVia.some(
      (ref) =>
        (ref.kind === "experience" && ref.id && expIds.has(ref.id)) ||
        (ref.kind === "log" && ref.id && logIds.has(ref.id))
    );
    if (hasRef) {
      matchedReqLabels.add(p.requirementLabel);
      score += p.priority === "must_have" ? 2 : 1;
    }
  }

  // 2. Deterministic direct text matching against offer.requirements (works even before honestAlignment is saved)
  const reqs: OfferRequirementItem[] = offer.requirements || [];
  if (reqs.length > 0) {
    const combinedText = normalizeMatchText(
      orgItems
        .flatMap((item) => [
          item.roleOrTitle,
          item.textForMatching || "",
          ...(item.technologies || []),
          ...(item.tags || []),
        ])
        .join(" ")
    );

    for (const req of reqs) {
      if (matchedReqLabels.has(req.label)) continue;
      const keyNorm = normalizeMatchText(req.normalizedKey || req.label);
      if (!keyNorm) continue;
      const terms = Array.from(
        new Set([keyNorm, normalizeMatchText(req.label)].filter((t) => t.length >= 2))
      );
      const hit = terms.some((term) => {
        if (term.length <= 2) {
          return new RegExp(`(?:^|\\s)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|\\s)`).test(
            combinedText
          );
        }
        return combinedText.includes(term);
      });
      if (hit) {
        matchedReqLabels.add(req.label);
        score += req.priority === "must_have" ? 3 : 1;
      }
    }
  }

  return {
    score,
    matchedRequirements: Array.from(matchedReqLabels),
  };
}

interface OrgInterval {
  organizationKey: string;
  displayName: string;
  startMonthIndex: number;
  endMonthIndex: number;
  isOngoing: boolean;
  items: OverlapSelectableItem[];
}

function isCleanBoundaryTransition(
  monthIndex: number,
  active: OrgInterval[],
  ongoingOrgCount: number
): boolean {
  if (ongoingOrgCount >= 2) return false;

  return active.every((iv) => {
    const isExitingAtBoundary =
      !iv.isOngoing && iv.endMonthIndex === monthIndex && iv.startMonthIndex < monthIndex;
    const isEnteringAtBoundary =
      iv.startMonthIndex === monthIndex && (iv.isOngoing || iv.endMonthIndex > monthIndex);
    return isExitingAtBoundary || isEnteringAtBoundary;
  });
}

/**
 * Pure deterministic detector of temporal overlaps across selected experiences and achievements.
 * Groups intersections by contiguous overlapped month windows involving >= 2 distinct organizations
 * (excluding personal projects).
 */
export function detectTimelineOverlaps(
  selectedItems: OverlapSelectableItem[],
  options: DetectTimelineOverlapsOptions = {}
): {
  conflicts: TimelineOverlapConflict[];
  hasOverlaps: boolean;
} {
  const language = options.language === "en" ? "en" : "es";
  const nowMonthIndex = getReferenceMonthIndex(options.referenceDate);

  const filteredItems = (selectedItems || []).filter((item) => {
    if (!item) return false;
    if (isPersonalProjectsOrganization(item.organization, item.isPersonalProjects)) {
      return false;
    }
    const orgKey = normalizeOrganizationKey(item.organization);
    return orgKey.length > 0;
  });

  // Group items belonging to the same selected experience so an experience's timeline
  // carries its child achievements cleanly, while standalone logs use their own date spans.
  const expById = new Map<string, OverlapSelectableItem>();
  filteredItems.forEach((item) => {
    if (item.kind === "experience") {
      expById.set(item.id, item);
    }
  });

  const childrenByExpId = new Map<string, OverlapSelectableItem[]>();
  const standaloneItems: OverlapSelectableItem[] = [];

  filteredItems.forEach((item) => {
    if (item.kind === "experience") return;
    if (item.experienceId && expById.has(item.experienceId)) {
      const list = childrenByExpId.get(item.experienceId) || [];
      list.push(item);
      childrenByExpId.set(item.experienceId, list);
    } else {
      standaloneItems.push(item);
    }
  });

  const intervals: OrgInterval[] = [];

  expById.forEach((exp) => {
    const span = resolveItemMonthSpan(exp, nowMonthIndex);
    if (!span) return;
    const childLogs = childrenByExpId.get(exp.id) || [];
    intervals.push({
      organizationKey: normalizeOrganizationKey(exp.organization),
      displayName: (typeof exp.organization === "string" ? exp.organization : "").trim(),
      startMonthIndex: span.startMonthIndex,
      endMonthIndex: span.endMonthIndex,
      isOngoing: span.isOngoing,
      items: [exp, ...childLogs],
    });
  });

  // Coalesce standalone logs from the same organization whose spans touch/overlap or fall in the same window
  const standaloneByOrg = new Map<string, { span: MonthSpan; item: OverlapSelectableItem }[]>();
  standaloneItems.forEach((item) => {
    const span = resolveItemMonthSpan(item, nowMonthIndex);
    if (!span) return;
    const key = normalizeOrganizationKey(item.organization);
    const list = standaloneByOrg.get(key) || [];
    list.push({ span, item });
    standaloneByOrg.set(key, list);
  });

  standaloneByOrg.forEach((entries, orgKey) => {
    const sorted = [...entries].sort(
      (a, b) => a.span.startMonthIndex - b.span.startMonthIndex
    );
    let current: OrgInterval | null = null;
    for (const entry of sorted) {
      if (
        !current ||
        entry.span.startMonthIndex > current.endMonthIndex
      ) {
        if (current) intervals.push(current);
        current = {
          organizationKey: orgKey,
          displayName: (typeof entry.item.organization === "string" ? entry.item.organization : "").trim(),
          startMonthIndex: entry.span.startMonthIndex,
          endMonthIndex: entry.span.endMonthIndex,
          isOngoing: entry.span.isOngoing,
          items: [entry.item],
        };
      } else {
        current.endMonthIndex = Math.max(current.endMonthIndex, entry.span.endMonthIndex);
        current.isOngoing = current.isOngoing || entry.span.isOngoing;
        current.items.push(entry.item);
      }
    }
    if (current) intervals.push(current);
  });

  if (intervals.length < 2) {
    return { conflicts: [], hasOverlaps: false };
  }

  // Sweep-line over discrete half-open month boundaries [start, end + 1)
  const boundarySet = new Set<number>();
  intervals.forEach((iv) => {
    boundarySet.add(iv.startMonthIndex);
    boundarySet.add(iv.endMonthIndex + 1);
  });
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  interface ConflictedSegment {
    startMonthIndex: number;
    endMonthIndex: number; // inclusive
    activeIntervals: OrgInterval[];
    ongoingOrgCount: number;
  }

  const conflictedSegments: ConflictedSegment[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEndExclusive = boundaries[i + 1];
    const segEnd = segEndExclusive - 1;
    if (segStart > segEnd) continue;

    const active = intervals.filter(
      (iv) => iv.startMonthIndex <= segStart && iv.endMonthIndex >= segEnd
    );
    const uniqueOrgs = new Set(active.map((iv) => iv.organizationKey));
    if (uniqueOrgs.size >= 2) {
      const ongoingOrgs = new Set(
        active.filter((iv) => iv.isOngoing).map((iv) => iv.organizationKey)
      );
      if (
        segStart === segEnd &&
        isCleanBoundaryTransition(segStart, active, ongoingOrgs.size)
      ) {
        continue;
      }
      conflictedSegments.push({
        startMonthIndex: segStart,
        endMonthIndex: segEnd,
        activeIntervals: active,
        ongoingOrgCount: ongoingOrgs.size,
      });
    }
  }

  if (conflictedSegments.length === 0) {
    return { conflicts: [], hasOverlaps: false };
  }

  // Merge contiguous conflicted segments into unified conflict windows
  const mergedRuns: ConflictedSegment[][] = [];
  for (const seg of conflictedSegments) {
    const lastRun = mergedRuns[mergedRuns.length - 1];
    if (lastRun) {
      const prevSeg = lastRun[lastRun.length - 1];
      if (prevSeg.endMonthIndex + 1 === seg.startMonthIndex) {
        lastRun.push(seg);
        continue;
      }
    }
    mergedRuns.push([seg]);
  }

  const hasActiveOffer = Boolean(
    options.offer &&
      ((options.offer.requirements && options.offer.requirements.length > 0) ||
        options.offer.honestAlignment)
  );

  const conflicts: TimelineOverlapConflict[] = mergedRuns.map((run) => {
    const startMonthIndex = run[0].startMonthIndex;
    const lastSeg = run[run.length - 1];
    const endMonthIndex = lastSeg.endMonthIndex;
    const isOngoing =
      lastSeg.endMonthIndex === nowMonthIndex && lastSeg.ongoingOrgCount >= 2;

    // Collect deduplicated intervals participating in this conflicted run
    const orgMap = new Map<
      string,
      {
        displayName: string;
        itemsById: Map<string, OverlapSelectableItem>;
        isOngoing: boolean;
        latestEndMonthIndex: number;
      }
    >();

    for (const seg of run) {
      for (const iv of seg.activeIntervals) {
        const existing = orgMap.get(iv.organizationKey);
        if (!existing) {
          const itemsById = new Map<string, OverlapSelectableItem>();
          iv.items.forEach((it) => itemsById.set(it.id, it));
          orgMap.set(iv.organizationKey, {
            displayName: iv.displayName,
            itemsById,
            isOngoing: iv.isOngoing,
            latestEndMonthIndex: iv.endMonthIndex,
          });
        } else {
          iv.items.forEach((it) => existing.itemsById.set(it.id, it));
          existing.isOngoing = existing.isOngoing || iv.isOngoing;
          existing.latestEndMonthIndex = Math.max(
            existing.latestEndMonthIndex,
            iv.endMonthIndex
          );
        }
      }
    }

    const organizations: OverlapOrganizationDetail[] = Array.from(orgMap.entries())
      .map(([orgKey, info]) => {
        const allItems = Array.from(info.itemsById.values());
        const experiences = allItems.filter((it) => it.kind === "experience");
        const logs = allItems.filter((it) => it.kind === "log");

        const achievementCount =
          logs.length > 0
            ? logs.length
            : experiences.reduce((acc, exp) => acc + (exp.achievementCountHint || 0), 0);

        const coverage = evaluateOrgOfferCoverage(allItems, options.offer);
        const recencyCompletenessScore =
          (info.isOngoing ? 100_000 : info.latestEndMonthIndex) * 100 +
          achievementCount * 10 +
          experiences.length;

        return {
          organizationKey: orgKey,
          displayName: info.displayName,
          experienceIds: experiences.map((e) => e.id),
          logIds: logs.map((l) => l.id),
          itemIds: allItems.map((it) => it.id),
          experiences,
          logs,
          isOngoing: info.isOngoing,
          latestEndMonthIndex: info.latestEndMonthIndex,
          achievementCount,
          matchedRequirementLabels: coverage.matchedRequirements,
          offerFitScore: coverage.score,
          recencyCompletenessScore,
        };
      })
      .sort((a, b) => {
        if (hasActiveOffer && b.offerFitScore !== a.offerFitScore) {
          return b.offerFitScore - a.offerFitScore;
        }
        if (b.recencyCompletenessScore !== a.recencyCompletenessScore) {
          return b.recencyCompletenessScore - a.recencyCompletenessScore;
        }
        return a.displayName.localeCompare(b.displayName);
      });

    const winner = organizations[0];
    const useOfferFitBasis =
      hasActiveOffer &&
      organizations.some((org) => org.offerFitScore > 0) &&
      (organizations.length < 2 || winner.offerFitScore > organizations[1].offerFitScore);

    let suggestionReason = "";
    if (useOfferFitBasis) {
      const sampleReqs = winner.matchedRequirementLabels.slice(0, 3).join(", ");
      suggestionReason =
        language === "en"
          ? `Best fit for this offer (${winner.matchedRequirementLabels.length} requirements covered${
              sampleReqs ? `: ${sampleReqs}` : ""
            }).`
          : `Mayor encaje con la oferta (${winner.matchedRequirementLabels.length} ${
              winner.matchedRequirementLabels.length === 1 ? "requisito cubierto" : "requisitos cubiertos"
            }${sampleReqs ? `: ${sampleReqs}` : ""}).`;
    } else {
      suggestionReason =
        language === "en"
          ? `Suggested as your ${winner.isOngoing ? "most recent" : "most complete"} role (${winner.achievementCount} selected achievements).`
          : `Sugerida por ser la experiencia más ${
              winner.isOngoing ? "reciente" : "completa"
            } (${winner.achievementCount} ${
              winner.achievementCount === 1 ? "logro seleccionado" : "logros seleccionados"
            }).`;
    }

    const sortedOrgKeys = organizations.map((o) => o.organizationKey).sort();
    const conflictId = `overlap_${startMonthIndex}_${endMonthIndex}_${sortedOrgKeys.join("__")}`;

    return {
      id: conflictId,
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      periodLabel: formatOverlapPeriodLabel(
        startMonthIndex,
        endMonthIndex,
        isOngoing,
        language
      ),
      organizations,
      suggestedPrimaryOrgKey: winner.organizationKey,
      suggestionReason,
      suggestionBasis: useOfferFitBasis ? "offer_fit" : "recency_and_completeness",
    };
  });

  return {
    conflicts,
    hasOverlaps: conflicts.length > 0,
  };
}

export interface BuildOverlapItemsFromSelectionParams {
  experiences: WorkExperience[];
  logs: LogEntry[];
  selectedExperienceIds: string[];
  selectedLogIds?: string[];
  bulletCountByExpId?: Record<string, number>;
}

/**
 * Maps currently selected WorkExperiences and LogEntries into normalized OverlapSelectableItem[].
 */
export function buildOverlapSelectableItems({
  experiences,
  logs,
  selectedExperienceIds,
  selectedLogIds,
  bulletCountByExpId,
}: BuildOverlapItemsFromSelectionParams): OverlapSelectableItem[] {
  const activeExps = experiences.filter((e) => !e.deletedAt);
  const activeLogs = logs.filter((l) => !l.deletedAt);
  const selectedExpSet = new Set(selectedExperienceIds);
  const hasExplicitLogFilter = Array.isArray(selectedLogIds);
  const selectedLogSet = new Set(selectedLogIds || []);
  const expById = new Map(activeExps.map((e) => [e.id, e]));

  const items: OverlapSelectableItem[] = [];

  for (const exp of activeExps) {
    if (!selectedExpSet.has(exp.id)) continue;
    items.push({
      id: exp.id,
      kind: "experience",
      organization: exp.company,
      roleOrTitle: `${exp.role} · ${exp.company}`,
      isPersonalProjects: isPersonalProjectsOrganization(exp.company, exp.isPersonalProjects),
      startDate: exp.startDate,
      endDate: exp.endDate,
      isCurrent: exp.isCurrent,
      textForMatching: [exp.role, exp.company, exp.summary, ...(exp.bullets || [])]
        .filter(Boolean)
        .join(" "),
      technologies: exp.technologies || [],
      achievementCountHint: bulletCountByExpId?.[exp.id] ?? exp.bullets?.length ?? 0,
    });
  }

  for (const log of activeLogs) {
    if (hasExplicitLogFilter && !selectedLogSet.has(log.id)) continue;

    const parentExp =
      (log.experienceId ? expById.get(log.experienceId) : undefined) ||
      activeExps.find((e) => doesLogBelongToExperience(log, e));

    // When a log belongs to an experience that was explicitly deselected from this CV version,
    // it does not appear in the exported CV and therefore does not create an overlap there.
    if (parentExp && !selectedExpSet.has(parentExp.id)) continue;

    const isPersonal = parentExp
      ? isPersonalProjectsOrganization(parentExp.company, parentExp.isPersonalProjects)
      : isPersonalProjectsOrganization(log.client, false);

    items.push({
      id: log.id,
      kind: "log",
      organization: (parentExp ? parentExp.company : log.client) || "",
      roleOrTitle: (log.title || log.logro || log.impact || log.project || "").trim(),
      experienceId: parentExp?.id,
      isPersonalProjects: isPersonal,
      date: log.date,
      textForMatching: [
        log.title,
        log.logro,
        log.impact,
        log.howApplied,
        log.whatWasSought,
        log.whyImportant,
        log.description,
      ]
        .filter(Boolean)
        .join(" "),
      tags: log.tags || [],
    });
  }

  return items;
}

/**
 * Recomputes normalized parallel-organization & parallel-experience sets from
 * OfferParallelHandlingConfig resolutions.
 */
export function deriveParallelMarkings(
  experiences: WorkExperience[],
  config?: OfferParallelHandlingConfig
): {
  parallelOrganizationKeys: string[];
  parallelExperienceIds: string[];
} {
  if (!config) {
    return { parallelOrganizationKeys: [], parallelExperienceIds: [] };
  }

  const orgKeySet = new Set<string>();
  const expIdSet = new Set<string>(config.parallelExperienceIds || []);

  Object.values(config.resolutionsByConflict || {}).forEach((res) => {
    if (res.mode === "explicit_parallel") {
      res.parallelOrganizationKeys.forEach((k) => {
        const norm = normalizeOrganizationKey(k);
        if (norm) orgKeySet.add(norm);
      });
    }
  });

  (config.parallelOrganizationKeys || []).forEach((k) => {
    const norm = normalizeOrganizationKey(k);
    if (norm) orgKeySet.add(norm);
  });

  experiences
    .filter((e) => !e.deletedAt && !isPersonalProjectsOrganization(e.company, e.isPersonalProjects))
    .forEach((exp) => {
      if (orgKeySet.has(normalizeOrganizationKey(exp.company))) {
        expIdSet.add(exp.id);
      }
    });

  return {
    parallelOrganizationKeys: Array.from(orgKeySet),
    parallelExperienceIds: Array.from(expIdSet),
  };
}

export function applyOverlapResolutionToConfig(
  prevConfig: OfferParallelHandlingConfig | undefined,
  resolution: OfferParallelConflictResolution,
  experiences: WorkExperience[]
): OfferParallelHandlingConfig {
  const nextByConflict: Record<string, OfferParallelConflictResolution> = {
    ...(prevConfig?.resolutionsByConflict || {}),
    [resolution.conflictId]: resolution,
  };

  // Recompute parallel markings across all saved resolutions (never keep stale parallel tags from overwritten conflicts)
  const orgKeySet = new Set<string>();
  Object.values(nextByConflict).forEach((res) => {
    if (res.mode === "explicit_parallel") {
      res.parallelOrganizationKeys.forEach((k) => {
        const norm = normalizeOrganizationKey(k);
        if (norm) orgKeySet.add(norm);
      });
    }
  });

  const expIdSet = new Set<string>();
  experiences
    .filter((e) => !e.deletedAt && !isPersonalProjectsOrganization(e.company, e.isPersonalProjects))
    .forEach((exp) => {
      if (orgKeySet.has(normalizeOrganizationKey(exp.company))) {
        expIdSet.add(exp.id);
      }
    });

  return {
    strategy: resolution.mode,
    resolutionsByConflict: nextByConflict,
    parallelOrganizationKeys: Array.from(orgKeySet),
    parallelExperienceIds: Array.from(expIdSet),
  };
}

export function removeConflictResolutionFromConfig(
  prevConfig: OfferParallelHandlingConfig | undefined,
  conflictId: string,
  experiences: WorkExperience[]
): OfferParallelHandlingConfig | undefined {
  const nextByConflict: Record<string, OfferParallelConflictResolution> = {
    ...(prevConfig?.resolutionsByConflict || {}),
  };
  delete nextByConflict[conflictId];

  const remaining = Object.values(nextByConflict);
  if (remaining.length === 0) {
    return undefined;
  }

  const orgKeySet = new Set<string>();
  remaining.forEach((res) => {
    if (res.mode === "explicit_parallel") {
      res.parallelOrganizationKeys.forEach((k) => {
        const norm = normalizeOrganizationKey(k);
        if (norm) orgKeySet.add(norm);
      });
    }
  });

  const expIdSet = new Set<string>();
  experiences
    .filter((e) => !e.deletedAt && !isPersonalProjectsOrganization(e.company, e.isPersonalProjects))
    .forEach((exp) => {
      if (orgKeySet.has(normalizeOrganizationKey(exp.company))) {
        expIdSet.add(exp.id);
      }
    });

  return {
    strategy: remaining[remaining.length - 1].mode,
    resolutionsByConflict: nextByConflict,
    parallelOrganizationKeys: Array.from(orgKeySet),
    parallelExperienceIds: Array.from(expIdSet),
  };
}

function parseConflictIdMeta(
  conflictId: string
): { startMonthIndex: number; endMonthIndex: number; orgKeys: string[] } | null {
  const match = conflictId.match(/^overlap_(\d+)_(\d+)_(.+)$/);
  if (!match) return null;
  return {
    startMonthIndex: Number(match[1]),
    endMonthIndex: Number(match[2]),
    orgKeys: match[3].split("__").filter(Boolean),
  };
}

export function findConflictResolution(
  conflict: TimelineOverlapConflict,
  config?: OfferParallelHandlingConfig
): OfferParallelConflictResolution | undefined {
  const byConflict = config?.resolutionsByConflict;
  if (!byConflict) return undefined;
  if (byConflict[conflict.id]) {
    return byConflict[conflict.id];
  }

  const conflictOrgSet = new Set(conflict.organizations.map((o) => o.organizationKey));
  for (const [storedId, res] of Object.entries(byConflict)) {
    const parsed = parseConflictIdMeta(storedId);
    if (!parsed) continue;
    const monthsOverlap =
      parsed.startMonthIndex <= conflict.endMonthIndex &&
      parsed.endMonthIndex >= conflict.startMonthIndex;
    if (!monthsOverlap) continue;
    const allPresent = Array.from(conflictOrgSet).every((org) =>
      parsed.orgKeys.includes(org)
    );
    if (allPresent) {
      return res;
    }
  }
  return undefined;
}

export interface MergedOverlapConflictEntry {
  conflict: TimelineOverlapConflict;
  isCurrentlyOverlapping: boolean;
  activeResolution?: OfferParallelConflictResolution;
}

/**
 * Merges active overlaps from selected items with resolved-via-prioritization
 * baseline overlaps so the user can see active decisions and undo or switch strategy in 1 click.
 */
export function mergeActiveAndPrioritizedConflicts(
  activeConflicts: TimelineOverlapConflict[],
  baselineConflicts: TimelineOverlapConflict[],
  config?: OfferParallelHandlingConfig
): MergedOverlapConflictEntry[] {
  const results: MergedOverlapConflictEntry[] = [];

  for (const conflict of activeConflicts) {
    results.push({
      conflict,
      isCurrentlyOverlapping: true,
      activeResolution: findConflictResolution(conflict, config),
    });
  }

  for (const base of baselineConflicts) {
    const res = findConflictResolution(base, config);
    if (!res || res.mode !== "prioritize_one") continue;

    const baseOrgs = new Set(base.organizations.map((o) => o.organizationKey));
    const coveredByActive = results.some((entry) => {
      if (entry.conflict.id === base.id) return true;
      const monthsOverlap =
        entry.conflict.startMonthIndex <= base.endMonthIndex &&
        entry.conflict.endMonthIndex >= base.startMonthIndex;
      if (!monthsOverlap) return false;
      return entry.conflict.organizations.some((o) => baseOrgs.has(o.organizationKey));
    });

    if (!coveredByActive) {
      results.push({
        conflict: base,
        isCurrentlyOverlapping: false,
        activeResolution: res,
      });
    }
  }

  return results.sort((a, b) => b.conflict.endMonthIndex - a.conflict.endMonthIndex);
}

