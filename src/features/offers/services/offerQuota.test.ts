import { describe, expect, it } from "bun:test";
import {
  createDefaultOfferQuota,
  DEFAULT_MONTHLY_OFFER_PARSE_LIMIT,
  DEFAULT_MONTHLY_TOKEN_CAP,
  formatCompactTokenCount,
  formatMonthlyQuotaExceededMessage,
  isOfferQuotaExhausted,
  isOfferQuotaNearLimit,
  parseUsageDocToQuota,
  resolveQuotaExceededBy,
} from "./offerAiParser";

describe("offerQuota helpers", () => {
  it("parses empty or missing usage document into default quota", () => {
    const empty = parseUsageDocToQuota(undefined);
    expect(empty).toEqual(createDefaultOfferQuota());
    expect(empty.used).toBe(0);
    expect(empty.limit).toBe(DEFAULT_MONTHLY_OFFER_PARSE_LIMIT);
    expect(empty.remaining).toBe(DEFAULT_MONTHLY_OFFER_PARSE_LIMIT);
    expect(empty.tokensUsed).toBe(0);
    expect(empty.tokenCap).toBe(DEFAULT_MONTHLY_TOKEN_CAP);
    expect(empty.tokensRemaining).toBe(DEFAULT_MONTHLY_TOKEN_CAP);
    expect(empty.exceededBy).toBeUndefined();
  });

  it("parses active usage document with requests and tokens", () => {
    const quota = parseUsageDocToQuota({
      offerParsesUsed: 4,
      offerParsesLimit: 15,
      totalTokensUsed: 12_450,
      monthlyTokenCap: 75_000,
    });
    expect(quota).toEqual({
      used: 4,
      limit: 15,
      remaining: 11,
      tokensUsed: 12_450,
      tokenCap: 75_000,
      tokensRemaining: 62_550,
    });
    expect(isOfferQuotaExhausted(quota)).toBe(false);
    expect(isOfferQuotaNearLimit(quota)).toBe(false);
  });

  it("detects quota exhausted by requests vs tokens vs both", () => {
    const byRequests = parseUsageDocToQuota({
      offerParsesUsed: 15,
      offerParsesLimit: 15,
      totalTokensUsed: 25_000,
      monthlyTokenCap: 75_000,
    });
    expect(byRequests.exceededBy).toBe("requests");
    expect(isOfferQuotaExhausted(byRequests)).toBe(true);
    expect(isOfferQuotaNearLimit(byRequests)).toBe(false);

    const byTokens = parseUsageDocToQuota({
      offerParsesUsed: 6,
      offerParsesLimit: 15,
      totalTokensUsed: 75_400,
      monthlyTokenCap: 75_000,
    });
    expect(byTokens.exceededBy).toBe("tokens");
    expect(byTokens.remaining).toBe(9);
    expect(byTokens.tokensRemaining).toBe(0);
    expect(isOfferQuotaExhausted(byTokens)).toBe(true);

    const byBoth = parseUsageDocToQuota({
      offerParsesUsed: 15,
      offerParsesLimit: 15,
      totalTokensUsed: 75_000,
      monthlyTokenCap: 75_000,
    });
    expect(byBoth.exceededBy).toBe("both");
    expect(isOfferQuotaExhausted(byBoth)).toBe(true);
  });

  it("detects near-limit threshold (>= 80%) for requests or tokens", () => {
    const nearRequests = parseUsageDocToQuota({
      offerParsesUsed: 12,
      offerParsesLimit: 15,
      totalTokensUsed: 10_000,
      monthlyTokenCap: 75_000,
    });
    expect(isOfferQuotaNearLimit(nearRequests)).toBe(true);

    const nearTokens = parseUsageDocToQuota({
      offerParsesUsed: 3,
      offerParsesLimit: 15,
      totalTokensUsed: 60_000,
      monthlyTokenCap: 75_000,
    });
    expect(isOfferQuotaNearLimit(nearTokens)).toBe(true);
  });

  it("formats compact token counts", () => {
    expect(formatCompactTokenCount(850)).toBe("850");
    expect(formatCompactTokenCount(12_400)).toBe("12.4k");
    expect(formatCompactTokenCount(75_000)).toBe("75k");
  });

  it("formats clear 429 MONTHLY_QUOTA_EXCEEDED messages for requests vs tokens vs both", () => {
    const requestsMsgEs = formatMonthlyQuotaExceededMessage({
      quota: {
        used: 15,
        limit: 15,
        remaining: 0,
        tokensUsed: 30_000,
        tokenCap: 75_000,
        tokensRemaining: 45_000,
        exceededBy: "requests",
      },
      language: "es",
      context: "validate_cv",
    });
    expect(requestsMsgEs).toContain("límite de procesamientos");
    expect(requestsMsgEs).toContain("15/15");

    const tokensMsgEs = formatMonthlyQuotaExceededMessage({
      quota: {
        used: 6,
        limit: 15,
        remaining: 9,
        tokensUsed: 75_200,
        tokenCap: 75_000,
        tokensRemaining: 0,
        exceededBy: "tokens",
      },
      language: "es",
      context: "validate_cv",
    });
    expect(tokensMsgEs).toContain("tope de tokens");
    expect(tokensMsgEs).toContain("9 de 15");

    const tokensMsgEn = formatMonthlyQuotaExceededMessage({
      quota: {
        used: 6,
        limit: 15,
        remaining: 9,
        tokensUsed: 75_200,
        tokenCap: 75_000,
        tokensRemaining: 0,
      },
      language: "en",
      context: "match",
    });
    expect(resolveQuotaExceededBy({
      used: 6,
      limit: 15,
      remaining: 9,
      tokensUsed: 75_200,
      tokenCap: 75_000,
      tokensRemaining: 0,
    })).toBe("tokens");
    expect(tokensMsgEn).toContain("token cap");
    expect(tokensMsgEn).toContain("9 of 15");
    expect(tokensMsgEn).toContain("Free local match");

    const bothMsgEs = formatMonthlyQuotaExceededMessage({
      quota: {
        used: 15,
        limit: 15,
        remaining: 0,
        tokensUsed: 75_000,
        tokenCap: 75_000,
        tokensRemaining: 0,
        exceededBy: "both",
      },
      language: "es",
      context: "parse",
    });
    expect(bothMsgEs).toContain("15/15");
    expect(bothMsgEs).toContain("tope de tokens");
    expect(bothMsgEs).toContain("manualmente");
  });
});
