import { deleteField, serverTimestamp } from "firebase/firestore";
import { resolveAvatarUrl } from "../storage/keys";
import {
  AiUsageRecord,
  AuditDimension,
  AuditDismissal,
  AuditSeverity,
  CareerGoal,
  CareerGoalCategory,
  CareerGoalStatus,
  EmploymentSocialLinks,
  ExperienceRevision,
  ExperienceRevisionSnapshot,
  ExtractedCvData,
  JobOffer,
  JobOfferStatus,
  LogEntry,
  LogRevision,
  LogRevisionSnapshot,
  OfferParallelConflictResolution,
  OfferParallelHandlingConfig,
  OfferTailoredSelection,
  ParallelHandlingStrategy,
  Product,
  QaEntry,
  CreateQaEntryInput,
  UpdateQaEntryInput,
  RevisionSource,
  TechnicalCertification,
  UserProfile,
  VisitorMessage,
  WorkExperience,
} from "../../types";
import {
  buildExperienceRevisionSnapshot,
  buildLogRevisionSnapshot,
} from "../revisions/snapshot";
import { normalizeExperiencePeriod } from "../experienceDateUtils";
import { normalizeQuestion } from "../../services/qaBankMatcher";

export const RESERVED_USERNAMES = new Set([
  "admin", "root", "api", "docs", "features", "offers", "public", "quarters",
  "login", "register", "auth", "settings", "terms", "privacy", "help",
  "explore", "user", "users", "u", "p", "deck", "demo", "null", "undefined",
  "goalrecall", "support", "billing", "dashboard", "app",
]);

const SOCIAL_LINK_KEYS: (keyof EmploymentSocialLinks)[] = [
  "linkedin",
  "github",
  "portfolio",
  "behance",
  "dribbble",
  "leetcode",
  "wellfound",
  "stackoverflow",
  "techBlog",
  "twitter",
];

const VALID_GOAL_CATEGORIES = new Set<CareerGoalCategory>([
  "certification",
  "study",
  "academic",
  "target_company",
  "role_elevation",
  "open_source",
]);

const VALID_GOAL_STATUSES = new Set<CareerGoalStatus>([
  "backlog",
  "in_progress",
  "achieved",
]);

const VALID_OFFER_MODALITIES = new Set(["100% Remoto", "Híbrido", "Presencial"]);
const VALID_CONTRACT_TYPES = new Set([
  "B2B / Contractor",
  "Dependencia Directa",
  "Freelance",
  "Indefinido",
]);
const VALID_OFFER_STATUSES = new Set<JobOfferStatus>([
  "saved",
  "applied",
  "interviewing",
  "advanced",
  "offered",
  "rejected",
  "accepted",
  "archived",
]);
const VALID_OFFER_SOURCE_TYPES = new Set(["pasted_text", "url", "mixed", "manual"]);

const VALID_INBOX_SOURCES = new Set([
  "visitor_message",
  "git_pr",
  "gitlab_mr",
  "jira_issue",
]);

export function clampString(value: unknown, maxLen: number, fallback = ""): string {
  const str = typeof value === "string" ? value : value == null ? fallback : String(value);
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

export function nonEmptyString(value: unknown, maxLen: number, fallback: string): string {
  const trimmed = clampString(value, maxLen).trim();
  return trimmed.length > 0 ? trimmed : fallback.slice(0, maxLen);
}

export function sanitizeDocId(rawId: unknown, prefix = "doc"): string {
  const cleaned = (typeof rawId === "string" ? rawId : "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 128);
  if (cleaned.length >= 1) return cleaned;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`.slice(0, 128);
}

export function sanitizeUsernameHandle(raw: unknown): string {
  return (typeof raw === "string" ? raw : "")
    .toLowerCase()
    .trim()
    .replace(/^u\//, "")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 30);
}

export function generateDefaultUsernameHandle(name: string, email?: string): string {
  let candidate = "";
  if (email && email.includes("@")) {
    candidate = sanitizeUsernameHandle(email.split("@")[0]);
  }
  if (!candidate || candidate.length < 3 || RESERVED_USERNAMES.has(candidate)) {
    candidate = sanitizeUsernameHandle(name);
  }
  if (!candidate || candidate.length < 3 || RESERVED_USERNAMES.has(candidate)) {
    candidate = `user_${Math.random().toString(36).slice(2, 7)}`;
  }
  return candidate.slice(0, 30);
}

export function isValidUsernameHandle(handle: string): boolean {
  return (
    handle.length >= 3 &&
    handle.length <= 30 &&
    /^[a-z0-9_-]+$/.test(handle) &&
    !RESERVED_USERNAMES.has(handle)
  );
}

export function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === "object" && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

export function sanitizeBoundedStringList(values: unknown, maxItems: number, maxItemLen = 200): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .filter((v) => v !== null && v !== undefined && String(v).trim().length > 0)
    .slice(0, maxItems)
    .map((v) => clampString(String(v).trim(), maxItemLen));
}

export function sanitizeSocialLinks(links?: EmploymentSocialLinks): EmploymentSocialLinks {
  const clean: EmploymentSocialLinks = {};
  if (!links) return clean;
  for (const key of SOCIAL_LINK_KEYS) {
    const val = links[key];
    if (typeof val === "string") {
      clean[key] = clampString(val.trim(), 500);
    }
  }
  return clean;
}

export function sanitizeUserSkills(
  skills: unknown
): { name: string; category: string }[] {
  if (!Array.isArray(skills)) return [];
  return skills
    .filter((item) => item && typeof item === "object")
    .slice(0, 40)
    .map((item) => {
      const rec = item as { name?: unknown; category?: unknown };
      return {
        name: nonEmptyString(rec.name, 100, "Skill"),
        category: nonEmptyString(rec.category, 80, "Languages"),
      };
    });
}

export function timestampToMillis(value: unknown, fallback = Date.now()): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : fallback;
  }
  if (value && typeof value === "object") {
    const maybeTs = value as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof maybeTs.toMillis === "function") return maybeTs.toMillis();
    if (typeof maybeTs.seconds === "number") return maybeTs.seconds * 1000;
    if (typeof maybeTs._seconds === "number") return maybeTs._seconds * 1000;
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

export function timestampToIso(value: unknown, fallback = new Date().toISOString()): string {
  if (typeof value === "string" && value.trim().length > 0) return value;
  const ms = timestampToMillis(value, NaN);
  if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  return fallback;
}

// ---------------------------------------------------------------------------
// 1. UserProfile (/users/{uid})
// ---------------------------------------------------------------------------
function buildUserProfileBase(profile: Partial<UserProfile>, uid: string) {
  const email = nonEmptyString(profile.email, 254, "usuario@goalrecall.app");
  const name = nonEmptyString(profile.name, 150, "Profesional Técnico");
  const candidateHandle = sanitizeUsernameHandle(profile.username);

  const payload: Record<string, unknown> = {
    name,
    email,
    avatar: clampString(profile.avatar, 150000),
    title: clampString(profile.title, 200),
    bio: clampString(profile.bio, 4000),
    location: clampString(profile.location, 200),
    skills: sanitizeUserSkills(profile.skills),
  };

  if (isValidUsernameHandle(candidateHandle)) {
    payload.username = candidateHandle;
  }
  if (typeof profile.github === "string") {
    payload.github = clampString(profile.github, 500);
  }
  if (typeof profile.linkedin === "string") {
    payload.linkedin = clampString(profile.linkedin, 500);
  }
  if (profile.socialLinks && typeof profile.socialLinks === "object") {
    payload.socialLinks = sanitizeSocialLinks(profile.socialLinks);
  }
  if (typeof profile.availabilityStatus === "string") {
    payload.availabilityStatus = clampString(profile.availabilityStatus, 160);
  }

  return { payload, uid };
}

function resolveSanitizedAuthProvider(
  rawProvider: unknown
): "google" | "password" | "github" | "linkedin" {
  if (
    rawProvider === "google" ||
    rawProvider === "password" ||
    rawProvider === "github" ||
    rawProvider === "linkedin"
  ) {
    return rawProvider;
  }
  return "google";
}

export function buildUserProfileCreatePayload(profile: Partial<UserProfile>, uid: string) {
  const { payload } = buildUserProfileBase(profile, uid);
  return {
    id: uid,
    ...payload,
    authProvider: resolveSanitizedAuthProvider(profile.authProvider),
    plan: "free" as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildUserProfileUpdatePayload(profile: Partial<UserProfile>, uid: string) {
  const { payload } = buildUserProfileBase(profile, uid);
  return {
    ...payload,
    updatedAt: serverTimestamp(),
  };
}

export function docToUserProfile(raw: Record<string, unknown>, uid: string): UserProfile {
  return {
    id: uid,
    username: typeof raw.username === "string" ? raw.username : undefined,
    name: nonEmptyString(raw.name, 150, "Profesional Técnico"),
    email: clampString(raw.email, 254),
    avatar: resolveAvatarUrl(clampString(raw.avatar, 150000)),
    title: clampString(raw.title, 200),
    bio: clampString(raw.bio, 4000),
    location: clampString(raw.location, 200),
    github: typeof raw.github === "string" ? raw.github : undefined,
    linkedin: typeof raw.linkedin === "string" ? raw.linkedin : undefined,
    socialLinks:
      raw.socialLinks && typeof raw.socialLinks === "object"
        ? (raw.socialLinks as EmploymentSocialLinks)
        : undefined,
    availabilityStatus:
      typeof raw.availabilityStatus === "string" ? raw.availabilityStatus : undefined,
    skills: Array.isArray(raw.skills)
      ? (raw.skills as { name: string; category: string }[])
      : [],
    authProvider: resolveSanitizedAuthProvider(raw.authProvider),
    plan:
      raw.plan === "pro" || raw.plan === "power" ? raw.plan : "free",
    planOverride: typeof raw.planOverride === "string" ? raw.planOverride : null,
    stripeCustomerId: typeof raw.stripeCustomerId === "string" ? raw.stripeCustomerId : null,
    stripeSubscriptionId:
      typeof raw.stripeSubscriptionId === "string" ? raw.stripeSubscriptionId : null,
    stripePriceId: typeof raw.stripePriceId === "string" ? raw.stripePriceId : null,
    subscriptionStatus:
      typeof raw.subscriptionStatus === "string"
        ? (raw.subscriptionStatus as UserProfile["subscriptionStatus"])
        : null,
    cancelAtPeriodEnd: Boolean(raw.cancelAtPeriodEnd),
    currentPeriodEnd:
      raw.currentPeriodEnd != null ? timestampToMillis(raw.currentPeriodEnd) : null,
    paymentFailedAt:
      raw.paymentFailedAt != null ? timestampToMillis(raw.paymentFailedAt) : null,
    createdAt: timestampToMillis(raw.createdAt),
  };
}

// ---------------------------------------------------------------------------
// 2. StoredCv (/users/{uid}/cv/current)
// ---------------------------------------------------------------------------
function buildStoredCvFields(cv: ExtractedCvData) {
  const contact = {
    name: clampString(cv.contact?.name, 160),
    headline: clampString(cv.contact?.headline, 240),
    email: clampString(cv.contact?.email, 254),
    phone: clampString(cv.contact?.phone, 60),
    location: clampString(cv.contact?.location, 200),
    linkedin: clampString(cv.contact?.linkedin, 500),
    github: clampString(cv.contact?.github, 500),
    portfolio: clampString(cv.contact?.portfolio, 500),
  };

  const skills = {
    technical: sanitizeBoundedStringList(cv.skills?.technical, 80, 120),
    frameworks: sanitizeBoundedStringList(cv.skills?.frameworks, 80, 120),
    toolsCloud: sanitizeBoundedStringList(cv.skills?.toolsCloud, 80, 120),
    softSkills: sanitizeBoundedStringList(cv.skills?.softSkills, 80, 120),
  };

  const experiences = (Array.isArray(cv.experiences) ? cv.experiences : [])
    .slice(0, 50)
    .map((exp, idx) =>
      stripUndefinedDeep({
        id: sanitizeDocId(exp.id, `cvexp_${idx}`),
        company: nonEmptyString(exp.company, 200, "Empresa"),
        role: nonEmptyString(exp.role, 200, "Rol"),
        location: typeof exp.location === "string" ? clampString(exp.location, 200) : "",
        startDate: typeof exp.startDate === "string" ? clampString(exp.startDate, 40) : "",
        endDate: typeof exp.endDate === "string" ? clampString(exp.endDate, 40) : "",
        isCurrent: Boolean(exp.isCurrent),
        description: typeof exp.description === "string" ? clampString(exp.description, 4000) : "",
        bullets: sanitizeBoundedStringList(exp.bullets, 60, 2000),
        technologies: sanitizeBoundedStringList(exp.technologies, 50, 200),
        category: nonEmptyString(exp.category, 120, "Feature ✨"),
      })
    );

  const education = (Array.isArray(cv.education) ? cv.education : [])
    .slice(0, 30)
    .map((edu, idx) =>
      stripUndefinedDeep({
        id: sanitizeDocId(edu.id, `cvedu_${idx}`),
        degree: clampString(edu.degree, 240),
        institution: clampString(edu.institution, 240),
        year: typeof edu.year === "string" ? clampString(edu.year, 40) : "",
        status: typeof edu.status === "string" ? clampString(edu.status, 80) : "",
      })
    );

  const certifications = (Array.isArray(cv.certifications) ? cv.certifications : [])
    .slice(0, 50)
    .map((cert, idx) =>
      stripUndefinedDeep({
        id: sanitizeDocId(cert.id, `cvcert_${idx}`),
        name: clampString(cert.name, 240),
        issuer: clampString(cert.issuer, 200),
        year: typeof cert.year === "string" ? clampString(cert.year, 40) : "",
        credentialId:
          typeof cert.credentialId === "string" ? clampString(cert.credentialId, 160) : "",
      })
    );

  const projects = (Array.isArray(cv.projects) ? cv.projects : [])
    .slice(0, 40)
    .map((proj, idx) =>
      stripUndefinedDeep({
        id: sanitizeDocId(proj.id, `cvproj_${idx}`),
        name: clampString(proj.name, 200),
        role: typeof proj.role === "string" ? clampString(proj.role, 160) : "",
        description: clampString(proj.description, 3000),
        technologies: sanitizeBoundedStringList(proj.technologies, 40, 120),
        url: typeof proj.url === "string" ? clampString(proj.url, 500) : "",
      })
    );

  const languages = (Array.isArray(cv.languages) ? cv.languages : [])
    .slice(0, 20)
    .map((lang, idx) =>
      stripUndefinedDeep({
        id: sanitizeDocId(lang.id, `cvlang_${idx}`),
        language: clampString(lang.language, 100),
        level: clampString(lang.level, 100),
      })
    );

  const out: Record<string, unknown> = {
    contact,
    summary: clampString(cv.summary, 8000),
    skills,
    experiences,
    education,
    certifications,
    projects,
    languages,
  };

  if (typeof cv.rawTextPreview === "string") {
    out.rawTextPreview = clampString(cv.rawTextPreview, 1500);
  }

  return out;
}

export function buildStoredCvCreatePayload(cv: ExtractedCvData, uid: string, cvDocId = "current") {
  return {
    id: cvDocId,
    userId: uid,
    ...buildStoredCvFields(cv),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildStoredCvUpdatePayload(cv: ExtractedCvData) {
  return {
    ...buildStoredCvFields(cv),
    updatedAt: serverTimestamp(),
  };
}

export function docToStoredCv(raw: Record<string, unknown>): ExtractedCvData {
  const contactRaw = (raw.contact || {}) as Record<string, unknown>;
  const skillsRaw = (raw.skills || {}) as Record<string, unknown>;
  return {
    contact: {
      name: clampString(contactRaw.name, 160),
      headline: clampString(contactRaw.headline, 240),
      email: clampString(contactRaw.email, 254),
      phone: clampString(contactRaw.phone, 60),
      location: clampString(contactRaw.location, 200),
      linkedin: clampString(contactRaw.linkedin, 500),
      github: clampString(contactRaw.github, 500),
      portfolio: clampString(contactRaw.portfolio, 500),
    },
    summary: clampString(raw.summary, 8000),
    skills: {
      technical: sanitizeBoundedStringList(skillsRaw.technical, 80, 120),
      frameworks: sanitizeBoundedStringList(skillsRaw.frameworks, 80, 120),
      toolsCloud: sanitizeBoundedStringList(skillsRaw.toolsCloud, 80, 120),
      softSkills: sanitizeBoundedStringList(skillsRaw.softSkills, 80, 120),
    },
    experiences: Array.isArray(raw.experiences) ? (raw.experiences as ExtractedCvData["experiences"]) : [],
    education: Array.isArray(raw.education) ? (raw.education as ExtractedCvData["education"]) : [],
    certifications: Array.isArray(raw.certifications)
      ? (raw.certifications as ExtractedCvData["certifications"])
      : [],
    projects: Array.isArray(raw.projects) ? (raw.projects as ExtractedCvData["projects"]) : [],
    languages: Array.isArray(raw.languages) ? (raw.languages as ExtractedCvData["languages"]) : [],
    rawTextPreview: typeof raw.rawTextPreview === "string" ? raw.rawTextPreview : undefined,
  };
}

// ---------------------------------------------------------------------------
// 3. LogEntry (/users/{uid}/logs/{logId})
// ---------------------------------------------------------------------------
function buildLogFields(entry: Partial<LogEntry>) {
  const title = nonEmptyString(entry.title, 2000, "Logro registrado");
  const impact = nonEmptyString(entry.impact, 3000, title);
  const dateStr = nonEmptyString(
    entry.date,
    32,
    new Date().toISOString().substring(0, 10)
  );
  const ensuredDate = dateStr.length >= 4 ? dateStr : new Date().toISOString().substring(0, 10);

  const normalizedExpId =
    typeof entry.experienceId === "string" && entry.experienceId.trim().length > 0
      ? clampString(entry.experienceId.trim(), 128)
      : "exp-personal";

  const out: Record<string, unknown> = {
    experienceId: normalizedExpId,
    date: ensuredDate,
    client: nonEmptyString(entry.client, 200, "General"),
    project: nonEmptyString(entry.project, 200, "General"),
    category: nonEmptyString(entry.category, 120, "Feature ✨"),
    title,
    impact,
    tags: sanitizeBoundedStringList(entry.tags, 25, 200),
    isPublic: Boolean(entry.isPublic),
  };

  if (typeof entry.includeInCv === "boolean") {
    out.includeInCv = entry.includeInCv;
  }
  if (typeof entry.sortOrder === "number" && Number.isFinite(entry.sortOrder)) {
    out.sortOrder = Math.max(0, Math.min(100000, Math.trunc(entry.sortOrder)));
  }
  if (typeof entry.updatesCount === "number" && Number.isFinite(entry.updatesCount)) {
    out.updatesCount = Math.max(0, Math.min(1000000, Math.trunc(entry.updatesCount)));
  }
  if (typeof entry.originalBullet === "string") {
    out.originalBullet = clampString(entry.originalBullet, 2000);
  }
  if (typeof entry.logro === "string") {
    out.logro = clampString(entry.logro, 2000);
  }
  if (typeof entry.whatWasSought === "string") {
    out.whatWasSought = clampString(entry.whatWasSought, 4000);
  }
  if (typeof entry.whyImportant === "string") {
    out.whyImportant = clampString(entry.whyImportant, 4000);
  }
  if (typeof entry.howApplied === "string") {
    out.howApplied = clampString(entry.howApplied, 4000);
  }
  if (typeof entry.description === "string") {
    out.description = clampString(entry.description, 10000);
  }

  return out;
}

export function buildLogEntryCreatePayload(
  entry: Partial<LogEntry>,
  uid: string,
  logId: string
) {
  return {
    id: logId,
    userId: uid,
    ...buildLogFields(entry),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildLogEntryUpdatePayload(
  entry: Partial<LogEntry>,
  options: { touchUpdatedAt?: boolean } = {}
) {
  const { touchUpdatedAt = true } = options;
  const payload: Record<string, unknown> = {
    ...buildLogFields(entry),
  };
  if (touchUpdatedAt) {
    payload.updatedAt = serverTimestamp();
  }
  return payload;
}

export function buildLogSortOrderUpdatePayload(sortOrder: number) {
  const clamped = Number.isFinite(sortOrder)
    ? Math.max(0, Math.min(100000, Math.trunc(sortOrder)))
    : 0;
  return {
    sortOrder: clamped,
  };
}

export function buildLogDateUpdatePayload(targetDate: string) {
  const cleanDate = nonEmptyString(
    targetDate,
    32,
    new Date().toISOString().substring(0, 10)
  );
  return {
    date: cleanDate.length >= 4 ? cleanDate : new Date().toISOString().substring(0, 10),
    updatedAt: serverTimestamp(),
  };
}

const MAX_DELETED_AT_MS = 4102444800000;

export function sanitizeDeletedAtTimestamp(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return Math.min(MAX_DELETED_AT_MS, Math.max(1, Math.trunc(value)));
}

export function buildLogMetadataUpdatePayload(updates: {
  isPublic?: boolean;
  includeInCv?: boolean;
  experienceId?: string | null;
  allowLegacyUnlink?: boolean;
  client?: string;
  sortOrder?: number;
  updatesCount?: number;
  deletedAt?: number | null;
}) {
  const out: Record<string, unknown> = {};
  if (typeof updates.isPublic === "boolean") {
    out.isPublic = updates.isPublic;
  }
  if (typeof updates.includeInCv === "boolean") {
    out.includeInCv = updates.includeInCv;
  }
  if (updates.experienceId === null || updates.experienceId === "") {
    if (updates.allowLegacyUnlink) {
      out.experienceId = deleteField();
    }
  } else if (typeof updates.experienceId === "string" && updates.experienceId.trim()) {
    out.experienceId = clampString(updates.experienceId.trim(), 128);
  }
  if (typeof updates.client === "string") {
    out.client = nonEmptyString(updates.client, 200, "General");
  }
  if (typeof updates.sortOrder === "number" && Number.isFinite(updates.sortOrder)) {
    out.sortOrder = Math.max(0, Math.min(100000, Math.trunc(updates.sortOrder)));
  }
  if (typeof updates.updatesCount === "number" && Number.isFinite(updates.updatesCount)) {
    out.updatesCount = Math.max(0, Math.min(1000000, Math.trunc(updates.updatesCount)));
  }
  if (updates.deletedAt === null) {
    out.deletedAt = deleteField();
  } else {
    const cleanDeletedAt = sanitizeDeletedAtTimestamp(updates.deletedAt);
    if (cleanDeletedAt !== undefined) {
      out.deletedAt = cleanDeletedAt;
    }
  }
  return out;
}

export function docToLogEntry(raw: Record<string, unknown>, id: string): LogEntry {
  const createdAt = timestampToMillis(raw.createdAt, 0);
  const deletedAt = sanitizeDeletedAtTimestamp(raw.deletedAt);
  const rawExpId = typeof raw.experienceId === "string" ? raw.experienceId.trim() : "";
  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    experienceId: rawExpId || "exp-personal",
    originalBullet: typeof raw.originalBullet === "string" ? raw.originalBullet : undefined,
    date: nonEmptyString(raw.date, 32, new Date().toISOString().substring(0, 10)),
    client: nonEmptyString(raw.client, 200, "General"),
    project: nonEmptyString(raw.project, 200, "General"),
    category: nonEmptyString(raw.category, 120, "Feature ✨"),
    title: nonEmptyString(raw.title, 2000, "Logro"),
    logro: typeof raw.logro === "string" ? raw.logro : undefined,
    includeInCv: typeof raw.includeInCv === "boolean" ? raw.includeInCv : undefined,
    whatWasSought: typeof raw.whatWasSought === "string" ? raw.whatWasSought : undefined,
    whyImportant: typeof raw.whyImportant === "string" ? raw.whyImportant : undefined,
    howApplied: typeof raw.howApplied === "string" ? raw.howApplied : undefined,
    impact: nonEmptyString(raw.impact, 3000, nonEmptyString(raw.title, 2000, "Impacto")),
    description: typeof raw.description === "string" ? raw.description : undefined,
    tags: sanitizeBoundedStringList(raw.tags, 25, 200),
    isPublic: Boolean(raw.isPublic),
    sortOrder:
      typeof raw.sortOrder === "number" && Number.isFinite(raw.sortOrder)
        ? Math.max(0, Math.min(100000, Math.trunc(raw.sortOrder)))
        : undefined,
    updatesCount:
      typeof raw.updatesCount === "number" && Number.isFinite(raw.updatesCount)
        ? Math.max(0, Math.min(1000000, Math.trunc(raw.updatesCount)))
        : undefined,
    ...(deletedAt !== undefined ? { deletedAt } : {}),
    createdAt,
    updatedAt: timestampToMillis(raw.updatedAt, createdAt),
  };
}

// ---------------------------------------------------------------------------
// 4. WorkExperience (/users/{uid}/experiences/{expId})
// ---------------------------------------------------------------------------
function buildWorkExperienceFields(exp: Partial<WorkExperience>) {
  const normalizedPeriod = normalizeExperiencePeriod({
    startDate: exp.startDate,
    endDate: exp.endDate,
    isCurrent: exp.isCurrent,
  });

  const out: Record<string, unknown> = {
    company: nonEmptyString(exp.company, 200, "Empresa"),
    role: nonEmptyString(exp.role, 200, "Rol Profesional"),
    startDate: clampString(normalizedPeriod.startDate, 40),
  };

  if (typeof exp.endDate === "string" || normalizedPeriod.endDate.length > 0 || normalizedPeriod.isCurrent) {
    out.endDate = clampString(normalizedPeriod.endDate, 40);
  }
  if (typeof exp.isCurrent === "boolean" || normalizedPeriod.isCurrent) {
    out.isCurrent = normalizedPeriod.isCurrent;
  }
  if (typeof exp.location === "string") {
    out.location = clampString(exp.location, 200);
  }
  if (typeof exp.summary === "string") {
    out.summary = clampString(exp.summary, 5000);
  }
  if (Array.isArray(exp.bullets)) {
    out.bullets = sanitizeBoundedStringList(exp.bullets, 60, 2000);
  }
  if (Array.isArray(exp.technologies)) {
    out.technologies = sanitizeBoundedStringList(exp.technologies, 50, 200);
  }
  if (typeof exp.isPersonalProjects === "boolean") {
    out.isPersonalProjects = exp.isPersonalProjects;
  }
  if (typeof exp.updatesCount === "number" && Number.isFinite(exp.updatesCount)) {
    out.updatesCount = Math.max(0, Math.min(1000000, Math.trunc(exp.updatesCount)));
  }

  return out;
}

export function buildWorkExperienceCreatePayload(
  exp: Partial<WorkExperience>,
  uid: string,
  expId: string
) {
  return {
    id: expId,
    userId: uid,
    ...buildWorkExperienceFields(exp),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildWorkExperienceUpdatePayload(exp: Partial<WorkExperience>) {
  return {
    ...buildWorkExperienceFields(exp),
    updatedAt: serverTimestamp(),
  };
}

export function buildWorkExperienceMetadataUpdatePayload(updates: {
  updatesCount?: number;
  deletedAt?: number | null;
}) {
  const out: Record<string, unknown> = {};
  if (typeof updates.updatesCount === "number" && Number.isFinite(updates.updatesCount)) {
    out.updatesCount = Math.max(0, Math.min(1000000, Math.trunc(updates.updatesCount)));
  }
  if (updates.deletedAt === null) {
    out.deletedAt = deleteField();
  } else {
    const cleanDeletedAt = sanitizeDeletedAtTimestamp(updates.deletedAt);
    if (cleanDeletedAt !== undefined) {
      out.deletedAt = cleanDeletedAt;
    }
  }
  return out;
}

export function docToWorkExperience(raw: Record<string, unknown>, id: string): WorkExperience {
  const createdAt = timestampToMillis(raw.createdAt, 0);
  const deletedAt = sanitizeDeletedAtTimestamp(raw.deletedAt);
  const hasEndDate = typeof raw.endDate === "string";
  const hasIsCurrent = typeof raw.isCurrent === "boolean";
  const normalizedPeriod = normalizeExperiencePeriod({
    startDate: clampString(raw.startDate, 40),
    endDate: hasEndDate ? (raw.endDate as string) : undefined,
    isCurrent: hasIsCurrent ? (raw.isCurrent as boolean) : undefined,
  });

  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    company: nonEmptyString(raw.company, 200, "Empresa"),
    role: nonEmptyString(raw.role, 200, "Rol"),
    startDate: clampString(normalizedPeriod.startDate, 40),
    endDate:
      hasEndDate || normalizedPeriod.endDate.length > 0
        ? clampString(normalizedPeriod.endDate, 40)
        : undefined,
    isCurrent:
      hasIsCurrent || normalizedPeriod.isCurrent
        ? normalizedPeriod.isCurrent
        : undefined,
    location: typeof raw.location === "string" ? raw.location : undefined,
    summary: typeof raw.summary === "string" ? raw.summary : undefined,
    bullets: Array.isArray(raw.bullets)
      ? sanitizeBoundedStringList(raw.bullets, 60, 2000)
      : undefined,
    technologies: Array.isArray(raw.technologies)
      ? sanitizeBoundedStringList(raw.technologies, 50, 200)
      : undefined,
    isPersonalProjects:
      typeof raw.isPersonalProjects === "boolean" ? raw.isPersonalProjects : undefined,
    updatesCount:
      typeof raw.updatesCount === "number" && Number.isFinite(raw.updatesCount)
        ? Math.max(0, Math.min(1000000, Math.trunc(raw.updatesCount)))
        : undefined,
    ...(deletedAt !== undefined ? { deletedAt } : {}),
    createdAt,
    updatedAt: timestampToMillis(raw.updatedAt, createdAt),
  };
}

// ---------------------------------------------------------------------------
// 5. Product (/users/{uid}/products/{productId})
// ---------------------------------------------------------------------------
function buildProductFields(product: Partial<Product>) {
  const title = nonEmptyString(product.title, 160, "Proyecto");
  const tagline = nonEmptyString(product.tagline, 300, title);

  const out: Record<string, unknown> = {
    title,
    tagline,
    description: clampString(product.description, 5000),
    imageUrl: clampString(product.imageUrl, 300000),
    techStack: sanitizeBoundedStringList(product.techStack, 30, 200),
    isPublic: product.isPublic ?? true,
  };

  if (typeof product.liveUrl === "string") {
    out.liveUrl = clampString(product.liveUrl, 1000);
  }
  if (typeof product.repoUrl === "string") {
    out.repoUrl = clampString(product.repoUrl, 1000);
  }
  if (typeof product.badge === "string") {
    out.badge = clampString(product.badge, 80);
  }
  if (Array.isArray(product.relatedAchievementIds)) {
    out.relatedAchievementIds = sanitizeBoundedStringList(
      product.relatedAchievementIds,
      50,
      128
    );
  }

  return out;
}

export function buildProductCreatePayload(
  product: Partial<Product>,
  uid: string,
  productId: string
) {
  return {
    id: productId,
    userId: uid,
    ...buildProductFields(product),
    createdAtIso: nonEmptyString(product.createdAt, 64, new Date().toISOString()),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildProductUpdatePayload(product: Partial<Product>) {
  // Note: firestore.rules does NOT allow createdAtIso inside update affectedKeys()
  return {
    ...buildProductFields(product),
    updatedAt: serverTimestamp(),
  };
}

export function docToProduct(raw: Record<string, unknown>, id: string): Product {
  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : "",
    title: nonEmptyString(raw.title, 160, "Proyecto"),
    tagline: nonEmptyString(raw.tagline, 300, "Proyecto técnico"),
    description: clampString(raw.description, 5000),
    imageUrl: clampString(raw.imageUrl, 300000),
    liveUrl: typeof raw.liveUrl === "string" ? raw.liveUrl : undefined,
    repoUrl: typeof raw.repoUrl === "string" ? raw.repoUrl : undefined,
    techStack: sanitizeBoundedStringList(raw.techStack, 30, 200),
    isPublic: raw.isPublic !== false,
    createdAt:
      typeof raw.createdAtIso === "string" && raw.createdAtIso.length > 0
        ? raw.createdAtIso
        : timestampToIso(raw.createdAt),
    updatedAt: raw.updatedAt ? timestampToIso(raw.updatedAt) : undefined,
    badge: typeof raw.badge === "string" ? raw.badge : undefined,
    relatedAchievementIds: Array.isArray(raw.relatedAchievementIds)
      ? sanitizeBoundedStringList(raw.relatedAchievementIds, 50, 128)
      : undefined,
  };
}

// ---------------------------------------------------------------------------
// 6. TechnicalCertification (/users/{uid}/certifications/{certId})
// ---------------------------------------------------------------------------
function buildCertificationFields(cert: Partial<TechnicalCertification>) {
  const issueDateRaw = nonEmptyString(
    cert.issueDate,
    32,
    new Date().toISOString().substring(0, 7)
  );
  const issueDate =
    issueDateRaw.length >= 4 ? issueDateRaw : new Date().toISOString().substring(0, 7);

  const out: Record<string, unknown> = {
    name: nonEmptyString(cert.name, 240, "Certificación"),
    issuer: nonEmptyString(cert.issuer, 200, "Institución"),
    issueDate,
    skills: sanitizeBoundedStringList(cert.skills, 30, 200),
    isPublic: cert.isPublic ?? true,
  };

  if (typeof cert.expirationDate === "string") {
    out.expirationDate = clampString(cert.expirationDate, 32);
  }
  if (typeof cert.credentialId === "string") {
    out.credentialId = clampString(cert.credentialId, 160);
  }
  if (typeof cert.credentialUrl === "string") {
    out.credentialUrl = clampString(cert.credentialUrl, 1000);
  }
  if (typeof cert.badgeImage === "string") {
    out.badgeImage = clampString(cert.badgeImage, 200000);
  }
  if (typeof cert.summary === "string") {
    out.summary = clampString(cert.summary, 3000);
  }

  return out;
}

export function buildCertificationCreatePayload(
  cert: Partial<TechnicalCertification>,
  uid: string,
  certId: string
) {
  return {
    id: certId,
    userId: uid,
    ...buildCertificationFields(cert),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildCertificationUpdatePayload(cert: Partial<TechnicalCertification>) {
  return {
    ...buildCertificationFields(cert),
    updatedAt: serverTimestamp(),
  };
}

export function docToCertification(
  raw: Record<string, unknown>,
  id: string
): TechnicalCertification {
  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    name: nonEmptyString(raw.name, 240, "Certificación"),
    issuer: nonEmptyString(raw.issuer, 200, "Institución"),
    issueDate: nonEmptyString(raw.issueDate, 32, new Date().toISOString().substring(0, 7)),
    expirationDate:
      typeof raw.expirationDate === "string" && raw.expirationDate.length > 0
        ? raw.expirationDate
        : undefined,
    credentialId:
      typeof raw.credentialId === "string" && raw.credentialId.length > 0
        ? raw.credentialId
        : undefined,
    credentialUrl:
      typeof raw.credentialUrl === "string" && raw.credentialUrl.length > 0
        ? raw.credentialUrl
        : undefined,
    skills: sanitizeBoundedStringList(raw.skills, 30, 200),
    badgeImage:
      typeof raw.badgeImage === "string" && raw.badgeImage.length > 0
        ? raw.badgeImage
        : undefined,
    summary:
      typeof raw.summary === "string" && raw.summary.length > 0 ? raw.summary : undefined,
    isPublic: raw.isPublic !== false,
    createdAt: timestampToMillis(raw.createdAt, 0),
    updatedAt: timestampToMillis(raw.updatedAt, timestampToMillis(raw.createdAt, 0)),
  };
}

// ---------------------------------------------------------------------------
// 7. CareerGoal (/users/{uid}/careerGoals/{goalId})
// ---------------------------------------------------------------------------
function buildCareerGoalFields(goal: Partial<CareerGoal>, forUpdate: boolean) {
  const category = VALID_GOAL_CATEGORIES.has(goal.category as CareerGoalCategory)
    ? (goal.category as CareerGoalCategory)
    : "study";
  const status = VALID_GOAL_STATUSES.has(goal.status as CareerGoalStatus)
    ? (goal.status as CareerGoalStatus)
    : "backlog";

  const actionItems = (Array.isArray(goal.actionItems) ? goal.actionItems : [])
    .filter((item) => item && typeof item === "object")
    .slice(0, 40)
    .map((item, idx) => ({
      id: sanitizeDocId(item.id, `step_${idx}`),
      text: clampString(item.text, 400),
      done: Boolean(item.done),
    }));

  const out: Record<string, unknown> = {
    title: nonEmptyString(goal.title, 240, "Meta de carrera"),
    category,
    status,
    actionItems,
  };

  if (typeof goal.targetDate === "string") {
    out.targetDate = clampString(goal.targetDate, 40);
  }
  if (typeof goal.whyImportant === "string") {
    out.whyImportant = clampString(goal.whyImportant, 3000);
  }
  if (typeof goal.notes === "string") {
    out.notes = clampString(goal.notes, 5000);
  }
  if (typeof goal.linkedCertificationId === "string" && goal.linkedCertificationId.trim().length > 0) {
    out.linkedCertificationId = clampString(goal.linkedCertificationId, 128);
  } else if (forUpdate && "linkedCertificationId" in goal) {
    out.linkedCertificationId = deleteField();
  }

  if (status === "achieved") {
    out.achievedDate = clampString(
      goal.achievedDate || new Date().toISOString().substring(0, 10),
      40
    );
  } else if (typeof goal.achievedDate === "string" && goal.achievedDate.trim().length > 0 && status === "in_progress") {
    out.achievedDate = clampString(goal.achievedDate, 40);
  } else if (forUpdate) {
    out.achievedDate = deleteField();
  }

  return out;
}

export function buildCareerGoalCreatePayload(
  goal: Partial<CareerGoal>,
  uid: string,
  goalId: string
) {
  return {
    id: goalId,
    userId: uid,
    ...buildCareerGoalFields(goal, false),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildCareerGoalUpdatePayload(goal: Partial<CareerGoal>) {
  return {
    ...buildCareerGoalFields(goal, true),
    updatedAt: serverTimestamp(),
  };
}

export function docToCareerGoal(raw: Record<string, unknown>, id: string): CareerGoal {
  const category = VALID_GOAL_CATEGORIES.has(raw.category as CareerGoalCategory)
    ? (raw.category as CareerGoalCategory)
    : "study";
  const status = VALID_GOAL_STATUSES.has(raw.status as CareerGoalStatus)
    ? (raw.status as CareerGoalStatus)
    : "backlog";

  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    title: nonEmptyString(raw.title, 240, "Meta de carrera"),
    category,
    targetDate:
      typeof raw.targetDate === "string" && raw.targetDate.length > 0 ? raw.targetDate : undefined,
    status,
    whyImportant:
      typeof raw.whyImportant === "string" && raw.whyImportant.length > 0
        ? raw.whyImportant
        : undefined,
    actionItems: Array.isArray(raw.actionItems)
      ? (raw.actionItems as CareerGoal["actionItems"])
      : [],
    notes: typeof raw.notes === "string" && raw.notes.length > 0 ? raw.notes : undefined,
    achievedDate:
      typeof raw.achievedDate === "string" && raw.achievedDate.length > 0
        ? raw.achievedDate
        : undefined,
    linkedCertificationId:
      typeof raw.linkedCertificationId === "string" && raw.linkedCertificationId.length > 0
        ? raw.linkedCertificationId
        : undefined,
    createdAt: timestampToMillis(raw.createdAt, 0),
    updatedAt: timestampToMillis(raw.updatedAt, timestampToMillis(raw.createdAt, 0)),
  };
}

// ---------------------------------------------------------------------------
// 8. JobOffer (/users/{uid}/offers/{offerId})
// ---------------------------------------------------------------------------
function optionalTrimmedString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = clampString(value, maxLen).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function hasMinimumOfferContentPayload(offer: Partial<JobOffer>): boolean {
  return Boolean(
    optionalTrimmedString(offer.description, 25000) ||
      optionalTrimmedString(offer.rawInput, 25000) ||
      optionalTrimmedString(offer.url, 1000) ||
      optionalTrimmedString(offer.role, 200) ||
      optionalTrimmedString(offer.company, 200)
  );
}

const VALID_PARALLEL_STRATEGIES = new Set<ParallelHandlingStrategy>([
  "prioritize_one",
  "explicit_parallel",
  "manual",
]);

function sanitizeParallelHandlingConfig(
  raw: unknown
): OfferParallelHandlingConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const rec = raw as Record<string, unknown>;
  const out: OfferParallelHandlingConfig = {};

  if (VALID_PARALLEL_STRATEGIES.has(rec.strategy as ParallelHandlingStrategy)) {
    out.strategy = rec.strategy as ParallelHandlingStrategy;
  }

  if (Array.isArray(rec.parallelExperienceIds)) {
    out.parallelExperienceIds = sanitizeBoundedStringList(rec.parallelExperienceIds, 60, 128);
  }
  if (Array.isArray(rec.parallelOrganizationKeys)) {
    out.parallelOrganizationKeys = sanitizeBoundedStringList(
      rec.parallelOrganizationKeys,
      60,
      200
    );
  }

  if (rec.resolutionsByConflict && typeof rec.resolutionsByConflict === "object") {
    const cleanResolutions: Record<string, OfferParallelConflictResolution> = {};
    const entries = Object.entries(rec.resolutionsByConflict as Record<string, unknown>).slice(
      0,
      30
    );
    for (const [k, val] of entries) {
      if (!val || typeof val !== "object") continue;
      const item = val as Record<string, unknown>;
      const mode: ParallelHandlingStrategy = VALID_PARALLEL_STRATEGIES.has(
        item.mode as ParallelHandlingStrategy
      )
        ? (item.mode as ParallelHandlingStrategy)
        : "manual";
      const conflictId = nonEmptyString(item.conflictId ?? k, 180, k.slice(0, 180) || "conflict");
      const resolution: OfferParallelConflictResolution = {
        conflictId,
        periodLabel: clampString(item.periodLabel, 120),
        mode,
        parallelOrganizationKeys: sanitizeBoundedStringList(
          item.parallelOrganizationKeys,
          20,
          200
        ),
        resolvedAt: timestampToMillis(item.resolvedAt, Date.now()),
      };
      const primaryKey = optionalTrimmedString(item.primaryOrganizationKey, 200);
      if (primaryKey) {
        resolution.primaryOrganizationKey = primaryKey;
      }
      if (Array.isArray(item.excludedOrganizationKeys)) {
        resolution.excludedOrganizationKeys = sanitizeBoundedStringList(
          item.excludedOrganizationKeys,
          20,
          200
        );
      }
      cleanResolutions[conflictId] = resolution;
    }
    if (Object.keys(cleanResolutions).length > 0) {
      out.resolutionsByConflict = cleanResolutions;
    }
  }

  if (
    !out.strategy &&
    !out.resolutionsByConflict &&
    (!out.parallelExperienceIds || out.parallelExperienceIds.length === 0) &&
    (!out.parallelOrganizationKeys || out.parallelOrganizationKeys.length === 0)
  ) {
    return undefined;
  }

  return stripUndefinedDeep(out);
}

export function sanitizeOfferTailoredSelection(
  raw: Partial<OfferTailoredSelection>,
  options?: { includeLegacyAliases?: boolean }
): OfferTailoredSelection {
  const includeLegacyAliases = options?.includeLegacyAliases ?? true;
  const selectedExpIds = sanitizeBoundedStringList(raw.selectedExperienceIds, 60, 128);
  const rawLogs = sanitizeBoundedStringList(raw.selectedLogIds, 250, 128);
  const rawAchievements = sanitizeBoundedStringList(raw.selectedAchievementIds, 250, 128);
  const syncedLogIds = rawLogs.length > 0 ? rawLogs : rawAchievements;

  const out: OfferTailoredSelection = {
    selectedExperienceIds: selectedExpIds,
    selectedLogIds: syncedLogIds,
    highlightedSkillNames: sanitizeBoundedStringList(raw.highlightedSkillNames, 40, 120),
    updatedAt: timestampToMillis(raw.updatedAt, Date.now()),
  };

  if (includeLegacyAliases) {
    out.selectedAchievementIds =
      rawAchievements.length > 0 ? rawAchievements : [...syncedLogIds];
  }

  const headline = optionalTrimmedString(raw.headline, 300);
  if (headline) out.headline = headline;

  const targetSummary = optionalTrimmedString(raw.targetSummary, 4000);
  if (targetSummary) out.targetSummary = targetSummary;

  if (Array.isArray(raw.experienceOrder)) {
    out.experienceOrder = sanitizeBoundedStringList(raw.experienceOrder, 60, 128);
  }
  if (Array.isArray(raw.selectedCertificationIds)) {
    out.selectedCertificationIds = sanitizeBoundedStringList(
      raw.selectedCertificationIds,
      60,
      128
    );
  }
  if (raw.logOrderByExperience && typeof raw.logOrderByExperience === "object") {
    const cleanOrder: Record<string, string[]> = {};
    for (const [expId, ids] of Object.entries(raw.logOrderByExperience).slice(0, 60)) {
      if (Array.isArray(ids)) {
        cleanOrder[clampString(expId, 128)] = sanitizeBoundedStringList(ids, 100, 128);
      }
    }
    if (Object.keys(cleanOrder).length > 0) {
      out.logOrderByExperience = cleanOrder;
    }
  }

  const parallelConfig = sanitizeParallelHandlingConfig(raw.parallelHandlingMode);
  if (parallelConfig) {
    out.parallelHandlingMode = parallelConfig;
  }

  return stripUndefinedDeep(out);
}

export type JobOfferPatch = Partial<
  Omit<JobOffer, "id" | "userId" | "createdAt" | "updatedAt">
> & {
  /**
   * Actualización puntual vía dot-notation (`tailoredSelection.targetSummary`)
   * para evitar reenviar los arrays completos cuando `tailoredSelection` ya existe.
   */
  tailoredSelectionTargetSummary?: string | null;
};

const VALID_OFFER_SENIORITIES = new Set([
  "junior",
  "mid",
  "senior",
  "lead",
  "staff",
  "unknown",
]);

function sanitizeOfferAiUsage(rawUsage: JobOffer["aiUsage"]) {
  if (!rawUsage || typeof rawUsage !== "object") return undefined;
  const validOp =
    rawUsage.lastOperation === "parse_and_match" ||
    rawUsage.lastOperation === "parse" ||
    rawUsage.lastOperation === "match"
      ? rawUsage.lastOperation
      : "match";
  const nonNeg = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
  return {
    lastOperation: validOp,
    model: optionalTrimmedString(rawUsage.model, 120) || "gemini-3.5-flash-lite",
    cached: Boolean(rawUsage.cached),
    lastPromptTokens: nonNeg(rawUsage.lastPromptTokens),
    lastOutputTokens: nonNeg(rawUsage.lastOutputTokens),
    lastTotalTokens: nonNeg(rawUsage.lastTotalTokens),
    cumulativeTokens: nonNeg(rawUsage.cumulativeTokens),
    updatedAt: optionalTrimmedString(rawUsage.updatedAt, 64) || new Date().toISOString(),
  };
}

function sanitizeOfferStringArray(
  arr: unknown,
  maxItems: number,
  maxLen: number
): string[] | undefined {
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  const cleaned = arr
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : undefined;
}

const OFFER_OPTIONAL_STRING_LIMITS: ReadonlyArray<[keyof JobOffer, number]> = [
  ["company", 200],
  ["role", 200],
  ["summary", 2000],
  ["url", 1000],
  ["location", 200],
  ["extraConditions", 3000],
  ["publishedAt", 40],
  ["salaryRaw", 200],
  ["tailoredSummary", 4000],
  ["appliedDate", 40],
  ["notes", 6000],
];

function sanitizeOfferOptionalField(
  key: keyof JobOffer,
  offer: Partial<JobOffer>,
  isPatchOrUpdate: boolean
): unknown {
  for (const [strKey, maxLen] of OFFER_OPTIONAL_STRING_LIMITS) {
    if (key === strKey) {
      const val = optionalTrimmedString(offer[strKey], maxLen);
      return val ?? (isPatchOrUpdate ? deleteField() : undefined);
    }
  }

  switch (key) {
    case "sourceType":
      return VALID_OFFER_SOURCE_TYPES.has(String(offer.sourceType))
        ? offer.sourceType
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "rawInput": {
      const description = clampString(offer.description, 25000).trim();
      const rawInput = optionalTrimmedString(offer.rawInput, 25000);
      if (rawInput && rawInput !== description) return rawInput;
      return isPatchOrUpdate ? deleteField() : undefined;
    }
    case "modality":
      return VALID_OFFER_MODALITIES.has(String(offer.modality))
        ? offer.modality
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "contractType":
      return VALID_CONTRACT_TYPES.has(String(offer.contractType))
        ? offer.contractType
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "seniority":
      return typeof offer.seniority === "string" &&
        VALID_OFFER_SENIORITIES.has(offer.seniority)
        ? offer.seniority
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "salaryExpectation":
      return offer.salaryExpectation && typeof offer.salaryExpectation === "object"
        ? stripUndefinedDeep(offer.salaryExpectation)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "stack":
      return offer.stack && typeof offer.stack === "object"
        ? stripUndefinedDeep({
            core: Array.isArray(offer.stack.core) ? offer.stack.core.slice(0, 20) : [],
            niceToHave: Array.isArray(offer.stack.niceToHave)
              ? offer.stack.niceToHave.slice(0, 15)
              : [],
            aiTools: Array.isArray(offer.stack.aiTools) ? offer.stack.aiTools.slice(0, 12) : [],
          })
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "benefits":
      return sanitizeOfferStringArray(offer.benefits, 12, 160) ?? (isPatchOrUpdate ? deleteField() : undefined);
    case "highlights":
      return sanitizeOfferStringArray(offer.highlights, 10, 200) ?? (isPatchOrUpdate ? deleteField() : undefined);
    case "redFlags":
      return sanitizeOfferStringArray(offer.redFlags, 8, 200) ?? (isPatchOrUpdate ? deleteField() : undefined);
    case "requirements":
      return Array.isArray(offer.requirements)
        ? stripUndefinedDeep(offer.requirements.slice(0, 60))
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "honestAlignment":
      return offer.honestAlignment && typeof offer.honestAlignment === "object"
        ? stripUndefinedDeep(offer.honestAlignment)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "tailoredSelection":
      return offer.tailoredSelection && typeof offer.tailoredSelection === "object"
        ? sanitizeOfferTailoredSelection(offer.tailoredSelection, {
            includeLegacyAliases: false,
          })
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "aiUsage":
      return sanitizeOfferAiUsage(offer.aiUsage) ?? (isPatchOrUpdate ? deleteField() : undefined);
    case "atsAnalysis":
      return offer.atsAnalysis && typeof offer.atsAnalysis === "object"
        ? stripUndefinedDeep(offer.atsAnalysis)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "tailoredCv":
      return offer.tailoredCv && typeof offer.tailoredCv === "object"
        ? stripUndefinedDeep(offer.tailoredCv)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "interviewPrep":
      return offer.interviewPrep && typeof offer.interviewPrep === "object"
        ? stripUndefinedDeep(offer.interviewPrep)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    case "cvValidation":
      return offer.cvValidation && typeof offer.cvValidation === "object"
        ? stripUndefinedDeep(offer.cvValidation)
        : isPatchOrUpdate
          ? deleteField()
          : undefined;
    default:
      return undefined;
  }
}

const ALL_OFFER_OPTIONAL_KEYS: ReadonlyArray<keyof JobOffer> = [
  "sourceType",
  "rawInput",
  "company",
  "role",
  "summary",
  "url",
  "location",
  "modality",
  "contractType",
  "salaryExpectation",
  "extraConditions",
  "publishedAt",
  "seniority",
  "salaryRaw",
  "stack",
  "benefits",
  "highlights",
  "redFlags",
  "requirements",
  "honestAlignment",
  "tailoredSummary",
  "tailoredSelection",
  "aiUsage",
  "atsAnalysis",
  "tailoredCv",
  "interviewPrep",
  "cvValidation",
  "appliedDate",
  "notes",
];

function buildJobOfferFields(offer: Partial<JobOffer>, isUpdate: boolean) {
  const status: JobOfferStatus = VALID_OFFER_STATUSES.has(offer.status as JobOfferStatus)
    ? (offer.status as JobOfferStatus)
    : "saved";

  const out: Record<string, unknown> = {
    schemaVersion:
      typeof offer.schemaVersion === "number" && Number.isFinite(offer.schemaVersion)
        ? Math.max(1, Math.min(10, Math.trunc(offer.schemaVersion)))
        : 2,
    description: clampString(offer.description, 25000),
    status,
  };

  for (const key of ALL_OFFER_OPTIONAL_KEYS) {
    const val = sanitizeOfferOptionalField(key, offer, isUpdate);
    if (val !== undefined) {
      out[key] = val;
    }
  }

  return out;
}

export function buildJobOfferCreatePayload(
  offer: Partial<JobOffer>,
  uid: string,
  offerId: string
) {
  if (!hasMinimumOfferContentPayload(offer)) {
    throw new Error("No se puede guardar una oferta completamente vacía.");
  }
  return {
    id: offerId,
    userId: uid,
    ...buildJobOfferFields(offer, false),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildJobOfferUpdatePayload(offer: Partial<JobOffer>) {
  if (!hasMinimumOfferContentPayload(offer)) {
    throw new Error("No se puede dejar una oferta completamente vacía.");
  }
  return {
    ...buildJobOfferFields(offer, true),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Construye un payload de actualización parcial real para Firestore `updateDoc`,
 * incluyendo únicamente las claves presentes en `patch` más `updatedAt`.
 */
export function buildJobOfferPatchPayload(patch: JobOfferPatch) {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if ("schemaVersion" in patch) {
    payload.schemaVersion =
      typeof patch.schemaVersion === "number" && Number.isFinite(patch.schemaVersion)
        ? Math.max(1, Math.min(10, Math.trunc(patch.schemaVersion)))
        : 2;
  }

  if ("description" in patch) {
    payload.description = clampString(patch.description, 25000);
  }

  if ("status" in patch) {
    payload.status = VALID_OFFER_STATUSES.has(patch.status as JobOfferStatus)
      ? (patch.status as JobOfferStatus)
      : "saved";
  }

  for (const key of ALL_OFFER_OPTIONAL_KEYS) {
    if (key in patch) {
      payload[key] = sanitizeOfferOptionalField(key, patch, true);
    }
  }

  if (
    "tailoredSelectionTargetSummary" in patch &&
    !("tailoredSelection" in patch)
  ) {
    const targetSummary = optionalTrimmedString(
      patch.tailoredSelectionTargetSummary ?? undefined,
      4000
    );
    payload["tailoredSelection.targetSummary"] = targetSummary || deleteField();
    payload["tailoredSelection.updatedAt"] = Date.now();
  }

  return payload;
}

export function docToJobOffer(raw: Record<string, unknown>, id: string): JobOffer {
  const modality = VALID_OFFER_MODALITIES.has(String(raw.modality))
    ? (raw.modality as JobOffer["modality"])
    : undefined;
  const contractType = VALID_CONTRACT_TYPES.has(String(raw.contractType))
    ? (raw.contractType as JobOffer["contractType"])
    : undefined;
  const rawStatus = VALID_OFFER_STATUSES.has(raw.status as JobOfferStatus)
    ? (raw.status as JobOfferStatus)
    : "saved";
  const status: JobOfferStatus =
    rawStatus === "offered" || rawStatus === "accepted" ? "advanced" : rawStatus;
  const sourceType = VALID_OFFER_SOURCE_TYPES.has(String(raw.sourceType))
    ? (raw.sourceType as JobOffer["sourceType"])
    : undefined;

  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    schemaVersion: typeof raw.schemaVersion === "number" ? raw.schemaVersion : 1,
    sourceType,
    rawInput: optionalTrimmedString(raw.rawInput, 25000),
    company: optionalTrimmedString(raw.company, 200),
    role: optionalTrimmedString(raw.role, 200),
    description: clampString(raw.description, 25000),
    summary: optionalTrimmedString(raw.summary, 2000),
    url: optionalTrimmedString(raw.url, 1000),
    location: optionalTrimmedString(raw.location, 200),
    modality,
    contractType,
    salaryExpectation:
      raw.salaryExpectation && typeof raw.salaryExpectation === "object"
        ? (raw.salaryExpectation as JobOffer["salaryExpectation"])
        : undefined,
    extraConditions: optionalTrimmedString(raw.extraConditions, 3000),
    publishedAt: optionalTrimmedString(raw.publishedAt, 40),
    seniority:
      typeof raw.seniority === "string" &&
      ["junior", "mid", "senior", "lead", "staff", "unknown"].includes(raw.seniority)
        ? (raw.seniority as JobOffer["seniority"])
        : undefined,
    salaryRaw: optionalTrimmedString(raw.salaryRaw, 200),
    stack:
      raw.stack && typeof raw.stack === "object"
        ? (raw.stack as JobOffer["stack"])
        : undefined,
    benefits: Array.isArray(raw.benefits)
      ? (raw.benefits.filter((x): x is string => typeof x === "string"))
      : undefined,
    highlights: Array.isArray(raw.highlights)
      ? (raw.highlights.filter((x): x is string => typeof x === "string"))
      : undefined,
    redFlags: Array.isArray(raw.redFlags)
      ? (raw.redFlags.filter((x): x is string => typeof x === "string"))
      : undefined,
    status,
    requirements: Array.isArray(raw.requirements)
      ? (raw.requirements as JobOffer["requirements"])
      : undefined,
    honestAlignment:
      raw.honestAlignment && typeof raw.honestAlignment === "object"
        ? (raw.honestAlignment as JobOffer["honestAlignment"])
        : undefined,
    tailoredSummary: optionalTrimmedString(raw.tailoredSummary, 4000),
    tailoredSelection:
      raw.tailoredSelection && typeof raw.tailoredSelection === "object"
        ? sanitizeOfferTailoredSelection(raw.tailoredSelection as Partial<OfferTailoredSelection>)
        : undefined,
    aiUsage:
      raw.aiUsage && typeof raw.aiUsage === "object"
        ? (raw.aiUsage as JobOffer["aiUsage"])
        : undefined,
    atsAnalysis:
      raw.atsAnalysis && typeof raw.atsAnalysis === "object"
        ? (raw.atsAnalysis as JobOffer["atsAnalysis"])
        : undefined,
    tailoredCv:
      raw.tailoredCv && typeof raw.tailoredCv === "object"
        ? (raw.tailoredCv as JobOffer["tailoredCv"])
        : undefined,
    interviewPrep:
      raw.interviewPrep && typeof raw.interviewPrep === "object"
        ? (raw.interviewPrep as JobOffer["interviewPrep"])
        : undefined,
    cvValidation:
      raw.cvValidation && typeof raw.cvValidation === "object"
        ? (raw.cvValidation as JobOffer["cvValidation"])
        : undefined,
    appliedDate: optionalTrimmedString(raw.appliedDate, 40),
    notes: optionalTrimmedString(raw.notes, 6000),
    createdAt: timestampToMillis(raw.createdAt, 0),
    updatedAt: timestampToMillis(raw.updatedAt, timestampToMillis(raw.createdAt, 0)),
  };
}

// ---------------------------------------------------------------------------
// 9. InboxMessage (/users/{uid}/inbox/{messageId})
// ---------------------------------------------------------------------------
export function buildInboxMessageCreatePayload(
  msg: Partial<VisitorMessage>,
  uid: string,
  messageId: string
) {
  const dateStr = nonEmptyString(
    msg.date,
    40,
    new Date().toISOString().replace("T", " ").substring(0, 16)
  );
  const ensuredDate =
    dateStr.length >= 4
      ? dateStr
      : new Date().toISOString().replace("T", " ").substring(0, 16);

  const out: Record<string, unknown> = {
    id: messageId,
    userId: uid,
    name: nonEmptyString(msg.name, 160, "Contacto"),
    email: clampString(msg.email, 254),
    message: nonEmptyString(msg.message, 8000, "Sin contenido"),
    date: ensuredDate,
    read: Boolean(msg.read),
    replied: Boolean(msg.replied),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof msg.organization === "string" && msg.organization.trim().length > 0) {
    out.organization = clampString(msg.organization.trim(), 200);
  }
  if (msg.sourceType && VALID_INBOX_SOURCES.has(msg.sourceType)) {
    out.sourceType = msg.sourceType;
  }
  if (typeof msg.sourceRef === "string" && msg.sourceRef.trim().length > 0) {
    out.sourceRef = clampString(msg.sourceRef.trim(), 300);
  }
  if (typeof msg.sourceUrl === "string" && msg.sourceUrl.trim().length > 0) {
    out.sourceUrl = clampString(msg.sourceUrl.trim(), 1000);
  }
  if (typeof msg.repositoryOrProject === "string" && msg.repositoryOrProject.trim().length > 0) {
    out.repositoryOrProject = clampString(msg.repositoryOrProject.trim(), 200);
  }
  if (msg.achievementDraft && typeof msg.achievementDraft === "object") {
    out.achievementDraft = stripUndefinedDeep(msg.achievementDraft);
  }
  if (typeof msg.convertedLogId === "string" && msg.convertedLogId.trim().length > 0) {
    out.convertedLogId = clampString(msg.convertedLogId.trim(), 128);
  }

  return out;
}

export function buildInboxMessageUpdatePayload(updates: {
  read?: boolean;
  replied?: boolean;
  convertedLogId?: string;
}) {
  const out: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.read === "boolean") out.read = updates.read;
  if (typeof updates.replied === "boolean") out.replied = updates.replied;
  if (typeof updates.convertedLogId === "string") {
    out.convertedLogId = clampString(updates.convertedLogId, 128);
  }
  return out;
}

export function docToInboxMessage(raw: Record<string, unknown>, id: string): VisitorMessage {
  return {
    id,
    name: nonEmptyString(raw.name, 160, "Contacto"),
    email: clampString(raw.email, 254),
    organization:
      typeof raw.organization === "string" && raw.organization.length > 0
        ? raw.organization
        : undefined,
    message: nonEmptyString(raw.message, 8000, "Sin contenido"),
    date: nonEmptyString(
      raw.date,
      40,
      new Date().toISOString().replace("T", " ").substring(0, 16)
    ),
    read: Boolean(raw.read),
    replied: Boolean(raw.replied),
    sourceType: VALID_INBOX_SOURCES.has(String(raw.sourceType))
      ? (raw.sourceType as VisitorMessage["sourceType"])
      : undefined,
    sourceRef: typeof raw.sourceRef === "string" ? raw.sourceRef : undefined,
    sourceUrl: typeof raw.sourceUrl === "string" ? raw.sourceUrl : undefined,
    repositoryOrProject:
      typeof raw.repositoryOrProject === "string" ? raw.repositoryOrProject : undefined,
    achievementDraft:
      raw.achievementDraft && typeof raw.achievementDraft === "object"
        ? (raw.achievementDraft as VisitorMessage["achievementDraft"])
        : undefined,
    convertedLogId: typeof raw.convertedLogId === "string" ? raw.convertedLogId : undefined,
  };
}

// ---------------------------------------------------------------------------
// 10. AiQuota (/users/{uid}/quotas/ai)
// ---------------------------------------------------------------------------
export function buildAiQuotaCreatePayload(record: AiUsageRecord, uid: string, quotaId = "ai") {
  const monthKey = /^\d{4}-\d{2}$/.test(record.monthKey)
    ? record.monthKey
    : new Date().toISOString().substring(0, 7);
  return {
    id: quotaId,
    userId: uid,
    monthKey,
    count: Math.min(10000, Math.max(0, Math.trunc(Number(record.count) || 0))),
    lastUsed: Math.max(0, Math.trunc(Number(record.lastUsed) || 0)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildAiQuotaUpdatePayload(record: AiUsageRecord) {
  const monthKey = /^\d{4}-\d{2}$/.test(record.monthKey)
    ? record.monthKey
    : new Date().toISOString().substring(0, 7);
  return {
    monthKey,
    count: Math.min(10000, Math.max(0, Math.trunc(Number(record.count) || 0))),
    lastUsed: Math.max(0, Math.trunc(Number(record.lastUsed) || 0)),
    updatedAt: serverTimestamp(),
  };
}

export function docToAiQuota(raw: Record<string, unknown>, defaultMonthKey: string): AiUsageRecord {
  const monthKey =
    typeof raw.monthKey === "string" && /^\d{4}-\d{2}$/.test(raw.monthKey)
      ? raw.monthKey
      : defaultMonthKey;
  return {
    monthKey,
    count: Math.min(10000, Math.max(0, Math.trunc(Number(raw.count) || 0))),
    lastUsed: Math.max(0, Math.trunc(Number(raw.lastUsed) || 0)),
  };
}

// ---------------------------------------------------------------------------
// 11. PublicShowcase (/publicShowcases/{username}) — Strictly PII-Free
// ---------------------------------------------------------------------------
export function buildPublicUserProfile(profile: UserProfile, username: string) {
  const socialLinks = sanitizeSocialLinks(profile.socialLinks);
  const out: Record<string, unknown> = {
    id: sanitizeDocId(profile.id, "usr"),
    username,
    name: nonEmptyString(profile.name, 150, "Profesional Técnico"),
    avatar: clampString(profile.avatar, 150000),
    title: clampString(profile.title, 200),
    bio: clampString(profile.bio, 4000),
    location: clampString(profile.location, 200),
    skills: sanitizeUserSkills(profile.skills),
  };

  const github = socialLinks.github || profile.github;
  if (typeof github === "string") {
    out.github = clampString(github, 500);
  }
  const linkedin = socialLinks.linkedin || profile.linkedin;
  if (typeof linkedin === "string") {
    out.linkedin = clampString(linkedin, 500);
  }
  if (Object.keys(socialLinks).length > 0) {
    out.socialLinks = socialLinks;
  }
  if (typeof profile.availabilityStatus === "string") {
    out.availabilityStatus = clampString(profile.availabilityStatus, 160);
  }

  return out;
}

function sanitizePublicLogs(logs: LogEntry[]) {
  return logs
    .filter((l) => l.isPublic === true)
    .slice(0, 150)
    .map((l) =>
      stripUndefinedDeep({
        id: sanitizeDocId(l.id, "log"),
        date: nonEmptyString(l.date, 32, new Date().toISOString().substring(0, 10)),
        client: nonEmptyString(l.client, 200, "General"),
        project: nonEmptyString(l.project, 200, "General"),
        category: nonEmptyString(l.category, 120, "Feature ✨"),
        title: nonEmptyString(l.title, 2000, "Logro"),
        impact: nonEmptyString(l.impact, 3000, nonEmptyString(l.title, 2000, "Impacto")),
        whatWasSought: typeof l.whatWasSought === "string" ? clampString(l.whatWasSought, 4000) : undefined,
        whyImportant: typeof l.whyImportant === "string" ? clampString(l.whyImportant, 4000) : undefined,
        howApplied: typeof l.howApplied === "string" ? clampString(l.howApplied, 4000) : undefined,
        description: typeof l.description === "string" ? clampString(l.description, 6000) : undefined,
        tags: sanitizeBoundedStringList(l.tags, 25, 200),
        isPublic: true,
        createdAt: Number.isFinite(l.createdAt) ? l.createdAt : 0,
        updatedAt: Number.isFinite(l.updatedAt)
          ? l.updatedAt
          : Number.isFinite(l.createdAt)
          ? l.createdAt
          : 0,
      })
    );
}

function sanitizePublicProducts(products: Product[]) {
  return products
    .filter((p) => p.isPublic !== false)
    .slice(0, 50)
    .map((p) =>
      stripUndefinedDeep({
        id: sanitizeDocId(p.id, "prod"),
        userId: sanitizeDocId(p.userId, "usr"),
        title: nonEmptyString(p.title, 160, "Proyecto"),
        tagline: nonEmptyString(p.tagline, 300, nonEmptyString(p.title, 160, "Proyecto")),
        description: clampString(p.description, 5000),
        imageUrl: clampString(p.imageUrl, 300000),
        liveUrl: typeof p.liveUrl === "string" ? clampString(p.liveUrl, 1000) : undefined,
        repoUrl: typeof p.repoUrl === "string" ? clampString(p.repoUrl, 1000) : undefined,
        techStack: sanitizeBoundedStringList(p.techStack, 30, 200),
        isPublic: true,
        createdAt: nonEmptyString(p.createdAt, 64, new Date().toISOString()),
        badge: typeof p.badge === "string" ? clampString(p.badge, 80) : undefined,
        relatedAchievementIds: Array.isArray(p.relatedAchievementIds)
          ? sanitizeBoundedStringList(p.relatedAchievementIds, 50, 128)
          : undefined,
      })
    );
}

function sanitizePublicCertifications(certs: TechnicalCertification[]) {
  return certs
    .filter((c) => c.isPublic !== false)
    .slice(0, 50)
    .map((c) =>
      stripUndefinedDeep({
        id: sanitizeDocId(c.id, "cert"),
        name: nonEmptyString(c.name, 240, "Certificación"),
        issuer: nonEmptyString(c.issuer, 200, "Institución"),
        issueDate: nonEmptyString(c.issueDate, 32, new Date().toISOString().substring(0, 7)),
        expirationDate: typeof c.expirationDate === "string" ? clampString(c.expirationDate, 32) : undefined,
        credentialId: typeof c.credentialId === "string" ? clampString(c.credentialId, 160) : undefined,
        credentialUrl: typeof c.credentialUrl === "string" ? clampString(c.credentialUrl, 1000) : undefined,
        skills: sanitizeBoundedStringList(c.skills, 30, 200),
        badgeImage: typeof c.badgeImage === "string" ? clampString(c.badgeImage, 200000) : undefined,
        summary: typeof c.summary === "string" ? clampString(c.summary, 3000) : undefined,
        isPublic: true,
        createdAt: Number.isFinite(c.createdAt) ? c.createdAt : Date.now(),
        updatedAt: Number.isFinite(c.updatedAt) ? c.updatedAt : Date.now(),
      })
    );
}

export function buildPublicShowcaseCreatePayload(params: {
  username: string;
  ownerId: string;
  userProfile: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}) {
  return {
    username: params.username,
    ownerId: params.ownerId,
    userProfile: buildPublicUserProfile(params.userProfile, params.username),
    logs: sanitizePublicLogs(params.logs),
    products: sanitizePublicProducts(params.products),
    certifications: sanitizePublicCertifications(params.certifications),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildPublicShowcaseUpdatePayload(params: {
  username: string;
  userProfile: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}) {
  return {
    userProfile: buildPublicUserProfile(params.userProfile, params.username),
    logs: sanitizePublicLogs(params.logs),
    products: sanitizePublicProducts(params.products),
    certifications: sanitizePublicCertifications(params.certifications),
    updatedAt: serverTimestamp(),
  };
}

// ---------------------------------------------------------------------------
// 12. ProWaitlist (/proWaitlist/{entryId})
// ---------------------------------------------------------------------------
export function buildProWaitlistPayload(entryId: string, uid: string, email: string) {
  return {
    id: entryId,
    userId: uid,
    email: nonEmptyString(email.trim().toLowerCase(), 254, "usuario@goalrecall.app"),
    createdAt: serverTimestamp(),
  };
}

// ---------------------------------------------------------------------------
// 13. Revision Snapshots (/users/{uid}/logs|experiences/{parentId}/revisions/{revId})
// ---------------------------------------------------------------------------
const VALID_REVISION_SOURCES = new Set<RevisionSource>([
  "initial",
  "manual_form",
  "json_editor",
  "json_import",
  "restore",
]);

function normalizeRevisionSource(source: unknown): RevisionSource {
  return VALID_REVISION_SOURCES.has(source as RevisionSource)
    ? (source as RevisionSource)
    : "manual_form";
}

function clampRevisionVersion(versionNumber: unknown): number {
  const n = Math.trunc(Number(versionNumber));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(1000000, n);
}

export function sanitizeLogRevisionSnapshot(
  input: Partial<LogEntry> | Partial<LogRevisionSnapshot>
): LogRevisionSnapshot {
  const base = buildLogRevisionSnapshot(input);
  const title = nonEmptyString(base.title, 2000, "Logro registrado");
  const dateRaw = nonEmptyString(base.date, 32, new Date().toISOString().substring(0, 10));
  const ensuredDate =
    dateRaw.length >= 4 ? dateRaw : new Date().toISOString().substring(0, 10);

  return {
    date: ensuredDate,
    client: nonEmptyString(base.client, 200, "General"),
    project: nonEmptyString(base.project, 200, "General"),
    category: nonEmptyString(base.category, 120, "Feature ✨"),
    title,
    whatWasSought: clampString(base.whatWasSought, 4000),
    whyImportant: clampString(base.whyImportant, 4000),
    howApplied: clampString(base.howApplied, 4000),
    impact: nonEmptyString(base.impact, 3000, title),
    description: clampString(base.description, 10000),
    tags: sanitizeBoundedStringList(base.tags, 25, 200),
    experienceId: clampString(base.experienceId, 128),
  };
}

export function sanitizeExperienceRevisionSnapshot(
  input: Partial<WorkExperience> | Partial<ExperienceRevisionSnapshot>,
  overrideBullets?: string[]
): ExperienceRevisionSnapshot {
  const base = buildExperienceRevisionSnapshot(input, overrideBullets);
  return {
    company: nonEmptyString(base.company, 200, "Empresa"),
    role: nonEmptyString(base.role, 200, "Rol Profesional"),
    startDate: clampString(base.startDate, 40),
    endDate: base.isCurrent ? "" : clampString(base.endDate, 40),
    isCurrent: Boolean(base.isCurrent),
    location: clampString(base.location, 200),
    summary: clampString(base.summary, 5000),
    bullets: sanitizeBoundedStringList(base.bullets, 60, 2000),
    technologies: sanitizeBoundedStringList(base.technologies, 50, 200),
    isPersonalProjects: Boolean(base.isPersonalProjects),
  };
}

export function buildLogRevisionCreatePayload(params: {
  revisionId: string;
  uid: string;
  logId: string;
  versionNumber: number;
  source: RevisionSource;
  changedFields: string[];
  snapshot: Partial<LogEntry> | LogRevisionSnapshot;
}) {
  return {
    id: sanitizeDocId(params.revisionId, "rev"),
    userId: params.uid,
    parentId: sanitizeDocId(params.logId, "log"),
    entityType: "log" as const,
    versionNumber: clampRevisionVersion(params.versionNumber),
    source: normalizeRevisionSource(params.source),
    changedFields: sanitizeBoundedStringList(params.changedFields, 20, 120),
    snapshot: sanitizeLogRevisionSnapshot(params.snapshot),
    createdAt: serverTimestamp(),
  };
}

export function docToLogRevision(raw: Record<string, unknown>, id: string): LogRevision {
  const snapRaw = (raw.snapshot || {}) as Record<string, unknown>;
  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : "",
    parentId: typeof raw.parentId === "string" ? raw.parentId : "",
    entityType: "log",
    versionNumber: clampRevisionVersion(raw.versionNumber),
    source: normalizeRevisionSource(raw.source),
    changedFields: sanitizeBoundedStringList(raw.changedFields, 20, 120),
    snapshot: sanitizeLogRevisionSnapshot({
      date: typeof snapRaw.date === "string" ? snapRaw.date : undefined,
      client: typeof snapRaw.client === "string" ? snapRaw.client : undefined,
      project: typeof snapRaw.project === "string" ? snapRaw.project : undefined,
      category: typeof snapRaw.category === "string" ? snapRaw.category : undefined,
      title: typeof snapRaw.title === "string" ? snapRaw.title : undefined,
      whatWasSought:
        typeof snapRaw.whatWasSought === "string" ? snapRaw.whatWasSought : "",
      whyImportant:
        typeof snapRaw.whyImportant === "string" ? snapRaw.whyImportant : "",
      howApplied: typeof snapRaw.howApplied === "string" ? snapRaw.howApplied : "",
      impact: typeof snapRaw.impact === "string" ? snapRaw.impact : undefined,
      description: typeof snapRaw.description === "string" ? snapRaw.description : "",
      tags: Array.isArray(snapRaw.tags) ? (snapRaw.tags as string[]) : [],
      experienceId: typeof snapRaw.experienceId === "string" ? snapRaw.experienceId : "",
    }),
    createdAt: timestampToMillis(raw.createdAt, 0),
  };
}

export function buildExperienceRevisionCreatePayload(params: {
  revisionId: string;
  uid: string;
  experienceId: string;
  versionNumber: number;
  source: RevisionSource;
  changedFields: string[];
  snapshot: Partial<WorkExperience> | ExperienceRevisionSnapshot;
}) {
  return {
    id: sanitizeDocId(params.revisionId, "rev"),
    userId: params.uid,
    parentId: sanitizeDocId(params.experienceId, "exp"),
    entityType: "experience" as const,
    versionNumber: clampRevisionVersion(params.versionNumber),
    source: normalizeRevisionSource(params.source),
    changedFields: sanitizeBoundedStringList(params.changedFields, 20, 120),
    snapshot: sanitizeExperienceRevisionSnapshot(params.snapshot),
    createdAt: serverTimestamp(),
  };
}

export function docToExperienceRevision(
  raw: Record<string, unknown>,
  id: string
): ExperienceRevision {
  const snapRaw = (raw.snapshot || {}) as Record<string, unknown>;
  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : "",
    parentId: typeof raw.parentId === "string" ? raw.parentId : "",
    entityType: "experience",
    versionNumber: clampRevisionVersion(raw.versionNumber),
    source: normalizeRevisionSource(raw.source),
    changedFields: sanitizeBoundedStringList(raw.changedFields, 20, 120),
    snapshot: sanitizeExperienceRevisionSnapshot({
      company: typeof snapRaw.company === "string" ? snapRaw.company : undefined,
      role: typeof snapRaw.role === "string" ? snapRaw.role : undefined,
      startDate: typeof snapRaw.startDate === "string" ? snapRaw.startDate : "",
      endDate: typeof snapRaw.endDate === "string" ? snapRaw.endDate : "",
      isCurrent: Boolean(snapRaw.isCurrent),
      location: typeof snapRaw.location === "string" ? snapRaw.location : "",
      summary: typeof snapRaw.summary === "string" ? snapRaw.summary : "",
      bullets: Array.isArray(snapRaw.bullets) ? (snapRaw.bullets as string[]) : [],
      technologies: Array.isArray(snapRaw.technologies)
        ? (snapRaw.technologies as string[])
        : [],
      isPersonalProjects: Boolean(snapRaw.isPersonalProjects),
    }),
    createdAt: timestampToMillis(raw.createdAt, 0),
  };
}

// ---------------------------------------------------------------------------
// 11. Global Q&A Bank (/users/{uid}/qaBank/{qaId})
// ---------------------------------------------------------------------------
function sanitizeQaTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of tags) {
    if (typeof item !== "string") continue;
    const cleaned = clampString(item, 60).trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 15) break;
  }
  return out;
}

export function buildQaEntryCreatePayload(
  input: CreateQaEntryInput,
  uid: string,
  qaId: string
) {
  const question = optionalTrimmedString(input.question, 1000);
  const answer = optionalTrimmedString(input.answer, 10000);
  if (!question) {
    throw new Error("La pregunta es obligatoria.");
  }
  if (!answer) {
    throw new Error("La respuesta es obligatoria.");
  }

  const normalizedQuestion =
    optionalTrimmedString(normalizeQuestion(question), 1000) ||
    question.toLowerCase();

  const payload: Record<string, unknown> = {
    id: qaId,
    userId: uid,
    question,
    normalizedQuestion,
    answer,
    usageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const tags = sanitizeQaTags(input.tags);
  if (tags.length > 0) {
    payload.tags = tags;
  }

  const sourceOfferId = optionalTrimmedString(input.sourceOfferId, 128);
  if (sourceOfferId) {
    payload.sourceOfferId = sourceOfferId;
  }

  const sourceOfferTitle = optionalTrimmedString(input.sourceOfferTitle, 240);
  if (sourceOfferTitle) {
    payload.sourceOfferTitle = sourceOfferTitle;
  }

  return payload;
}

export function buildQaEntryUpdatePayload(patch: UpdateQaEntryInput) {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.question !== undefined) {
    const question = optionalTrimmedString(patch.question, 1000);
    if (!question) {
      throw new Error("La pregunta no puede quedar vacía.");
    }
    const normalizedQuestion =
      optionalTrimmedString(normalizeQuestion(question), 1000) ||
      question.toLowerCase();
    payload.question = question;
    payload.normalizedQuestion = normalizedQuestion;
  }

  if (patch.answer !== undefined) {
    const answer = optionalTrimmedString(patch.answer, 10000);
    if (!answer) {
      throw new Error("La respuesta no puede quedar vacía.");
    }
    payload.answer = answer;
  }

  if (patch.tags !== undefined) {
    const tags = sanitizeQaTags(patch.tags);
    payload.tags = tags.length > 0 ? tags : deleteField();
  }

  if ("sourceOfferId" in patch) {
    const sourceOfferId = optionalTrimmedString(patch.sourceOfferId, 128);
    payload.sourceOfferId = sourceOfferId || deleteField();
  }

  if ("sourceOfferTitle" in patch) {
    const sourceOfferTitle = optionalTrimmedString(patch.sourceOfferTitle, 240);
    payload.sourceOfferTitle = sourceOfferTitle || deleteField();
  }

  return payload;
}

export function buildQaUsageIncrementPayload(
  nextUsageCount: number,
  lastUsedAtIso: string
) {
  const clampedCount =
    typeof nextUsageCount === "number" && Number.isFinite(nextUsageCount)
      ? Math.max(0, Math.min(1000000, Math.trunc(nextUsageCount)))
      : 1;
  return {
    usageCount: clampedCount,
    lastUsedAt: clampString(lastUsedAtIso, 40),
  };
}

export function docToQaEntry(raw: Record<string, unknown>, id: string): QaEntry {
  const question = nonEmptyString(raw.question, 1000, "Pregunta");
  const normalizedQuestion =
    optionalTrimmedString(raw.normalizedQuestion, 1000) ||
    normalizeQuestion(question) ||
    question.toLowerCase();
  const tags = sanitizeQaTags(raw.tags);
  const sourceOfferId = optionalTrimmedString(raw.sourceOfferId, 128);
  const sourceOfferTitle = optionalTrimmedString(raw.sourceOfferTitle, 240);
  const lastUsedAt = optionalTrimmedString(raw.lastUsedAt, 40);
  const usageCount =
    typeof raw.usageCount === "number" && Number.isFinite(raw.usageCount)
      ? Math.max(0, Math.min(1000000, Math.trunc(raw.usageCount)))
      : 0;

  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    question,
    normalizedQuestion,
    answer: nonEmptyString(raw.answer, 10000, ""),
    tags: tags.length > 0 ? tags : undefined,
    sourceOfferId,
    sourceOfferTitle,
    usageCount,
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
    lastUsedAt,
  };
}

// ---------------------------------------------------------------------------
// 14. AuditDismissals (/users/{uid}/auditDismissals/{dismissalId})
// ---------------------------------------------------------------------------
const VALID_AUDIT_DIMENSIONS = new Set<AuditDimension>([
  "dates",
  "achievements",
  "concepts",
  "links",
]);

const VALID_AUDIT_SEVERITIES = new Set<AuditSeverity>([
  "critical",
  "warning",
  "suggestion",
]);

export function buildAuditDismissalCreatePayload(
  input: Omit<AuditDismissal, "id" | "userId" | "createdAt">,
  uid: string,
  dismissalId: string
) {
  const dimension: AuditDimension = VALID_AUDIT_DIMENSIONS.has(input.dimension)
    ? input.dimension
    : "concepts";
  const severity: AuditSeverity = VALID_AUDIT_SEVERITIES.has(input.severity)
    ? input.severity
    : "suggestion";

  return {
    id: dismissalId,
    userId: uid,
    findingKey: nonEmptyString(input.findingKey, 240, "finding"),
    fingerprint: nonEmptyString(input.fingerprint, 64, "0"),
    title: nonEmptyString(input.title, 300, "Aviso silenciado"),
    dimension,
    severity,
    createdAt: serverTimestamp(),
  };
}

export function docToAuditDismissal(
  raw: Record<string, unknown>,
  id: string
): AuditDismissal {
  const dimension: AuditDimension = VALID_AUDIT_DIMENSIONS.has(
    raw.dimension as AuditDimension
  )
    ? (raw.dimension as AuditDimension)
    : "concepts";
  const severity: AuditSeverity = VALID_AUDIT_SEVERITIES.has(
    raw.severity as AuditSeverity
  )
    ? (raw.severity as AuditSeverity)
    : "suggestion";

  return {
    id,
    userId: typeof raw.userId === "string" ? raw.userId : "",
    findingKey: nonEmptyString(raw.findingKey, 240, id),
    fingerprint: nonEmptyString(raw.fingerprint, 64, "0"),
    title: nonEmptyString(raw.title, 300, "Aviso silenciado"),
    dimension,
    severity,
    createdAt: timestampToMillis(raw.createdAt, 0),
  };
}

