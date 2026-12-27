import {
  HighlightMatchLevel,
  HighlightSpan,
  JobOffer,
  OfferDraft,
  OfferRequirementCategory,
  OfferRequirementItem,
  Signal,
  SignalCategory,
  SignalIntersectionSummary,
} from "../../../types";
import {
  compareLogEntriesByOrder,
  getExperienceChildLogs,
  isLogIncludedInCv,
  resolveFullLogBulletText,
} from "../../../utils/bulletToLogMapper";
import { collectAllAvailableSkills, collectAllCertifications, getExperienceSelectableBullets } from "../../cv-export/services/cvExportBuilder";
import { VaultContext } from "./honestAlignmentEngine";
import { normalizeRequirementKey, parseOfferInput } from "./offerParser";

export const MAX_HIGHLIGHT_SPANS_PER_BLOCK = 5;
export const MIN_HIGHLIGHT_SPANS_CAP = 3;

const STOPWORDS = new Set([
  "de",
  "del",
  "la",
  "las",
  "el",
  "los",
  "en",
  "y",
  "o",
  "para",
  "con",
  "por",
  "un",
  "una",
  "unos",
  "unas",
  "al",
  "se",
  "su",
  "sus",
  "a",
  "and",
  "or",
  "the",
  "of",
  "in",
  "to",
  "for",
  "with",
  "on",
  "at",
  "by",
  "as",
  "an",
  "experiencia",
  "experience",
  "conocimiento",
  "conocimientos",
  "knowledge",
  "manejo",
  "gestion",
  "gestión",
  "management",
  "skills",
  "habilidades",
  "years",
  "anos",
  "años",
  "nivel",
  "level",
  "avanzado",
  "advanced",
]);

const HABILITACION_HINT_REGEX =
  /\b(certificaci[oó]n|certification|licencia|license|colegiaci[oó]n|matr[ií]cula|habilitaci[oó]n|cpa|cfa|pmp|scrum|iso\s*\d+|hipaa|haccp|gmp|bls|acls|registro\s+profesional|t[ií]tulo|grado|maestr[ií]a|mba)\b/i;

const ENTORNO_HINT_REGEX =
  /\b(sap|erp|crm|salesforce|excel|power\s*bi|tableau|ehr|his|hl7|fhir|wms|tms|cad|autocad|revit|jira|asana|english|ingl[eé]s|espa[nñ]ol|franc[eé]s|alem[aá]n|portugu[eé]s|idioma|remoto|presencial|guardia|turno|planta|hospital|cl[ií]nica|laboratorio)\b/i;

const DOMINIO_HINT_REGEX =
  /\b(salud|cl[ií]nic[oa]|hospitalari[oa]|enfermer[ií]a|farmac|finanzas|contabilidad|auditor[ií]a|tesorer[ií]a|fiscal|presupuesto|operaciones|log[ií]stica|cadena\s+de\s+suministro|supply\s+chain|manufactura|calidad|retail|banca|seguros|educaci[oó]n|legal|rrhh|recursos\s+humanos|ventas|comercial|compliance|regulatorio)\b/i;

function mapRequirementCategoryToSignalCategory(
  category: OfferRequirementCategory,
  label: string
): SignalCategory {
  if (category === "certification" || HABILITACION_HINT_REGEX.test(label)) {
    return "habilitacion";
  }
  if (
    category === "tooling" ||
    category === "language" ||
    ENTORNO_HINT_REGEX.test(label)
  ) {
    return "entorno";
  }
  if (
    category === "domain" ||
    category === "architecture" ||
    DOMINIO_HINT_REGEX.test(label)
  ) {
    return "dominio";
  }
  return "competencia";
}

export function extractSignalsFromOffer(
  offer: JobOffer,
  requirementsOverride?: OfferRequirementItem[]
): Signal[] {
  const reqs =
    requirementsOverride && requirementsOverride.length > 0
      ? requirementsOverride
      : offer.requirements && offer.requirements.length > 0
        ? offer.requirements
        : parseOfferInput({
            rawText: offer.description || "",
            url: offer.url,
          }).requirements;

  const seen = new Set<string>();
  const signals: Signal[] = [];

  for (const req of reqs) {
    const label = (req.label || "").trim();
    if (!label) continue;
    const key = normalizeRequirementKey(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    signals.push({
      id: req.id || `sig-${signals.length + 1}`,
      label,
      category: mapRequirementCategoryToSignalCategory(req.category, label),
      weight: req.priority === "must_have" ? "direct" : "preferred",
    });
  }

  return signals;
}

function stripDiacritics(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function tokenizeSignificant(input: string): string[] {
  return stripDiacritics(input.toLowerCase())
    .split(/[^a-z0-9#+./]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findDirectMatchRange(
  text: string,
  label: string
): { start: number; end: number } | null {
  const normText = stripDiacritics(text.toLowerCase());
  const normLabel = stripDiacritics(label.trim().toLowerCase());
  if (!normLabel || normLabel.length < 2) return null;

  const regex = new RegExp(`(^|[^a-z0-9])(${escapeRegExp(normLabel)})(?=$|[^a-z0-9])`, "i");
  const match = regex.exec(normText);
  if (match && typeof match.index === "number") {
    const start = match.index + match[1].length;
    const end = start + match[2].length;
    if (end <= text.length) {
      return { start, end };
    }
  }
  return null;
}

function findAdjacentMatchRange(
  text: string,
  signal: Signal
): { start: number; end: number } | null {
  const tokens = tokenizeSignificant(signal.label);
  if (tokens.length === 0) return null;

  const normText = stripDiacritics(text.toLowerCase());
  const matchedRanges: Array<{ start: number; end: number; token: string }> = [];

  for (const token of tokens) {
    const stem = token.length >= 6 ? token.slice(0, Math.max(5, token.length - 2)) : token;
    const regex = new RegExp(`(^|[^a-z0-9])(${escapeRegExp(stem)}[a-z0-9]*)(?=$|[^a-z0-9])`, "i");
    const m = regex.exec(normText);
    if (m && typeof m.index === "number") {
      const start = m.index + m[1].length;
      const end = start + m[2].length;
      if (end <= text.length) {
        matchedRanges.push({ start, end, token });
      }
    }
  }

  if (matchedRanges.length === 0) return null;
  // Require full token match for single-token signals or >=50% token overlap for multi-token signals
  const minTokens = tokens.length === 1 ? 1 : Math.ceil(tokens.length * 0.5);
  if (matchedRanges.length < minTokens) return null;

  matchedRanges.sort((a, b) => a.start - b.start);
  const first = matchedRanges[0];
  return { start: first.start, end: first.end };
}

export function buildHighlightSpansForText(
  text: string,
  signals: Signal[],
  options: {
    experienceId?: string;
    logId?: string;
    maxSpans?: number;
  } = {}
): HighlightSpan[] {
  if (!text || !text.trim() || signals.length === 0) return [];

  const maxSpans = Math.max(
    MIN_HIGHLIGHT_SPANS_CAP,
    Math.min(MAX_HIGHLIGHT_SPANS_PER_BLOCK, options.maxSpans ?? MAX_HIGHLIGHT_SPANS_PER_BLOCK)
  );

  interface CandidateSpan extends HighlightSpan {
    priorityScore: number;
  }

  const candidates: CandidateSpan[] = [];

  for (const signal of signals) {
    const direct = findDirectMatchRange(text, signal.label);
    if (direct) {
      candidates.push({
        ...(options.experienceId ? { experienceId: options.experienceId } : {}),
        ...(options.logId ? { logId: options.logId } : {}),
        start: direct.start,
        end: direct.end,
        matchLevel: "direct",
        signalId: signal.id,
        priorityScore:
          (signal.weight === "direct" ? 200 : 120) + (direct.end - direct.start),
      });
      continue;
    }

    const adjacent = findAdjacentMatchRange(text, signal);
    if (adjacent) {
      candidates.push({
        ...(options.experienceId ? { experienceId: options.experienceId } : {}),
        ...(options.logId ? { logId: options.logId } : {}),
        start: adjacent.start,
        end: adjacent.end,
        matchLevel: "adjacent",
        signalId: signal.id,
        priorityScore:
          (signal.weight === "direct" ? 80 : 40) + (adjacent.end - adjacent.start),
      });
    }
  }

  candidates.sort((a, b) => b.priorityScore - a.priorityScore || a.start - b.start);

  const selected: HighlightSpan[] = [];
  const usedSignals = new Set<string>();

  for (const cand of candidates) {
    if (selected.length >= maxSpans) break;
    if (usedSignals.has(cand.signalId)) continue;

    const overlaps = selected.some(
      (s) => cand.start < s.end && cand.end > s.start
    );
    if (overlaps) continue;

    usedSignals.add(cand.signalId);
    const { priorityScore: _ignored, ...span } = cand;
    selected.push(span);
  }

  selected.sort((a, b) => a.start - b.start);
  return selected;
}

export function createInitialOfferDraft(params: {
  offer: JobOffer;
  vault: VaultContext;
  language?: "ES" | "EN";
}): OfferDraft {
  const { offer, vault } = params;
  const language: "ES" | "EN" = params.language || "ES";
  const namePart = (vault.user?.name || "CV")
    .trim()
    .replace(/\s+/g, "_");
  const rolePart = (offer.role || offer.company || "Oferta")
    .trim()
    .replace(/\s+/g, "_");
  const exportName = `${namePart}_${rolePart}`.replace(/[\\/:*?"<>|]+/g, "_");

  return {
    baseVaultRef: {
      userId: vault.user?.email,
      offerId: offer.id,
    },
    overrides: {},
    visibility: {
      hiddenExperienceIds: [],
      hiddenBulletIds: [],
      includeCertifications: true,
      includeEducation: true,
      includeLanguages: true,
      showHighlights: true,
    },
    exportName,
    language,
    parallelResolution: offer.tailoredSelection?.parallelHandlingMode,
  };
}

export function preserveOverridesOnReevaluation(
  previousDraft: OfferDraft | null,
  offer: JobOffer,
  vault: VaultContext
): OfferDraft {
  if (!previousDraft || previousDraft.baseVaultRef.offerId !== offer.id) {
    return createInitialOfferDraft({ offer, vault });
  }
  return {
    ...previousDraft,
    baseVaultRef: {
      userId: vault.user?.email,
      offerId: offer.id,
    },
  };
}

export function evaluateSignalIntersection(params: {
  offer: JobOffer;
  requirements?: OfferRequirementItem[];
  vault: VaultContext;
  draft: OfferDraft;
}): SignalIntersectionSummary {
  const { offer, requirements, vault, draft } = params;
  const signals = extractSignalsFromOffer(offer, requirements);

  const activeExps = vault.experiences.filter((e) => !e.deletedAt);
  const activeLogs = vault.logs.filter((l) => !l.deletedAt);
  const hiddenExpSet = new Set(draft.visibility.hiddenExperienceIds);
  const hiddenBulletSet = new Set(draft.visibility.hiddenBulletIds);

  const spansByBlock: Record<string, HighlightSpan[]> = {};
  const experienceMatchLevel: Record<string, HighlightMatchLevel> = {};

  const coveredBySignal = new Map<string, Set<string>>();
  const adjacentBySignal = new Map<string, Set<string>>();

  const registerBlockSpans = (
    blockKey: string,
    text: string,
    opts: { experienceId?: string; logId?: string }
  ): HighlightSpan[] => {
    const spans = buildHighlightSpansForText(text, signals, {
      ...opts,
      maxSpans: MAX_HIGHLIGHT_SPANS_PER_BLOCK,
    });
    if (spans.length > 0) {
      spansByBlock[blockKey] = spans;
      for (const sp of spans) {
        const snippet = text.slice(sp.start, sp.end).trim();
        if (sp.matchLevel === "direct") {
          if (!coveredBySignal.has(sp.signalId)) {
            coveredBySignal.set(sp.signalId, new Set());
          }
          if (snippet) coveredBySignal.get(sp.signalId)!.add(snippet);
        } else if (sp.matchLevel === "adjacent") {
          if (!adjacentBySignal.has(sp.signalId)) {
            adjacentBySignal.set(sp.signalId, new Set());
          }
          if (snippet) adjacentBySignal.get(sp.signalId)!.add(snippet);
        }
      }
    }
    return spans;
  };

  // 1. Summary
  const baseSummary =
    vault.user?.bio?.trim() || vault.storedCv?.summary?.trim() || "";
  const effectiveSummary =
    draft.overrides.summary !== undefined ? draft.overrides.summary : baseSummary;
  if (effectiveSummary) {
    registerBlockSpans("summary", effectiveSummary, {});
  }

  // 2. Experiences & bullets
  for (const exp of activeExps) {
    if (hiddenExpSet.has(exp.id)) {
      experienceMatchLevel[exp.id] = "dimmed";
      continue;
    }

    const effectiveRole =
      draft.overrides.experienceRoles?.[exp.id] ?? exp.role ?? "";
    const effectiveExpSummary =
      draft.overrides.experienceSummaries?.[exp.id] ?? exp.summary ?? "";

    const roleSpans = registerBlockSpans(`exp:${exp.id}:role`, effectiveRole, {
      experienceId: exp.id,
    });
    const expSummarySpans = registerBlockSpans(
      `exp:${exp.id}:summary`,
      effectiveExpSummary,
      { experienceId: exp.id }
    );

    let hasDirect =
      roleSpans.some((s) => s.matchLevel === "direct") ||
      expSummarySpans.some((s) => s.matchLevel === "direct");
    let hasAdjacent =
      roleSpans.some((s) => s.matchLevel === "adjacent") ||
      expSummarySpans.some((s) => s.matchLevel === "adjacent");

    const selectableBullets = getExperienceSelectableBullets(exp, activeLogs, true);
    const childLogs = getExperienceChildLogs(exp, activeLogs).sort(
      compareLogEntriesByOrder
    );

    for (const bullet of selectableBullets) {
      if (hiddenBulletSet.has(bullet.id)) continue;
      const effectiveBullet =
        draft.overrides.bullets?.[bullet.id] ?? bullet.text;
      const bSpans = registerBlockSpans(
        `bullet:${exp.id}:${bullet.id}`,
        effectiveBullet,
        {
          experienceId: exp.id,
          ...(bullet.logId ? { logId: bullet.logId } : {}),
        }
      );
      if (bSpans.some((s) => s.matchLevel === "direct")) hasDirect = true;
      if (bSpans.some((s) => s.matchLevel === "adjacent")) hasAdjacent = true;
    }

    // Also inspect linked logs' full text if not already covered by selectable bullets
    for (const log of childLogs) {
      if (!isLogIncludedInCv(log)) continue;
      const fullLogText = resolveFullLogBulletText(log);
      if (!fullLogText) continue;
      const extraSpans = buildHighlightSpansForText(fullLogText, signals, {
        experienceId: exp.id,
        logId: log.id,
      });
      for (const sp of extraSpans) {
        const snippet = fullLogText.slice(sp.start, sp.end).trim();
        if (sp.matchLevel === "direct") {
          hasDirect = true;
          if (!coveredBySignal.has(sp.signalId)) {
            coveredBySignal.set(sp.signalId, new Set());
          }
          if (snippet) coveredBySignal.get(sp.signalId)!.add(snippet);
        } else if (sp.matchLevel === "adjacent") {
          hasAdjacent = true;
          if (!adjacentBySignal.has(sp.signalId)) {
            adjacentBySignal.set(sp.signalId, new Set());
          }
          if (snippet) adjacentBySignal.get(sp.signalId)!.add(snippet);
        }
      }
    }

    experienceMatchLevel[exp.id] = hasDirect
      ? "direct"
      : hasAdjacent
        ? "adjacent"
        : "dimmed";
  }

  // 3. Skills & Certifications (feed signal coverage without mutating text)
  const effectiveSkills =
    draft.overrides.skills ??
    collectAllAvailableSkills(vault.user, activeExps, vault.storedCv, offer).map(
      (s) => s.name
    );
  const skillsJoined = effectiveSkills.join(" , ");
  if (skillsJoined) {
    for (const sig of signals) {
      const direct = findDirectMatchRange(skillsJoined, sig.label);
      if (direct) {
        if (!coveredBySignal.has(sig.id)) {
          coveredBySignal.set(sig.id, new Set());
        }
        coveredBySignal
          .get(sig.id)!
          .add(skillsJoined.slice(direct.start, direct.end).trim());
      }
    }
  }

  if (draft.visibility.includeCertifications) {
    const certs = collectAllCertifications(vault.certifications, vault.storedCv);
    const certsText = certs.map((c) => `${c.name} ${c.issuer}`).join(" | ");
    if (certsText) {
      for (const sig of signals) {
        const direct = findDirectMatchRange(certsText, sig.label);
        if (direct) {
          if (!coveredBySignal.has(sig.id)) {
            coveredBySignal.set(sig.id, new Set());
          }
          coveredBySignal
            .get(sig.id)!
            .add(certsText.slice(direct.start, direct.end).trim());
        }
      }
    }
  }

  const covered: SignalIntersectionSummary["covered"] = [];
  const adjacent: SignalIntersectionSummary["adjacent"] = [];
  const gaps: SignalIntersectionSummary["gaps"] = [];

  for (const sig of signals) {
    const cov = coveredBySignal.get(sig.id);
    if (cov && cov.size > 0) {
      covered.push({ signal: sig, matchedText: Array.from(cov) });
      continue;
    }
    const adj = adjacentBySignal.get(sig.id);
    if (adj && adj.size > 0) {
      adjacent.push({
        signal: sig,
        transferableText: Array.from(adj),
        reason:
          draft.language === "EN"
            ? "Transferable evidence detected; consider rephrasing inline to match terminology."
            : "Evidencia transferible detectada; puedes re-redactar inline para alinear la terminología.",
      });
      continue;
    }
    gaps.push({
      signal: sig,
      reason:
        draft.language === "EN"
          ? "No verified evidence in your vault."
          : "Sin evidencia verificada en tu bóveda.",
    });
  }

  return {
    signals,
    covered,
    adjacent,
    gaps,
    spansByBlock,
    experienceMatchLevel,
    counts: {
      covered: covered.length,
      adjacent: adjacent.length,
      gaps: gaps.length,
      total: signals.length,
    },
  };
}
