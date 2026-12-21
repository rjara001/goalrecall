import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import {
  getPlanQuotas,
  resolveEffectivePlan,
  resolveTierFromPriceId,
} from "../functions/src/billing/plans";
import { processStripeEvent, resolveWebhookSecret } from "../functions/src/billing/stripeBilling";

const require = createRequire(import.meta.url);
const admin = require("../functions/node_modules/firebase-admin");
const { getFirestore, Timestamp } = require("../functions/node_modules/firebase-admin/lib/firestore");

const PROJECT_ID = "goalrecall-bb4d0";
const DATABASE_ID = "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8180";

async function runUnitChecks() {
  const rootPlans = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "plans.json"), "utf-8")
  );
  const fnPlans = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "functions/src/plans.json"), "utf-8")
  );
  assert.deepEqual(fnPlans, rootPlans, "functions/src/plans.json must match plans.json");
  assert.equal(rootPlans.defaultPlanId, "free");
  assert.equal(getPlanQuotas("free").monthlyUses, 15);
  assert.equal(getPlanQuotas("pro").monthlyUses, 500);

  const now = Date.UTC(2026, 11, 17, 12, 0, 0);
  assert.equal(resolveEffectivePlan(null, now), "free");
  assert.equal(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "active" }, now), "pro");
  assert.equal(
    resolveEffectivePlan({ plan: "pro", subscriptionStatus: "active", cancelAtPeriodEnd: true }, now),
    "pro"
  );
  assert.equal(
    resolveEffectivePlan(
      { plan: "pro", subscriptionStatus: "past_due", paymentFailedAt: now - 2 * 86400000 },
      now
    ),
    "pro"
  );
  assert.equal(
    resolveEffectivePlan(
      { plan: "pro", subscriptionStatus: "past_due", paymentFailedAt: now - 10 * 86400000 },
      now
    ),
    "free"
  );
  assert.equal(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "canceled" }, now), "free");
  assert.equal(resolveEffectivePlan({ plan: "pro", subscriptionStatus: "unpaid" }, now), "free");
  assert.equal(
    resolveEffectivePlan({ plan: "pro", subscriptionStatus: "incomplete_expired" }, now),
    "free"
  );
  assert.equal(
    resolveEffectivePlan({ plan: "free", planOverride: "pro", subscriptionStatus: "canceled" }, now),
    "pro"
  );

  assert.equal(
    resolveTierFromPriceId("price_test_m", { STRIPE_PRICE_ID_PRO_MONTHLY: "price_test_m" }),
    "pro"
  );
  assert.equal(
    resolveWebhookSecret({
      FUNCTIONS_EMULATOR: "true",
      STRIPE_WEBHOOK_SECRET_LOCAL: "whsec_local",
      STRIPE_WEBHOOK_SECRET: "whsec_prod",
    }),
    "whsec_local"
  );
  console.log("[OK] Unit checks: plans.json, resolveEffectivePlan, resolveWebhookSecret");
}

function makeFakeJwt(uid: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      auth_time: Math.floor(Date.now() / 1000),
      user_id: uid,
      sub: uid,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      email: `${uid}@example.com`,
      email_verified: true,
    })
  ).toString("base64url");
  return `${header}.${payload}.`;
}

async function runEmulatorChecks() {
  process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_HOST;
  if (!admin.apps.length) {
    admin.initializeApp({ projectId: PROJECT_ID });
  }
  const db = getFirestore(DATABASE_ID);
  const uid = "billing_test_user_1";

  // 1. Seed user via Admin SDK (simulating initial profile + Stripe webhook)
  await db.collection("users").doc(uid).set({
    id: uid,
    name: "Test User",
    email: `${uid}@example.com`,
    avatar: "",
    title: "Engineer",
    bio: "Initial bio",
    location: "Remote",
    skills: [],
    authProvider: "password",
    plan: "free",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });

  // 2. Test processStripeEvent against real Firestore Emulator + idempotency
  type StripeEventArg = Parameters<typeof processStripeEvent>[0];
  const evt = {
    id: "evt_emu_1",
    type: "checkout.session.completed",
    data: {
      object: {
        customer: "cus_emu_1",
        subscription: "sub_emu_1",
        payment_status: "paid",
        metadata: { userId: uid, tier: "pro" },
      },
    },
  } as unknown as StripeEventArg;

  const r1 = await processStripeEvent(evt, { db });
  assert.equal(r1.received, true);
  assert.equal(r1.duplicate, undefined);

  const r2 = await processStripeEvent(evt, { db });
  assert.equal(r2.duplicate, true, "Duplicate Stripe event must return duplicate: true");

  const updatedSnap = await db.collection("users").doc(uid).get();
  assert.equal(updatedSnap.data()?.plan, "pro");
  assert.equal(updatedSnap.data()?.subscriptionStatus, "active");
  assert.equal(updatedSnap.data()?.stripeCustomerId, "cus_emu_1");
  console.log("[OK] Emulator Admin SDK: processStripeEvent & stripeEvents idempotency");

  // 3. Test Firestore Rules via Emulator REST API as authenticated client
  const token = makeFakeJwt(uid);
  const baseDocUrl = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;

  // 3a. Client MUST NOT read stripeEvents/{eventId}
  const readEventRes = await fetch(`${baseDocUrl}/stripeEvents/evt_emu_1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(readEventRes.status, 403, "Client read on stripeEvents must be 403");

  // 3b. Client MUST NOT update billing fields on users/{uid}
  const tamperRes = await fetch(
    `${baseDocUrl}/users/${uid}?updateMask.fieldPaths=plan&updateMask.fieldPaths=updatedAt`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        fields: {
          plan: { stringValue: "free" },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
      }),
    }
  );
  assert.equal(tamperRes.status, 403, "Client tamper of billing field `plan` must be 403");

  // 3c. Client CAN still update legitimate profile fields (`bio`) even with Admin billing fields present
  const commitUrl = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents:commit`;
  const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${uid}`;
  const validUpdateRes = await fetch(commitUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields: {
              bio: { stringValue: "Updated bio after Pro upgrade" },
            },
          },
          updateMask: { fieldPaths: ["bio"] },
          updateTransforms: [
            { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" },
          ],
        },
      ],
    }),
  });
  assert.equal(
    validUpdateRes.status,
    200,
    `Client legitimate profile update should be 200, got ${validUpdateRes.status}: ${await validUpdateRes.text()}`
  );
  console.log("[OK] Emulator Rules: stripeEvents blocked, billing tamper blocked, profile update allowed");
}

await runUnitChecks();
await runEmulatorChecks();
