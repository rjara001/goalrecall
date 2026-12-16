import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  ExtractedCvData,
  JobOffer,
  LogEntry,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../../../types";
import { useI18n } from "../../../i18n";
import { formatExperiencePeriod } from "../../../utils/experienceDateUtils";
import {
  buildCvExportDocument,
  buildCvExportFilename,
  buildInitialCvExportDraft,
  collectAllAvailableSkills,
  collectAllCertifications,
  getExperienceSelectableBullets,
} from "../services/cvExportBuilder";
import { generateCvMarkdown } from "../services/cvMarkdownExporter";
import { generateCvDocxBlob } from "../services/cvDocxExporter";
import { generateCvPdfBlob } from "../services/cvPdfExporter";
import {
  TimelineOverlapConflict,
  applyOverlapResolutionToConfig,
  buildOverlapSelectableItems,
  deriveParallelMarkings,
  detectTimelineOverlaps,
  getReferenceMonthIndex,
  isPersonalProjectsOrganization,
  mergeActiveAndPrioritizedConflicts,
  normalizeOrganizationKey,
  removeConflictResolutionFromConfig,
  resolveItemMonthSpan,
} from "../../../utils/overlapDetector";
import {
  DisplayedOverlapConflict,
  OverlapGranularOrgGroup,
  TimelineOverlapBanner,
} from "../../../components/TimelineOverlapBanner";
import {
  CvExportDraft,
  CvExportSectionKey,
  CvTemplateId,
} from "../types";
import { OfferCvValidationResult, OfferParserQuota } from "../../../types/offer";
import { OfferCvValidationPanel } from "../../offers/components/OfferCvValidationPanel";
import { OfferQuotaBadge } from "../../offers/components/OfferQuotaBadge";
import {
  computeCvValidationFingerprint,
  createDefaultOfferQuota,
  fetchCurrentOfferQuota,
  formatMonthlyQuotaExceededMessage,
  isOfferQuotaExhausted,
  OfferAiParseError,
  validateCvAgainstOfferWithAi,
} from "../../offers/services/offerAiParser";
import { CvPaperPreview } from "./CvPaperPreview";

export interface CvExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  experiences: WorkExperience[];
  logs: LogEntry[];
  certifications: TechnicalCertification[];
  storedCv: ExtractedCvData | null;
  offer?: JobOffer | null;
  onExportToast?: (
    message: string,
    type?: "success" | "info" | "warning" | "error"
  ) => void;
}

type CuratorTab = "profile" | "experiences" | "extras" | "validation";

const SECTION_LABEL_ES: Record<CvExportSectionKey, string> = {
  summary: "Perfil Profesional",
  experiences: "Experiencia Laboral",
  skills: "Habilidades Técnicas",
  certifications: "Certificaciones",
  education: "Educación",
  languages: "Idiomas",
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const CvExportModal: React.FC<CvExportModalProps> = ({
  isOpen,
  onClose,
  user,
  experiences,
  logs,
  certifications,
  storedCv,
  offer,
  onExportToast,
}) => {
  const { language: appLanguage } = useI18n();
  const [draft, setDraft] = useState<CvExportDraft | null>(null);
  const [activeTab, setActiveTab] = useState<CuratorTab>("experiences");
  const [expandedExpIds, setExpandedExpIds] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState<85 | 100 | 115>(100);
  const [busyFormat, setBusyFormat] = useState<"pdf" | "docx" | "md" | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [modalValidation, setModalValidation] = useState<OfferCvValidationResult | null>(
    offer?.cvValidation ?? null
  );
  const [isValidatingModalCv, setIsValidatingModalCv] = useState(false);
  const [modalValidationError, setModalValidationError] = useState<string | null>(null);
  const [modalQuota, setModalQuota] = useState<OfferParserQuota>(createDefaultOfferQuota);
  const [isRefreshingModalQuota, setIsRefreshingModalQuota] = useState(false);

  const handleRefreshModalQuota = async () => {
    if (isRefreshingModalQuota) return;
    setIsRefreshingModalQuota(true);
    try {
      const latest = await fetchCurrentOfferQuota();
      setModalQuota(latest);
    } finally {
      setIsRefreshingModalQuota(false);
    }
  };

  const activeExperiences = useMemo(
    () => experiences.filter((e) => !e.deletedAt),
    [experiences]
  );
  const activeLogs = useMemo(
    () => logs.filter((l) => !l.deletedAt),
    [logs]
  );

  useEffect(() => {
    if (!isOpen) return;
    setModalValidation(offer?.cvValidation ?? null);
    setModalValidationError(null);
    if (offer) {
      void fetchCurrentOfferQuota().then(setModalQuota);
    }
    const initialDraft = buildInitialCvExportDraft({
      user,
      experiences: activeExperiences,
      logs: activeLogs,
      certifications,
      storedCv,
      offer,
      defaultLanguage: appLanguage,
    });
    setDraft(initialDraft);
    const expanded: Record<string, boolean> = {};
    activeExperiences.slice(0, 3).forEach((e) => {
      expanded[e.id] = true;
    });
    setExpandedExpIds(expanded);
    setActiveTab("experiences");
    setCopiedMd(false);
  }, [isOpen, offer?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const availableSkills = useMemo(
    () => collectAllAvailableSkills(user, activeExperiences, storedCv, offer),
    [user, activeExperiences, storedCv, offer]
  );

  const availableCerts = useMemo(
    () => collectAllCertifications(certifications, storedCv),
    [certifications, storedCv]
  );

  const exportDoc = useMemo(() => {
    if (!draft) return null;
    return buildCvExportDocument({
      draft,
      user,
      experiences: activeExperiences,
      logs: activeLogs,
      certifications,
      storedCv,
    });
  }, [draft, user, activeExperiences, activeLogs, certifications, storedCv]);

  const modalValidationFingerprint = useMemo(() => {
    if (!offer || !exportDoc) return "";
    return computeCvValidationFingerprint({
      doc: exportDoc,
      offer,
      uiLanguage: appLanguage,
    });
  }, [offer, exportDoc, appLanguage]);

  const isModalValidationStale = Boolean(
    modalValidation?.snapshotHash &&
      modalValidationFingerprint &&
      modalValidation.snapshotHash !== modalValidationFingerprint
  );

  const canValidateInModal = Boolean(
    offer &&
      !isOfferQuotaExhausted(modalQuota) &&
      ((offer.description || offer.rawInput || offer.summary || "").trim().length >= 40 ||
        (offer.requirements && offer.requirements.length > 0))
  );

  const hasOfferContextForValidation = Boolean(
    offer &&
      ((offer.description || offer.rawInput || offer.summary || "").trim().length >= 40 ||
        (offer.requirements && offer.requirements.length > 0))
  );

  const handleRunModalValidation = async () => {
    if (!offer || !exportDoc || isValidatingModalCv) return;
    setIsValidatingModalCv(true);
    setModalValidationError(null);
    try {
      const result = await validateCvAgainstOfferWithAi({
        cvDocument: exportDoc,
        offer,
        uiLanguage: appLanguage,
      });
      setModalQuota(result.quota);
      setModalValidation(result.validation);
      onExportToast?.(
        result.cached
          ? "Validación del CV cargada desde caché (0 cuota consumida)"
          : "Validación del CV completada con IA",
        "success"
      );
    } catch (err) {
      if (err instanceof OfferAiParseError && err.quota) {
        setModalQuota(err.quota);
      }
      if (err instanceof OfferAiParseError && err.code === "MONTHLY_QUOTA_EXCEEDED") {
        setModalValidationError(
          formatMonthlyQuotaExceededMessage({
            quota: err.quota ?? modalQuota,
            fallbackMessage: err.message,
            language: appLanguage,
            context: "validate_cv",
          })
        );
      } else {
        setModalValidationError(
          err instanceof Error
            ? err.message
            : "No se pudo validar el CV contra esta oferta."
        );
      }
    } finally {
      setIsValidatingModalCv(false);
    }
  };

  const nowMonthIndex = useMemo(() => getReferenceMonthIndex(), []);
  const logById = useMemo(
    () => new Map(activeLogs.map((l) => [l.id, l])),
    [activeLogs]
  );

  const { selectedLogIdsFromDraft, bulletCountByExpId } = useMemo(() => {
    if (!draft) {
      return { selectedLogIdsFromDraft: [] as string[], bulletCountByExpId: {} as Record<string, number> };
    }
    const expSet = new Set(draft.includedExperienceIds);
    const ids: string[] = [];
    const counts: Record<string, number> = {};
    activeExperiences.forEach((exp) => {
      if (!expSet.has(exp.id)) return;
      const bullets = draft.includedBulletIdsByExp[exp.id] || [];
      counts[exp.id] = bullets.length;
      bullets.forEach((bId) => {
        if (bId.startsWith("log:")) {
          ids.push(bId.slice(4));
        }
      });
    });
    return { selectedLogIdsFromDraft: ids, bulletCountByExpId: counts };
  }, [draft, activeExperiences]);

  const effectiveOverlapLanguage = draft?.language || appLanguage;

  const selectedOverlapItems = useMemo(() => {
    if (!draft) return [];
    return buildOverlapSelectableItems({
      experiences: activeExperiences,
      logs: activeLogs,
      selectedExperienceIds: draft.includedExperienceIds,
      selectedLogIds: selectedLogIdsFromDraft,
      bulletCountByExpId,
    });
  }, [draft, activeExperiences, activeLogs, selectedLogIdsFromDraft, bulletCountByExpId]);

  const activeOverlapResult = useMemo(
    () =>
      detectTimelineOverlaps(selectedOverlapItems, {
        offer,
        language: effectiveOverlapLanguage,
      }),
    [selectedOverlapItems, offer, effectiveOverlapLanguage]
  );

  const baselineOverlapItems = useMemo(
    () =>
      buildOverlapSelectableItems({
        experiences: activeExperiences,
        logs: activeLogs,
        selectedExperienceIds: activeExperiences.map((e) => e.id),
      }),
    [activeExperiences, activeLogs]
  );

  const baselineOverlapResult = useMemo(
    () =>
      detectTimelineOverlaps(baselineOverlapItems, {
        offer,
        language: effectiveOverlapLanguage,
      }),
    [baselineOverlapItems, offer, effectiveOverlapLanguage]
  );

  const resolveExpsForConflictOrg = (
    conflict: TimelineOverlapConflict,
    orgKey: string
  ): WorkExperience[] => {
    const normalizedOrg = normalizeOrganizationKey(orgKey);
    const orgDetail = conflict.organizations.find(
      (o) => o.organizationKey === normalizedOrg
    );
    return activeExperiences.filter((exp) => {
      if (isPersonalProjectsOrganization(exp.company, exp.isPersonalProjects)) {
        return false;
      }
      if (normalizeOrganizationKey(exp.company) !== normalizedOrg) return false;
      if (orgDetail?.experienceIds.includes(exp.id)) return true;
      const span = resolveItemMonthSpan(
        {
          kind: "experience",
          startDate: exp.startDate,
          endDate: exp.endDate,
          isCurrent: exp.isCurrent,
        },
        nowMonthIndex
      );
      if (!span) return false;
      return (
        span.startMonthIndex <= conflict.endMonthIndex &&
        span.endMonthIndex >= conflict.startMonthIndex
      );
    });
  };

  const parallelMarkings = useMemo(
    () => deriveParallelMarkings(activeExperiences, draft?.parallelHandlingMode),
    [activeExperiences, draft?.parallelHandlingMode]
  );

  const displayedOverlapConflicts: DisplayedOverlapConflict[] = useMemo(() => {
    if (!draft) return [];
    const merged = mergeActiveAndPrioritizedConflicts(
      activeOverlapResult.conflicts,
      baselineOverlapResult.conflicts,
      draft.parallelHandlingMode
    );
    const includedExpSet = new Set(draft.includedExperienceIds);

    return merged.map(({ conflict, isCurrentlyOverlapping, activeResolution }) => {
      const granularGroups: OverlapGranularOrgGroup[] = conflict.organizations.map(
        (org) => {
          const matchingExps = resolveExpsForConflictOrg(conflict, org.organizationKey);
          const primaryExp = matchingExps[0] || null;
          const achievements: OverlapGranularOrgGroup["achievements"] = [];

          matchingExps.forEach((exp) => {
            const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
            const selectedSet = new Set(draft.includedBulletIdsByExp[exp.id] || []);
            selectable.forEach((b) => {
              achievements.push({
                id: b.id,
                label: b.text,
                date: b.logId ? logById.get(b.logId)?.date || "" : "",
                isSelected: selectedSet.has(b.id),
                experienceId: exp.id,
              });
            });
          });

          return {
            organizationKey: org.organizationKey,
            displayName: org.displayName,
            experience: primaryExp
              ? {
                  id: primaryExp.id,
                  role: primaryExp.role,
                  period: formatExperiencePeriod(primaryExp, {
                    language: draft.language,
                    emptyLabel: "",
                  }),
                  isSelected: includedExpSet.has(primaryExp.id),
                }
              : null,
            achievements,
          };
        }
      );

      return {
        conflict,
        isCurrentlyOverlapping,
        activeResolution,
        granularGroups,
      };
    });
  }, [
    draft,
    activeOverlapResult.conflicts,
    baselineOverlapResult.conflicts,
    activeExperiences,
    activeLogs,
    logById,
    nowMonthIndex,
  ]);

  if (!isOpen || !draft || !exportDoc) return null;

  const totalBulletsSelected = exportDoc.experiences.reduce(
    (sum, exp) => sum + exp.bullets.length,
    0
  );

  const downgradePrioritizeOnTouchedConflicts = (
    currentConfig: CvExportDraft["parallelHandlingMode"],
    expId: string,
    explicitConflict?: TimelineOverlapConflict
  ) => {
    let nextConfig = currentConfig;
    const touched = explicitConflict
      ? [explicitConflict]
      : baselineOverlapResult.conflicts.filter((c) =>
          c.organizations.some((o) => o.experienceIds.includes(expId))
        );
    for (const c of touched) {
      if (nextConfig?.resolutionsByConflict?.[c.id]?.mode === "prioritize_one") {
        nextConfig = applyOverlapResolutionToConfig(
          nextConfig,
          {
            conflictId: c.id,
            periodLabel: c.periodLabel,
            mode: "manual",
            primaryOrganizationKey: c.suggestedPrimaryOrgKey,
            parallelOrganizationKeys: [],
            resolvedAt: Date.now(),
          },
          activeExperiences
        );
      }
    }
    return nextConfig;
  };

  const ensureDefaultBulletsForExp = (
    exp: WorkExperience,
    prevBulletsByExp: Record<string, string[]>,
    includePrivateLogs: boolean
  ): string[] => {
    const existing = prevBulletsByExp[exp.id] || [];
    if (existing.length > 0) return existing;
    const selectable = getExperienceSelectableBullets(exp, activeLogs, true);
    const filtered = selectable
      .filter((b) => includePrivateLogs || b.isIncludedInCv)
      .map((b) => b.id);
    return filtered.length > 0 ? filtered : selectable.map((b) => b.id);
  };

  const handlePrioritizeOrgInDraft = (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => {
    const normalizedPrimary = normalizeOrganizationKey(primaryOrgKey);
    setDraft((prev) => {
      if (!prev) return prev;
      const nextExpSet = new Set(prev.includedExperienceIds);
      const nextBulletsByExp = { ...prev.includedBulletIdsByExp };

      conflict.organizations.forEach((org) => {
        const exps = resolveExpsForConflictOrg(conflict, org.organizationKey);
        if (org.organizationKey === normalizedPrimary) {
          exps.forEach((exp) => {
            nextExpSet.add(exp.id);
            nextBulletsByExp[exp.id] = ensureDefaultBulletsForExp(
              exp,
              nextBulletsByExp,
              prev.includePrivateLogs
            );
          });
        } else {
          exps.forEach((exp) => {
            nextExpSet.delete(exp.id);
          });
        }
      });

      const nextParallelConfig = applyOverlapResolutionToConfig(
        prev.parallelHandlingMode,
        {
          conflictId: conflict.id,
          periodLabel: conflict.periodLabel,
          mode: "prioritize_one",
          primaryOrganizationKey: normalizedPrimary,
          parallelOrganizationKeys: [],
          excludedOrganizationKeys: conflict.organizations
            .map((o) => o.organizationKey)
            .filter((k) => k !== normalizedPrimary),
          resolvedAt: Date.now(),
        },
        activeExperiences
      );

      return {
        ...prev,
        includedExperienceIds: Array.from(nextExpSet),
        includedBulletIdsByExp: nextBulletsByExp,
        parallelHandlingMode: nextParallelConfig,
      };
    });
  };

  const handleKeepBothParallelInDraft = (
    conflict: TimelineOverlapConflict,
    primaryOrgKey: string
  ) => {
    const normalizedPrimary = normalizeOrganizationKey(primaryOrgKey);
    const parallelOrgKeys = conflict.organizations
      .map((o) => o.organizationKey)
      .filter((k) => k !== normalizedPrimary);

    setDraft((prev) => {
      if (!prev) return prev;
      const nextExpSet = new Set(prev.includedExperienceIds);
      const nextBulletsByExp = { ...prev.includedBulletIdsByExp };

      conflict.organizations.forEach((org) => {
        const exps = resolveExpsForConflictOrg(conflict, org.organizationKey);
        exps.forEach((exp) => {
          nextExpSet.add(exp.id);
          nextBulletsByExp[exp.id] = ensureDefaultBulletsForExp(
            exp,
            nextBulletsByExp,
            prev.includePrivateLogs
          );
        });
      });

      const nextParallelConfig = applyOverlapResolutionToConfig(
        prev.parallelHandlingMode,
        {
          conflictId: conflict.id,
          periodLabel: conflict.periodLabel,
          mode: "explicit_parallel",
          primaryOrganizationKey: normalizedPrimary,
          parallelOrganizationKeys: parallelOrgKeys,
          resolvedAt: Date.now(),
        },
        activeExperiences
      );

      return {
        ...prev,
        includedExperienceIds: Array.from(nextExpSet),
        includedBulletIdsByExp: nextBulletsByExp,
        parallelHandlingMode: nextParallelConfig,
      };
    });
  };

  const handleResetConflictInDraft = (conflict: TimelineOverlapConflict) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextExpSet = new Set(prev.includedExperienceIds);
      const nextBulletsByExp = { ...prev.includedBulletIdsByExp };

      conflict.organizations.forEach((org) => {
        const exps = resolveExpsForConflictOrg(conflict, org.organizationKey);
        exps.forEach((exp) => {
          nextExpSet.add(exp.id);
          nextBulletsByExp[exp.id] = ensureDefaultBulletsForExp(
            exp,
            nextBulletsByExp,
            prev.includePrivateLogs
          );
        });
      });

      return {
        ...prev,
        includedExperienceIds: Array.from(nextExpSet),
        includedBulletIdsByExp: nextBulletsByExp,
        parallelHandlingMode: removeConflictResolutionFromConfig(
          prev.parallelHandlingMode,
          conflict.id,
          activeExperiences
        ),
      };
    });
  };

  const toggleExperience = (expId: string, conflictContext?: TimelineOverlapConflict) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.includedExperienceIds.includes(expId);
      const nextExpIds = exists
        ? prev.includedExperienceIds.filter((id) => id !== expId)
        : [...prev.includedExperienceIds, expId];
      return {
        ...prev,
        includedExperienceIds: nextExpIds,
        parallelHandlingMode: downgradePrioritizeOnTouchedConflicts(
          prev.parallelHandlingMode,
          expId,
          conflictContext
        ),
      };
    });
  };

  const toggleBullet = (
    expId: string,
    bulletId: string,
    conflictContext?: TimelineOverlapConflict
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const current = prev.includedBulletIdsByExp[expId] || [];
      const exists = current.includes(bulletId);
      const nextList = exists
        ? current.filter((id) => id !== bulletId)
        : [...current, bulletId];

      const nextExpIds =
        !exists && !prev.includedExperienceIds.includes(expId)
          ? [...prev.includedExperienceIds, expId]
          : prev.includedExperienceIds;

      return {
        ...prev,
        includedExperienceIds: nextExpIds,
        includedBulletIdsByExp: {
          ...prev.includedBulletIdsByExp,
          [expId]: nextList,
        },
        parallelHandlingMode: downgradePrioritizeOnTouchedConflicts(
          prev.parallelHandlingMode,
          expId,
          conflictContext
        ),
      };
    });
  };

  const applyExperienceBulkPreset = (mode: "cv_only" | "all" | "none") => {
    setDraft((prev) => {
      if (!prev) return prev;
      if (mode === "none") {
        const cleared: Record<string, string[]> = {};
        activeExperiences.forEach((e) => {
          cleared[e.id] = [];
        });
        return {
          ...prev,
          includedExperienceIds: [],
          includedBulletIdsByExp: cleared,
          parallelHandlingMode: undefined,
        };
      }

      const nextBulletsByExp: Record<string, string[]> = {};
      const nextExpIds = activeExperiences.map((e) => e.id);
      activeExperiences.forEach((exp) => {
        const selectable = getExperienceSelectableBullets(
          exp,
          activeLogs,
          mode === "all"
        );
        nextBulletsByExp[exp.id] = selectable
          .filter((b) => mode === "all" || b.isIncludedInCv)
          .map((b) => b.id);
      });

      let nextParallelConfig = prev.parallelHandlingMode;
      if (nextParallelConfig?.resolutionsByConflict) {
        const prioritizedIds = Object.values(nextParallelConfig.resolutionsByConflict)
          .filter((r) => r.mode === "prioritize_one")
          .map((r) => r.conflictId);
        for (const cId of prioritizedIds) {
          nextParallelConfig = removeConflictResolutionFromConfig(
            nextParallelConfig,
            cId,
            activeExperiences
          );
        }
      }

      return {
        ...prev,
        includePrivateLogs: mode === "all" ? true : prev.includePrivateLogs,
        includedExperienceIds: nextExpIds,
        includedBulletIdsByExp: nextBulletsByExp,
        parallelHandlingMode: nextParallelConfig,
      };
    });
  };

  const toggleSkill = (skillName: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.includedSkills.includes(skillName);
      return {
        ...prev,
        includedSkills: exists
          ? prev.includedSkills.filter((s) => s !== skillName)
          : [...prev.includedSkills, skillName],
      };
    });
  };

  const toggleCert = (certId: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.includedCertificationIds.includes(certId);
      return {
        ...prev,
        includedCertificationIds: exists
          ? prev.includedCertificationIds.filter((c) => c !== certId)
          : [...prev.includedCertificationIds, certId],
      };
    });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.sectionOrder.length) return prev;
      const nextOrder = [...prev.sectionOrder];
      const [moved] = nextOrder.splice(index, 1);
      nextOrder.splice(target, 0, moved);
      return { ...prev, sectionOrder: nextOrder };
    });
  };

  const handleDownloadPdf = async () => {
    setBusyFormat("pdf");
    try {
      const blob = generateCvPdfBlob(exportDoc);
      const filename = buildCvExportFilename(exportDoc, "pdf");
      triggerBlobDownload(blob, filename);
      onExportToast?.(`PDF exportado: ${filename}`, "success");
    } catch (err) {
      console.error("PDF export error:", err);
      onExportToast?.("No se pudo generar el archivo PDF.", "error");
    } finally {
      setBusyFormat(null);
    }
  };

  const handleDownloadDocx = async () => {
    setBusyFormat("docx");
    try {
      const blob = await generateCvDocxBlob(exportDoc);
      const filename = buildCvExportFilename(exportDoc, "docx");
      triggerBlobDownload(blob, filename);
      onExportToast?.(
        `Word exportado (${filename}), compatible con Microsoft Word y Google Docs.`,
        "success"
      );
    } catch (err) {
      console.error("DOCX export error:", err);
      onExportToast?.("No se pudo generar el archivo Word (.docx).", "error");
    } finally {
      setBusyFormat(null);
    }
  };

  const handleDownloadMarkdown = () => {
    setBusyFormat("md");
    try {
      const md = generateCvMarkdown(exportDoc);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const filename = buildCvExportFilename(exportDoc, "md");
      triggerBlobDownload(blob, filename);
      onExportToast?.(`Markdown descargado: ${filename}`, "success");
    } catch (err) {
      console.error("Markdown export error:", err);
      onExportToast?.("No se pudo generar el archivo Markdown.", "error");
    } finally {
      setBusyFormat(null);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      const md = generateCvMarkdown(exportDoc);
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      onExportToast?.("CV copiado en formato Markdown al portapapeles.", "success");
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      onExportToast?.("No se pudo copiar al portapapeles.", "error");
    }
  };

  const setTemplate = (template: CvTemplateId) => {
    setDraft((prev) => (prev ? { ...prev, template } : prev));
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#2B1810]/60 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-export-modal-title"
    >
      <div className="w-full max-w-7xl h-[94vh] bg-canvas border border-border rounded-[12px] shadow-lg flex flex-col overflow-hidden">
        {/* Top Studio Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-border bg-panel flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-accent shrink-0" />
              <h2
                id="cv-export-modal-title"
                className="font-heading text-[20px] leading-[1.2] tracking-[-0.01em] font-semibold text-text-primary truncate"
              >
                Exportar CV
              </h2>
            </div>
            <p className="font-mono text-[12px] text-text-secondary mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
              <span>
                {draft.offerContext
                  ? `Enfocado a ${draft.offerContext.company} · ${draft.offerContext.role}`
                  : "Desde Experiencia Laboral"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {exportDoc.experiences.length} experiencias · {totalBulletsSelected} viñetas
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Template Switcher */}
            <div
              className="inline-flex items-center p-0.5 rounded-[9px] bg-canvas border border-border"
              role="group"
              aria-label="Plantilla de CV"
            >
              <button
                type="button"
                onClick={() => setTemplate("ats")}
                className={`px-2.5 py-1 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.template === "ats"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                ATS Limpia
              </button>
              <button
                type="button"
                onClick={() => setTemplate("executive")}
                className={`px-2.5 py-1 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.template === "executive"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Ejecutiva
              </button>
            </div>

            {/* Language Switcher */}
            <div
              className="inline-flex items-center p-0.5 rounded-[9px] bg-canvas border border-border"
              role="group"
              aria-label="Idioma del documento"
            >
              <button
                type="button"
                onClick={() => setDraft((p) => (p ? { ...p, language: "es" } : p))}
                className={`px-2 py-1 font-mono text-[12px] font-medium rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.language === "es"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setDraft((p) => (p ? { ...p, language: "en" } : p))}
                className={`px-2 py-1 font-mono text-[12px] font-medium rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.language === "en"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                EN
              </button>
            </div>

            {/* Export Buttons */}
            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={handleDownloadPdf}
              className="px-3.5 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busyFormat === "pdf" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Descargar PDF</span>
            </button>

            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={handleDownloadDocx}
              title="Compatible con Microsoft Word y Google Docs"
              className="px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busyFormat === "docx" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-text-secondary" />
              )}
              <span>Word (.docx)</span>
            </button>

            <div className="inline-flex items-center rounded-[6px] border border-border-strong bg-transparent overflow-hidden shrink-0">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="px-2.5 py-1.5 hover:bg-accent-subtle text-text-primary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                title="Copiar en formato Markdown"
              >
                {copiedMd ? (
                  <Check className="w-3.5 h-3.5 text-accent" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-text-secondary" />
                )}
                <span>{copiedMd ? "Copiado" : "Copiar MD"}</span>
              </button>
              <div className="w-px h-4 bg-border" />
              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={handleDownloadMarkdown}
                className="px-2.5 py-1.5 hover:bg-accent-subtle text-text-primary text-[13px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                title="Descargar archivo .md"
              >
                <FileCode2 className="w-3.5 h-3.5 text-text-secondary" />
                <span>.md</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[6px] text-text-secondary hover:text-text-primary hover:bg-accent-subtle transition-colors shrink-0 cursor-pointer"
              aria-label="Cerrar exportador"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Split Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Content Selection */}
          <aside className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-border bg-panel flex flex-col min-h-0 max-h-[45vh] lg:max-h-none">
            <div className="px-4 pt-3 pb-2 border-b border-border flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  { id: "experiences", label: "Experiencias" },
                  { id: "profile", label: "Encabezado" },
                  { id: "extras", label: "Skills y Orden" },
                  ...(offer ? [{ id: "validation", label: "Validar IA" }] : []),
                ] as { id: CuratorTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-accent-subtle text-accent"
                      : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {draft.tailoredSummarySuggestion &&
                activeTab !== "profile" &&
                draft.summary.trim() !== draft.tailoredSummarySuggestion.trim() && (
                  <div className="p-3 rounded-[8px] bg-elevated border border-border-strong space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-text-primary">
                        <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>Resumen adaptado sugerido para esta oferta</span>
                      </span>
                    </div>
                    <p className="text-[12px] text-text-secondary line-clamp-2 leading-[1.45]">
                      {draft.tailoredSummarySuggestion}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) =>
                            p && p.tailoredSummarySuggestion
                              ? { ...p, summary: p.tailoredSummarySuggestion }
                              : p
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[12px] font-semibold transition-colors cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Aplicar a esta exportación</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("profile")}
                        className="px-2.5 py-1 rounded-[6px] border border-border text-[12px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                      >
                        Revisar en Encabezado
                      </button>
                    </div>
                  </div>
                )}

              {activeTab === "experiences" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyExperienceBulkPreset("cv_only")}
                        className="px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Solo marcados CV
                      </button>
                      <button
                        type="button"
                        onClick={() => applyExperienceBulkPreset("all")}
                        className="px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Incluir todo
                      </button>
                      <button
                        type="button"
                        onClick={() => applyExperienceBulkPreset("none")}
                        className="px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border text-text-secondary hover:text-text-primary text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Limpiar
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showTechnologiesPerRole}
                        onChange={(e) =>
                          setDraft((p) =>
                            p ? { ...p, showTechnologiesPerRole: e.target.checked } : p
                          )
                        }
                        className="rounded border-border-strong bg-elevated accent-accent"
                      />
                      <span>Stack por rol</span>
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[13px] text-text-secondary cursor-pointer">
                    <span>Mostrar también logros ocultos del CV (solo Bitácora)</span>
                    <input
                      type="checkbox"
                      checked={draft.includePrivateLogs}
                      onChange={(e) =>
                        setDraft((p) =>
                          p ? { ...p, includePrivateLogs: e.target.checked } : p
                        )
                      }
                      className="rounded border-border-strong bg-elevated accent-accent"
                    />
                  </label>

                  {activeExperiences.length === 0 ? (
                    <div className="p-6 border border-dashed border-border-strong rounded-[9px] bg-elevated text-center space-y-2">
                      <p className="font-heading text-[16px] font-semibold text-text-primary">
                        Aún no tienes experiencias laborales cargadas
                      </p>
                      <p className="text-[13px] text-text-secondary">
                        Agrega al menos una experiencia o importa tu CV para construir la salida en PDF, Word o Markdown.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeExperiences.map((exp) => {
                        const isChecked = draft.includedExperienceIds.includes(exp.id);
                        const isExpanded = Boolean(expandedExpIds[exp.id]);
                        const selectableBullets = getExperienceSelectableBullets(
                          exp,
                          activeLogs,
                          draft.includePrivateLogs
                        );
                        const selectedBulletsSet = new Set(
                          draft.includedBulletIdsByExp[exp.id] || []
                        );
                        const selectedCount = selectableBullets.filter((b) =>
                          selectedBulletsSet.has(b.id)
                        ).length;

                        return (
                          <div
                            key={exp.id}
                            className="border border-border rounded-[9px] bg-elevated shadow-sm overflow-hidden"
                          >
                            <div className="px-3 py-2.5 flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleExperience(exp.id)}
                                className="mt-1 rounded border-border-strong bg-elevated accent-accent cursor-pointer"
                                aria-label={`Incluir ${exp.role} en ${exp.company}`}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedExpIds((prev) => ({
                                    ...prev,
                                    [exp.id]: !prev[exp.id],
                                  }))
                                }
                                className="flex-1 text-left min-w-0 cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-heading text-[15px] font-semibold text-text-primary truncate">
                                    {exp.role}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[12px] tabular-nums text-text-secondary">
                                    <span>
                                      {selectedCount}/{selectableBullets.length}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    )}
                                  </div>
                                </div>
                                <p className="font-mono text-[12px] text-text-secondary truncate">
                                  {exp.company} ·{" "}
                                  {formatExperiencePeriod(exp, { language: draft.language })}
                                  {(parallelMarkings.parallelExperienceIds.includes(exp.id) ||
                                    parallelMarkings.parallelOrganizationKeys.includes(
                                      normalizeOrganizationKey(exp.company)
                                    )) && (
                                    <span className="ml-1.5 text-accent font-medium">
                                      ·{" "}
                                      {draft.language === "en"
                                        ? "Parallel Activity"
                                        : "Actividad paralela"}
                                    </span>
                                  )}
                                </p>
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="px-3 pb-3 pt-2 border-t border-border space-y-1.5 bg-canvas/60">
                                {selectableBullets.length === 0 ? (
                                  <p className="text-[12px] text-text-muted italic">
                                    Sin viñetas disponibles para mostrar.
                                  </p>
                                ) : (
                                  selectableBullets.map((b) => {
                                    const bChecked = selectedBulletsSet.has(b.id);
                                    return (
                                      <label
                                        key={b.id}
                                        className="flex items-start gap-2 text-[13px] text-text-primary cursor-pointer py-0.5"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={bChecked}
                                          onChange={() => toggleBullet(exp.id, b.id)}
                                          className="mt-1 rounded border-border-strong bg-elevated accent-accent shrink-0"
                                        />
                                        <span className="leading-[1.45] flex-1">
                                          {b.text}
                                          {!b.isIncludedInCv && (
                                            <span className="ml-1.5 font-mono text-[11px] text-text-secondary">
                                              (Solo Bitácora)
                                            </span>
                                          )}
                                        </span>
                                      </label>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeTab === "profile" && (
                <div className="space-y-3">
                  <p className="text-[13px] text-text-secondary">
                    Ajusta estos datos solo para esta exportación sin modificar tu perfil guardado.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Nombre Completo
                      </label>
                      <input
                        type="text"
                        value={draft.contact.name}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? { ...p, contact: { ...p.contact, name: e.target.value } }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Titular Profesional
                      </label>
                      <input
                        type="text"
                        value={draft.contact.headline}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? {
                                  ...p,
                                  contact: { ...p.contact, headline: e.target.value },
                                }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Correo Electrónico
                      </label>
                      <input
                        type="email"
                        value={draft.contact.email}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? { ...p, contact: { ...p.contact, email: e.target.value } }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Teléfono
                      </label>
                      <input
                        type="text"
                        value={draft.contact.phone}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? { ...p, contact: { ...p.contact, phone: e.target.value } }
                              : p
                          )
                        }
                        placeholder="+56 9 ..."
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Ubicación
                      </label>
                      <input
                        type="text"
                        value={draft.contact.location}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? {
                                  ...p,
                                  contact: { ...p.contact, location: e.target.value },
                                }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        LinkedIn
                      </label>
                      <input
                        type="text"
                        value={draft.contact.linkedin}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? {
                                  ...p,
                                  contact: { ...p.contact, linkedin: e.target.value },
                                }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        GitHub
                      </label>
                      <input
                        type="text"
                        value={draft.contact.github}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? {
                                  ...p,
                                  contact: { ...p.contact, github: e.target.value },
                                }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
                        Portafolio / Web
                      </label>
                      <input
                        type="text"
                        value={draft.contact.portfolio}
                        onChange={(e) =>
                          setDraft((p) =>
                            p
                              ? {
                                  ...p,
                                  contact: { ...p.contact, portfolio: e.target.value },
                                }
                              : p
                          )
                        }
                        className="w-full bg-elevated border border-border rounded-[6px] px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary">
                        Resumen Profesional
                      </label>
                      {draft.offerContext && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {draft.tailoredSummarySuggestion &&
                            draft.summary.trim() !==
                              draft.tailoredSummarySuggestion.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((p) =>
                                    p && p.tailoredSummarySuggestion
                                      ? {
                                          ...p,
                                          summary: p.tailoredSummarySuggestion,
                                        }
                                      : p
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-accent-subtle border border-border-strong text-[11px] font-semibold text-accent hover:bg-accent hover:text-accent-text transition-colors cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Usar resumen adaptado IA</span>
                              </button>
                            )}
                          {draft.baseSummary !== undefined &&
                            draft.summary.trim() !== draft.baseSummary.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((p) =>
                                    p && p.baseSummary !== undefined
                                      ? { ...p, summary: p.baseSummary }
                                      : p
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border border-border text-[11px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restaurar resumen base</span>
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={draft.summary}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, summary: e.target.value } : p))
                      }
                      placeholder="Resumen breve de tu especialidad, años de experiencia e impacto clave..."
                      className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong leading-[1.5]"
                    />
                    {draft.offerContext && (
                      <p className="mt-1 text-[11.5px] text-text-muted">
                        Solo modifica este documento exportado — tu perfil y CV base permanecen intactos.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "extras" && (
                <div className="space-y-5">
                  {/* Section Order */}
                  <div className="space-y-2">
                    <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                      Orden de secciones
                    </h3>
                    <div className="space-y-1">
                      {draft.sectionOrder.map((sec, idx) => (
                        <div
                          key={sec}
                          className="flex items-center justify-between px-3 py-1.5 rounded-[6px] bg-elevated border border-border text-[13px] text-text-primary"
                        >
                          <span>{SECTION_LABEL_ES[sec]}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSection(idx, -1)}
                              className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-30 cursor-pointer"
                              aria-label={`Subir ${SECTION_LABEL_ES[sec]}`}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.sectionOrder.length - 1}
                              onClick={() => moveSection(idx, 1)}
                              className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-30 cursor-pointer"
                              aria-label={`Bajar ${SECTION_LABEL_ES[sec]}`}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Skills */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                        Habilidades ({draft.includedSkills.length}/{availableSkills.length})
                      </h3>
                      <label className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.groupSkillsByCategory}
                          onChange={(e) =>
                            setDraft((p) =>
                              p ? { ...p, groupSkillsByCategory: e.target.checked } : p
                            )
                          }
                          className="rounded border-border-strong bg-elevated accent-accent"
                        />
                        <span>Agrupar por categoría</span>
                      </label>
                    </div>
                    {availableSkills.length === 0 ? (
                      <p className="text-[13px] text-text-muted italic">
                        No hay habilidades detectadas en tu perfil ni tecnologías en experiencias.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                        {availableSkills.map((sk) => (
                          <label
                            key={sk.name}
                            className="flex items-center gap-2 text-[13px] text-text-primary cursor-pointer py-0.5 truncate"
                          >
                            <input
                              type="checkbox"
                              checked={draft.includedSkills.includes(sk.name)}
                              onChange={() => toggleSkill(sk.name)}
                              className="rounded border-border-strong bg-elevated accent-accent shrink-0"
                            />
                            <span className="truncate">{sk.name}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Certifications */}
                  {availableCerts.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-text-secondary">
                        Certificaciones ({draft.includedCertificationIds.length}/{availableCerts.length})
                      </h3>
                      <div className="space-y-1.5">
                        {availableCerts.map((cert) => (
                          <label
                            key={cert.id}
                            className="flex items-start gap-2 text-[13px] text-text-primary cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={draft.includedCertificationIds.includes(cert.id)}
                              onChange={() => toggleCert(cert.id)}
                              className="mt-0.5 rounded border-border-strong bg-elevated accent-accent shrink-0"
                            />
                            <span>
                              {cert.name}
                              {cert.issuer ? ` · ${cert.issuer}` : ""}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Education & Languages Toggles */}
                  <div className="space-y-2 pt-2 border-t border-border">
                    <label className="flex items-center justify-between text-[13px] text-text-primary cursor-pointer">
                      <span>
                        Incluir Educación ({storedCv?.education?.length || 0})
                      </span>
                      <input
                        type="checkbox"
                        disabled={!storedCv?.education?.length}
                        checked={draft.includeEducation}
                        onChange={(e) =>
                          setDraft((p) =>
                            p ? { ...p, includeEducation: e.target.checked } : p
                          )
                        }
                        className="rounded border-border-strong bg-elevated accent-accent"
                      />
                    </label>
                    <label className="flex items-center justify-between text-[13px] text-text-primary cursor-pointer">
                      <span>
                        Incluir Idiomas ({storedCv?.languages?.length || 0})
                      </span>
                      <input
                        type="checkbox"
                        disabled={!storedCv?.languages?.length}
                        checked={draft.includeLanguages}
                        onChange={(e) =>
                          setDraft((p) =>
                            p ? { ...p, includeLanguages: e.target.checked } : p
                          )
                        }
                        className="rounded border-border-strong bg-elevated accent-accent"
                      />
                    </label>
                  </div>
                </div>
              )}

              {activeTab === "validation" && offer && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-text-muted">
                      {appLanguage === "en" ? "Monthly AI Quota" : "Cuota mensual IA"}
                    </span>
                    <OfferQuotaBadge
                      quota={modalQuota}
                      language={appLanguage}
                      onRefresh={() => void handleRefreshModalQuota()}
                      isRefreshing={isRefreshingModalQuota}
                      compact
                    />
                  </div>
                  <OfferCvValidationPanel
                    validation={modalValidation}
                    isStale={isModalValidationStale}
                    isBusy={isValidatingModalCv}
                    canValidate={canValidateInModal}
                    disabledReason={
                      !hasOfferContextForValidation
                        ? appLanguage === "en"
                          ? "The offer needs a description or requirements to audit the CV."
                          : "La oferta necesita descripción o requisitos para validar el CV."
                        : isOfferQuotaExhausted(modalQuota)
                          ? formatMonthlyQuotaExceededMessage({
                              quota: modalQuota,
                              language: appLanguage,
                              context: "validate_cv",
                            })
                          : undefined
                    }
                    errorMessage={modalValidationError}
                    onRunValidation={handleRunModalValidation}
                    language={appLanguage}
                    compact
                    scopeNote={
                      appLanguage === "en"
                        ? "Local draft/PDF audit only: runs against this modal's live preview and does not overwrite the saved offer audit."
                        : "Validación local del borrador/PDF actual: evalúa esta vista previa y no sobrescribe la validación guardada en la oferta."
                    }
                  />
                </div>
              )}
            </div>
          </aside>

          {/* Right Panel: Live Paper Preview */}
          <section className="lg:col-span-7 bg-canvas flex flex-col min-h-0">
            <div className="px-4 py-2 border-b border-border flex items-center justify-between font-mono text-[12px] text-text-secondary shrink-0">
              <span className="tabular-nums">
                Vista previa en vivo ·{" "}
                {draft.template === "executive" ? "Plantilla Ejecutiva" : "Plantilla ATS Limpia"}
              </span>
              <div className="inline-flex items-center gap-1">
                {([85, 100, 115] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setZoom(level)}
                    className={`px-2 py-0.5 rounded-[4px] font-mono text-[12px] tabular-nums transition-colors cursor-pointer ${
                      zoom === level
                        ? "bg-accent-subtle text-accent"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {level}%
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {displayedOverlapConflicts.length > 0 && (
                <div className="max-w-[740px] mx-auto w-full">
                  <TimelineOverlapBanner
                    conflicts={displayedOverlapConflicts}
                    parallelConfig={draft.parallelHandlingMode}
                    onPrioritizeOrganization={handlePrioritizeOrgInDraft}
                    onKeepBothParallel={handleKeepBothParallelInDraft}
                    onToggleExperienceItem={(conflict, expId) =>
                      toggleExperience(expId, conflict)
                    }
                    onToggleAchievementItem={(conflict, bulletId, expId) => {
                      if (expId) toggleBullet(expId, bulletId, conflict);
                    }}
                    onResetConflictToManual={handleResetConflictInDraft}
                    language={draft.language}
                  />
                </div>
              )}
              <CvPaperPreview doc={exportDoc} zoom={zoom} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
