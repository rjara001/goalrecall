import { CvProject, LogEntry, Product, WorkExperience } from "../types";
import {
  findLegacyUnlinkedBullets,
  getExperienceChildLogs,
} from "./bulletToLogMapper";
import {
  formatExperiencePeriod,
  normalizeExperiencePeriod,
} from "./experienceDateUtils";
import {
  formatMonthIndex,
  formatOverlapPeriodLabel,
  getReferenceMonthIndex,
  normalizeOrganizationKey,
  parseDateTokenToMonthSpan,
} from "./overlapDetector";

export interface TimelineProjectSource {
  id: string;
  name?: string;
  title?: string;
  tagline?: string;
  description?: string;
  badge?: string;
  periodLabel?: string;
  experienceId?: string;
  organization?: string;
  relatedAchievementIds?: string[];
}

export interface TimelineTrackAchievement {
  id: string;
  title: string;
  date?: string;
  impact: string;
  description?: string;
  source: LogEntry;
}

export interface TimelineTrackProject {
  id: string;
  name: string;
  periodLabel?: string;
  badge?: string;
  tagline?: string;
  description?: string;
  achievements: TimelineTrackAchievement[];
  source?: TimelineProjectSource | Product | CvProject;
}

export interface TimelineOverlapLink {
  id: string;
  organizations: string[];
  periodLabel: string;
}

export interface TimelineTrack {
  id: string;
  experienceId: string;
  sourceExperience?: WorkExperience;
  organizationKey: string;
  organization: string;
  role: string;
  periodLabel: string;
  axisStartLabel?: string;
  axisEndLabel?: string;
  startMonthIndex?: number;
  endMonthIndex?: number;
  modality?: string;
  isCurrent: boolean;
  summary?: string;
  technologies: string[];
  projects: TimelineTrackProject[];
  directAchievements: TimelineTrackAchievement[];
  achievements: TimelineTrackAchievement[];
  legacyBullets: string[];
}

export interface TimelineSegment {
  id: string;
  parallel: boolean;
  organizationKeys: string[];
  organizations: string[];
  tracks: TimelineTrack[];
  yearLabel: string;
  axisLabel: string;
  periodLabel: string;
  overlapPeriodLabel?: string;
  overlapNumericPeriodLabel?: string;
  overlaps: TimelineOverlapLink[];
  startMonthIndex?: number;
  endMonthIndex?: number;
}

export interface TimelineOrganizationSummary {
  key: string;
  name: string;
  trackCount: number;
}

export interface TimelineTracksResult {
  segments: TimelineSegment[];
  organizations: TimelineOrganizationSummary[];
  stats: {
    totalSegments: number;
    parallelSegments: number;
    parallelTracks: number;
    totalAchievements: number;
  };
}

export interface BuildTimelineTracksInput {
  experiences: WorkExperience[];
  projects?: Array<TimelineProjectSource | Product | CvProject>;
  achievements: LogEntry[];
}

export interface BuildTimelineTracksOptions {
  language?: string;
  referenceDate?: Date;
  sortOrder?: "desc" | "asc";
}

function safeStr(value?: string | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatNumericMonthIndex(monthIndex: number): string {
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12 + 1;
  return `${String(month).padStart(2, "0")}/${year}`;
}

function resolveTrackSpan(
  exp: WorkExperience,
  expLogs: LogEntry[],
  nowMonthIndex: number
): { startMonthIndex?: number; endMonthIndex?: number; isCurrent: boolean } {
  const normalized = normalizeExperiencePeriod(exp);
  const startSpan = parseDateTokenToMonthSpan(normalized.startDate);
  const endSpan = normalized.isCurrent
    ? { startMonthIndex: nowMonthIndex, endMonthIndex: nowMonthIndex }
    : parseDateTokenToMonthSpan(normalized.endDate);

  let startMonthIndex = startSpan?.startMonthIndex;
  let endMonthIndex = endSpan?.endMonthIndex;

  if (startMonthIndex === undefined || endMonthIndex === undefined) {
    const logMonths = expLogs
      .map((l) => parseDateTokenToMonthSpan(l.date))
      .filter((s): s is { startMonthIndex: number; endMonthIndex: number } => Boolean(s));

    if (logMonths.length > 0) {
      if (startMonthIndex === undefined) {
        startMonthIndex = Math.min(...logMonths.map((s) => s.startMonthIndex));
      }
      if (endMonthIndex === undefined) {
        endMonthIndex = normalized.isCurrent
          ? nowMonthIndex
          : Math.max(...logMonths.map((s) => s.endMonthIndex));
      }
    }
  }

  if (startMonthIndex !== undefined && endMonthIndex === undefined) {
    endMonthIndex = normalized.isCurrent ? nowMonthIndex : startMonthIndex;
  }
  if (endMonthIndex !== undefined && startMonthIndex === undefined) {
    startMonthIndex = endMonthIndex;
  }
  if (
    startMonthIndex !== undefined &&
    endMonthIndex !== undefined &&
    endMonthIndex < startMonthIndex
  ) {
    endMonthIndex = startMonthIndex;
  }

  return {
    startMonthIndex,
    endMonthIndex,
    isCurrent: normalized.isCurrent,
  };
}

function mapLogToTrackAchievement(log: LogEntry): TimelineTrackAchievement {
  const title = safeStr(log.title) || safeStr(log.logro) || safeStr(log.impact) || safeStr(log.project);
  return {
    id: log.id,
    title,
    date: safeStr(log.date) || undefined,
    impact: safeStr(log.impact),
    description: safeStr(log.description) || undefined,
    source: log,
  };
}

function getProjectName(proj: TimelineProjectSource | Product | CvProject): string {
  if ("name" in proj && typeof proj.name === "string" && proj.name.trim()) {
    return proj.name.trim();
  }
  if ("title" in proj && typeof proj.title === "string" && proj.title.trim()) {
    return proj.title.trim();
  }
  return "";
}

export function buildTimelineTracks(
  { experiences, projects = [], achievements }: BuildTimelineTracksInput,
  options: BuildTimelineTracksOptions = {}
): TimelineTracksResult {
  const language = options.language || "es";
  const isEn = language === "en";
  const sortOrder = options.sortOrder || "desc";
  const nowMonthIndex = getReferenceMonthIndex(options.referenceDate);

  const activeExperiences = experiences.filter((e) => !e.deletedAt);
  const activeAchievements = achievements.filter((l) => !l.deletedAt);

  const tracks: TimelineTrack[] = activeExperiences.map((exp) => {
    const expLogs = getExperienceChildLogs(exp, activeAchievements);
    const trackAchievements = expLogs.map(mapLogToTrackAchievement);
    const achById = new Map(trackAchievements.map((a) => [a.id, a]));
    const assignedAchIds = new Set<string>();

    const orgName = safeStr(exp.company) || (isEn ? "Organization" : "Organización");
    const orgKey = normalizeOrganizationKey(orgName) || exp.id;

    const matchedProjects: TimelineTrackProject[] = [];
    for (const proj of projects) {
      const projRecord = proj as TimelineProjectSource & Partial<Product> & Partial<CvProject>;
      const relatedIds = Array.isArray(projRecord.relatedAchievementIds)
        ? projRecord.relatedAchievementIds
        : [];
      const linkedAchievements = relatedIds
        .map((id) => achById.get(id))
        .filter((a): a is TimelineTrackAchievement => Boolean(a));

      const matchesExpId = projRecord.experienceId === exp.id;
      const matchesOrg =
        Boolean(projRecord.organization) &&
        normalizeOrganizationKey(projRecord.organization) === orgKey;

      if (matchesExpId || matchesOrg || linkedAchievements.length > 0) {
        linkedAchievements.forEach((a) => assignedAchIds.add(a.id));
        const projName = getProjectName(proj);
        if (projName) {
          matchedProjects.push({
            id: projRecord.id,
            name: projName,
            periodLabel: safeStr(projRecord.periodLabel) || undefined,
            badge: safeStr(projRecord.badge) || undefined,
            tagline: safeStr(projRecord.tagline) || undefined,
            description: safeStr(projRecord.description) || undefined,
            achievements: linkedAchievements,
            source: proj,
          });
        }
      }
    }

    const directAchievements = trackAchievements.filter((a) => !assignedAchIds.has(a.id));
    const legacyBullets = findLegacyUnlinkedBullets(exp, expLogs);
    const span = resolveTrackSpan(exp, expLogs, nowMonthIndex);
    const periodLabel = formatExperiencePeriod(exp, { language });

    return {
      id: `track-${exp.id}`,
      experienceId: exp.id,
      sourceExperience: exp,
      organizationKey: orgKey,
      organization: orgName,
      role: safeStr(exp.role) || (isEn ? "Role" : "Rol"),
      periodLabel,
      axisStartLabel:
        span.startMonthIndex !== undefined
          ? formatNumericMonthIndex(span.startMonthIndex)
          : undefined,
      axisEndLabel:
        span.endMonthIndex !== undefined
          ? span.isCurrent
            ? isEn
              ? "Present"
              : "Actualidad"
            : formatNumericMonthIndex(span.endMonthIndex)
          : undefined,
      startMonthIndex: span.startMonthIndex,
      endMonthIndex: span.endMonthIndex,
      modality: safeStr(exp.location) || undefined,
      isCurrent: span.isCurrent,
      summary: safeStr(exp.summary) || undefined,
      technologies: Array.isArray(exp.technologies) ? exp.technologies.filter(Boolean) : [],
      projects: matchedProjects,
      directAchievements,
      achievements: trackAchievements,
      legacyBullets,
    };
  });

  // Sort tracks chronologically before grouping overlapping tracks across distinct organizations
  const sortedTracks = [...tracks].sort((a, b) => {
    const aStart = a.startMonthIndex ?? -Infinity;
    const bStart = b.startMonthIndex ?? -Infinity;
    if (aStart !== bStart) return aStart - bStart;
    const aEnd = a.endMonthIndex ?? -Infinity;
    const bEnd = b.endMonthIndex ?? -Infinity;
    return aEnd - bEnd;
  });

  // Group tracks into connected overlapping clusters
  const clusters: TimelineTrack[][] = [];
  for (const track of sortedTracks) {
    const lastCluster = clusters[clusters.length - 1];
    const trackStart = track.startMonthIndex;
    const trackEnd = track.endMonthIndex;
    if (
      lastCluster &&
      trackStart !== undefined &&
      trackEnd !== undefined &&
      lastCluster.some(
        (existing) =>
          existing.startMonthIndex !== undefined &&
          existing.endMonthIndex !== undefined &&
          existing.organizationKey !== track.organizationKey &&
          Math.min(existing.endMonthIndex, trackEnd) -
            Math.max(existing.startMonthIndex, trackStart) +
            1 >=
            2
      )
    ) {
      lastCluster.push(track);
    } else {
      clusters.push([track]);
    }
  }

  const segments: TimelineSegment[] = clusters.map((clusterTracks, idx) => {
    const uniqueOrgKeys = Array.from(new Set(clusterTracks.map((t) => t.organizationKey)));
    const uniqueOrgs = Array.from(new Set(clusterTracks.map((t) => t.organization)));
    const parallel = uniqueOrgKeys.length >= 2 && clusterTracks.length >= 2;

    const starts = clusterTracks
      .map((t) => t.startMonthIndex)
      .filter((v): v is number => typeof v === "number");
    const ends = clusterTracks
      .map((t) => t.endMonthIndex)
      .filter((v): v is number => typeof v === "number");
    const segStart = starts.length > 0 ? Math.min(...starts) : undefined;
    const segEnd = ends.length > 0 ? Math.max(...ends) : undefined;
    const anyCurrent = clusterTracks.some((t) => t.isCurrent);

    const overlaps: TimelineOverlapLink[] = [];
    let overlapStart: number | undefined;
    let overlapEnd: number | undefined;
    let overlapOngoing = false;

    if (parallel) {
      for (let i = 0; i < clusterTracks.length; i++) {
        for (let j = i + 1; j < clusterTracks.length; j++) {
          const a = clusterTracks[i];
          const b = clusterTracks[j];
          if (
            a.organizationKey === b.organizationKey ||
            a.startMonthIndex === undefined ||
            a.endMonthIndex === undefined ||
            b.startMonthIndex === undefined ||
            b.endMonthIndex === undefined
          ) {
            continue;
          }
          const s = Math.max(a.startMonthIndex, b.startMonthIndex);
          const e = Math.min(a.endMonthIndex, b.endMonthIndex);
          if (e - s + 1 >= 2) {
            const bothCurrent = a.isCurrent && b.isCurrent;
            overlaps.push({
              id: `ov-${a.experienceId}-${b.experienceId}`,
              organizations: [a.organization, b.organization],
              periodLabel: formatOverlapPeriodLabel(s, e, bothCurrent, language),
            });
            overlapStart = overlapStart === undefined ? s : Math.min(overlapStart, s);
            overlapEnd = overlapEnd === undefined ? e : Math.max(overlapEnd, e);
            overlapOngoing = overlapOngoing || bothCurrent;
          }
        }
      }
    }

    const startYear = segStart !== undefined ? Math.floor(segStart / 12) : undefined;
    const endYear = segEnd !== undefined ? Math.floor(segEnd / 12) : undefined;
    const yearLabel =
      startYear !== undefined && endYear !== undefined
        ? startYear === endYear
          ? String(startYear)
          : `${startYear}–${anyCurrent ? (isEn ? "Now" : "Hoy") : endYear}`
        : isEn
          ? "Undated"
          : "Sin fecha";

    const periodLabel =
      segStart !== undefined && segEnd !== undefined
        ? formatOverlapPeriodLabel(segStart, segEnd, anyCurrent, language)
        : clusterTracks[0]?.periodLabel || "";

    const axisLabel =
      segStart !== undefined && segEnd !== undefined
        ? `${formatMonthIndex(segStart, language)} – ${
            anyCurrent ? (isEn ? "Present" : "Actualidad") : formatMonthIndex(segEnd, language)
          }`
        : periodLabel;

    const overlapPeriodLabel =
      overlapStart !== undefined && overlapEnd !== undefined
        ? formatOverlapPeriodLabel(overlapStart, overlapEnd, overlapOngoing, language)
        : undefined;

    const overlapNumericPeriodLabel =
      overlapStart !== undefined && overlapEnd !== undefined
        ? `${formatNumericMonthIndex(overlapStart)} – ${
            overlapOngoing
              ? isEn
                ? "Present"
                : "Actualidad"
              : formatNumericMonthIndex(overlapEnd)
          }`
        : undefined;

    return {
      id: `seg-${idx}-${clusterTracks.map((t) => t.experienceId).join("_")}`,
      parallel,
      organizationKeys: uniqueOrgKeys,
      organizations: uniqueOrgs,
      tracks: clusterTracks,
      yearLabel,
      axisLabel,
      periodLabel,
      overlapPeriodLabel,
      overlapNumericPeriodLabel,
      overlaps,
      startMonthIndex: segStart,
      endMonthIndex: segEnd,
    };
  });

  segments.sort((a, b) => {
    const aKey = a.endMonthIndex ?? a.startMonthIndex ?? -Infinity;
    const bKey = b.endMonthIndex ?? b.startMonthIndex ?? -Infinity;
    return sortOrder === "desc" ? bKey - aKey : aKey - bKey;
  });

  const orgCounts = new Map<string, { name: string; count: number }>();
  for (const track of tracks) {
    const existing = orgCounts.get(track.organizationKey);
    if (existing) {
      existing.count += 1;
    } else {
      orgCounts.set(track.organizationKey, { name: track.organization, count: 1 });
    }
  }

  const organizations: TimelineOrganizationSummary[] = Array.from(orgCounts.entries()).map(
    ([key, info]) => ({
      key,
      name: info.name,
      trackCount: info.count,
    })
  );

  return {
    segments,
    organizations,
    stats: {
      totalSegments: segments.length,
      parallelSegments: segments.filter((s) => s.parallel).length,
      parallelTracks: segments
        .filter((s) => s.parallel)
        .reduce((sum, s) => sum + s.tracks.length, 0),
      totalAchievements: tracks.reduce((sum, t) => sum + t.achievements.length, 0),
    },
  };
}
