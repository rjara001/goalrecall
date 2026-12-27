import { describe, expect, it } from "bun:test";
import {
  normalizeSkillTokens,
  sanitizeSkillList,
  splitSkillListOutsideParens,
} from "./skillNormalizer";

describe("skillNormalizer", () => {
  it("normalizes dirty prefixes, duration annotations, orphan parens, and invalid tokens", () => {
    const dirty = [
      " Backend: Node.js (7+ yrs)",
      "(Claude Code",
      "(12+ yrs)",
      "Java 8+ (Maven",
      "Tech Stack : ...",
      "node.js",
      "🛠️ TypeScript",
      "...",
      "C",
    ];

    expect(sanitizeSkillList(dirty)).toEqual([
      "Node.js",
      "Claude Code",
      "Java 8+",
      "Maven",
      "TypeScript",
      "C",
    ]);
  });

  it("splits comma-separated skills outside parentheses without breaking grouped tools", () => {
    const tokens = splitSkillListOutsideParens(
      "Java 8+ (Maven, Gradle), Node.js (7+ yrs), TypeScript"
    );
    expect(tokens).toEqual([
      "Java 8+ (Maven, Gradle)",
      "Node.js (7+ yrs)",
      "TypeScript",
    ]);
    expect(normalizeSkillTokens("Tech Stack : ...")).toEqual([]);
  });
});
