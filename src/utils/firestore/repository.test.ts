import { describe, it, expect } from "bun:test";
import { resolveAvailableUsernameHandle } from "./repository";

describe("resolveAvailableUsernameHandle", () => {
  it("returns the base candidate when available", async () => {
    const result = await resolveAvailableUsernameHandle(
      "rjara001",
      "UidAbCd1234",
      async () => ({ available: true })
    );
    expect(result).toBe("rjara001");
  });

  it("falls back to a unique uid-suffixed handle when base is taken by another user", async () => {
    const taken = new Set(["rjara001"]);
    const result = await resolveAvailableUsernameHandle(
      "rjara001",
      "AbCd9876xyz",
      async (candidate) => ({ available: !taken.has(candidate) })
    );
    expect(result).toBe("rjara001_abcd");
  });

  it("continues trying numeric suffixes if uid-suffixed handle is also taken", async () => {
    const taken = new Set(["rjara001", "rjara001_abcd"]);
    const result = await resolveAvailableUsernameHandle(
      "rjara001",
      "AbCd9876xyz",
      async (candidate) => ({ available: !taken.has(candidate) })
    );
    expect(result).toBe("rjara001001");
  });

  it("falls back gracefully if availability check throws", async () => {
    const result = await resolveAvailableUsernameHandle(
      "rjara001",
      "UidAbCd1234",
      async () => {
        throw new Error("network error");
      }
    );
    expect(result).toBe("rjara001");
  });
});
