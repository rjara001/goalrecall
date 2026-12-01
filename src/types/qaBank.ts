export interface QaEntry {
  id: string;
  userId?: string;
  question: string;
  normalizedQuestion: string;
  answer: string;
  tags?: string[];
  sourceOfferId?: string;
  sourceOfferTitle?: string;
  usageCount: number;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  lastUsedAt?: string; // ISO
}

export interface CreateQaEntryInput {
  question: string;
  answer: string;
  tags?: string[];
  sourceOfferId?: string;
  sourceOfferTitle?: string;
}

export interface UpdateQaEntryInput {
  question?: string;
  answer?: string;
  tags?: string[];
  sourceOfferId?: string;
  sourceOfferTitle?: string;
}

export interface QaMatchResult {
  exactMatch: QaEntry | null;
  exactVariants: QaEntry[];
  similarMatches: QaEntry[];
}
