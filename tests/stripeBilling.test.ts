import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  getPlanQuotas,
  resolveEffectivePlan,
  resolveTierFromPriceId,
} from "../functions/src/billing/plans";
import { processStripeEvent, resolveWebhookSecret } from "../functions/src/billing/stripeBilling";

type StripeEventArg = Parameters<typeof processStripeEvent>[0];

const ROOT_PLANS_PATH = path.resolve(process.cwd(), "plans.json");
const FN_PLANS_PATH = path.resolve(process.cwd(), "functions/src/plans.json");

function createMockFirestore(initialDocs: Record<string, Record<string, unknown>> = {}) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initialDocs).map(([k, v]) => [k, { ...v }])
  );

  const makeDocRef = (docPath: string) => ({
    id: docPath.split("/").pop() || "",
    path: docPath,
    async get() {
      const data = store.get(docPath);
      return {
        exists: data !== undefined,
        data: () => (data ? { ...data } : undefined),
        ref: makeDocRef(docPath),
      };
    },
    async set(data: Record<string, unknown>, options?: { merge?: boolean }) {
      const prev = options?.merge ? store.get(docPath) || {} : {};
      store.set(docPath, { ...prev, ...data });
    },
  });

  const db = {
    collection(colName: string) {
      return {
        doc(docId: string) {
          return makeDocRef(`${colName}/${docId}`);
        },
        where(field: string, _op: string, value: unknown) {
          return {
            limit() {
              return {
                async get() {
                  const matches = Array.from(store.entries())
                    .filter(
                      ([k, v]) =>
                        k.startsWith(`${colName}/`) && v[field] === value
                    )
                    .map(([k, v]) => ({
                      id: k.split("/").pop() || "",
                      data: () => ({ ...v }),
                      ref: makeDocRef(k),
                    }));
                  return {
                    empty: matches.length === 0,
                    docs: matches,
                  };
                },
              };
            },
          };
        },
      };
    },
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (
          ref: ReturnType<typeof makeDocRef>,
          data: Record<string, unknown>,
          options?: { merge?: boolean }
        ) => ref.set(data, options),
      };
      return fn(tx);
    },
    _store: store,
  };

  return db;
}

describe("Plans catalog & resolveEffectivePlan", () => {
  it("keeps root plans.json and functions/src/plans.json identical and valid", () => {
    const rootJson = JSON.parse(fs.readFileSync(ROOT_PLANS_PATH, "utf-8"));
    const fnJson = JSON.parse(fs.readFileSync(FN_PLANS_PATH, "utf-8"));
    expect(fnJson).toEqual(rootJson);
    expect(rootJson.defaultPlanId).toBe("free");
    expect(rootJson.plans.free.quotas.monthlyUses).toBe(15);
    expect(rootJson.plans.pro.quotas.monthlyUses).toBe(500);
  });

  it("resolves effective plan for active, cancelAtPeriodEnd, past_due, canceled, unpaid, and override", () => {
    const now = Date.UTC(2026, 11, 17, 12, 0, 0);
    const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
    const tenDaysAgo = now - 10 * 24 * 60 * 60 * 1000;

    expect(resolveEffectivePlan(null, now)).toBe("free");
    expect(resolveEffectivePlan({ plan: "free" }, now)).toBe("free");
    expect(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "active" }, now)).toBe("pro");
    expect(
      resolveEffectivePlan(
        { plan: "pro", subscriptionStatus: "active", cancelAtPeriodEnd: true },
        now
      )
    ).toBe("pro");
    // Within 7-day grace period
    expect(
      resolveEffectivePlan(
        { plan: "pro", subscriptionStatus: "past_due", paymentFailedAt: twoDaysAgo },
        now
      )
    ).toBe("pro");
    // Grace period expired
    expect(
      resolveEffectivePlan(
        { plan: "pro", subscriptionStatus: "past_due", paymentFailedAt: tenDaysAgo },
        now
      )
    ).toBe("free");
    expect(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "canceled" }, now)).toBe("free");
    expect(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "unpaid" }, now)).toBe("free");
    expect(
      resolveEffectivePlan({ plan: "pro", subscriptionStatus: "incomplete_expired" }, now)
    ).toBe("free");
    expect(
      resolveEffectivePlan(
        { plan: "free", planOverride: "pro", subscriptionStatus: "canceled" },
        now
      )
    ).toBe("pro");
  });

  it("resolves tier from priceId env vars and returns distinct quotas", () => {
    const env = {
      STRIPE_PRICE_ID_PRO_MONTHLY: "price_pro_m_123",
      STRIPE_PRICE_ID_PRO_YEARLY: "price_pro_y_456",
    };
    expect(resolveTierFromPriceId("price_pro_m_123", env)).toBe("pro");
    expect(resolveTierFromPriceId("price_pro_y_456", env)).toBe("pro");
    expect(resolveTierFromPriceId("price_unknown", env)).toBeNull();
    expect(getPlanQuotas("free").monthlyUses).toBe(15);
    expect(getPlanQuotas("pro").monthlyUses).toBe(500);
  });

  it("prioritizes STRIPE_WEBHOOK_SECRET_LOCAL in emulator mode", () => {
    expect(
      resolveWebhookSecret({
        FUNCTIONS_EMULATOR: "true",
        STRIPE_WEBHOOK_SECRET_LOCAL: "whsec_local",
        STRIPE_WEBHOOK_SECRET: "whsec_prod",
      })
    ).toBe("whsec_local");
    expect(
      resolveWebhookSecret({
        FUNCTIONS_EMULATOR: "false",
        STRIPE_WEBHOOK_SECRET_LOCAL: "whsec_local",
        STRIPE_WEBHOOK_SECRET: "whsec_prod",
      })
    ).toBe("whsec_prod");
  });
});

describe("Stripe webhook idempotency & lifecycle", () => {
  it("processes checkout.session.completed and ignores duplicate event deliveries", async () => {
    const db = createMockFirestore({
      "users/u1": { plan: "free", email: "u1@example.com" },
    });

    const event = {
      id: "evt_checkout_1",
      type: "checkout.session.completed",
      data: {
        object: {
          customer: "cus_123",
          subscription: "sub_123",
          payment_status: "paid",
          metadata: { userId: "u1", tier: "pro" },
        },
      },
    } as unknown as StripeEventArg;

    const first = await processStripeEvent(event, { db: db as never });
    expect(first).toEqual({ received: true, event: "checkout.session.completed" });
    expect(db._store.get("users/u1")?.plan).toBe("pro");
    expect(db._store.get("users/u1")?.subscriptionStatus).toBe("active");
    expect(db._store.get("users/u1")?.stripeCustomerId).toBe("cus_123");
    expect(db._store.get("stripeEvents/evt_checkout_1")?.status).toBe("processed");

    // Mutate user doc to verify duplicate delivery does NOT re-apply
    db._store.set("users/u1", { ...db._store.get("users/u1"), marker: "untouched" });
    const second = await processStripeEvent(event, { db: db as never });
    expect(second).toEqual({
      received: true,
      duplicate: true,
      event: "checkout.session.completed",
    });
    expect(db._store.get("users/u1")?.marker).toBe("untouched");
  });

  it("handles past_due -> invoice.paid recovery -> cancel_at_period_end -> deleted", async () => {
    const db = createMockFirestore({
      "users/u2": {
        plan: "pro",
        stripeCustomerId: "cus_456",
        subscriptionStatus: "active",
      },
    });

    await processStripeEvent(
      {
        id: "evt_fail_1",
        type: "invoice.payment_failed",
        data: { object: { customer: "cus_456" } },
      } as unknown as StripeEventArg,
      { db: db as never }
    );
    expect(db._store.get("users/u2")?.subscriptionStatus).toBe("past_due");
    expect(db._store.get("users/u2")?.paymentFailedAt).toBeDefined();

    await processStripeEvent(
      {
        id: "evt_paid_1",
        type: "invoice.paid",
        data: { object: { customer: "cus_456" } },
      } as unknown as StripeEventArg,
      { db: db as never }
    );
    expect(db._store.get("users/u2")?.subscriptionStatus).toBe("active");
    expect(db._store.get("users/u2")?.paymentFailedAt).toBeNull();

    await processStripeEvent(
      {
        id: "evt_sub_upd_1",
        type: "customer.subscription.updated",
        data: {
          object: {
            id: "sub_456",
            customer: "cus_456",
            status: "active",
            cancel_at_period_end: true,
            items: { data: [{ current_period_end: 1800000000, price: { id: "price_x" } }] },
            metadata: { userId: "u2", tier: "pro" },
          },
        },
      } as unknown as StripeEventArg,
      { db: db as never }
    );
    expect(db._store.get("users/u2")?.plan).toBe("pro");
    expect(db._store.get("users/u2")?.cancelAtPeriodEnd).toBe(true);

    await processStripeEvent(
      {
        id: "evt_sub_del_1",
        type: "customer.subscription.deleted",
        data: {
          object: {
            id: "sub_456",
            customer: "cus_456",
            metadata: { userId: "u2" },
          },
        },
      } as unknown as StripeEventArg,
      { db: db as never }
    );
    expect(db._store.get("users/u2")?.plan).toBe("free");
    expect(db._store.get("users/u2")?.subscriptionStatus).toBe("canceled");
    expect(db._store.get("users/u2")?.cancelAtPeriodEnd).toBe(false);
  });
});
