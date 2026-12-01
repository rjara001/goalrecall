import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import {
  CreateQaEntryInput,
  QaEntry,
  UpdateQaEntryInput,
} from "../types/qaBank";
import { handleFirestoreError, OperationType } from "../utils/firestore/errors";
import { requireVerifiedUid } from "../utils/firestore/repository";
import {
  buildQaEntryCreatePayload,
  buildQaEntryUpdatePayload,
  docToQaEntry,
  sanitizeDocId,
} from "../utils/firestore/sanitizer";
import {
  findMatchingQa,
  normalizeQuestion,
  tokenizeQuestion,
} from "./qaBankMatcher";

export { findMatchingQa, normalizeQuestion, tokenizeQuestion };

function getDbOrThrow() {
  if (!db) {
    throw new Error("Firestore no está inicializado en este entorno.");
  }
  return db;
}

export async function listQaEntries(userId?: string): Promise<QaEntry[]> {
  const firestore = getDbOrThrow();
  const uid = requireVerifiedUid(userId);
  const path = `users/${uid}/qaBank`;
  try {
    const q = query(
      collection(firestore, "users", uid, "qaBank"),
      where("userId", "==", uid)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) =>
      docToQaEntry(d.data() as Record<string, unknown>, d.id)
    );
    items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createQaEntry(
  input: CreateQaEntryInput,
  userId?: string
): Promise<QaEntry> {
  const firestore = getDbOrThrow();
  const uid = requireVerifiedUid(userId);
  const nowIso = new Date().toISOString();
  const qaId = sanitizeDocId(
    `qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    "qa"
  );
  const path = `users/${uid}/qaBank/${qaId}`;
  const payload = buildQaEntryCreatePayload(input, uid, qaId);

  try {
    await setDoc(doc(firestore, "users", uid, "qaBank", qaId), payload);
    const created: QaEntry = {
      id: qaId,
      userId: uid,
      question: String(payload.question),
      normalizedQuestion: String(payload.normalizedQuestion),
      answer: String(payload.answer),
      tags: Array.isArray(payload.tags) ? (payload.tags as string[]) : undefined,
      sourceOfferId:
        typeof payload.sourceOfferId === "string" ? payload.sourceOfferId : undefined,
      sourceOfferTitle:
        typeof payload.sourceOfferTitle === "string"
          ? payload.sourceOfferTitle
          : undefined,
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQaEntry(
  entryId: string,
  patch: UpdateQaEntryInput,
  userId?: string,
  currentEntry?: QaEntry
): Promise<QaEntry> {
  const firestore = getDbOrThrow();
  const uid = requireVerifiedUid(userId);
  const safeId = sanitizeDocId(entryId, "qa");
  const path = `users/${uid}/qaBank/${safeId}`;
  const payload = buildQaEntryUpdatePayload(patch);

  try {
    const ref = doc(firestore, "users", uid, "qaBank", safeId);
    await updateDoc(ref, payload);

    if (currentEntry) {
      const nextQuestion =
        typeof payload.question === "string"
          ? payload.question
          : currentEntry.question;
      const nextNormalized =
        typeof payload.normalizedQuestion === "string"
          ? payload.normalizedQuestion
          : currentEntry.normalizedQuestion;
      const nextAnswer =
        typeof payload.answer === "string" ? payload.answer : currentEntry.answer;

      let nextTags = currentEntry.tags;
      if (patch.tags !== undefined) {
        nextTags = Array.isArray(payload.tags)
          ? (payload.tags as string[])
          : undefined;
      }

      let nextSourceOfferId = currentEntry.sourceOfferId;
      if ("sourceOfferId" in patch) {
        nextSourceOfferId =
          typeof payload.sourceOfferId === "string"
            ? payload.sourceOfferId
            : undefined;
      }

      let nextSourceOfferTitle = currentEntry.sourceOfferTitle;
      if ("sourceOfferTitle" in patch) {
        nextSourceOfferTitle =
          typeof payload.sourceOfferTitle === "string"
            ? payload.sourceOfferTitle
            : undefined;
      }

      return {
        ...currentEntry,
        id: safeId,
        userId: uid,
        question: nextQuestion,
        normalizedQuestion: nextNormalized,
        answer: nextAnswer,
        tags: nextTags,
        sourceOfferId: nextSourceOfferId,
        sourceOfferTitle: nextSourceOfferTitle,
        updatedAt: new Date().toISOString(),
      };
    }

    const refreshed = await getDoc(ref);
    if (refreshed.exists()) {
      return docToQaEntry(refreshed.data() as Record<string, unknown>, refreshed.id);
    }

    return {
      id: safeId,
      userId: uid,
      question: patch.question?.trim() || "",
      normalizedQuestion: normalizeQuestion(patch.question || ""),
      answer: patch.answer?.trim() || "",
      tags: patch.tags,
      sourceOfferId: patch.sourceOfferId,
      sourceOfferTitle: patch.sourceOfferTitle,
      usageCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQaEntry(
  entryId: string,
  userId?: string
): Promise<void> {
  const firestore = getDbOrThrow();
  const uid = requireVerifiedUid(userId);
  const safeId = sanitizeDocId(entryId, "qa");
  const path = `users/${uid}/qaBank/${safeId}`;
  try {
    await deleteDoc(doc(firestore, "users", uid, "qaBank", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementQaUsage(
  entryId: string,
  currentUsageCount = 0,
  userId?: string
): Promise<{ usageCount: number; lastUsedAt: string }> {
  const firestore = getDbOrThrow();
  const uid = requireVerifiedUid(userId);
  const safeId = sanitizeDocId(entryId, "qa");
  const path = `users/${uid}/qaBank/${safeId}`;
  const lastUsedAt = new Date().toISOString();

  try {
    await updateDoc(doc(firestore, "users", uid, "qaBank", safeId), {
      usageCount: increment(1),
      lastUsedAt,
    });
    return {
      usageCount: Math.max(0, Math.trunc(currentUsageCount)) + 1,
      lastUsedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
