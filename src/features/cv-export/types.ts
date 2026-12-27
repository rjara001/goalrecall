import type { OfferParallelHandlingConfig, SkillCategory } from "../../types";

export type CvTemplateId = "ats" | "executive";
export type CvExportLanguage = "es" | "en";

export type CvExportSectionKey =
  | "summary"
  | "experiences"
  | "skills"
  | "certifications"
  | "education"
  | "languages";

export interface CvExportContact {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface CvExportSelectableBullet {
  id: string;
  text: string;
  isLinkedLog: boolean;
  isIncludedInCv: boolean;
  logId?: string;
}

export interface CvExportDraft {
  template: CvTemplateId;
  language: CvExportLanguage;
  contact: CvExportContact;
  summary: string;
  includedExperienceIds: string[];
  includedBulletIdsByExp: Record<string, string[]>;
  includePrivateLogs: boolean;
  showTechnologiesPerRole: boolean;
  includedSkills: string[];
  groupSkillsByCategory: boolean;
  includedCertificationIds: string[];
  includeEducation: boolean;
  includeLanguages: boolean;
  sectionOrder: CvExportSectionKey[];
  parallelHandlingMode?: OfferParallelHandlingConfig;
  tailoredSummarySuggestion?: string;
  baseSummary?: string;
  offerContext?: {
    offerId: string;
    company: string;
    role: string;
  };
}

export interface CvExportExperienceItem {
  id: string;
  company: string;
  role: string;
  period: string;
  location: string;
  parallelRoleLabel?: string;
  summary: string;
  bullets: string[];
  technologies: string[];
}

export interface CvExportSkillGroup {
  category: SkillCategory | string;
  items: string[];
}

export interface CvExportCertItem {
  id: string;
  rawId?: string;
  name: string;
  issuer: string;
  date: string;
  credentialId?: string;
}

export interface CvExportEducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
  status?: string;
}

export interface CvExportLanguageItem {
  id: string;
  language: string;
  level: string;
}

export interface CvExportSectionLabels {
  summary: string;
  experiences: string;
  skills: string;
  certifications: string;
  education: string;
  languages: string;
  technologiesPrefix: string;
  present: string;
}

export interface CvExportDocument {
  template: CvTemplateId;
  language: CvExportLanguage;
  contact: CvExportContact;
  summary: string;
  experiences: CvExportExperienceItem[];
  skillGroups: CvExportSkillGroup[];
  flatSkills: string[];
  certifications: CvExportCertItem[];
  education: CvExportEducationItem[];
  languages: CvExportLanguageItem[];
  sectionOrder: CvExportSectionKey[];
  showTechnologiesPerRole: boolean;
  groupSkillsByCategory: boolean;
  labels: CvExportSectionLabels;
  offerContext?: {
    offerId: string;
    company: string;
    role: string;
  };
}
