import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import plansCatalog from "../plans.json";

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181";

const VALID_PLANS = Object.keys(plansCatalog.plans);

function initFirebaseAdmin(): void {
  if (getApps().length > 0) return;

  const serviceAccountPath = resolve(process.cwd(), "service-account.json");
  if (existsSync(serviceAccountPath)) {
    const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, "utf8"));
    initializeApp({ credential: cert(serviceAccount) });
    return;
  }

  if (process.env.FIRESTORE_EMULATOR_HOST) {
    initializeApp({ projectId: "goalrecall-bb4d0" });
    return;
  }

  initializeApp({
    credential: applicationDefault(),
    projectId: "goalrecall-bb4d0",
  });
}

function printUsage(): void {
  console.error("Uso: npx tsx scripts/assign-plan-override.ts <uid|email> <plan|--clear>");
  console.error(`Planes válidos: ${VALID_PLANS.join(", ")}, --clear`);
}

async function main(): Promise<void> {
  const userIdentifier = process.argv[2]?.trim();
  const planArg = process.argv[3]?.trim();

  if (!userIdentifier || !planArg) {
    printUsage();
    process.exit(1);
  }

  const isClear = planArg === "--clear" || planArg === "null";
  if (!isClear && !VALID_PLANS.includes(planArg)) {
    console.error(`planOverride inválido: "${planArg}". Use: ${VALID_PLANS.join(", ")} o --clear`);
    process.exit(1);
  }

  initFirebaseAdmin();
  const db = getFirestore(FIRESTORE_DATABASE_ID);

  let userRef = db.collection("users").doc(userIdentifier);
  let snap = await userRef.get();

  if (!snap.exists && userIdentifier.includes("@")) {
    const byEmail = await db
      .collection("users")
      .where("email", "==", userIdentifier)
      .limit(1)
      .get();
    if (!byEmail.empty) {
      snap = byEmail.docs[0];
      userRef = snap.ref;
    }
  }

  if (!snap.exists) {
    console.error(`Usuario no encontrado en users/: ${userIdentifier}`);
    process.exit(1);
  }

  const prevData = snap.data() || {};

  await userRef.update({
    planOverride: isClear ? FieldValue.delete() : planArg,
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (isClear) {
    console.log(`✅ planOverride eliminado para ${snap.id} (${prevData.email || "sin email"})`);
  } else {
    console.log(`✅ planOverride asignado: ${snap.id} (${prevData.email || "sin email"}) → ${planArg}`);
  }
  console.log(`   plan base: ${prevData.plan || "free"} | override anterior: ${prevData.planOverride || "ninguno"}`);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
