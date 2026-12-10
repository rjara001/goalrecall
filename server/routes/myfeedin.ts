import { Router, Request, Response } from "express";
import {
  fetchAgentTickets,
  MyfeedinSyncInput,
  removeCustomAgent,
  syncCustomAgent,
  validateAgentId,
} from "../services/myfeedinClient";

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split("Bearer ")[1]?.trim();
  return token || null;
}

export function createMyfeedinRouter(): Router {
  const router = Router();

  const handleSync = async (req: Request, res: Response) => {
    if (!extractBearerToken(req)) {
      res.status(401).json({ error: "Acceso no autorizado. Se requiere iniciar sesión." });
      return;
    }

    try {
      const body = (req.body || {}) as Partial<MyfeedinSyncInput>;
      const slug = validateAgentId(typeof body.slug === "string" ? body.slug : "");
      const agent = await syncCustomAgent({
        ...body,
        slug,
        displayName: typeof body.displayName === "string" ? body.displayName : slug,
      });
      res.status(200).json({ ok: true, agent });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error sincronizando agente en Myfeedin.";
      const status = message.startsWith("INVALID_AGENT_ID")
        ? 400
        : message.startsWith("MYFEEDIN_CONFIG_MISSING")
          ? 503
          : 502;
      res.status(status).json({ error: message });
    }
  };

  router.put("/sync", handleSync);
  router.post("/sync", handleSync);

  router.delete("/agent", async (req: Request, res: Response) => {
    if (!extractBearerToken(req)) {
      res.status(401).json({ error: "Acceso no autorizado. Se requiere iniciar sesión." });
      return;
    }

    try {
      const rawSlug =
        (typeof req.query?.slug === "string" ? req.query.slug : "") ||
        (typeof req.body?.slug === "string" ? req.body.slug : "");
      const slug = validateAgentId(rawSlug);
      const hard = req.query?.hard === "true";
      await removeCustomAgent(slug, hard);
      res.status(200).json({ ok: true, agentId: slug, status: hard ? "deleted" : "inactive" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desactivando agente en Myfeedin.";
      const status = message.startsWith("INVALID_AGENT_ID")
        ? 400
        : message.startsWith("MYFEEDIN_CONFIG_MISSING")
          ? 503
          : 502;
      res.status(status).json({ error: message });
    }
  });

  router.get("/tickets", async (req: Request, res: Response) => {
    if (!extractBearerToken(req)) {
      res.status(401).json({ error: "Acceso no autorizado. Se requiere iniciar sesión." });
      return;
    }

    try {
      const rawSlug = typeof req.query?.slug === "string" ? req.query.slug : "";
      const slug = validateAgentId(rawSlug);
      const status = typeof req.query?.status === "string" ? req.query.status : undefined;
      const limit = req.query?.limit ? Number(req.query.limit) : undefined;
      const offset = req.query?.offset ? Number(req.query.offset) : undefined;
      const result = await fetchAgentTickets(slug, { status, limit, offset });
      res.status(200).json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error consultando recados en Myfeedin.";
      const status = message.startsWith("INVALID_AGENT_ID")
        ? 400
        : message.startsWith("MYFEEDIN_CONFIG_MISSING")
          ? 503
          : 502;
      res.status(status).json({ error: message });
    }
  });

  return router;
}
