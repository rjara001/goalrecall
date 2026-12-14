import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { CvExportDocument, CvExportDraft } from "../../cv-export/types";
import {
  buildCvExportDocument,
  buildInitialCvExportDraft,
  collectAllAvailableSkills,
} from "../../cv-export/services/cvExportBuilder";
import { VaultContext } from "./honestAlignmentEngine";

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

  for (const raw of candidateSkills) {
    const clean = raw.trim();
    if (!clean) continue;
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
