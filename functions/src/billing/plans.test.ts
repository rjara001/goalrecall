import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getPlanAiKeyTier,
  PLANS_CATALOG,
  resolveAiApiKeyForPlan,
  resolveEffectivePlan,
} from "./plans";

describe("plans catalog and AI API key routing", () => {
  it("defines free, pro, and power tiers with expected quotas and aiKeyTier", () => {
    assert.equal(PLANS_CATALOG.plans.free.aiKeyTier, "free");
    assert.equal(PLANS_CATALOG.plans.free.quotas.monthlyUses, 15);
    assert.equal(PLANS_CATALOG.plans.free.quotas.technicalTokenCap, 75000);

    assert.equal(PLANS_CATALOG.plans.pro.aiKeyTier, "paid");
    assert.equal(PLANS_CATALOG.plans.pro.quotas.monthlyUses, 144);

    assert.equal(PLANS_CATALOG.plans.power.aiKeyTier, "paid");
    assert.equal(PLANS_CATALOG.plans.power.quotas.monthlyUses, 468);
  });

  it("routes free plan to GEMINI_API_KEY_FREE and NEVER falls back to GEMINI_API_KEY_PAID", () => {
    const withBoth = resolveAiApiKeyForPlan("free", {
      GEMINI_API_KEY_FREE: "free-key-1234",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      NODE_ENV: "production",
    });
    assert.deepEqual(withBoth, {
      apiKey: "free-key-1234",
      keyTier: "free",
      source: "GEMINI_API_KEY_FREE",
      keySuffix: "1234",
    });

    const missingFreeWithPaidPresent = resolveAiApiKeyForPlan("free", {
      GEMINI_API_KEY_FREE: "",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      GEMINI_API_KEY: "legacy-key-0000",
      NODE_ENV: "production",
    });
    assert.deepEqual(missingFreeWithPaidPresent, {
      apiKey: "",
      keyTier: "free",
      source: "none",
      keySuffix: "",
    });
  });

  it("routes active pro and power plans to GEMINI_API_KEY_PAID", () => {
    const proRes = resolveAiApiKeyForPlan("pro", {
      GEMINI_API_KEY_FREE: "free-key-1234",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      NODE_ENV: "production",
    });
    assert.deepEqual(proRes, {
      apiKey: "paid-key-9999",
      keyTier: "paid",
      source: "GEMINI_API_KEY_PAID",
      keySuffix: "9999",
    });

    const powerRes = resolveAiApiKeyForPlan("power", {
      GEMINI_API_KEY_FREE: "free-key-1234",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      NODE_ENV: "production",
    });
    assert.deepEqual(powerRes, {
      apiKey: "paid-key-9999",
      keyTier: "paid",
      source: "GEMINI_API_KEY_PAID",
      keySuffix: "9999",
    });
  });

  it("degraded or unknown plans fail-safe to free and never use GEMINI_API_KEY_PAID", () => {
    const canceledEffective = resolveEffectivePlan({
      plan: "power",
      subscriptionStatus: "canceled",
    });
    assert.equal(canceledEffective, "free");
    assert.equal(getPlanAiKeyTier(canceledEffective), "free");

    const canceledKey = resolveAiApiKeyForPlan(canceledEffective, {
      GEMINI_API_KEY_FREE: "",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      NODE_ENV: "production",
    });
    assert.equal(canceledKey.apiKey, "");
    assert.equal(canceledKey.keyTier, "free");

    const unknownKey = resolveAiApiKeyForPlan("non-existent-plan", {
      GEMINI_API_KEY_FREE: "free-key-1234",
      GEMINI_API_KEY_PAID: "paid-key-9999",
      NODE_ENV: "production",
    });
    assert.equal(unknownKey.source, "GEMINI_API_KEY_FREE");
    assert.equal(unknownKey.keyTier, "free");
  });

  it("allows legacy GEMINI_API_KEY fallback only in emulator or test mode", () => {
    const emulatorRes = resolveAiApiKeyForPlan("free", {
      FUNCTIONS_EMULATOR: "true",
      GEMINI_API_KEY: "local-dev-5678",
    });
    assert.deepEqual(emulatorRes, {
      apiKey: "local-dev-5678",
      keyTier: "free",
      source: "GEMINI_API_KEY",
      keySuffix: "5678",
    });
  });

  it("prioritizes valid planOverride over stored plan and subscriptionStatus", () => {
    assert.equal(
      resolveEffectivePlan({
        plan: "free",
        planOverride: "power",
      }),
      "power"
    );

    assert.equal(
      resolveEffectivePlan({
        plan: "pro",
        planOverride: "power",
        subscriptionStatus: "canceled",
      }),
      "power"
    );

    // Unknown planOverride falls back to normal plan resolution
    assert.equal(
      resolveEffectivePlan({
        plan: "pro",
        planOverride: "non-existent",
        subscriptionStatus: "active",
      }),
      "pro"
    );
  });
});
