import {
  CanonicalOfferCvSnapshot,
  ExtractedCvData,
  JobOffer,
  LogEntry,
  OfferDraft,
  OfferRequirementItem,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { CvExportDocument, CvExportDraft, CvExportLanguage } from "../../cv-export/types";
import {
  buildCvExportDocument,
  buildInitialCvExportDraft,
  collectAllAvailableSkills,
  getExperienceSelectableBullets,
} from "../../cv-export/services/cvExportBuilder";
import { sanitizeSkillList } from "../../../utils/skillNormalizer";
import { VaultContext } from "./honestAlignmentEngine";
import { evaluateSignalIntersection } from "./signalIntersectionEngine";

export function getVaultVerifiedSkillSet(
  user: UserProfile | null,
  experiences: WorkExperience[],
  storedCv: ExtractedCvData | null
): Set<string> {
  const catalog = collectAllAvailableSkills(user, experiences, storedCv, null);
  return new Set(catalog.map((s) => s.name.toLowerCase()));
}

export function filterVerifiedSkillsForOffer(
  candidateSkills: string[],
  vault: Pick<VaultContext, "user" | "experiences" | "storedCv">,
  offer?: JobOffer | null
): string[] {
  const verifiedSet = getVaultVerifiedSkillSet(
    vault.user,
    vault.experiences,
    vault.storedCv
  );
  const gapSet = new Set(
    (offer?.honestAlignment?.gap || []).map((g) => g.requirementLabel.trim().toLowerCase())
  );

  const seen = new Set<string>();
  const result: string[] = [];

  for (const clean of sanitizeSkillList(candidateSkills)) {
    const lower = clean.toLowerCase();
    if (!verifiedSet.has(lower)) continue;
    if (gapSet.has(lower)) continue;
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(clean);
    }
  }

  return result;
}

export function buildCvDraftFromOffer(params: {
  offer: JobOffer | null;
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
  language?: "es" | "en";
  useTailoredSummary?: boolean;
}): CvExportDraft {
  return buildInitialCvExportDraft({
    user: params.user,
    experiences: params.experiences,
    logs: params.logs,
    certifications: params.certifications,
    storedCv: params.storedCv,
    offer: params.offer,
    defaultLanguage: params.language || "es",
    useTailoredSummary: params.useTailoredSummary,
  });
}

export function buildCanonicalCvDocumentForOffer(params: {
  offer: JobOffer | null;
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
  language?: "es" | "en";
  useTailoredSummary?: boolean;
}): CvExportDocument {
  const draft = buildCvDraftFromOffer(params);
  return buildCvExportDocument({
    draft,
    user: params.user,
    experiences: params.experiences,
    logs: params.logs,
    certifications: params.certifications,
    storedCv: params.storedCv,
  });
}

export function buildExportFilenameFromDraft(
  exportName: string,
  ext: "pdf" | "docx" | "md"
): string {
  const cleaned = (exportName || "CV_GoalRecall")
    .trim()
    .replace(/\.(pdf|docx|md)$/i, "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, "_");
  return `${cleaned || "CV_GoalRecall"}.${ext}`;
}

export function buildCanonicalOfferCvSnapshot(params: {
  offer: JobOffer;
  requirements?: OfferRequirementItem[];
  vault: VaultContext;
  draft: OfferDraft;
}): CanonicalOfferCvSnapshot {
  const { offer, requirements, vault, draft } = params;
  const lang: CvExportLanguage = draft.language === "EN" ? "en" : "es";

  const baseDraft = buildInitialCvExportDraft({
    user: vault.user,
    experiences: vault.experiences,
    logs: vault.logs,
    certifications: vault.certifications,
    storedCv: vault.storedCv,
    offer,
    defaultLanguage: lang,
  });

  const activeLogs = vault.logs.filter((l) => !l.deletedAt);
  const hiddenExpSet = new Set(draft.visibility.hiddenExperienceIds);
  const hiddenBulletSet = new Set(draft.visibility.hiddenBulletIds);

  // Build bullet IDs per experience respecting visibility without mutating vault
  const includedExperienceIds = baseDraft.includedExperienceIds.filter(
    (id) => !hiddenExpSet.has(id)
  );
  const includedBulletIdsByExp: Record<string, string[]> = {};
  const expById = new Map(
    vault.experiences.filter((e) => !e.deletedAt).map((e) => [e.id, e])
  );

  for (const expId of includedExperienceIds) {
    const exp = expById.get(expId);
    if (!exp) continue;
    const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
    const baseIds = baseDraft.includedBulletIdsByExp[expId];
    const effectiveIds = (
      baseIds && baseIds.length > 0
        ? baseIds
        : selectable.filter((b) => b.isIncludedInCv).map((b) => b.id)
    ).filter((bId) => !hiddenBulletSet.has(bId));
    includedBulletIdsByExp[expId] = effectiveIds;
  }

  const effectiveExportDraft: CvExportDraft = {
    ...baseDraft,
    language: lang,
    summary:
      draft.overrides.summary !== undefined
        ? draft.overrides.summary
        : baseDraft.summary,
    includedExperienceIds,
    includedBulletIdsByExp,
    includedSkills:
      draft.overrides.skills !== undefined
        ? sanitizeSkillList(draft.overrides.skills)
        : baseDraft.includedSkills,
    includedCertificationIds: draft.visibility.includeCertifications
      ? baseDraft.includedCertificationIds
      : [],
    includeEducation: draft.visibility.includeEducation,
    includeLanguages: draft.visibility.includeLanguages,
    parallelHandlingMode:
      draft.parallelResolution ?? baseDraft.parallelHandlingMode,
  };

  const rawDoc = buildCvExportDocument({
    draft: effectiveExportDraft,
    user: vault.user,
    experiences: vault.experiences,
    logs: vault.logs,
    certifications: vault.certifications,
    storedCv: vault.storedCv,
  });

  // Apply inline role/summary/bullet overrides onto the canonical document
  const experiences = rawDoc.experiences.map((expItem) => {
    const exp = expById.get(expItem.id);
    const roleOverride = draft.overrides.experienceRoles?.[expItem.id];
    const summaryOverride = draft.overrides.experienceSummaries?.[expItem.id];

    let bullets = expItem.bullets;
    if (exp) {
      const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
      const pickedIds = includedBulletIdsByExp[expItem.id] || [];
      const bulletById = new Map(selectable.map((b) => [b.id, b]));
      const overriddenBullets = pickedIds
        .map((id) => {
          const override = draft.overrides.bullets?.[id];
          if (override !== undefined) return override.trim();
          return bulletById.get(id)?.text?.trim() || "";
        })
        .filter(Boolean);
      if (overriddenBullets.length > 0 || pickedIds.length === 0) {
        bullets = overriddenBullets;
      }
    }

    return {
      ...expItem,
      role: roleOverride !== undefined ? roleOverride : expItem.role,
      summary: summaryOverride !== undefined ? summaryOverride : expItem.summary,
      bullets,
    };
  });

  // Domain-agnostic section labels (never force "Habilidades Técnicas" on non-IT profiles)
  const labels = {
    ...rawDoc.labels,
    skills: lang === "en" ? "Skills & Competencies" : "Competencias y Habilidades",
    technologiesPrefix: lang === "en" ? "Key tools & methods" : "Herramientas y métodos",
  };

  const document: CvExportDocument = {
    ...rawDoc,
    experiences,
    labels,
  };

  const intersection = evaluateSignalIntersection({
    offer,
    requirements,
    vault,
    draft,
  });

  return {
    offerId: offer.id,
    exportName: draft.exportName,
    language: draft.language,
    showHighlights: draft.visibility.showHighlights,
    intersection,
    document,
  };
}
