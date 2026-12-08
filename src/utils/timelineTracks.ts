import { CvProject, LogEntry, Product, WorkExperience } from "../types";
import {
  compareLogEntriesByOrder,
  findLegacyUnlinkedBullets,
  isLogIncludedInCv,
} from "./bulletToLogMapper";
import {
  formatExperiencePeriod,
  normalizeExperiencePeriod,
} from "./experienceDateUtils";
import {
  formatOverlapPeriodLabel,
  getReferenceMonthIndex,
  isPersonalProjectsOrganization,
  MonthSpan,
  normalizeOrganizationKey,
  parseDateTokenToMonthSpan,
  resolveItemMonthSpan,
} from "./overlapDetector";

export interface TimelineProjectInput {
  id: string;
  name?: string;
  title?: string;
  tagline?: string;
  description?: string;
  experienceId?: string;
  organization?: string;
  client?: string;
  company?: string;
  startDate?: string;
  endDate?: string;
  date?: string;
  createdAt?: string | number;
  technologies?: string[];
  techStack?: string[];
  url?: string;
  liveUrl?: string;
  repoUrl?: string;
  badge?: string;
  isPublic?: boolean;
  relatedAchievementIds?: string[];
  achievementIds?: string[];
}

export type TimelineProjectSource = TimelineProjectInput | Product | CvProject;

export interface BuildTimelineTracksInput {
  experiences: WorkExperience[];
  projects?: TimelineProjectSource[];
  achievements: LogEntry[];
}

export interface BuildTimelineTracksOptions {
  language?: string;
  referenceDate?: Date;
  sortOrder?: "desc" | "asc";
  excludePersonalProjectsFromParallel?: boolean;
}

export interface TimelineTrackAchievement {
  id: string;
  date: string;
  monthIndex: number | null;
  monthLabel: string;
  title: string;
  description?: string;
  impact: string;
  project: string;
  category: LogEntry["category"];
  tags: string[];
  isPublic: boolean;
  includeInCv: boolean;
  experienceId?: string;
  organization: string;
  organizationKey: string;
  source: LogEntry;
}

export interface TimelineTrackProject {
  id: string;
  name: string;
  description?: string;
  tagline?: string;
  technologies: string[];
  url?: string;
  repoUrl?: string;
  badge?: string;
  startDate?: string;
  endDate?: string;
  periodLabel?: string;
  achievements: TimelineTrackAchievement[];
  source?: TimelineProjectSource;
}

export interface TimelineTrack {
  id: string;
  experienceId: string;
  isSyntheticExperience: boolean;
  organization: string;
  organizationKey: string;
  role: string;
  modality?: string;
  isPersonalProjects: boolean;
  isCurrent: boolean;
  startDate: string;
  endDate: string;
  periodLabel: string;
  axisStartLabel: string;
  axisEndLabel: string;
  startMonthIndex: number | null;
  endMonthIndex: number | null;
  summary?: string;
  technologies: string[];
  legacyBullets: string[];
  projects: TimelineTrackProject[];
  directAchievements: TimelineTrackAchievement[];
  achievements: TimelineTrackAchievement[];
  sourceExperience?: WorkExperience;
}

export interface TimelineOverlapLink {
  id: string;
  startMonthIndex: number;
  endMonthIndex: number;
  isOngoing: boolean;
  periodLabel: string;
  numericPeriodLabel: string;
  organizationKeys: string[];
  organizations: string[];
  trackIds: string[];
  experienceIds: string[];
  achievementIds: string[];
}

export interface TimelineSegment {
  id: string;
  parallel: boolean;
  startMonthIndex: number | null;
  endMonthIndex: number | null;
  isOngoing: boolean;
  yearLabel: string;
  axisLabel: string;
  periodLabel: string;
  overlapPeriodLabel: string | null;
  overlapNumericPeriodLabel: string | null;
  tracks: TimelineTrack[];
  overlaps: TimelineOverlapLink[];
  organizationKeys: string[];
  organizations: string[];
}

export interface TimelineOrganizationSummary {
  key: string;
  name: string;
  trackCount: number;
  hasParallel: boolean;
}

export interface TimelineTracksResult {
  segments: TimelineSegment[];
  organizations: TimelineOrganizationSummary[];
  stats: {
    totalSegments: number;
    parallelSegments: number;
    sequentialSegments: number;
    totalTracks: number;
    totalProjects: number;
    totalAchievements: number;
    overlapCount: number;
  };
}

interface NormalizedProject {
  id: string;
  name: string;
  nameKey: string;
  description?: string;
  tagline?: string;
  experienceId?: string;
  organization: string;
  organizationKey: string;
  startDate?: string;
  endDate?: string;
  span: MonthSpan | null;
  technologies: string[];
  url?: string;
  repoUrl?: string;
  badge?: string;
  relatedAchievementIds: Set<string>;
  source: TimelineProjectSource;
}

interface TrackUnit {
  id: string;
  experienceId: string;
  isSyntheticExperience: boolean;
  organization: string;
  organizationKey: string;
  role: string;
  modality?: string;
  isPersonalProjects: boolean;
  isCurrent: boolean;
  startDate: string;
  endDate: string;
  periodLabel: string;
  axisStartLabel: string;
  axisEndLabel: string;
  span: MonthSpan | null;
  summary?: string;
  technologies: string[];
  legacyBullets: string[];
  rawAchievements: LogEntry[];
  matchedProjects: NormalizedProject[];
  sourceExperience?: WorkExperience;
}

export function formatMonthIndexNumeric(monthIndex: number): string {
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function formatNumericPeriodLabel(
  startMonthIndex: number,
  endMonthIndex: number,
  isOngoing: boolean,
  language = "es"
): string {
  const startLabel = formatMonthIndexNumeric(startMonthIndex);
  if (isOngoing) {
    return `${startLabel} – ${language === "en" ? "Present" : "Actual"}`;
  }
  if (startMonthIndex === endMonthIndex) {
    return startLabel;
  }
  return `${startLabel} – ${formatMonthIndexNumeric(endMonthIndex)}`;
}

function isBareYearToken(raw?: string): boolean {
  return Boolean(raw && /^\d{4}$/.test(raw.trim()));
}

function formatAxisEndpoint(
  rawToken: string | undefined,
  monthIndex: number | null,
  isOngoing: boolean,
  language: string
): string {
  if (isOngoing) {
    return language === "en" ? "Present" : "Actual";
  }
  if (rawToken && isBareYearToken(rawToken)) {
    return rawToken.trim();
  }
  if (monthIndex !== null) {
    return formatMonthIndexNumeric(monthIndex);
  }
  return rawToken?.trim() || "";
}

function normalizeProjectKey(name?: string | null): string {
  return (name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function resolveLogTimestamp(log: LogEntry): number {
  const raw = (log.date || "").trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return Date.UTC(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    );
  }
  const span = parseDateTokenToMonthSpan(raw);
  if (span) {
    const year = Math.floor(span.endMonthIndex / 12);
    const month = ((span.endMonthIndex % 12) + 12) % 12;
    return Date.UTC(year, month, 1);
  }
  // Never use createdAt as the achievement date (avoids showing import date like Dec 2026)
  return Number.MIN_SAFE_INTEGER;
}

function compareTrackAchievements(
  a: TimelineTrackAchievement,
  b: TimelineTrackAchievement,
  sortOrder: "desc" | "asc"
): number {
  const tsA = resolveLogTimestamp(a.source);
  const tsB = resolveLogTimestamp(b.source);
  if (tsA !== tsB) {
    return sortOrder === "desc" ? tsB - tsA : tsA - tsB;
  }
  const orderCmp = compareLogEntriesByOrder(a.source, b.source);
  if (orderCmp !== 0) return orderCmp;
  return a.id.localeCompare(b.id);
}

function toTrackAchievement(
  log: LogEntry,
  fallbackOrg: string,
  experiencePeriod?: { start: string; end: string; isCurrent?: boolean }
): TimelineTrackAchievement {
  const span = parseDateTokenToMonthSpan(log.date);
  const monthIndex = span ? span.startMonthIndex : null;
  const org = (log.client || fallbackOrg || "").trim();

  // Determine the display date label
  let monthLabel: string;
  let dateDisplay: string;

  if (isBareYearToken(log.date)) {
    monthLabel = log.date.trim();
    dateDisplay = log.date.trim();
  } else if (span) {
    monthLabel = formatMonthIndexNumeric(monthIndex);
    dateDisplay = log.date.trim();
  } else if (log.date && log.date === String(log.createdAt)) {
    // Fecha coincidiendo con fecha de importación: mostrar rango de la experiencia en su lugar
    if (experiencePeriod) {
      const periodLabel = experiencePeriod.isCurrent
        ? `${experiencePeriod.start} — ${isEn ? "Present" : "Actualidad"}`
        : experiencePeriod.start
          ? `${experiencePeriod.start} — ${experiencePeriod.end || "—"}`
          : isEn ? "Undated" : "Sin fecha";
      monthLabel = periodLabel;
      dateDisplay = periodLabel;
    } else {
      monthLabel = isEn ? "Undated" : "Sin fecha";
      dateDisplay = isEn ? "Undated" : "Sin fecha";
    }
  } else {
    // Sin fecha válida
    monthLabel = isEn ? "Undated" : "Sin fecha";
    dateDisplay = isEn ? "Undated" : "Sin fecha";
  }

  return {
    id: log.id,
    date: dateDisplay,
    monthIndex,
    monthLabel,
    title: (log.title || log.logro || log.impact || log.project || "").trim(),
    description: log.description?.trim() || undefined,
    impact: (log.impact || "").trim(),
    project: (log.project || "").trim(),
    category: log.category,
    tags: Array.isArray(log.tags) ? [...log.tags] : [],
    isPublic: Boolean(log.isPublic),
    includeInCv: isLogIncludedInCv(log),
    experienceId: log.experienceId,
    organization: org,
    organizationKey: normalizeOrganizationKey(org),
    source: log,
  };
}

function normalizeProjectInput(
  raw: TimelineProjectSource,
  nowMonthIndex: number
): NormalizedProject {
  const rec = raw as TimelineProjectInput;
  const name = (rec.name || rec.title || "").trim();
  const org = (rec.organization || rec.client || rec.company || "").trim();
  const relatedIds = new Set<string>([
    ...(Array.isArray(rec.relatedAchievementIds) ? rec.relatedAchievementIds : []),
    ...(Array.isArray(rec.achievementIds) ? rec.achievementIds : []),
  ]);

  let span: MonthSpan | null = null;
  if (rec.startDate || rec.endDate || rec.date) {
    span = resolveItemMonthSpan(
      {
        kind: "experience",
        startDate: rec.startDate,
        endDate: rec.endDate,
        date: rec.date,
      },
      nowMonthIndex
    );
  }

  const techs = Array.isArray(rec.technologies)
    ? [...rec.technologies]
    : Array.isArray(rec.techStack)
      ? [...rec.techStack]
      : [];

  return {
    id: rec.id,
    name: name || rec.id,
    nameKey: normalizeProjectKey(name || rec.id),
    description: rec.description?.trim() || undefined,
    tagline: rec.tagline?.trim() || undefined,
    experienceId: rec.experienceId,
    organization: org,
    organizationKey: normalizeOrganizationKey(org),
    startDate: rec.startDate?.trim() || undefined,
    endDate: rec.endDate?.trim() || undefined,
    span,
    technologies: techs,
    url: (rec.url || rec.liveUrl)?.trim() || undefined,
    repoUrl: rec.repoUrl?.trim() || undefined,
    badge: rec.badge?.trim() || undefined,
    relatedAchievementIds: relatedIds,
    source: raw,
  };
}

function computeBoundingSpanFromLogs(
  logs: LogEntry[],
  nowMonthIndex: number
): MonthSpan | null {
  let minStart: number | null = null;
  let maxEnd: number | null = null;
  let isOngoing = false;

  for (const log of logs) {
    const span = resolveItemMonthSpan({ kind: "log", date: log.date }, nowMonthIndex);
    if (!span) continue;
    minStart = minStart === null ? span.startMonthIndex : Math.min(minStart, span.startMonthIndex);
    maxEnd = maxEnd === null ? span.endMonthIndex : Math.max(maxEnd, span.endMonthIndex);
    if (span.isOngoing) isOngoing = true;
  }

  if (minStart === null || maxEnd === null) return null;
  return {
    startMonthIndex: minStart,
    endMonthIndex: maxEnd,
    isOngoing,
  };
}

function buildTrackHierarchy(
  unit: TrackUnit,
  sortOrder: "desc" | "asc",
  language: string
): TimelineTrack {
  const experiencePeriod = getExperiencePeriodLabel(
    unit.sourceExperience,
    language
  );
  const trackAchievements = unit.rawAchievements
    .map((log) => toTrackAchievement(log, unit.organization, experiencePeriod))
    .sort((a, b) => compareTrackAchievements(a, b, sortOrder));

  const projectByExplicitId = new Map<string, NormalizedProject>();
  const projectByNameKey = new Map<string, NormalizedProject>();

  for (const proj of unit.matchedProjects) {
    projectByExplicitId.set(proj.id, proj);
    if (proj.nameKey && !projectByNameKey.has(proj.nameKey)) {
      projectByNameKey.set(proj.nameKey, proj);
    }
  }

  const projectBuckets = new Map<
    string,
    {
      id: string;
      name: string;
      meta?: NormalizedProject;
      achievements: TimelineTrackAchievement[];
    }
  >();

  for (const proj of unit.matchedProjects) {
    const key = proj.nameKey || proj.id;
    if (!projectBuckets.has(key)) {
      projectBuckets.set(key, {
        id: proj.id,
        name: proj.name,
        meta: proj,
        achievements: [],
      });
    }
  }

  const directAchievements: TimelineTrackAchievement[] = [];

  for (const ach of trackAchievements) {
    // 1. Check explicit ID match first
    const linkedProj = unit.matchedProjects.find((p) =>
      p.relatedAchievementIds.has(ach.id)
    );
    if (linkedProj) {
      const bucketKey = linkedProj.nameKey || linkedProj.id;
      const bucket = projectBuckets.get(bucketKey);
      if (bucket) {
        bucket.achievements.push(ach);
        continue;
      }
    }

    // 2. Group by log.project if non-empty
    const rawProjectName = ach.project.trim();
    if (!rawProjectName) {
      directAchievements.push(ach);
      continue;
    }

    const nameKey = normalizeProjectKey(rawProjectName);
    let bucket = projectBuckets.get(nameKey);
    if (!bucket) {
      const meta = projectByNameKey.get(nameKey);
      bucket = {
        id: meta?.id || `proj_${unit.id}_${nameKey.replace(/[^a-z0-9]+/g, "_")}`,
        name: meta?.name || rawProjectName,
        meta,
        achievements: [],
      };
      projectBuckets.set(nameKey, bucket);
    }
    bucket.achievements.push(ach);
  }

  const projects: TimelineTrackProject[] = Array.from(projectBuckets.values()).map(
    (bucket) => {
      const sortedAchs = [...bucket.achievements].sort((a, b) =>
        compareTrackAchievements(a, b, sortOrder)
      );

      let periodLabel: string | undefined;
      if (bucket.meta?.span) {
        periodLabel = formatOverlapPeriodLabel(
          bucket.meta.span.startMonthIndex,
          bucket.meta.span.endMonthIndex,
          bucket.meta.span.isOngoing,
          language
        );
      } else if (bucket.meta?.startDate || bucket.meta?.endDate) {
        periodLabel = formatExperiencePeriod(
          { startDate: bucket.meta.startDate, endDate: bucket.meta.endDate },
          { language, emptyLabel: "" }
        ) || undefined;
      } else {
        const dated = sortedAchs.filter((a) => a.monthIndex !== null);
        if (dated.length > 0) {
          const minIdx = Math.min(...dated.map((a) => a.monthIndex!));
          const maxIdx = Math.max(...dated.map((a) => a.monthIndex!));
          periodLabel = formatOverlapPeriodLabel(minIdx, maxIdx, false, language);
        }
      }

      const techSet = new Set<string>(bucket.meta?.technologies || []);

      return {
        id: bucket.id,
        name: bucket.name,
        description: bucket.meta?.description,
        tagline: bucket.meta?.tagline,
        technologies: Array.from(techSet),
        url: bucket.meta?.url,
        repoUrl: bucket.meta?.repoUrl,
        badge: bucket.meta?.badge,
        startDate: bucket.meta?.startDate,
        endDate: bucket.meta?.endDate,
        periodLabel,
        achievements: sortedAchs,
        source: bucket.meta?.source,
      };
    }
  );

  // Deterministic chronological ordering of projects within the track
  projects.sort((a, b) => {
    const aMax = a.achievements.reduce(
      (max, item) => Math.max(max, resolveLogTimestamp(item.source)),
      0
    );
    const bMax = b.achievements.reduce(
      (max, item) => Math.max(max, resolveLogTimestamp(item.source)),
      0
    );
    if (aMax !== bMax) {
      return sortOrder === "desc" ? bMax - aMax : aMax - bMax;
    }
    const nameCmp = a.name.localeCompare(b.name);
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });

  return {
    id: unit.id,
    experienceId: unit.experienceId,
    isSyntheticExperience: unit.isSyntheticExperience,
    organization: unit.organization,
    organizationKey: unit.organizationKey,
    role: unit.role,
    modality: unit.modality,
    isPersonalProjects: unit.isPersonalProjects,
    isCurrent: unit.isCurrent,
    startDate: unit.startDate,
    endDate: unit.endDate,
    periodLabel: unit.periodLabel,
    axisStartLabel: unit.axisStartLabel,
    axisEndLabel: unit.axisEndLabel,
    startMonthIndex: unit.span ? unit.span.startMonthIndex : null,
    endMonthIndex: unit.span ? unit.span.endMonthIndex : null,
    summary: unit.summary,
    technologies: unit.technologies,
    legacyBullets: unit.legacyBullets,
    projects,
    directAchievements,
    achievements: trackAchievements,
    sourceExperience: unit.sourceExperience,
  };
}

function compareTracks(
  a: TimelineTrack,
  b: TimelineTrack,
  sortOrder: "desc" | "asc"
): number {
  const aHasSpan = a.startMonthIndex !== null && a.endMonthIndex !== null;
  const bHasSpan = b.startMonthIndex !== null && b.endMonthIndex !== null;
  if (aHasSpan !== bHasSpan) {
    return aHasSpan ? -1 : 1;
  }
  if (aHasSpan && bHasSpan) {
    if (sortOrder === "desc") {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (a.endMonthIndex !== b.endMonthIndex) {
        return (b.endMonthIndex as number) - (a.endMonthIndex as number);
      }
      if (a.startMonthIndex !== b.startMonthIndex) {
        return (b.startMonthIndex as number) - (a.startMonthIndex as number);
      }
    } else {
      if (a.startMonthIndex !== b.startMonthIndex) {
        return (a.startMonthIndex as number) - (b.startMonthIndex as number);
      }
      if (a.endMonthIndex !== b.endMonthIndex) {
        return (a.endMonthIndex as number) - (b.endMonthIndex as number);
      }
    }
  }
  const orgCmp = a.organization.localeCompare(b.organization);
  if (orgCmp !== 0) return orgCmp;
  const roleCmp = a.role.localeCompare(b.role);
  if (roleCmp !== 0) return roleCmp;
  return a.id.localeCompare(b.id);
}

function computeComponentOverlaps(
  componentUnits: TrackUnit[],
  sortOrder: "desc" | "asc",
  language: string,
  excludePersonal: boolean
): TimelineOverlapLink[] {
  const datedUnits = componentUnits.filter((u) => {
    if (!u.span || !u.organizationKey) return false;
    if (excludePersonal && u.isPersonalProjects) return false;
    return true;
  });

  if (datedUnits.length < 2) return [];

  const boundarySet = new Set<number>();
  for (const u of datedUnits) {
    boundarySet.add(u.span!.startMonthIndex);
    boundarySet.add(u.span!.endMonthIndex + 1);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  interface ElementarySlice {
    startMonthIndex: number;
    endMonthIndex: number;
    active: TrackUnit[];
    ongoingOrgCount: number;
  }

  const slices: ElementarySlice[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1] - 1;
    if (segStart > segEnd) continue;

    const active = datedUnits.filter(
      (u) => u.span!.startMonthIndex <= segStart && u.span!.endMonthIndex >= segEnd
    );
    const uniqueOrgs = new Set(active.map((u) => u.organizationKey));
    // Verificar que el solapamiento real sea de al menos 2 meses completos
    if (uniqueOrgs.size >= 2) {
      const minStart = Math.min(...active.map((u) => u.span!.startMonthIndex));
      const maxEnd = Math.max(...active.map((u) => u.span!.endMonthIndex));
      const actualOverlapMonths = maxEnd - minStart + 1;
      if (actualOverlapMonths >= 2) {
        const ongoingOrgs = new Set(
          active.filter((u) => u.span!.isOngoing).map((u) => u.organizationKey)
        );
        slices.push({
          startMonthIndex: segStart,
          endMonthIndex: segEnd,
          active,
          ongoingOrgCount: ongoingOrgs.size,
        });
      }
    }
  }

  if (slices.length === 0) return [];

  // Merge contiguous conflicted slices into unified overlap windows
  const mergedRuns: ElementarySlice[][] = [];
  for (const slice of slices) {
    const lastRun = mergedRuns[mergedRuns.length - 1];
    if (
      lastRun &&
      lastRun[lastRun.length - 1].endMonthIndex + 1 === slice.startMonthIndex
    ) {
      lastRun.push(slice);
    } else {
      mergedRuns.push([slice]);
    }
  }

  const links: TimelineOverlapLink[] = mergedRuns.map((run) => {
    const startMonthIndex = run[0].startMonthIndex;
    const lastSlice = run[run.length - 1];
    const endMonthIndex = lastSlice.endMonthIndex;
    const isOngoing = lastSlice.ongoingOrgCount >= 2;

    const participatingUnitsMap = new Map<string, TrackUnit>();
    for (const s of run) {
      for (const u of s.active) {
        participatingUnitsMap.set(u.id, u);
      }
    }
    const participatingUnits = Array.from(participatingUnitsMap.values());

    const orgNamesMap = new Map<string, string>();
    for (const u of participatingUnits) {
      if (!orgNamesMap.has(u.organizationKey)) {
        orgNamesMap.set(u.organizationKey, u.organization);
      }
    }

    const organizationKeys = Array.from(orgNamesMap.keys()).sort();
    const organizations = organizationKeys.map((k) => orgNamesMap.get(k)!);
    const trackIds = participatingUnits.map((u) => u.id).sort();
    const experienceIds = participatingUnits
      .filter((u) => !u.isSyntheticExperience)
      .map((u) => u.experienceId)
      .sort();

    const achievementIds: string[] = [];
    for (const u of participatingUnits) {
      for (const log of u.rawAchievements) {
        const logSpan = parseDateTokenToMonthSpan(log.date);
        if (
          logSpan &&
          logSpan.startMonthIndex <= endMonthIndex &&
          logSpan.endMonthIndex >= startMonthIndex
        ) {
          achievementIds.push(log.id);
        }
      }
    }
    achievementIds.sort();

    return {
      id: `overlap_${startMonthIndex}_${endMonthIndex}_${organizationKeys.join("__")}`,
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      periodLabel: formatOverlapPeriodLabel(
        startMonthIndex,
        endMonthIndex,
        isOngoing,
        language
      ),
      numericPeriodLabel: formatNumericPeriodLabel(
        startMonthIndex,
        endMonthIndex,
        isOngoing,
        language
      ),
      organizationKeys,
      organizations,
      trackIds,
      experienceIds,
      achievementIds,
    };
  });

  links.sort((a, b) =>
    sortOrder === "desc"
      ? b.endMonthIndex - a.endMonthIndex || b.startMonthIndex - a.startMonthIndex
      : a.startMonthIndex - b.startMonthIndex || a.endMonthIndex - b.endMonthIndex
  );

  return links;
}

function formatYearLabel(
  startMonthIndex: number | null,
  endMonthIndex: number | null,
  isOngoing: boolean,
  language: string
): string {
  if (startMonthIndex === null || endMonthIndex === null) {
    return language === "en" ? "Undated" : "Sin fecha";
  }
  const startYear = Math.floor(startMonthIndex / 12);
  const endYear = Math.floor(endMonthIndex / 12);
  if (isOngoing) {
    return startYear === endYear ? `${startYear}` : `${startYear}–${endYear}`;
  }
  return startYear === endYear ? `${startYear}` : `${startYear}–${endYear}`;
}

/**
 * Pure deterministic engine that groups experiences, projects, and achievements
 * into reverse-chronological sequential and multi-track parallel segments.
 * Never mutates input arrays or vault entities.
 */
export function buildTimelineTracks(
  { experiences, projects = [], achievements }: BuildTimelineTracksInput,
  options: BuildTimelineTracksOptions = {}
): TimelineTracksResult {
  const language = options.language === "en" ? "en" : "es";
  const sortOrder = options.sortOrder === "asc" ? "asc" : "desc";
  const nowMonthIndex = getReferenceMonthIndex(options.referenceDate);
  const excludePersonal = Boolean(options.excludePersonalProjectsFromParallel);

  const activeExps = (experiences || []).filter((e) => e && !e.deletedAt);
  const activeLogs = (achievements || []).filter((l) => l && !l.deletedAt);
  const normalizedProjects = (projects || [])
    .filter(Boolean)
    .map((p) => normalizeProjectInput(p, nowMonthIndex));

  // Precompute experience spans so we can deterministically resolve ambiguous client matches
  const expSpanById = new Map<string, MonthSpan | null>();
  for (const exp of activeExps) {
    expSpanById.set(
      exp.id,
      resolveItemMonthSpan(
        {
          kind: "experience",
          startDate: exp.startDate,
          endDate: exp.endDate,
          isCurrent: exp.isCurrent,
        },
        nowMonthIndex
      )
    );
  }

  const logsByExpId = new Map<string, LogEntry[]>();
  for (const exp of activeExps) {
    logsByExpId.set(exp.id, []);
  }
  const unassignedLogs: LogEntry[] = [];

  for (const log of activeLogs) {
    if (log.experienceId && logsByExpId.has(log.experienceId)) {
      logsByExpId.get(log.experienceId)!.push(log);
      continue;
    }

    const logOrgKey = normalizeOrganizationKey(log.client);
    const matchingExps = logOrgKey
      ? activeExps.filter(
          (exp) => normalizeOrganizationKey(exp.company) === logOrgKey
        )
      : [];

    if (matchingExps.length === 1) {
      logsByExpId.get(matchingExps[0].id)!.push(log);
      continue;
    }

    if (matchingExps.length > 1) {
      const logSpan = parseDateTokenToMonthSpan(log.date);
      let chosen = matchingExps[0];
      if (logSpan) {
        const containing = matchingExps.find((exp) => {
          const sp = expSpanById.get(exp.id);
          return (
            sp &&
            sp.startMonthIndex <= logSpan.startMonthIndex &&
            sp.endMonthIndex >= logSpan.endMonthIndex
          );
        });
        if (containing) chosen = containing;
      }
      logsByExpId.get(chosen.id)!.push(log);
      continue;
    }

    unassignedLogs.push(log);
  }

  // Track which explicit projects have been matched to an experience
  const assignedProjectIds = new Set<string>();
  const projectsByExpId = new Map<string, NormalizedProject[]>();
  for (const exp of activeExps) {
    projectsByExpId.set(exp.id, []);
  }

  for (const proj of normalizedProjects) {
    // 1. Explicit experienceId match
    if (proj.experienceId && projectsByExpId.has(proj.experienceId)) {
      projectsByExpId.get(proj.experienceId)!.push(proj);
      assignedProjectIds.add(proj.id);
      continue;
    }

    // 2. Linked achievement IDs match
    if (proj.relatedAchievementIds.size > 0) {
      const expMatch = activeExps.find((exp) =>
        (logsByExpId.get(exp.id) || []).some((l) =>
          proj.relatedAchievementIds.has(l.id)
        )
      );
      if (expMatch) {
        projectsByExpId.get(expMatch.id)!.push(proj);
        assignedProjectIds.add(proj.id);
        continue;
      }
    }

    // 3. Organization + project name or span match
    if (proj.organizationKey) {
      const orgExps = activeExps.filter(
        (exp) => normalizeOrganizationKey(exp.company) === proj.organizationKey
      );
      if (orgExps.length > 0) {
        const byProjectName = orgExps.find((exp) =>
          (logsByExpId.get(exp.id) || []).some(
            (l) => normalizeProjectKey(l.project) === proj.nameKey
          )
        );
        const bySpan =
          !byProjectName && proj.span
            ? orgExps.find((exp) => {
                const sp = expSpanById.get(exp.id);
                return (
                  sp &&
                  sp.startMonthIndex <= proj.span!.endMonthIndex &&
                  sp.endMonthIndex >= proj.span!.startMonthIndex
                );
              })
            : undefined;
        const target = byProjectName || bySpan || (orgExps.length === 1 ? orgExps[0] : undefined);
        if (target) {
          projectsByExpId.get(target.id)!.push(proj);
          assignedProjectIds.add(proj.id);
          continue;
        }
      }
    }
  }

  const units: TrackUnit[] = [];

  // Build TrackUnits for each WorkExperience
  for (const exp of activeExps) {
    const childLogs = logsByExpId.get(exp.id) || [];
    const normalizedPeriod = normalizeExperiencePeriod(exp);
    const explicitSpan = expSpanById.get(exp.id) ?? null;
    const childLogsSpan = computeBoundingSpanFromLogs(childLogs, nowMonthIndex);
    const effectiveSpan = explicitSpan || childLogsSpan;

    const orgDisplay = (exp.company || "").trim() || (language === "en" ? "Unassigned Organization" : "Sin organización");
    const orgKey = normalizeOrganizationKey(exp.company);
    const isPersonal = isPersonalProjectsOrganization(exp.company, exp.isPersonalProjects);
    const modality =
      exp.location?.trim() ||
      (isPersonal
        ? language === "en"
          ? "Personal projects"
          : "Proyectos personales"
        : undefined);

    const periodLabel = effectiveSpan
      ? explicitSpan
        ? formatExperiencePeriod(exp, { language })
        : formatOverlapPeriodLabel(
            effectiveSpan.startMonthIndex,
            effectiveSpan.endMonthIndex,
            effectiveSpan.isOngoing,
            language
          )
      : formatExperiencePeriod(exp, { language });

    const axisStartLabel = formatAxisEndpoint(
      normalizedPeriod.startDate,
      effectiveSpan?.startMonthIndex ?? null,
      false,
      language
    );
    const axisEndLabel = formatAxisEndpoint(
      normalizedPeriod.endDate,
      effectiveSpan?.endMonthIndex ?? null,
      Boolean(effectiveSpan?.isOngoing || normalizedPeriod.isCurrent),
      language
    );

    const legacyBullets = findLegacyUnlinkedBullets(exp, childLogs);

    units.push({
      id: `track_exp_${exp.id}`,
      experienceId: exp.id,
      isSyntheticExperience: false,
      organization: orgDisplay,
      organizationKey: orgKey,
      role: (exp.role || "").trim() || (language === "en" ? "Role not specified" : "Rol sin definir"),
      modality,
      isPersonalProjects: isPersonal,
      isCurrent: Boolean(normalizedPeriod.isCurrent || effectiveSpan?.isOngoing),
      startDate: normalizedPeriod.startDate,
      endDate: normalizedPeriod.endDate,
      periodLabel,
      axisStartLabel,
      axisEndLabel,
      span: effectiveSpan,
      summary: exp.summary?.trim() || undefined,
      technologies: Array.isArray(exp.technologies) ? [...exp.technologies] : [],
      legacyBullets,
      rawAchievements: childLogs,
      matchedProjects: projectsByExpId.get(exp.id) || [],
      sourceExperience: exp,
    });
  }

  // Group standalone achievements (not attached to any WorkExperience) by normalized organization + contiguous runs
  const standaloneLogsByOrg = new Map<
    string,
    { displayName: string; dated: Array<{ log: LogEntry; span: MonthSpan }>; undated: LogEntry[] }
  >();

  for (const log of unassignedLogs) {
    const orgDisplay = (log.client || "").trim() || (language === "en" ? "Independent" : "Independiente");
    const orgKey = normalizeOrganizationKey(log.client);
    const groupKey = orgKey || `__empty__${orgDisplay.toLowerCase()}`;
    if (!standaloneLogsByOrg.has(groupKey)) {
      standaloneLogsByOrg.set(groupKey, {
        displayName: orgDisplay,
        dated: [],
        undated: [],
      });
    }
    const bucket = standaloneLogsByOrg.get(groupKey)!;
    const span = resolveItemMonthSpan({ kind: "log", date: log.date }, nowMonthIndex);
    if (span) {
      bucket.dated.push({ log, span });
    } else {
      bucket.undated.push(log);
    }
  }

  // Also check remaining unassigned explicit projects with an explicit organization
  const standaloneProjects = normalizedProjects.filter(
    (p) => !assignedProjectIds.has(p.id)
  );
  const projectsAttachedToPersonal = new Set<string>();
  const personalUnit = units.find((u) => u.isPersonalProjects);
  if (personalUnit) {
    for (const p of standaloneProjects) {
      if (!p.organizationKey) {
        personalUnit.matchedProjects.push(p);
        projectsAttachedToPersonal.add(p.id);
      }
    }
  }

  const remainingStandaloneProjects = standaloneProjects.filter(
    (p) => !projectsAttachedToPersonal.has(p.id)
  );

  // Convert standalone log groups into TrackUnits
  standaloneLogsByOrg.forEach((group) => {
    const orgKey = normalizeOrganizationKey(group.displayName);
    const isPersonal = isPersonalProjectsOrganization(group.displayName, false);
    const sortedDated = [...group.dated].sort(
      (a, b) => a.span.startMonthIndex - b.span.startMonthIndex
    );

    const runs: Array<{ span: MonthSpan; logs: LogEntry[] }> = [];
    for (const entry of sortedDated) {
      const last = runs[runs.length - 1];
      if (!last || entry.span.startMonthIndex > last.span.endMonthIndex + 1) {
        runs.push({ span: { ...entry.span }, logs: [entry.log] });
      } else {
        last.span.endMonthIndex = Math.max(
          last.span.endMonthIndex,
          entry.span.endMonthIndex
        );
        last.span.isOngoing = last.span.isOngoing || entry.span.isOngoing;
        last.logs.push(entry.log);
      }
    }

    if (runs.length === 0 && group.undated.length > 0) {
      const unitId = `track_org_${orgKey || "unassigned"}_undated`;
      units.push({
        id: unitId,
        experienceId: unitId,
        isSyntheticExperience: true,
        organization: group.displayName,
        organizationKey: orgKey,
        role: language === "en" ? "Recorded achievements" : "Logros registrados",
        modality: isPersonal
          ? language === "en"
            ? "Personal projects"
            : "Proyectos personales"
          : undefined,
        isPersonalProjects: isPersonal,
        isCurrent: false,
        startDate: "",
        endDate: "",
        periodLabel: language === "en" ? "Undated" : "Sin fecha",
        axisStartLabel: "",
        axisEndLabel: "",
        span: null,
        technologies: [],
        legacyBullets: [],
        rawAchievements: group.undated,
        matchedProjects: [],
      });
      return;
    }

    runs.forEach((run, idx) => {
      const runLogs = idx === runs.length - 1 ? [...run.logs, ...group.undated] : run.logs;
      const startNumeric = formatMonthIndexNumeric(run.span.startMonthIndex);
      const endNumeric = run.span.isOngoing
        ? ""
        : formatMonthIndexNumeric(run.span.endMonthIndex);
      const unitId = `track_org_${orgKey || "unassigned"}_${run.span.startMonthIndex}_${run.span.endMonthIndex}_${idx}`;

      const matchedProjs = remainingStandaloneProjects.filter((p) => {
        if (!orgKey || p.organizationKey !== orgKey) return false;
        if (!p.span) return idx === 0;
        return (
          p.span.startMonthIndex <= run.span.endMonthIndex &&
          p.span.endMonthIndex >= run.span.startMonthIndex
        );
      });
      matchedProjs.forEach((p) => assignedProjectIds.add(p.id));

      units.push({
        id: unitId,
        experienceId: unitId,
        isSyntheticExperience: true,
        organization: group.displayName,
        organizationKey: orgKey,
        role:
          runLogs[0]?.project?.trim() ||
          (language === "en" ? "Recorded activity" : "Actividad registrada"),
        modality: isPersonal
          ? language === "en"
            ? "Personal projects"
            : "Proyectos personales"
          : undefined,
        isPersonalProjects: isPersonal,
        isCurrent: run.span.isOngoing,
        startDate: startNumeric,
        endDate: endNumeric,
        periodLabel: formatOverlapPeriodLabel(
          run.span.startMonthIndex,
          run.span.endMonthIndex,
          run.span.isOngoing,
          language
        ),
        axisStartLabel: startNumeric,
        axisEndLabel: run.span.isOngoing
          ? language === "en"
            ? "Present"
            : "Actual"
          : endNumeric,
        span: run.span,
        technologies: [],
        legacyBullets: [],
        rawAchievements: runLogs,
        matchedProjects: matchedProjs,
      });
    });
  });

  // Any remaining standalone explicit projects (not attached to any exp or standalone log group)
  for (const proj of remainingStandaloneProjects) {
    if (assignedProjectIds.has(proj.id)) continue;
    const orgDisplay =
      proj.organization ||
      (language === "en" ? "Standalone Project" : "Proyecto independiente");
    const orgKey = proj.organizationKey;
    const unitId = `track_proj_${proj.id}`;
    units.push({
      id: unitId,
      experienceId: unitId,
      isSyntheticExperience: true,
      organization: orgDisplay,
      organizationKey: orgKey,
      role: proj.name,
      modality: proj.badge,
      isPersonalProjects: !orgKey,
      isCurrent: Boolean(proj.span?.isOngoing),
      startDate: proj.startDate || "",
      endDate: proj.endDate || "",
      periodLabel: proj.span
        ? formatOverlapPeriodLabel(
            proj.span.startMonthIndex,
            proj.span.endMonthIndex,
            proj.span.isOngoing,
            language
          )
        : language === "en"
          ? "Portfolio project"
          : "Proyecto de portafolio",
      axisStartLabel: proj.span
        ? formatAxisEndpoint(proj.startDate, proj.span.startMonthIndex, false, language)
        : "",
      axisEndLabel: proj.span
        ? formatAxisEndpoint(proj.endDate, proj.span.endMonthIndex, proj.span.isOngoing, language)
        : "",
      span: proj.span,
      summary: proj.description || proj.tagline,
      technologies: proj.technologies,
      legacyBullets: [],
      rawAchievements: [],
      matchedProjects: [proj],
    });
  }

  // Build overlap graph between units of DISTINCT normalized organizations
  // Using >= 2 months overlap tolerance to avoid marking sequential employment transitions as parallel
  const n = units.length;
  const adjacency: number[][] = Array.from({ length: n }, () => []);

  for (let i = 0; i < n; i++) {
    const a = units[i];
    if (!a.span || !a.organizationKey) continue;
    if (excludePersonal && a.isPersonalProjects) continue;

    for (let j = i + 1; j < n; j++) {
      const b = units[j];
      if (!b.span || !b.organizationKey) continue;
      if (excludePersonal && b.isPersonalProjects) continue;
      if (a.organizationKey === b.organizationKey) continue;

      const start = Math.max(a.span.startMonthIndex, b.span.startMonthIndex);
      const end = Math.min(a.span.endMonthIndex, b.span.endMonthIndex);
      // Tolerancia de transición entre empleos: solo solapadas si comparten al menos 2 meses completos
      const overlapMonths = end - start + 1;
      if (overlapMonths >= 2) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }

  // Connected components via deterministic BFS
  const visited = new Array<boolean>(n).fill(false);
  const components: TrackUnit[][] = [];

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const comp: TrackUnit[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(units[curr]);
      for (const next of adjacency[curr]) {
        if (!visited[next]) {
          visited[next] = true;
          queue.push(next);
        }
      }
    }
    components.push(comp);
  }

  // Convert each component into a TimelineSegment
  const segments: TimelineSegment[] = components.map((compUnits) => {
    const tracks = compUnits
      .map((u) => buildTrackHierarchy(u, sortOrder, language))
      .sort((a, b) => compareTracks(a, b, sortOrder));

    const overlaps = computeComponentOverlaps(
      compUnits,
      sortOrder,
      language,
      excludePersonal
    );
    const parallel = overlaps.length > 0 && tracks.length >= 2;

    const datedSpans = compUnits
      .map((u) => u.span)
      .filter((s): s is MonthSpan => s !== null);

    const startMonthIndex =
      datedSpans.length > 0
        ? Math.min(...datedSpans.map((s) => s.startMonthIndex))
        : null;
    const endMonthIndex =
      datedSpans.length > 0
        ? Math.max(...datedSpans.map((s) => s.endMonthIndex))
        : null;
    const isOngoing = datedSpans.some((s) => s.isOngoing);

    const yearLabel = formatYearLabel(
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      language
    );

    let axisLabel: string;
    let periodLabel: string;

    if (tracks.length === 1 && !parallel) {
      const single = tracks[0];
      periodLabel = single.periodLabel;
      if (single.axisStartLabel && single.axisEndLabel) {
        axisLabel =
          single.axisStartLabel === single.axisEndLabel
            ? single.axisStartLabel
            : `${single.axisStartLabel} – ${single.axisEndLabel}`;
      } else {
        axisLabel =
          single.axisStartLabel ||
          single.axisEndLabel ||
          yearLabel;
      }
    } else if (startMonthIndex !== null && endMonthIndex !== null) {
      periodLabel = formatOverlapPeriodLabel(
        startMonthIndex,
        endMonthIndex,
        isOngoing,
        language
      );
      axisLabel = formatNumericPeriodLabel(
        startMonthIndex,
        endMonthIndex,
        isOngoing,
        language
      );
    } else {
      periodLabel = language === "en" ? "Undated" : "Sin fecha";
      axisLabel = periodLabel;
    }

    const overlapPeriodLabel =
      parallel && overlaps.length > 0
        ? overlaps.map((o) => o.periodLabel).join(" · ")
        : null;
    const overlapNumericPeriodLabel =
      parallel && overlaps.length > 0
        ? overlaps.map((o) => o.numericPeriodLabel).join(" · ")
        : null;

    const orgNamesMap = new Map<string, string>();
    for (const tr of tracks) {
      const key = tr.organizationKey || `__empty__${tr.organization.toLowerCase()}`;
      if (!orgNamesMap.has(key)) {
        orgNamesMap.set(key, tr.organization);
      }
    }

    const organizationKeys = Array.from(orgNamesMap.keys());
    const organizations = organizationKeys.map((k) => orgNamesMap.get(k)!);

    const segId = parallel
      ? `seg_parallel_${startMonthIndex ?? "u"}_${endMonthIndex ?? "u"}_${tracks.map((t) => t.experienceId).join("__")}`
      : `seg_seq_${tracks[0].id}`;

    return {
      id: segId,
      parallel,
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      yearLabel,
      axisLabel,
      periodLabel,
      overlapPeriodLabel,
      overlapNumericPeriodLabel,
      tracks,
      overlaps,
      organizationKeys,
      organizations,
    };
  });

  // Sort segments deterministically
  segments.sort((a, b) => {
    const aDated = a.startMonthIndex !== null && a.endMonthIndex !== null;
    const bDated = b.startMonthIndex !== null && b.endMonthIndex !== null;
    if (aDated !== bDated) return aDated ? -1 : 1;

    if (aDated && bDated) {
      if (sortOrder === "desc") {
        if (a.isOngoing !== b.isOngoing) return a.isOngoing ? -1 : 1;
        if (a.endMonthIndex !== b.endMonthIndex) {
          return (b.endMonthIndex as number) - (a.endMonthIndex as number);
        }
        if (a.startMonthIndex !== b.startMonthIndex) {
          return (b.startMonthIndex as number) - (a.startMonthIndex as number);
        }
      } else {
        if (a.startMonthIndex !== b.startMonthIndex) {
          return (a.startMonthIndex as number) - (b.startMonthIndex as number);
        }
        if (a.endMonthIndex !== b.endMonthIndex) {
          return (a.endMonthIndex as number) - (b.endMonthIndex as number);
        }
      }
    }
    return a.id.localeCompare(b.id);
  });

  // Organization summaries
  const orgSummaryMap = new Map<string, TimelineOrganizationSummary>();
  for (const seg of segments) {
    for (const tr of seg.tracks) {
      const key = tr.organizationKey || `__empty__${tr.organization.toLowerCase()}`;
      const existing = orgSummaryMap.get(key);
      if (!existing) {
        orgSummaryMap.set(key, {
          key,
          name: tr.organization,
          trackCount: 1,
          hasParallel: seg.parallel,
        });
      } else {
        existing.trackCount += 1;
        existing.hasParallel = existing.hasParallel || seg.parallel;
      }
    }
  }

  const organizations = Array.from(orgSummaryMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const parallelSegments = segments.filter((s) => s.parallel).length;
  const totalTracks = segments.reduce((acc, s) => acc + s.tracks.length, 0);
  const totalProjects = segments.reduce(
    (acc, s) =>
      acc + s.tracks.reduce((tAcc, tr) => tAcc + tr.projects.length, 0),
    0
  );
  const totalAchievements = segments.reduce(
    (acc, s) =>
      acc + s.tracks.reduce((tAcc, tr) => tAcc + tr.achievements.length, 0),
    0
  );
  const overlapCount = segments.reduce((acc, s) => acc + s.overlaps.length, 0);

  return {
    segments,
    organizations,
    stats: {
      totalSegments: segments.length,
      parallelSegments,
      sequentialSegments: segments.length - parallelSegments,
      totalTracks,
      totalProjects,
      totalAchievements,
      overlapCount,
    },
  };
}

function getExperiencePeriodLabel(
  exp: WorkExperience | undefined,
  language: string
): { start: string; end: string; isCurrent?: boolean } | undefined {
  if (!exp) return { start: "", end: "", isCurrent: false };
  const startDate = typeof exp.startDate === "string" ? exp.startDate.trim() : "";
  const endDate = typeof exp.endDate === "string" ? exp.endDate.trim() : "";
  const isCurrent = Boolean(exp.isCurrent);

  if (!startDate && !isCurrent) return undefined;

  const isEn = language === "en";
  const presentLabel = isEn ? "Present" : "Actualidad";

  if (isCurrent) {
    return { start: startDate || "", end: "", isCurrent: true };
  }
  if (startDate && endDate) {
    return { start: startDate, end: endDate, isCurrent: false };
  }
  if (startDate) {
    return { start: startDate, end: "", isCurrent: false };
  }
  return undefined;
}