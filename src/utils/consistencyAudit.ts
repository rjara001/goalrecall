import {
  AuditDimension,
  AuditDismissal,
  AuditEntityRef,
  AuditFinding,
  AuditSeverity,
  AuditSummaryStats,
  CareerGoal,
  ExtractedCvData,
  JobOffer,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  WorkExperience,
} from "../types";
import { normalizeExperiencePeriod } from "./experienceDateUtils";
import {
  buildOverlapSelectableItems,
  detectTimelineOverlaps,
  findConflictResolution,
  formatMonthIndex,
  formatOverlapPeriodLabel,
  getReferenceMonthIndex,
  isPersonalProjectsOrganization,
  normalizeOrganizationKey,
  parseDateTokenToMonthSpan,
  resolveItemMonthSpan,
} from "./overlapDetector";

export interface ConsistencyAuditInput {
  user: UserProfile | null;
  experiences: WorkExperience[];
  deletedExperiences?: WorkExperience[];
  logs: LogEntry[];
  deletedLogs?: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
  careerGoals: CareerGoal[];
  jobOffers?: JobOffer[];
  storedCv?: ExtractedCvData | null;
  referenceDate?: Date;
  language?: string;
}

const SEVERITY_WEIGHT: Record<AuditSeverity, number> = {
  critical: 0,
  warning: 1,
  suggestion: 2,
};

const DIMENSION_WEIGHT: Record<AuditDimension, number> = {
  dates: 0,
  links: 1,
  achievements: 2,
  concepts: 3,
};

const PLACEHOLDER_IMPACT_PATTERNS = [
  /^(n\/a|na|tbd|por definir|pendiente|sin definir|none|-+|_+|\.\.\.|pendiente de metricas?)$/i,
  /^impacto por definir$/i,
  /^sin impacto$/i,
];

const IMPACT_METRIC_REGEX =
  /(\d+%|\$\s*\d+|\d+\s*(?:x|ms|s|seg|min|h|hrs?|horas?|dias?|días?|semanas?|mes(?:es)?|usuarios?|clientes?|leads?|reqs?|rps|qps|k|m|mm|usd|eur|clp|mxn)\b|\+\s*\d+|\-\s*\d+|#\d+)/i;

const ACTION_RESULT_REGEX =
  /\b(reduj[eo]|aument[oó]|mejor[oó]|optimic[eé]|aceler[oó]|ahorr[oó]|elimin[oó]|increment[oó]|escal[oó]|automatiz[oó]|disminuy[oó]|reduced|increased|improved|cut|saved|boosted|accelerated|eliminated|automated|grew)\b/i;

const TECH_STOPWORDS = new Set([
  "git",
  "sql",
  "api",
  "apis",
  "rest",
  "ci",
  "cd",
  "ci/cd",
  "agile",
  "scrum",
  "kanban",
  "qa",
  "ux",
  "ui",
  "b2b",
  "b2c",
  "saas",
  "mvp",
  "kpi",
  "kpis",
  "okr",
  "okrs",
  "testing",
  "frontend",
  "backend",
  "fullstack",
  "full stack",
  "devops",
  "cloud",
  "web",
  "mobile",
]);

function normalizeText(value?: string | null): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTagToken(raw?: string | null): string {
  return normalizeText((raw || "").replace(/^#+/, "")).trim();
}

function hashFingerprint(parts: Array<string | number | boolean | undefined | null>): string {
  const input = parts.map((p) => (p === undefined || p === null ? "" : String(p))).join("|");
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function makeFindingKey(ruleId: string, entities: AuditEntityRef[]): string {
  const entityTokens = entities
    .map((e) => `${e.kind}:${e.id}`)
    .sort()
    .join("+");
  return `${ruleId}__${entityTokens || "global"}`;
}

function buildFinding(params: {
  ruleId: string;
  severity: AuditSeverity;
  dimension: AuditDimension;
  source?: "deterministic" | "ai";
  title: string;
  explanation: string;
  recommendation: string;
  periodLabel?: string;
  entities: AuditEntityRef[];
  fingerprintParts: Array<string | number | boolean | undefined | null>;
  quickFix?: AuditFinding["quickFix"];
}): AuditFinding {
  const findingKey = makeFindingKey(params.ruleId, params.entities);
  const fingerprint = hashFingerprint([findingKey, ...params.fingerprintParts]);
  return {
    id: `${findingKey}__${fingerprint}`,
    ruleId: params.ruleId,
    findingKey,
    fingerprint,
    severity: params.severity,
    dimension: params.dimension,
    source: params.source || "deterministic",
    title: params.title,
    explanation: params.explanation,
    recommendation: params.recommendation,
    periodLabel: params.periodLabel,
    entities: params.entities,
    quickFix: params.quickFix,
  };
}

function tokenizeWords(text: string): string[] {
  return normalizeText(text)
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenizeWords(a));
  const setB = new Set(tokenizeWords(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  setA.forEach((word) => {
    if (setB.has(word)) intersection += 1;
  });
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function buildExpRef(exp: WorkExperience, language = "es"): AuditEntityRef {
  const norm = normalizeExperiencePeriod(exp);
  const period = exp.isCurrent
    ? `${norm.startDate || "?"} – ${language === "en" ? "Present" : "Actualidad"}`
    : norm.endDate
      ? `${norm.startDate || "?"} – ${norm.endDate}`
      : norm.startDate || "";
  return {
    kind: "experience",
    id: exp.id,
    label: `${exp.company} · ${exp.role}`,
    sublabel: period || undefined,
  };
}

function buildLogRefWithOptions(
  log: LogEntry,
  preserveFullTitle: boolean
): AuditEntityRef {
  const fullTitle = typeof log.title === "string" ? log.title.trim() : "";
  const snippet = preserveFullTitle
    ? fullTitle
    : fullTitle.length > 72
      ? `${fullTitle.slice(0, 69)}...`
      : fullTitle;
  return {
    kind: "log",
    id: log.id,
    label: snippet || log.project || "Logro sin título",
    sublabel: [log.client, log.date].filter(Boolean).join(" · ") || undefined,
  };
}

function buildLogRef(log: LogEntry): AuditEntityRef {
  return buildLogRefWithOptions(log, false);
}

function buildFullLogRef(log: LogEntry): AuditEntityRef {
  return buildLogRefWithOptions(log, true);
}

function buildProductRef(product: Product): AuditEntityRef {
  return {
    kind: "product",
    id: product.id,
    label: product.title,
    sublabel: product.isPublic ? "Público" : "Privado",
  };
}

function buildCertRef(cert: TechnicalCertification): AuditEntityRef {
  return {
    kind: "certification",
    id: cert.id,
    label: cert.name,
    sublabel: [cert.issuer, cert.issueDate].filter(Boolean).join(" · ") || undefined,
  };
}

function buildGoalRef(goal: CareerGoal): AuditEntityRef {
  return {
    kind: "career_goal",
    id: goal.id,
    label: goal.title,
    sublabel: goal.status,
  };
}

/**
 * Checks whether a log's date looks like an exact full ISO date (YYYY-MM-DD) or month-year.
 */
function parseLogMonthIndex(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parsed = parseDateTokenToMonthSpan(dateStr);
  return parsed ? parsed.startMonthIndex : null;
}

function monthIndexToIsoDate(
  monthIndex: number,
  preferredDay = 15,
  maxIsoDay?: string
): string {
  const year = Math.floor(monthIndex / 12);
  const monthZero = ((monthIndex % 12) + 12) % 12;
  const daysInMonth = new Date(Date.UTC(year, monthZero + 1, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, preferredDay), daysInMonth);
  const candidate = `${year}-${String(monthZero + 1).padStart(2, "0")}-${String(safeDay).padStart(
    2,
    "0"
  )}`;
  if (maxIsoDay && candidate > maxIsoDay && candidate.slice(0, 7) === maxIsoDay.slice(0, 7)) {
    return maxIsoDay;
  }
  return candidate;
}

function buildAlignLogsToRangeQuickFix(params: {
  exp: WorkExperience;
  expPeriod: string;
  startMonthIndex: number;
  endMonthIndex: number;
  isOngoing: boolean;
  groupLogs: LogEntry[];
  nowMonthIndex: number;
  nowIsoDay: string;
}): AuditFinding["quickFix"] | undefined {
  const {
    exp,
    expPeriod,
    startMonthIndex,
    endMonthIndex,
    isOngoing,
    groupLogs,
    nowMonthIndex,
    nowIsoDay,
  } = params;

  const cappedEndMonth = isOngoing
    ? Math.min(endMonthIndex, nowMonthIndex)
    : endMonthIndex;

  if (startMonthIndex > cappedEndMonth || startMonthIndex > nowMonthIndex || groupLogs.length === 0) {
    return undefined;
  }

  const sortedLogs = [...groupLogs].sort((a, b) => {
    const orderA = typeof a.sortOrder === "number" ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const orderB = typeof b.sortOrder === "number" ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    const createdDiff = (a.createdAt || 0) - (b.createdAt || 0);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });

  const spanMonths = Math.max(0, cappedEndMonth - startMonthIndex);
  const updates = sortedLogs.map((log, idx) => {
    const dayMatch = log.date?.match(/^\d{4}-\d{2}-(\d{2})/);
    const preferredDay = dayMatch ? Number(dayMatch[1]) : 15;

    let targetMonth = startMonthIndex;
    if (sortedLogs.length === 1) {
      const logMonth = parseLogMonthIndex(log.date);
      targetMonth =
        logMonth !== null && logMonth < startMonthIndex ? startMonthIndex : cappedEndMonth;
    } else if (spanMonths > 0) {
      targetMonth =
        startMonthIndex + Math.round((idx / (sortedLogs.length - 1)) * spanMonths);
    }

    return {
      logId: log.id,
      currentDate: log.date,
      targetDate: monthIndexToIsoDate(targetMonth, preferredDay || 15, nowIsoDay),
    };
  });

  const firstTarget = updates[0]?.targetDate;
  const lastTarget = updates[updates.length - 1]?.targetDate;

  return {
    id: `fix_align_logs_${exp.id}`,
    label:
      updates.length === 1
        ? `Encasillar en ${expPeriod}`
        : `Encasillar ${updates.length} logros (${expPeriod})`,
    description:
      updates.length === 1
        ? `Ajusta la fecha de este logro al rango ${expPeriod} (${firstTarget}).`
        : `Distribuye las fechas de estos ${updates.length} logros dentro de ${expPeriod} (${firstTarget} … ${lastTarget}).`,
    action: {
      type: "align_logs_to_experience_range",
      experienceId: exp.id,
      experienceLabel: `${exp.company} · ${exp.role}`,
      periodLabel: expPeriod,
      updates,
    },
  };
}

/**
 * Audits all 4 dimensions deterministically without mutating any vault entities.
 */
export function runConsistencyAudit(input: ConsistencyAuditInput): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const referenceDate = input.referenceDate ?? new Date();
  const language = input.language || "es";
  const nowMonthIndex = getReferenceMonthIndex(referenceDate);
  const nowIsoDay = referenceDate.toISOString().slice(0, 10);

  const activeExperiences = input.experiences.filter((e) => !e.deletedAt);
  const deletedExperienceIds = new Set(
    (input.deletedExperiences || []).map((e) => e.id)
  );
  const experienceById = new Map<string, WorkExperience>(
    activeExperiences.map((e) => [e.id, e])
  );

  const activeLogs = input.logs.filter((l) => !l.deletedAt);
  const deletedLogIds = new Set((input.deletedLogs || []).map((l) => l.id));
  const logById = new Map<string, LogEntry>(activeLogs.map((l) => [l.id, l]));

  const certById = new Map<string, TechnicalCertification>(
    input.certifications.map((c) => [c.id, c])
  );

  // =========================================================================
  // DIMENSIÓN 1: Fechas imposibles, huecos y solapamientos temporales
  // =========================================================================
  const nonPersonalSpans: Array<{
    exp: WorkExperience;
    startMonthIndex: number;
    endMonthIndex: number;
    isOngoing: boolean;
  }> = [];

  for (const exp of activeExperiences) {
    const isPersonal = isPersonalProjectsOrganization(
      exp.company,
      exp.isPersonalProjects
    );
    const norm = normalizeExperiencePeriod(exp);
    const parsedStart = norm.startDate ? parseDateTokenToMonthSpan(norm.startDate) : null;
    const parsedEnd = norm.endDate ? parseDateTokenToMonthSpan(norm.endDate) : null;

    if (!norm.startDate && !isPersonal) {
      findings.push(
        buildFinding({
          ruleId: "exp_missing_start_date",
          severity: "warning",
          dimension: "dates",
          title: `Experiencia sin fecha de inicio: ${exp.company}`,
          explanation: `La experiencia "${exp.role}" en ${exp.company} no tiene una fecha de inicio registrada.`,
          recommendation:
            "Edita la experiencia para indicar al menos mes y año de inicio y evitar saltos en la línea de tiempo.",
          entities: [buildExpRef(exp, language)],
          fingerprintParts: [exp.company, exp.role, exp.startDate, exp.endDate, exp.isCurrent],
        })
      );
    } else if (norm.startDate && !parsedStart && !isPersonal) {
      findings.push(
        buildFinding({
          ruleId: "exp_unparseable_date",
          severity: "warning",
          dimension: "dates",
          title: `Formato de fecha ambiguo en ${exp.company}`,
          explanation: `La fecha de inicio "${exp.startDate}" no sigue un formato reconocible (ej. "Oct 2024" o "2024-10").`,
          recommendation:
            "Normaliza la fecha en el editor para asegurar ordenación cronológica correcta y detección de solapamientos.",
          entities: [buildExpRef(exp, language)],
          fingerprintParts: [exp.startDate, exp.endDate],
        })
      );
    }

    if (exp.isCurrent && exp.endDate && exp.endDate.trim() !== "") {
      const normalizedEndToken = normalizeExperiencePeriod({
        startDate: exp.startDate,
        endDate: exp.endDate,
        isCurrent: false,
      });
      if (!normalizedEndToken.isCurrent) {
        findings.push(
          buildFinding({
            ruleId: "exp_current_with_end_date",
            severity: "warning",
            dimension: "dates",
            title: `Rol marcado como actual pero con fecha de fin (${exp.company})`,
            explanation: `La experiencia en ${exp.company} tiene "isCurrent" activo y además una fecha de cierre "${exp.endDate}".`,
            recommendation:
              "Abre la experiencia y define si sigue vigente (dejando el fin vacío) o desmarca el rol como actual.",
            entities: [buildExpRef(exp, language)],
            fingerprintParts: [exp.isCurrent, exp.endDate],
          })
        );
      }
    }

    if (parsedStart && parsedStart.startMonthIndex > nowMonthIndex + 1) {
      findings.push(
        buildFinding({
          ruleId: "exp_future_start_date",
          severity: "critical",
          dimension: "dates",
          title: `Fecha de inicio futura en ${exp.company}`,
          explanation: `La experiencia en ${exp.company} inicia en "${norm.startDate}", posterior al mes actual.`,
          recommendation:
            "Verifica el año de inicio en el editor de experiencias; si es un plan futuro, muévelo a Metas de Carrera.",
          entities: [buildExpRef(exp, language)],
          fingerprintParts: [norm.startDate, nowMonthIndex],
        })
      );
    }

    if (parsedStart && parsedEnd && !norm.isCurrent) {
      if (parsedStart.startMonthIndex > parsedEnd.endMonthIndex) {
        findings.push(
          buildFinding({
            ruleId: "exp_inverted_dates",
            severity: "critical",
            dimension: "dates",
            title: `Rango de fechas invertido en ${exp.company}`,
            explanation: `La fecha de inicio (${norm.startDate}) es posterior a la fecha de fin (${norm.endDate}).`,
            recommendation:
              "Corrige las fechas de inicio y término en el editor para mantener una cronología válida.",
            periodLabel: `${norm.startDate} – ${norm.endDate}`,
            entities: [buildExpRef(exp, language)],
            fingerprintParts: [norm.startDate, norm.endDate],
          })
        );
      }
    }

    if (parsedStart && !isPersonal) {
      const resolved = resolveItemMonthSpan(
        {
          kind: "experience",
          startDate: exp.startDate,
          endDate: exp.endDate,
          isCurrent: exp.isCurrent,
        },
        nowMonthIndex
      );
      if (resolved) {
        nonPersonalSpans.push({
          exp,
          startMonthIndex: resolved.startMonthIndex,
          endMonthIndex: resolved.endMonthIndex,
          isOngoing: resolved.isOngoing,
        });
      }
    }
  }

  // Chronological gaps > 3 months between non-personal experiences -> strictly "suggestion"
  if (nonPersonalSpans.length >= 2) {
    const sortedSpans = [...nonPersonalSpans].sort(
      (a, b) => a.startMonthIndex - b.startMonthIndex
    );
    let maxCoveredEnd = sortedSpans[0].endMonthIndex;
    let prevExpForGap = sortedSpans[0].exp;

    for (let i = 1; i < sortedSpans.length; i++) {
      const curr = sortedSpans[i];
      const gapMonths = curr.startMonthIndex - maxCoveredEnd - 1;
      if (gapMonths > 3) {
        const gapPeriod = formatOverlapPeriodLabel(
          maxCoveredEnd + 1,
          curr.startMonthIndex - 1,
          false,
          language
        );
        findings.push(
          buildFinding({
            ruleId: "timeline_employment_gap",
            severity: "suggestion",
            dimension: "dates",
            title: `Brecha cronológica de ${gapMonths} meses entre empleos`,
            explanation: `Entre el cierre de ${prevExpForGap.company} y el inicio de ${curr.exp.company} hay ${gapMonths} meses (${gapPeriod}) sin experiencia registrada. Es normal si fue pausa, estudio o freelance.`,
            recommendation:
              "Si realizaste consultoría, formación o proyectos propios en ese lapso, puedes documentarlo o silenciar este recordatorio.",
            periodLabel: gapPeriod,
            entities: [buildExpRef(prevExpForGap, language), buildExpRef(curr.exp, language)],
            fingerprintParts: [maxCoveredEnd, curr.startMonthIndex],
          })
        );
      }
      if (curr.endMonthIndex >= maxCoveredEnd) {
        maxCoveredEnd = curr.endMonthIndex;
        prevExpForGap = curr.exp;
      }
    }
  }

  // Overlaps across distinct companies -> respect parallel curation and surface as "suggestion"
  // Only experiences define timeline overlaps ("la experiencia manda"); unlinked logs never create overlaps.
  const selectableItems = buildOverlapSelectableItems({
    experiences: activeExperiences,
    logs: [],
    selectedExperienceIds: activeExperiences.map((e) => e.id),
    selectedLogIds: [],
  });
  const { conflicts: overlapConflicts } = detectTimelineOverlaps(selectableItems, {
    language,
    referenceDate,
  });

  for (const conflict of overlapConflicts) {
    const involvedExpIds = new Set<string>();
    const entities: AuditEntityRef[] = [];
    for (const org of conflict.organizations) {
      for (const expItem of org.experiences) {
        if (!involvedExpIds.has(expItem.id)) {
          involvedExpIds.add(expItem.id);
          const expObj = experienceById.get(expItem.id);
          if (expObj) entities.push(buildExpRef(expObj, language));
        }
      }
    }
    // If conflict came purely from unlinked logs, include up to 2 logs
    if (entities.length < 2) {
      for (const org of conflict.organizations) {
        const firstLogId = org.logIds[0];
        if (firstLogId) {
          const logObj = logById.get(firstLogId);
          if (logObj) entities.push(buildLogRef(logObj));
        }
      }
    }

    const conflictExpIds = conflict.organizations.flatMap((o) => o.experienceIds);
    const conflictOrgKeys = new Set(conflict.organizations.map((o) => o.organizationKey));
    const alreadyCuratedInOffer = (input.jobOffers || []).some((offer) => {
      const config = offer.tailoredSelection?.parallelHandlingMode;
      if (!config) return false;
      const resolution = findConflictResolution(conflict, config);
      if (
        resolution &&
        (resolution.mode === "explicit_parallel" || resolution.mode === "prioritize_one")
      ) {
        return true;
      }
      return (
        (config.parallelExperienceIds || []).some((id) => conflictExpIds.includes(id)) ||
        (config.parallelOrganizationKeys || []).some((k) =>
          conflictOrgKeys.has(normalizeOrganizationKey(k))
        )
      );
    });
    const orgNames = conflict.organizations.map((o) => o.displayName).join(" y ");

    if (!alreadyCuratedInOffer) {
      findings.push(
        buildFinding({
          ruleId: "timeline_parallel_overlap",
          severity: "suggestion",
          dimension: "dates",
          title: `Actividad paralela detectada (${conflict.periodLabel})`,
          explanation: `Coexisten fechas de ${orgNames} durante ${conflict.periodLabel}. GoalRecall permite registrar actividad simultánea real, y te lo recuerda aquí para revisar que las fechas sean intencionales.`,
          recommendation:
            "Si ambas etapas fueron reales (ej. rol principal + consultoría), puedes mantenerlas intactas y usar la curaduría temporal al exportar tu CV o silenciar este aviso.",
          periodLabel: conflict.periodLabel,
          entities,
          fingerprintParts: [conflict.id, conflict.periodLabel, orgNames],
        })
      );
    }
  }

  // Log entry date vs linked WorkExperience date range (with +/- 1 month border tolerance)
  const futureLogsByDate = new Map<string, LogEntry[]>();
  const outOfRangeByExpId = new Map<
    string,
    {
      exp: WorkExperience;
      expPeriod: string;
      startMonthIndex: number;
      endMonthIndex: number;
      isOngoing: boolean;
      logs: LogEntry[];
    }
  >();

  for (const log of activeLogs) {
    const logMonth = parseLogMonthIndex(log.date);
    if (log.date && log.date > nowIsoDay) {
      const bucket = futureLogsByDate.get(log.date) || [];
      bucket.push(log);
      futureLogsByDate.set(log.date, bucket);
    }

    if (log.experienceId && experienceById.has(log.experienceId) && logMonth !== null) {
      const parentExp = experienceById.get(log.experienceId)!;
      if (!isPersonalProjectsOrganization(parentExp.company, parentExp.isPersonalProjects)) {
        const expSpan = resolveItemMonthSpan(
          {
            kind: "experience",
            startDate: parentExp.startDate,
            endDate: parentExp.endDate,
            isCurrent: parentExp.isCurrent,
          },
          nowMonthIndex
        );
        if (
          expSpan &&
          (logMonth < expSpan.startMonthIndex - 1 || logMonth > expSpan.endMonthIndex + 1)
        ) {
          const existingGroup = outOfRangeByExpId.get(parentExp.id);
          if (existingGroup) {
            existingGroup.logs.push(log);
          } else {
            outOfRangeByExpId.set(parentExp.id, {
              exp: parentExp,
              expPeriod: formatOverlapPeriodLabel(
                expSpan.startMonthIndex,
                expSpan.endMonthIndex,
                expSpan.isOngoing,
                language
              ),
              startMonthIndex: expSpan.startMonthIndex,
              endMonthIndex: expSpan.endMonthIndex,
              isOngoing: expSpan.isOngoing,
              logs: [log],
            });
          }
        }
      }
    }
  }

  for (const [futureDate, groupLogs] of futureLogsByDate.entries()) {
    if (groupLogs.length === 1) {
      const log = groupLogs[0];
      findings.push(
        buildFinding({
          ruleId: "log_future_date",
          severity: "warning",
          dimension: "dates",
          title: `Logro con fecha futura (${futureDate})`,
          explanation: `El logro "${log.title}" tiene fecha ${futureDate}, posterior al día de hoy.`,
          recommendation:
            "Revisa la fecha exacta del logro para asegurar que no haya un error de año.",
          periodLabel: futureDate,
          entities: [buildFullLogRef(log)],
          fingerprintParts: [futureDate, nowIsoDay],
        })
      );
    } else {
      findings.push(
        buildFinding({
          ruleId: "log_future_date",
          severity: "warning",
          dimension: "dates",
          title: `${groupLogs.length} logros con fecha futura (${futureDate})`,
          explanation: `Hay ${groupLogs.length} logros registrados con fecha ${futureDate}, posterior al día de hoy.`,
          recommendation:
            "Revisa las fechas de estos logros para asegurar que no haya un error de año.",
          periodLabel: futureDate,
          entities: groupLogs.map(buildFullLogRef),
          fingerprintParts: [futureDate, nowIsoDay, ...groupLogs.map((l) => l.id).sort()],
        })
      );
    }
  }

  for (const group of outOfRangeByExpId.values()) {
    const {
      exp: parentExp,
      expPeriod,
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      logs: groupLogs,
    } = group;

    const quickFix = buildAlignLogsToRangeQuickFix({
      exp: parentExp,
      expPeriod,
      startMonthIndex,
      endMonthIndex,
      isOngoing,
      groupLogs,
      nowMonthIndex,
      nowIsoDay,
    });

    if (groupLogs.length === 1) {
      const log = groupLogs[0];
      findings.push(
        buildFinding({
          ruleId: "log_outside_experience_range",
          severity: "warning",
          dimension: "dates",
          title: `Fecha de logro fuera del rango de ${parentExp.company}`,
          explanation: `El logro fechado en ${log.date} está asignado a ${parentExp.company} (${expPeriod}), fuera de su periodo laboral.`,
          recommendation:
            "Verifica si el año del logro es correcto, encasíllalo en el rango laboral o reasígnalo a otra experiencia.",
          periodLabel: log.date,
          entities: [
            buildFullLogRef(log),
            buildExpRef(parentExp, language),
          ],
          fingerprintParts: [
            log.date,
            parentExp.startDate,
            parentExp.endDate,
            parentExp.isCurrent,
          ],
          quickFix,
        })
      );
    } else {
      const uniqueDates = Array.from(
        new Set(groupLogs.map((l) => l.date).filter(Boolean))
      );
      const singleSharedDate = uniqueDates.length === 1 ? uniqueDates[0] : null;
      const sampleDates = `${uniqueDates.slice(0, 4).join(", ")}${
        uniqueDates.length > 4 ? ", ..." : ""
      }`;

      findings.push(
        buildFinding({
          ruleId: "log_outside_experience_range",
          severity: "warning",
          dimension: "dates",
          title: `${groupLogs.length} logros con fecha fuera del rango de ${parentExp.company}`,
          explanation: singleSharedDate
            ? `Hay ${groupLogs.length} logros fechados en ${singleSharedDate} asignados a ${parentExp.company} (${expPeriod}), fuera de su periodo laboral (frecuente cuando se importan desde un CV con la fecha del día de importación).`
            : `Hay ${groupLogs.length} logros (${sampleDates}) asignados a ${parentExp.company} (${expPeriod}), fuera de su periodo laboral.`,
          recommendation:
            "Usa el ajuste rápido para distribuir sus fechas dentro del rango laboral o silencia este aviso si reflejan cuándo los documentaste.",
          periodLabel: singleSharedDate || `${uniqueDates.length} fechas`,
          entities: [
            buildExpRef(parentExp, language),
            ...groupLogs.map(buildFullLogRef),
          ],
          fingerprintParts: [
            parentExp.id,
            parentExp.startDate,
            parentExp.endDate,
            parentExp.isCurrent,
            ...groupLogs.map((l) => `${l.id}:${l.date}`).sort(),
          ],
          quickFix,
        })
      );
    }
  }

  // Certifications & CareerGoals date checks
  for (const cert of input.certifications) {
    const issueSpan = parseDateTokenToMonthSpan(cert.issueDate);
    const expSpan = cert.expirationDate
      ? parseDateTokenToMonthSpan(cert.expirationDate)
      : null;

    if (issueSpan && expSpan && expSpan.endMonthIndex < issueSpan.startMonthIndex) {
      findings.push(
        buildFinding({
          ruleId: "cert_inverted_dates",
          severity: "critical",
          dimension: "dates",
          title: `Certificación con expiración anterior a emisión (${cert.name})`,
          explanation: `La certificación "${cert.name}" expira (${cert.expirationDate}) antes de su fecha de obtención (${cert.issueDate}).`,
          recommendation:
            "Corrige la fecha de emisión o vencimiento en el editor de certificaciones.",
          entities: [buildCertRef(cert)],
          fingerprintParts: [cert.issueDate, cert.expirationDate],
        })
      );
    } else if (expSpan && expSpan.endMonthIndex < nowMonthIndex && cert.isPublic) {
      findings.push(
        buildFinding({
          ruleId: "cert_expired_public",
          severity: "warning",
          dimension: "dates",
          title: `Certificación pública vencida: ${cert.name}`,
          explanation: `Esta certificación expiró en ${cert.expirationDate} y sigue marcada como visible en la Vitrina Pública.`,
          recommendation:
            "Actualiza su fecha si fue renovada o evalúa ocultarla en la bóveda privada.",
          entities: [buildCertRef(cert)],
          fingerprintParts: [cert.expirationDate, cert.isPublic, nowMonthIndex],
        })
      );
    }
  }

  for (const goal of input.careerGoals) {
    if (goal.status === "achieved" && !goal.achievedDate) {
      findings.push(
        buildFinding({
          ruleId: "goal_achieved_missing_date",
          severity: "suggestion",
          dimension: "dates",
          title: `Meta cumplida sin fecha de logro (${goal.title})`,
          explanation: `La meta "${goal.title}" figura como cumplida, pero no tiene fecha de cumplimiento registrada.`,
          recommendation:
            "Añade la fecha en que la completaste para mantener trazabilidad temporal de tu progreso.",
          entities: [buildGoalRef(goal)],
          fingerprintParts: [goal.status, goal.achievedDate],
        })
      );
    }
    if (goal.status !== "achieved" && goal.achievedDate) {
      findings.push(
        buildFinding({
          ruleId: "goal_not_achieved_has_date",
          severity: "warning",
          dimension: "dates",
          title: `Meta con fecha de cumplimiento pero estado "${goal.status}"`,
          explanation: `La meta "${goal.title}" conserva una fecha de logro (${goal.achievedDate}) aunque su estado actual es "${goal.status}".`,
          recommendation:
            "Edita la meta para confirmar si ya está lograda o limpia la fecha de cumplimiento.",
          entities: [buildGoalRef(goal)],
          fingerprintParts: [goal.status, goal.achievedDate],
        })
      );
    }
  }

  // =========================================================================
  // DIMENSIÓN 2: Logros duplicados, vagos o sin métricas de impacto
  // =========================================================================
  const dupParent = activeLogs.map((_, idx) => idx);
  const findDupRoot = (idx: number): number => {
    let curr = idx;
    while (dupParent[curr] !== curr) {
      dupParent[curr] = dupParent[dupParent[curr]];
      curr = dupParent[curr];
    }
    return curr;
  };
  const unionDup = (a: number, b: number) => {
    const ra = findDupRoot(a);
    const rb = findDupRoot(b);
    if (ra !== rb) dupParent[rb] = ra;
  };

  const exactClusterFlags = new Map<number, boolean>();
  const maxSimCluster = new Map<number, number>();

  for (let i = 0; i < activeLogs.length; i++) {
    const logA = activeLogs[i];
    const normTitleA = normalizeText(logA.title);
    if (!normTitleA) continue;

    for (let j = i + 1; j < activeLogs.length; j++) {
      const logB = activeLogs[j];
      const normTitleB = normalizeText(logB.title);
      if (!normTitleB) continue;

      const exactMatch = normTitleA === normTitleB;
      const similarity = exactMatch ? 1 : jaccardSimilarity(logA.title, logB.title);
      const sameOrg =
        normalizeOrganizationKey(logA.client) === normalizeOrganizationKey(logB.client) ||
        (logA.experienceId && logA.experienceId === logB.experienceId);

      if (exactMatch || (sameOrg && similarity >= 0.78)) {
        unionDup(i, j);
        const root = findDupRoot(i);
        if (exactMatch) {
          exactClusterFlags.set(root, true);
        }
        maxSimCluster.set(root, Math.max(maxSimCluster.get(root) || 0, similarity));
      }
    }
  }

  const dupClusters = new Map<
    number,
    { logs: LogEntry[]; hasExact: boolean; maxSim: number }
  >();
  for (let i = 0; i < activeLogs.length; i++) {
    const root = findDupRoot(i);
    const existing = dupClusters.get(root);
    const isExact = exactClusterFlags.get(root) || false;
    const sim = maxSimCluster.get(root) || 0;
    if (existing) {
      existing.logs.push(activeLogs[i]);
      existing.hasExact = existing.hasExact || isExact;
      existing.maxSim = Math.max(existing.maxSim, sim);
    } else {
      dupClusters.set(root, {
        logs: [activeLogs[i]],
        hasExact: isExact,
        maxSim: sim,
      });
    }
  }

  for (const cluster of dupClusters.values()) {
    if (cluster.logs.length < 2) continue;
    const sample = cluster.logs[0];
    findings.push(
      buildFinding({
        ruleId: "log_duplicate_achievement",
        severity: cluster.hasExact ? "warning" : "suggestion",
        dimension: "achievements",
        title: cluster.hasExact
          ? cluster.logs.length === 2
            ? `Logro duplicado detectado`
            : `${cluster.logs.length} logros duplicados detectados`
          : cluster.logs.length === 2
            ? `Posible logro repetido en ${sample.client}`
            : `${cluster.logs.length} logros similares en ${sample.client}`,
        explanation: cluster.hasExact
          ? `${cluster.logs.length} logros comparten exactamente el mismo enunciado: "${sample.title}".`
          : `${cluster.logs.length} logros en la misma organización tienen redacción casi idéntica (${Math.round(
              cluster.maxSim * 100
            )}% de coincidencia).`,
        recommendation:
          "Consolida los registros repetidos en uno completo o diferencia el contexto específico de cada entrega.",
        entities: cluster.logs.slice(0, 6).map(buildLogRef),
        fingerprintParts: cluster.logs.map((l) => `${l.id}:${l.title}:${l.date}`).sort(),
      })
    );
  }

  const clientMatchGroups = new Map<
    string,
    {
      assignedExp: WorkExperience;
      otherMatchingExp: WorkExperience;
      clientName: string;
      logs: LogEntry[];
    }
  >();

  for (const logA of activeLogs) {
    // Quality check for achievements included in CV (includeInCv !== false)
    const cleanTitle = (logA.title || "").trim();
    const cleanImpact = (logA.impact || "").trim();
    const isPlaceholderImpact =
      !cleanImpact ||
      PLACEHOLDER_IMPACT_PATTERNS.some((p) => p.test(cleanImpact)) ||
      cleanImpact.length < 12;
    const hasNumericOrResultSignal =
      IMPACT_METRIC_REGEX.test(`${cleanTitle} ${cleanImpact}`) ||
      ACTION_RESULT_REGEX.test(cleanImpact);

    if (logA.includeInCv !== false) {
      if (cleanTitle.length > 0 && cleanTitle.length < 24) {
        findings.push(
          buildFinding({
            ruleId: "log_vague_title",
            severity: "warning",
            dimension: "achievements",
            title: `Logro demasiado breve para CV (${logA.client})`,
            explanation: `El título "${cleanTitle}" es demasiado corto (${cleanTitle.length} caracteres) para comunicar contexto y resultado en un CV.`,
            recommendation:
              "Amplía el enunciado aplicando estructura acción + contexto + resultado medible.",
            entities: [buildLogRef(logA)],
            fingerprintParts: [cleanTitle, logA.includeInCv],
          })
        );
      }

      if (isPlaceholderImpact || !hasNumericOrResultSignal) {
        findings.push(
          buildFinding({
            ruleId: "log_missing_measurable_impact",
            severity: isPlaceholderImpact ? "warning" : "suggestion",
            dimension: "achievements",
            title: isPlaceholderImpact
              ? `Logro sin detalle de impacto (${logA.client})`
              : `Logro sin métrica cuantificable (${logA.client})`,
            explanation: isPlaceholderImpact
              ? `El logro "${logA.title}" está marcado para CV pero su campo de impacto es vacío o genérico ("${cleanImpact || "vacío"}").`
              : `Ni el título ni el impacto de "${logA.title}" incluyen cifras, porcentajes, latencia, ingresos o volumen verificable.`,
            recommendation:
              "Añade una métrica real (ej. % de reducción, horas ahorradas, usuarios impactados) o evidencia cualitativa concreta.",
            entities: [buildLogRef(logA)],
            fingerprintParts: [cleanTitle, cleanImpact, logA.includeInCv],
          })
        );
      }
    }

    // Check if client matches ANOTHER distinct experience name while linked to a different one
    if (logA.experienceId && experienceById.has(logA.experienceId)) {
      const assignedExp = experienceById.get(logA.experienceId)!;
      const logClientKey = normalizeOrganizationKey(logA.client);
      const assignedCompanyKey = normalizeOrganizationKey(assignedExp.company);
      if (logClientKey && assignedCompanyKey && logClientKey !== assignedCompanyKey) {
        const otherMatchingExp = activeExperiences.find(
          (other) =>
            other.id !== assignedExp.id &&
            normalizeOrganizationKey(other.company) === logClientKey
        );
        if (otherMatchingExp) {
          const groupKey = `${assignedExp.id}::${otherMatchingExp.id}`;
          const existingGroup = clientMatchGroups.get(groupKey);
          if (existingGroup) {
            existingGroup.logs.push(logA);
          } else {
            clientMatchGroups.set(groupKey, {
              assignedExp,
              otherMatchingExp,
              clientName: logA.client,
              logs: [logA],
            });
          }
        }
      }
    }
  }

  for (const group of clientMatchGroups.values()) {
    if (group.logs.length === 1) {
      const logA = group.logs[0];
      findings.push(
        buildFinding({
          ruleId: "log_client_matches_other_experience",
          severity: "suggestion",
          dimension: "achievements",
          title: `Cliente "${group.clientName}" coincide con otra experiencia registrada`,
          explanation: `El logro está vinculado a ${group.assignedExp.company}, pero su cliente "${group.clientName}" coincide exactamente con tu otra experiencia en ${group.otherMatchingExp.company}. Si fue cliente externo dentro de ${group.assignedExp.company}, ignora este aviso.`,
          recommendation:
            "Revisa el logro si deseas reasignar su experiencia padre; si es un cliente real atendido desde tu rol actual, silencia este aviso.",
          entities: [buildLogRef(logA), buildExpRef(group.otherMatchingExp, language)],
          fingerprintParts: [group.assignedExp.id, group.clientName, group.otherMatchingExp.id],
        })
      );
    } else {
      findings.push(
        buildFinding({
          ruleId: "log_client_matches_other_experience",
          severity: "suggestion",
          dimension: "achievements",
          title: `${group.logs.length} logros con cliente "${group.clientName}" coinciden con otra experiencia`,
          explanation: `Hay ${group.logs.length} logros vinculados a ${group.assignedExp.company} cuyo cliente "${group.clientName}" coincide con tu experiencia en ${group.otherMatchingExp.company}. Si fue un cliente externo atendido desde ${group.assignedExp.company}, ignora este aviso.`,
          recommendation:
            "Revisa si deseas reasignar su experiencia padre o silencia este aviso para todos si fue un cliente externo.",
          entities: [
            buildExpRef(group.otherMatchingExp, language),
            ...group.logs.slice(0, 6).map(buildLogRef),
          ],
          fingerprintParts: [
            group.assignedExp.id,
            group.otherMatchingExp.id,
            group.clientName,
            ...group.logs.map((l) => l.id).sort(),
          ],
        })
      );
    }
  }

  // =========================================================================
  // DIMENSIÓN 3: Conceptos contradictorios, stack huérfano y seniority
  // =========================================================================
  const profileSkillsMap = new Map<string, string>();
  for (const skill of input.user?.skills || []) {
    const key = normalizeTagToken(skill.name);
    if (key && !TECH_STOPWORDS.has(key)) {
      profileSkillsMap.set(key, skill.name);
    }
  }

  const evidenceTechUsage = new Map<
    string,
    { label: string; entities: AuditEntityRef[] }
  >();

  const registerTechEvidence = (rawTech: string, entity: AuditEntityRef) => {
    if (typeof rawTech !== "string") return;
    const key = normalizeTagToken(rawTech);
    if (!key || key.length < 2 || TECH_STOPWORDS.has(key)) return;
    const existing = evidenceTechUsage.get(key);
    if (!existing) {
      evidenceTechUsage.set(key, { label: rawTech.trim().replace(/^#+/, ""), entities: [entity] });
    } else if (!existing.entities.some((e) => e.id === entity.id && e.kind === entity.kind)) {
      existing.entities.push(entity);
    }
  };

  for (const exp of activeExperiences) {
    const ref = buildExpRef(exp, language);
    for (const tech of exp.technologies || []) {
      registerTechEvidence(tech, ref);
    }
  }
  for (const log of activeLogs) {
    const ref = buildLogRef(log);
    for (const tag of log.tags || []) {
      registerTechEvidence(tag, ref);
    }
  }
  for (const prod of input.products) {
    const ref = buildProductRef(prod);
    for (const tech of prod.techStack || []) {
      registerTechEvidence(tech, ref);
    }
  }
  for (const cert of input.certifications) {
    const ref = buildCertRef(cert);
    for (const sk of cert.skills || []) {
      registerTechEvidence(sk, ref);
    }
  }

  // Orphan stack: technologies used in >= 2 records or public products/certs missing from UserProfile.skills
  if (input.user && profileSkillsMap.size > 0) {
    const missingFromProfile: Array<{ label: string; entities: AuditEntityRef[] }> = [];
    for (const [key, usage] of evidenceTechUsage.entries()) {
      if (!profileSkillsMap.has(key) && usage.entities.length >= 2) {
        missingFromProfile.push(usage);
      }
    }
    if (missingFromProfile.length > 0) {
      const sample = missingFromProfile.slice(0, 6);
      const sampleNames = sample.map((s) => s.label).join(", ");
      const refEntities = sample.flatMap((s) => s.entities.slice(0, 1)).slice(0, 4);
      findings.push(
        buildFinding({
          ruleId: "stack_orphan_evidence_not_in_profile",
          severity: "suggestion",
          dimension: "concepts",
          title: `Stack recurrente ausente en tu perfil base (${sample.length})`,
          explanation: `Tecnologías como ${sampleNames} aparecen repetidamente en tus logros, experiencias o productos, pero no figuran en tu lista principal de habilidades del perfil.`,
          recommendation:
            "Evalúa incorporarlas en tu perfil o en el próximo CV para que filtros ATS y reclutadores las encuentren de inmediato.",
          entities: [
            {
              kind: "profile",
              id: input.user.id,
              label: input.user.name || "Perfil profesional",
              sublabel: input.user.title || undefined,
            },
            ...refEntities,
          ],
          fingerprintParts: [sampleNames],
        })
      );
    }

    // Profile skills with zero backing in experiences, logs, products or certifications
    if (activeExperiences.length > 0 || activeLogs.length > 0) {
      const unbackedSkills: string[] = [];
      for (const [key, label] of profileSkillsMap.entries()) {
        if (!evidenceTechUsage.has(key)) {
          // Also check plain substring presence in summaries/titles
          const mentionedInText =
            activeLogs.some((l) => normalizeText(`${l.title} ${l.description || ""}`).includes(key)) ||
            activeExperiences.some((e) => normalizeText(`${e.summary || ""} ${(e.bullets || []).join(" ")}`).includes(key));
          if (!mentionedInText) {
            unbackedSkills.push(label);
          }
        }
      }
      if (unbackedSkills.length > 0) {
        const preview = unbackedSkills.slice(0, 6).join(", ");
        findings.push(
          buildFinding({
            ruleId: "stack_profile_skills_without_evidence",
            severity: "suggestion",
            dimension: "concepts",
            title: `Habilidades del perfil sin evidencia respaldada (${unbackedSkills.length})`,
            explanation: `Las habilidades ${preview} están en tu perfil pero no aparecen vinculadas en ningún logro, experiencia, producto ni certificación.`,
            recommendation:
              "Vincula al menos un logro o proyecto donde las hayas aplicado o depura habilidades que ya no desees destacar.",
            entities: [
              {
                kind: "profile",
                id: input.user.id,
                label: input.user.name || "Perfil profesional",
              },
            ],
            fingerprintParts: [preview],
          })
        );
      }
    }
  }

  // Seniority vs timeline tenure check (only when user has non-personal timeline spans)
  if (nonPersonalSpans.length > 0 && input.user) {
    const earliestMonth = Math.min(...nonPersonalSpans.map((s) => s.startMonthIndex));
    const latestMonth = Math.max(...nonPersonalSpans.map((s) => s.endMonthIndex));
    const totalCareerYears = Math.max(0, (latestMonth - earliestMonth + 1) / 12);

    const bioAndTitle = `${input.user.title || ""} ${input.user.bio || ""}`;
    const claimedYearsMatches = Array.from(
      bioAndTitle.matchAll(/(\d{1,2})\+?\s*(?:años|anos|years?|yrs)\b/gi)
    );
    for (const m of claimedYearsMatches) {
      const claimedYears = Number(m[1]);
      if (Number.isFinite(claimedYears) && claimedYears > totalCareerYears + 2.5) {
        findings.push(
          buildFinding({
            ruleId: "concept_claimed_years_mismatch",
            severity: "warning",
            dimension: "concepts",
            title: `Antigüedad declarada (${claimedYears} años) supera tu historial registrado`,
            explanation: `Tu título o biografía menciona "${m[0]}", mientras que las experiencias laborales registradas suman ~${totalCareerYears.toFixed(
              1
            )} años (${formatMonthIndex(earliestMonth, language)} – ${formatMonthIndex(
              latestMonth,
              language
            )}).`,
            recommendation:
              "Agrega las experiencias previas que faltan en tu línea de tiempo o ajusta la cifra en tu resumen profesional.",
            entities: [
              {
                kind: "profile",
                id: input.user.id,
                label: input.user.title || input.user.name,
              },
            ],
            fingerprintParts: [claimedYears, Math.round(totalCareerYears)],
          })
        );
      }
    }

    const executiveTitleMatch = (input.user.title || "").match(
      /\b(principal|staff|director|vp|vice president|cto|head of|architect)\b/i
    );
    if (executiveTitleMatch && totalCareerYears < 2 && activeExperiences.length <= 2) {
      findings.push(
        buildFinding({
          ruleId: "concept_seniority_tenure_contrast",
          severity: "suggestion",
          dimension: "concepts",
          title: `Posible contraste de seniority (${executiveTitleMatch[0]}) vs historial corto`,
          explanation: `Tu titular indica "${executiveTitleMatch[0]}", pero solo hay ${totalCareerYears.toFixed(
            1
          )} años documentados en la bóveda. Si tienes trayectoria previa sin cargar, un reclutador podría notar el vacío.`,
          recommendation:
            "Importa tus experiencias anteriores o completa las fechas de cargos previos para respaldar el nivel del titular.",
          entities: [
            {
              kind: "profile",
              id: input.user.id,
              label: input.user.title || input.user.name,
            },
          ],
          fingerprintParts: [executiveTitleMatch[0], Math.round(totalCareerYears * 10)],
        })
      );
    }
  }

  // =========================================================================
  // DIMENSIÓN 4: Referencias rotas en logros, productos, metas y certificaciones
  // =========================================================================
  const fallbackReassignExp =
    activeExperiences.find((e) => e.isPersonalProjects) || activeExperiences[0];
  for (const log of activeLogs) {
    if (log.experienceId && !experienceById.has(log.experienceId)) {
      const inTrash = deletedExperienceIds.has(log.experienceId);
      const clientMatchExp = log.client
        ? activeExperiences.find(
            (e) => e.company.trim().toLowerCase() === log.client.trim().toLowerCase()
          )
        : undefined;
      const targetExp = clientMatchExp || fallbackReassignExp;

      findings.push(
        buildFinding({
          ruleId: "link_log_broken_experience",
          severity: "critical",
          dimension: "links",
          title: inTrash
            ? `Logro vinculado a una experiencia en la papelera`
            : `Logro con experiencia inexistente (${log.client})`,
          explanation: inTrash
            ? `El logro "${log.title}" sigue apuntando a una experiencia eliminada ("${log.experienceId}").`
            : `El logro "${log.title}" referencia un ID de experiencia ("${log.experienceId}") que ya no existe.`,
          recommendation: targetExp
            ? `Usa la corrección rápida para reasignar el logro a "${targetExp.company}" o edítalo para elegir otra experiencia activa.`
            : "Edita el logro o crea una experiencia activa para reasignarlo.",
          entities: [buildFullLogRef(log)],
          fingerprintParts: [log.id, log.experienceId, inTrash],
          quickFix: targetExp
            ? {
                id: `fix_reassign_log_${log.id}`,
                label: `Reasignar a ${targetExp.company}`,
                description: `Vincula el logro a "${targetExp.company}", alinea el cliente y ajusta su fecha al rango destino.`,
                action: {
                  type: "reassign_log_experience",
                  logId: log.id,
                  targetExperienceId: targetExp.id,
                },
              }
            : undefined,
        })
      );
    } else if (!log.experienceId || log.experienceId.trim() === "") {
      const clientMatchExp = log.client
        ? activeExperiences.find(
            (e) => e.company.trim().toLowerCase() === log.client.trim().toLowerCase()
          )
        : undefined;
      const targetExp = clientMatchExp || fallbackReassignExp;

      findings.push(
        buildFinding({
          ruleId: "link_log_without_experience",
          severity: "warning",
          dimension: "links",
          title: `Logro sin experiencia asignada (${log.client || "Sin cliente"})`,
          explanation: `El logro "${log.title}" no está enmarcado en ninguna experiencia del CV, por lo que no formará parte del CV exportado.`,
          recommendation: targetExp
            ? `Asigna este logro a "${targetExp.company}" (o a otra experiencia) si quieres incluirlo en tu CV, o silencia este aviso para mantenerlo solo en Bitácora.`
            : "Crea o asigna una experiencia activa si quieres incluir este logro en tu CV.",
          entities: [buildFullLogRef(log)],
          fingerprintParts: [log.id, log.client, log.includeInCv !== false],
          quickFix: targetExp
            ? {
                id: `fix_assign_log_${log.id}`,
                label: `Reasignar a ${targetExp.company}`,
                description: `Vincula el logro a "${targetExp.company}", alinea el cliente y ajusta su fecha al rango destino.`,
                action: {
                  type: "reassign_log_experience",
                  logId: log.id,
                  targetExperienceId: targetExp.id,
                },
              }
            : undefined,
        })
      );
    }
  }

  for (const product of input.products) {
    const relatedIds = product.relatedAchievementIds || [];
    if (relatedIds.length > 0) {
      const validIds = relatedIds.filter((id) => logById.has(id));
      const missingCount = relatedIds.length - validIds.length;
      if (missingCount > 0) {
        const hasTrashRefs = relatedIds.some((id) => deletedLogIds.has(id));
        findings.push(
          buildFinding({
            ruleId: "link_product_broken_achievements",
            severity: "critical",
            dimension: "links",
            title: `Producto con ${missingCount} referencia(s) a logros inexistentes`,
            explanation: hasTrashRefs
              ? `El producto "${product.title}" referencia ${missingCount} logro(s) que fueron movidos a papelera o eliminados.`
              : `El producto "${product.title}" contiene ${missingCount} ID(s) de logros que ya no existen en la bóveda.`,
            recommendation:
              "Limpia las referencias rotas en un clic para mantener íntegra la lista de evidencias del producto.",
            entities: [buildProductRef(product)],
            fingerprintParts: [product.id, relatedIds.join(","), validIds.join(",")],
            quickFix: {
              id: `fix_prune_product_${product.id}`,
              label: `Quitar referencias rotas (${missingCount})`,
              description: "Conserva solo los IDs de logros activos en este producto.",
              action: {
                type: "prune_product_achievements",
                productId: product.id,
                validAchievementIds: validIds,
              },
            },
          })
        );
      }

      if (product.isPublic && validIds.length > 0) {
        const publicCount = validIds.filter((id) => logById.get(id)?.isPublic).length;
        if (publicCount === 0) {
          findings.push(
            buildFinding({
              ruleId: "link_public_product_private_logs_only",
              severity: "warning",
              dimension: "links",
              title: `Producto público "${product.title}" enlaza solo logros privados`,
              explanation: `Este producto es visible en la Vitrina Pública, pero los ${validIds.length} logro(s) asociados están marcados como privados.`,
              recommendation:
                "Revisa la visibilidad de los logros relacionados si deseas que los visitantes vean su respaldo.",
              entities: [buildProductRef(product)],
              fingerprintParts: [product.isPublic, validIds.join(","), publicCount],
            })
          );
        }
      }
    }

    if (product.isPublic && !product.liveUrl?.trim() && !product.repoUrl?.trim()) {
      findings.push(
        buildFinding({
          ruleId: "link_public_product_no_url",
          severity: "suggestion",
          dimension: "links",
          title: `Producto público sin enlace externo (${product.title})`,
          explanation: `El producto "${product.title}" está publicado sin URL en vivo ni repositorio para que un reclutador pueda inspeccionarlo.`,
          recommendation:
            "Agrega un enlace de producción, demo o repositorio en la ficha del producto.",
          entities: [buildProductRef(product)],
          fingerprintParts: [product.isPublic, product.liveUrl, product.repoUrl],
        })
      );
    }
  }

  for (const goal of input.careerGoals) {
    if (goal.linkedCertificationId && !certById.has(goal.linkedCertificationId)) {
      findings.push(
        buildFinding({
          ruleId: "link_goal_broken_certification",
          severity: "critical",
          dimension: "links",
          title: `Meta vinculada a una certificación eliminada (${goal.title})`,
          explanation: `La meta "${goal.title}" referencia una certificación (${goal.linkedCertificationId}) que ya no existe en tu catálogo.`,
          recommendation:
            "Desvincula la referencia rota en un clic o vincula la certificación actualizada desde el editor.",
          entities: [buildGoalRef(goal)],
          fingerprintParts: [goal.id, goal.linkedCertificationId],
          quickFix: {
            id: `fix_unlink_goal_cert_${goal.id}`,
            label: "Limpiar vínculo roto",
            description: "Elimina la referencia huérfana a la certificación sin borrar la meta.",
            action: {
              type: "unlink_goal_certification",
              goalId: goal.id,
            },
          },
        })
      );
    }
  }

  for (const cert of input.certifications) {
    if (cert.isPublic && !cert.credentialUrl?.trim() && !cert.credentialId?.trim()) {
      findings.push(
        buildFinding({
          ruleId: "link_public_cert_unverifiable",
          severity: "suggestion",
          dimension: "links",
          title: `Certificación pública sin URL ni ID de credencial (${cert.name})`,
          explanation: `La certificación "${cert.name}" está visible al público pero carece de ID o enlace verificable.`,
          recommendation:
            "Añade el enlace o código de verificación oficial para reforzar la credibilidad.",
          entities: [buildCertRef(cert)],
          fingerprintParts: [cert.isPublic, cert.credentialId, cert.credentialUrl],
        })
      );
    }
  }

  // Deduplicate by unique finding id and sort deterministically: Critical -> Warning -> Suggestion
  const uniqueFindings = Array.from(
    new Map(findings.map((finding) => [finding.id, finding])).values()
  );

  return uniqueFindings.sort((a, b) => {
    const sevDiff = SEVERITY_WEIGHT[a.severity] - SEVERITY_WEIGHT[b.severity];
    if (sevDiff !== 0) return sevDiff;
    const dimDiff = DIMENSION_WEIGHT[a.dimension] - DIMENSION_WEIGHT[b.dimension];
    if (dimDiff !== 0) return dimDiff;
    return a.title.localeCompare(b.title);
  });
}

export function isFindingDismissed(
  finding: Pick<AuditFinding, "findingKey" | "fingerprint">,
  dismissals: AuditDismissal[]
): boolean {
  return dismissals.some(
    (d) =>
      d.findingKey === finding.findingKey && d.fingerprint === finding.fingerprint
  );
}

export function computeAuditSummaryStats(
  allFindings: AuditFinding[],
  dismissals: AuditDismissal[]
): AuditSummaryStats {
  const active = allFindings.filter((f) => !isFindingDismissed(f, dismissals));
  const dismissedCount = allFindings.length - active.length;

  const byDimension: Record<AuditDimension, number> = {
    dates: 0,
    achievements: 0,
    concepts: 0,
    links: 0,
  };

  let criticalCount = 0;
  let warningCount = 0;
  let suggestionCount = 0;

  for (const f of active) {
    byDimension[f.dimension] += 1;
    if (f.severity === "critical") criticalCount += 1;
    else if (f.severity === "warning") warningCount += 1;
    else suggestionCount += 1;
  }

  return {
    totalActive: active.length,
    criticalCount,
    warningCount,
    suggestionCount,
    dismissedCount,
    byDimension,
  };
}
