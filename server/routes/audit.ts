import { Request, Response, Router } from "express";
import { createAiRateLimiter } from "../middleware/rateLimit";
import { classifyGeminiError, isGeminiApiKeyConfigured } from "../services/geminiCvService";
import {
  GEMINI_AUDIT_MODEL,
  runSemanticAuditWithGemini,
  SemanticAuditSnapshotInput,
} from "../services/geminiAuditService";

const AUDIT_COOLDOWN_MS = 25_000;
const checkAuditRateLimit = createAiRateLimiter();
const lastAuditCallByActor = new Map<string, number>();

export function createAuditRouter(): Router {
  const router = Router();

  router.post("/semantic", async (req: Request, res: Response) => {
    try {
      const snapshot = req.body?.snapshot as SemanticAuditSnapshotInput | undefined;
      if (!snapshot || typeof snapshot !== "object" || !snapshot.profile) {
        return res.status(400).json({
          error: "Se requiere el resumen estructurado de la bóveda para auditar.",
        });
      }

      const userUid = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
      const clientIp =
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.socket.remoteAddress ||
        "unknown";
      const actorKey =
        userUid && userUid !== "usr-guest" ? `uid:${userUid}` : `ip:${clientIp}`;

      const now = Date.now();
      const lastCall = lastAuditCallByActor.get(actorKey) || 0;
      const cooldownRemainingMs = Math.max(0, lastCall + AUDIT_COOLDOWN_MS - now);
      if (cooldownRemainingMs > 0) {
        const secondsLeft = Math.ceil(cooldownRemainingMs / 1000);
        return res.status(429).json({
          code: "AUDIT_COOLDOWN_ACTIVE",
          cooldownRemainingMs,
          error: `Enfriamiento activo: espera ${secondsLeft} segundos antes de repetir la auditoría con IA.`,
        });
      }

      if (!isGeminiApiKeyConfigured()) {
        return res.status(503).json({
          code: "GEMINI_API_KEY_MISSING",
          error:
            "La revisión semántica con IA no tiene una clave configurada en el servidor. El validador determinista sigue disponible sin límite.",
        });
      }

      const rateCheck = checkAuditRateLimit(userUid, clientIp, now);
      if (!rateCheck.allowed) {
        return res.status(429).json({
          code: "AUDIT_RATE_LIMIT_REACHED",
          quota: {
            limitReached: true,
            remaining: 0,
            resetInHours: rateCheck.resetInHours,
            limitType: rateCheck.limitType,
          },
          error:
            "Alcanzaste el límite diario del servicio de auditoría con IA. El motor determinista local sigue activo sin restricciones.",
        });
      }

      lastAuditCallByActor.set(actorKey, now);
      if (lastAuditCallByActor.size > 2000) {
        for (const [key, ts] of lastAuditCallByActor.entries()) {
          if (now - ts > AUDIT_COOLDOWN_MS * 4) {
            lastAuditCallByActor.delete(key);
          }
        }
      }

      // Bound snapshot arrays to protect payload & token limits
      const boundedSnapshot: SemanticAuditSnapshotInput = {
        language: snapshot.language === "en" ? "en" : "es",
        profile: {
          id: String(snapshot.profile.id || "usr"),
          name: String(snapshot.profile.name || "").slice(0, 150),
          title: String(snapshot.profile.title || "").slice(0, 200),
          bio: String(snapshot.profile.bio || "").slice(0, 1800),
          skills: Array.isArray(snapshot.profile.skills)
            ? snapshot.profile.skills.slice(0, 40).map((s) => String(s).slice(0, 60))
            : [],
        },
        experiences: Array.isArray(snapshot.experiences)
          ? snapshot.experiences.slice(0, 20).map((e) => ({
              id: String(e.id || ""),
              company: String(e.company || "").slice(0, 120),
              role: String(e.role || "").slice(0, 120),
              startDate: String(e.startDate || "").slice(0, 32),
              endDate: String(e.endDate || "").slice(0, 32),
              isCurrent: Boolean(e.isCurrent),
              summary: String(e.summary || "").slice(0, 600),
              technologies: Array.isArray(e.technologies)
                ? e.technologies.slice(0, 15).map((t) => String(t).slice(0, 50))
                : [],
            }))
          : [],
        logs: Array.isArray(snapshot.logs)
          ? snapshot.logs.slice(0, 45).map((l) => ({
              id: String(l.id || ""),
              experienceId: l.experienceId ? String(l.experienceId) : undefined,
              date: String(l.date || "").slice(0, 32),
              client: String(l.client || "").slice(0, 120),
              project: String(l.project || "").slice(0, 120),
              title: String(l.title || "").slice(0, 350),
              impact: String(l.impact || "").slice(0, 350),
              tags: Array.isArray(l.tags)
                ? l.tags.slice(0, 10).map((t) => String(t).slice(0, 40))
                : [],
              includeInCv: l.includeInCv,
            }))
          : [],
        products: Array.isArray(snapshot.products)
          ? snapshot.products.slice(0, 15).map((p) => ({
              id: String(p.id || ""),
              title: String(p.title || "").slice(0, 120),
              tagline: String(p.tagline || "").slice(0, 200),
              description: String(p.description || "").slice(0, 400),
              techStack: Array.isArray(p.techStack)
                ? p.techStack.slice(0, 15).map((t) => String(t).slice(0, 40))
                : [],
              isPublic: Boolean(p.isPublic),
            }))
          : [],
        certifications: Array.isArray(snapshot.certifications)
          ? snapshot.certifications.slice(0, 15).map((c) => ({
              id: String(c.id || ""),
              name: String(c.name || "").slice(0, 160),
              issuer: String(c.issuer || "").slice(0, 120),
              issueDate: String(c.issueDate || "").slice(0, 32),
              expirationDate: c.expirationDate ? String(c.expirationDate).slice(0, 32) : undefined,
              skills: Array.isArray(c.skills)
                ? c.skills.slice(0, 12).map((s) => String(s).slice(0, 40))
                : [],
            }))
          : [],
        careerGoals: Array.isArray(snapshot.careerGoals)
          ? snapshot.careerGoals.slice(0, 15).map((g) => ({
              id: String(g.id || ""),
              title: String(g.title || "").slice(0, 160),
              status: String(g.status || ""),
              whyImportant: g.whyImportant ? String(g.whyImportant).slice(0, 300) : undefined,
            }))
          : [],
      };

      const findings = await runSemanticAuditWithGemini(boundedSnapshot);
      return res.json({
        findings,
        engine: GEMINI_AUDIT_MODEL,
        cooldownMs: AUDIT_COOLDOWN_MS,
        quota: {
          limitReached: false,
          remaining: rateCheck.remaining,
          resetInHours: rateCheck.resetInHours,
          limitType: rateCheck.limitType,
        },
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      console.warn(
        `[audit/semantic] Fallo en auditoría IA (${classified.code}, HTTP ${classified.httpStatus}): ${classified.logDetail}`
      );
      return res.status(classified.httpStatus).json({
        code: classified.code,
        error: classified.userMessage,
      });
    }
  });

  return router;
}
