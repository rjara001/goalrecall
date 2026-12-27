import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import {
  cleanLegacyBulletText,
  compareLogEntriesByOrder,
  findLegacyUnlinkedBullets,
  getExperienceChildLogs,
  isJunkBulletString,
  isLogIncludedInCv,
  isTruncatedBulletFragment,
  normalizeBulletText,
  resolveFullLogBulletText,
} from "../../../utils/bulletToLogMapper";
import { formatExperiencePeriod } from "../../../utils/experienceDateUtils";
import {
  deriveParallelMarkings,
  isPersonalProjectsOrganization,
  normalizeOrganizationKey,
} from "../../../utils/overlapDetector";
import {
  normalizeSkillTokens,
  sanitizeSkillList,
} from "../../../utils/skillNormalizer";
import {
  CvExportCertItem,
  CvExportContact,
  CvExportDocument,
  CvExportDraft,
  CvExportExperienceItem,
  CvExportLanguage,
  CvExportSectionKey,
  CvExportSectionLabels,
  CvExportSelectableBullet,
  CvExportSkillGroup,
} from "../types";

export const DEFAULT_SECTION_ORDER: CvExportSectionKey[] = [
  "summary",
  "experiences",
  "skills",
  "certifications",
  "education",
  "languages",
];

const LABELS_BY_LANG: Record<CvExportLanguage, CvExportSectionLabels> = {
  es: {
    summary: "Perfil Profesional",
    experiences: "Experiencia Laboral",
    skills: "Habilidades Técnicas",
    certifications: "Certificaciones",
    education: "Educación",
    languages: "Idiomas",
    technologiesPrefix: "Tecnologías",
    present: "Actualidad",
  },
  en: {
    summary: "Professional Summary",
    experiences: "Work Experience",
    skills: "Technical Skills",
    certifications: "Certifications",
    education: "Education",
    languages: "Languages",
    technologiesPrefix: "Technologies",
    present: "Present",
  },
};

export interface AvailableSkillOption {
  name: string;
  category: string;
}

const SKILL_CATEGORY_LABELS: Record<
  CvExportLanguage,
  Record<string, string>
> = {
  es: {
    languages: "Lenguajes",
    lenguajes: "Lenguajes",
    frameworks: "Frameworks",
    "cloud/devops": "Cloud / DevOps",
    "cloud / devops": "Cloud / DevOps",
    metodologías: "Metodologías",
    methodologies: "Metodologías",
    stack: "Stack",
    general: "General",
  },
  en: {
    languages: "Languages",
    lenguajes: "Languages",
    frameworks: "Frameworks",
    "cloud/devops": "Cloud / DevOps",
    "cloud / devops": "Cloud / DevOps",
    metodologías: "Methodologies",
    methodologies: "Methodologies",
    stack: "Stack",
    general: "General",
  },
};

function localizeSkillCategory(
  rawCategory: string,
  language: CvExportLanguage
): string {
  const clean = (rawCategory || "").trim();
  if (!clean) return "General";
  const mapped = SKILL_CATEGORY_LABELS[language][clean.toLowerCase()];
  return mapped || clean;
}

export function collectAllAvailableSkills(
  user: UserProfile | null,
  experiences: WorkExperience[],
  storedCv: ExtractedCvData | null,
  _offer?: JobOffer | null
): AvailableSkillOption[] {
  const byLower = new Map<string, AvailableSkillOption>();

  const addSkill = (rawName: string | undefined, category: string) => {
    for (const clean of normalizeSkillTokens(rawName)) {
      const key = clean.toLowerCase();
      if (!byLower.has(key)) {
        byLower.set(key, { name: clean, category });
      }
    }
  };

  user?.skills?.forEach((s) => addSkill(s.name, s.category || "General"));

  if (storedCv?.skills) {
    storedCv.skills.technical?.forEach((s) => addSkill(s, "Languages"));
    storedCv.skills.frameworks?.forEach((s) => addSkill(s, "Frameworks"));
    storedCv.skills.toolsCloud?.forEach((s) => addSkill(s, "Cloud/DevOps"));
    storedCv.skills.softSkills?.forEach((s) => addSkill(s, "Metodologías"));
  }

  experiences
    .filter((e) => !e.deletedAt)
    .forEach((exp) => {
      exp.technologies?.forEach((t) => addSkill(t, "Stack"));
    });

  return Array.from(byLower.values());
}

export function collectAllCertifications(
  certifications: TechnicalCertification[],
  storedCv: ExtractedCvData | null
): CvExportCertItem[] {
  const result: CvExportCertItem[] = [];
  const seenNames = new Set<string>();

  certifications.forEach((c) => {
    const cleanName = (c.name || "").trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) return;
    seenNames.add(key);
    result.push({
      id: `cert:${c.id}`,
      rawId: c.id,
      name: cleanName,
      issuer: (c.issuer || "").trim(),
      date: (c.issueDate || "").trim(),
      credentialId: c.credentialId?.trim() || undefined,
    });
  });

  storedCv?.certifications?.forEach((c, idx) => {
    const cleanName = (c.name || "").trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) return;
    seenNames.add(key);
    result.push({
      id: `cvcert:${c.id || idx}`,
      rawId: c.id || `cvcert-${idx}`,
      name: cleanName,
      issuer: (c.issuer || "").trim(),
      date: (c.year || "").trim(),
      credentialId: c.credentialId?.trim() || undefined,
    });
  });

  return result;
}

export function getExperienceSelectableBullets(
  exp: WorkExperience,
  activeLogs: LogEntry[],
  includePrivateLogs: boolean
): CvExportSelectableBullet[] {
  const childLogs = getExperienceChildLogs(exp, activeLogs)
    .filter((l) => !l.deletedAt)
    .sort(compareLogEntriesByOrder);

  const result: CvExportSelectableBullet[] = [];
  const seenNormalized = new Set<string>();

  childLogs.forEach((log) => {
    const inCv = isLogIncludedInCv(log);
    if (!includePrivateLogs && !inCv) return;
    const text = resolveFullLogBulletText(log);
    if (!text || isTruncatedBulletFragment(text)) return;
    const norm = normalizeBulletText(text);
    if (!norm || seenNormalized.has(norm)) return;
    seenNormalized.add(norm);
    result.push({
      id: `log:${log.id}`,
      text,
      isLinkedLog: true,
      isIncludedInCv: inCv,
      logId: log.id,
    });
  });

  const legacyBullets = findLegacyUnlinkedBullets(exp, childLogs);
  legacyBullets.forEach((rawBullet, idx) => {
    const text = cleanLegacyBulletText(rawBullet);
    if (!text || isJunkBulletString(text) || isTruncatedBulletFragment(text)) return;
    const norm = normalizeBulletText(text);
    if (!norm || seenNormalized.has(norm)) return;
    seenNormalized.add(norm);
    result.push({
      id: `legacy:${exp.id}:${idx}`,
      text,
      isLinkedLog: false,
      isIncludedInCv: true,
    });
  });

  if (
    result.length === 0 &&
    childLogs.length === 0 &&
    exp.summary &&
    !exp.summary.includes("extraída de CV") &&
    !isJunkBulletString(exp.summary)
  ) {
    const summaryText = cleanLegacyBulletText(exp.summary);
    const norm = normalizeBulletText(summaryText);
    if (summaryText && !isTruncatedBulletFragment(summaryText) && norm && !seenNormalized.has(norm)) {
      seenNormalized.add(norm);
      result.push({
        id: `legacy:${exp.id}:summary`,
        text: summaryText,
        isLinkedLog: false,
        isIncludedInCv: true,
      });
    }
  }

  return result;
}

export interface BuildInitialCvDraftParams {
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
  offer?: JobOffer | null;
  defaultLanguage?: string;
  useTailoredSummary?: boolean;
}

export function buildInitialCvExportDraft({
  user,
  experiences,
  logs,
  certifications,
  storedCv,
  offer,
  defaultLanguage = "es",
  useTailoredSummary = false,
}: BuildInitialCvDraftParams): CvExportDraft {
  const language: CvExportLanguage = defaultLanguage === "en" ? "en" : "es";
  const activeExperiences = experiences.filter((e) => !e.deletedAt);
  const activeLogs = logs.filter((l) => !l.deletedAt);

  const selectionHeadline =
    offer?.tailoredSelection?.headline || offer?.tailoredCv?.headline;
  const baseSummary = (user?.bio || storedCv?.summary || "").trim();
  const suggestedTailoredSummary = (offer?.tailoredSummary || "").trim();
  const selectionSummary = (
    offer?.tailoredSelection?.targetSummary ||
    offer?.tailoredCv?.targetSummary ||
    ""
  ).trim();
  const selectionLogIds =
    offer?.tailoredSelection?.selectedLogIds !== undefined
      ? offer.tailoredSelection.selectedLogIds
      : offer?.tailoredSelection?.selectedAchievementIds !== undefined
        ? offer.tailoredSelection.selectedAchievementIds
        : offer?.tailoredCv?.selectedLogIds ?? [];
  const selectionExpIds =
    offer?.tailoredSelection?.selectedExperienceIds ??
    offer?.tailoredCv?.selectedExperienceIds ??
    [];
  const selectionExpOrder = offer?.tailoredSelection?.experienceOrder || selectionExpIds;
  const selectionLogOrderByExp = offer?.tailoredSelection?.logOrderByExperience || {};
  const selectionSkillNames =
    offer?.tailoredSelection?.highlightedSkillNames ??
    offer?.tailoredCv?.highlightedSkills ??
    [];

  const contact: CvExportContact = {
    name: (user?.name || storedCv?.contact?.name || "").trim(),
    headline: (
      selectionHeadline ||
      offer?.role ||
      user?.title ||
      storedCv?.contact?.headline ||
      ""
    ).trim(),
    email: (user?.email || storedCv?.contact?.email || "").trim(),
    phone: (storedCv?.contact?.phone || "").trim(),
    location: (user?.location || storedCv?.contact?.location || "").trim(),
    linkedin: (
      user?.socialLinks?.linkedin ||
      user?.linkedin ||
      storedCv?.contact?.linkedin ||
      ""
    ).trim(),
    github: (
      user?.socialLinks?.github ||
      user?.github ||
      storedCv?.contact?.github ||
      ""
    ).trim(),
    portfolio: (
      user?.socialLinks?.portfolio ||
      storedCv?.contact?.portfolio ||
      ""
    ).trim(),
  };

  const summary = (
    selectionSummary ||
    (useTailoredSummary ? suggestedTailoredSummary : "") ||
    baseSummary
  ).trim();

  const offerSelectedLogSet = new Set(selectionLogIds);
  const hasOfferSelection = Boolean(
    offer && (offerSelectedLogSet.size > 0 || selectionExpIds.length > 0)
  );

  // Order experiences according to tailoredSelection without mutating workspace experiences
  const expOrderMap = new Map<string, number>();
  selectionExpOrder.forEach((id, idx) => expOrderMap.set(id, idx));
  const orderedExperiences =
    expOrderMap.size > 0
      ? [...activeExperiences].sort((a, b) => {
          const ia = expOrderMap.has(a.id) ? expOrderMap.get(a.id)! : Number.MAX_SAFE_INTEGER;
          const ib = expOrderMap.has(b.id) ? expOrderMap.get(b.id)! : Number.MAX_SAFE_INTEGER;
          return ia - ib;
        })
      : activeExperiences;

  const includedExperienceIds: string[] = [];
  const includedBulletIdsByExp: Record<string, string[]> = {};

  orderedExperiences.forEach((exp) => {
    const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
    let pickedIds: string[] = [];

    if (offerSelectedLogSet.size > 0) {
      const customLogOrder = selectionLogOrderByExp[exp.id] || selectionLogIds;
      const logOrderMap = new Map<string, number>();
      customLogOrder.forEach((id, idx) => logOrderMap.set(id, idx));

      pickedIds = selectable
        .filter((b) => b.logId && offerSelectedLogSet.has(b.logId))
        .sort((a, b) => {
          const ia = a.logId && logOrderMap.has(a.logId) ? logOrderMap.get(a.logId)! : Number.MAX_SAFE_INTEGER;
          const ib = b.logId && logOrderMap.has(b.logId) ? logOrderMap.get(b.logId)! : Number.MAX_SAFE_INTEGER;
          return ia - ib;
        })
        .map((b) => b.id);
    } else {
      pickedIds = selectable
        .filter((b) => b.isIncludedInCv)
        .map((b) => b.id);
    }

    const explicitlySelectedInOffer = selectionExpIds.includes(exp.id);
    if (
      pickedIds.length === 0 &&
      explicitlySelectedInOffer &&
      !selectable.some((b) => b.isLinkedLog)
    ) {
      pickedIds = selectable.map((b) => b.id);
    }

    if (!hasOfferSelection || pickedIds.length > 0 || explicitlySelectedInOffer) {
      includedExperienceIds.push(exp.id);
    }
    includedBulletIdsByExp[exp.id] = pickedIds;
  });

  if (hasOfferSelection && includedExperienceIds.length === 0) {
    orderedExperiences.forEach((exp) => {
      includedExperienceIds.push(exp.id);
      const selectable = getExperienceSelectableBullets(exp, activeLogs, false);
      includedBulletIdsByExp[exp.id] = selectable.map((b) => b.id);
    });
  }

  // Strictly intersect offer skills against real vault skills (never inject gaps or unverified skills)
  const allSkills = collectAllAvailableSkills(user, activeExperiences, storedCv, offer);
  const vaultSkillByLower = new Map(allSkills.map((s) => [s.name.toLowerCase(), s.name]));
  const gapSkillLowers = new Set(
    (offer?.honestAlignment?.gap || []).map((g) => g.requirementLabel.trim().toLowerCase())
  );

  const verifiedOfferSkills = sanitizeSkillList(selectionSkillNames)
    .map((s) => vaultSkillByLower.get(s.toLowerCase()))
    .filter((name): name is string => Boolean(name && !gapSkillLowers.has(name.toLowerCase())));

  const includedSkills =
    verifiedOfferSkills.length > 0
      ? Array.from(new Set(verifiedOfferSkills)).slice(0, 18)
      : allSkills.slice(0, 18).map((s) => s.name);

  const allCerts = collectAllCertifications(certifications, storedCv);
  const allCertIds = allCerts.map((c) => c.id);
  const curatedCertIds = offer?.tailoredSelection?.selectedCertificationIds?.filter((id) =>
    allCertIds.includes(id)
  );

  return {
    template: "ats",
    language,
    contact,
    summary,
    includedExperienceIds,
    includedBulletIdsByExp,
    includePrivateLogs: hasOfferSelection,
    showTechnologiesPerRole: true,
    includedSkills,
    groupSkillsByCategory: true,
    includedCertificationIds:
      curatedCertIds && curatedCertIds.length > 0 ? curatedCertIds : allCertIds,
    includeEducation: Boolean(storedCv?.education && storedCv.education.length > 0),
    includeLanguages: Boolean(storedCv?.languages && storedCv.languages.length > 0),
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    parallelHandlingMode: offer?.tailoredSelection?.parallelHandlingMode,
    ...(offer && suggestedTailoredSummary
      ? { tailoredSummarySuggestion: suggestedTailoredSummary }
      : {}),
    ...(offer ? { baseSummary } : {}),
    offerContext: offer
      ? {
          offerId: offer.id,
          company: offer.company || "",
          role: offer.role || "",
        }
      : undefined,
  };
}

export interface BuildCvDocumentParams {
  draft: CvExportDraft;
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
}

export function buildCvExportDocument({
  draft,
  user,
  experiences,
  logs,
  certifications,
  storedCv,
}: BuildCvDocumentParams): CvExportDocument {
  const activeExperiences = experiences.filter((e) => !e.deletedAt);
  const activeLogs = logs.filter((l) => !l.deletedAt);
  const expById = new Map(activeExperiences.map((e) => [e.id, e]));
  const orderedSelectedExps = draft.includedExperienceIds
    .map((id) => expById.get(id))
    .filter((exp): exp is WorkExperience => Boolean(exp));

  const parallelMarkings = deriveParallelMarkings(
    activeExperiences,
    draft.parallelHandlingMode
  );
  const parallelExpSet = new Set(parallelMarkings.parallelExperienceIds);
  const parallelOrgSet = new Set(parallelMarkings.parallelOrganizationKeys);
  const parallelRoleTag =
    draft.language === "en"
      ? "Consulting / Parallel Activity"
      : "Consultoría / Actividad paralela";

  const resolvedExperiences: CvExportExperienceItem[] = orderedSelectedExps.map((exp) => {
    const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
    const selectableById = new Map(selectable.map((item) => [item.id, item]));
    const selectedOrder = draft.includedBulletIdsByExp[exp.id] || [];
    const rawBullets = selectedOrder
      .map((id) => selectableById.get(id)?.text)
      .filter((text): text is string => Boolean(text));

    const seenBulletNorms = new Set<string>();
    const bullets: string[] = [];
    for (const b of rawBullets) {
      const clean = b.trim();
      if (!clean || isTruncatedBulletFragment(clean)) continue;
      const norm = normalizeBulletText(clean);
      if (!norm || seenBulletNorms.has(norm)) continue;
      seenBulletNorms.add(norm);
      bullets.push(clean);
    }

    const isParallel =
      !isPersonalProjectsOrganization(exp.company, exp.isPersonalProjects) &&
      (parallelExpSet.has(exp.id) ||
        parallelOrgSet.has(normalizeOrganizationKey(exp.company)));

    const rawSummary =
      exp.summary && !exp.summary.includes("extraída de CV")
        ? exp.summary.trim()
        : "";
    const summaryNorm = rawSummary ? normalizeBulletText(rawSummary) : "";
    const cleanSummary =
      rawSummary &&
      !isTruncatedBulletFragment(rawSummary) &&
      !seenBulletNorms.has(summaryNorm)
        ? rawSummary
        : "";

    return {
      id: exp.id,
      company: exp.company.trim(),
      role: exp.role.trim(),
      period: formatExperiencePeriod(exp, {
        language: draft.language,
        emptyLabel: "",
        unifiedFormat: true,
      }),
      location: (exp.location || "").trim(),
      parallelRoleLabel: isParallel ? parallelRoleTag : undefined,
      summary: cleanSummary,
      bullets,
      technologies: Array.isArray(exp.technologies)
        ? sanitizeSkillList(exp.technologies)
        : [],
    };
  });

  const skillCatalog = collectAllAvailableSkills(user, activeExperiences, storedCv, null);
  const categoryByLower = new Map<string, string>();
  skillCatalog.forEach((s) => categoryByLower.set(s.name.toLowerCase(), s.category));

  const flatSkills = sanitizeSkillList(draft.includedSkills);

  const groupMap = new Map<string, string[]>();
  flatSkills.forEach((skill) => {
    const rawCategory = categoryByLower.get(skill.toLowerCase()) || "General";
    const category = localizeSkillCategory(rawCategory, draft.language);
    const list = groupMap.get(category) || [];
    list.push(skill);
    groupMap.set(category, list);
  });

  const skillGroups: CvExportSkillGroup[] = Array.from(groupMap.entries()).map(
    ([category, items]) => ({ category, items })
  );

  const allCerts = collectAllCertifications(certifications, storedCv);
  const includedCertSet = new Set(draft.includedCertificationIds);
  const resolvedCerts = allCerts.filter((c) => includedCertSet.has(c.id));

  const education = draft.includeEducation
    ? (storedCv?.education || []).map((e, idx) => ({
        id: e.id || `edu-${idx}`,
        degree: (e.degree || "").trim(),
        institution: (e.institution || "").trim(),
        year: (e.year || "").trim(),
        status: e.status?.trim() || undefined,
      })).filter((e) => e.degree || e.institution)
    : [];

  const languages = draft.includeLanguages
    ? (storedCv?.languages || []).map((l, idx) => ({
        id: l.id || `lang-${idx}`,
        language: (l.language || "").trim(),
        level: (l.level || "").trim(),
      })).filter((l) => l.language)
    : [];

  return {
    template: draft.template,
    language: draft.language,
    contact: {
      name: draft.contact.name.trim(),
      headline: draft.contact.headline.trim(),
      email: draft.contact.email.trim(),
      phone: draft.contact.phone.trim(),
      location: draft.contact.location.trim(),
      linkedin: draft.contact.linkedin.trim(),
      github: draft.contact.github.trim(),
      portfolio: draft.contact.portfolio.trim(),
    },
    summary: draft.summary.trim(),
    experiences: resolvedExperiences,
    skillGroups,
    flatSkills,
    certifications: resolvedCerts,
    education,
    languages,
    sectionOrder: draft.sectionOrder,
    showTechnologiesPerRole: draft.showTechnologiesPerRole,
    groupSkillsByCategory: draft.groupSkillsByCategory,
    labels: LABELS_BY_LANG[draft.language],
    offerContext: draft.offerContext,
  };
}

export function buildCvExportFilename(
  doc: CvExportDocument,
  extension: "pdf" | "docx" | "md"
): string {
  const baseName = (doc.contact.name || "CV")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const templateTag = doc.template === "executive" ? "Ejecutivo" : "ATS";
  const targetTag = doc.offerContext?.company
    ? `_${doc.offerContext.company
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")}`
    : "";
  const dateTag = new Date().toISOString().slice(0, 7);
  return `${baseName || "CV"}_${templateTag}${targetTag}_${dateTag}.${extension}`;
}
