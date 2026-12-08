import { afterEach, describe, expect, it } from "bun:test";
import express from "express";
import type { AddressInfo } from "net";
import { createAuditRouter } from "./audit";

const originalKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  if (originalKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalKey;
  }
});

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use("/api/audit", createAuditRouter());

  const server = app.listen(0);
  try {
    const addr = server.address() as AddressInfo;
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    server.close();
  }
}

describe("POST /api/audit/semantic", () => {
  it("returns 400 when snapshot or profile is missing", async () => {
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/audit/semantic`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "usr-test" }),
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error?: string };
      expect(body.error).toContain("resumen estructurado");
    });
  });

  it("returns 503 GEMINI_API_KEY_MISSING when no server Gemini key is configured", async () => {
    delete process.env.GEMINI_API_KEY;
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/audit/semantic`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "usr-test-nokey",
          snapshot: {
            language: "es",
            profile: {
              id: "usr-test-nokey",
              name: "Ada Lovelace",
              title: "Staff Engineer",
              bio: "",
              skills: ["TypeScript"],
            },
            experiences: [],
            logs: [],
            products: [],
            certifications: [],
            careerGoals: [],
          },
        }),
      });
      expect(res.status).toBe(503);
      const body = (await res.json()) as { code?: string };
      expect(body.code).toBe("GEMINI_API_KEY_MISSING");
    });
  });
});
