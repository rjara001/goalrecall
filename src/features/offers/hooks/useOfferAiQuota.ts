import { useCallback, useEffect, useState } from "react";
import { OfferParserQuota } from "../../../types/offer";
import {
  createDefaultOfferQuota,
  fetchCurrentOfferQuota,
  isOfferQuotaExhausted,
} from "../services/offerAiParser";

export type AiQuotaModalContext = "overview" | "parse" | "match" | "validate_cv";

let sharedQuota: OfferParserQuota = createDefaultOfferQuota();
let hasLoadedOnce = false;
let inFlightFetch: Promise<OfferParserQuota> | null = null;
const quotaListeners = new Set<(q: OfferParserQuota) => void>();

function notifySharedQuota(next: OfferParserQuota) {
  sharedQuota = next;
  quotaListeners.forEach((listener) => listener(next));
}

export function setSharedOfferQuota(next: OfferParserQuota): void {
  hasLoadedOnce = true;
  notifySharedQuota(next);
}

export async function refreshSharedOfferQuota(): Promise<OfferParserQuota> {
  if (inFlightFetch) return inFlightFetch;
  inFlightFetch = fetchCurrentOfferQuota()
    .then((latest) => {
      hasLoadedOnce = true;
      notifySharedQuota(latest);
      return latest;
    })
    .finally(() => {
      inFlightFetch = null;
    });
  return inFlightFetch;
}

export function useOfferAiQuota(options?: { loadOnMount?: boolean }) {
  const loadOnMount = options?.loadOnMount ?? true;
  const [quota, setQuota] = useState<OfferParserQuota>(sharedQuota);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContext, setModalContext] = useState<AiQuotaModalContext>("overview");

  useEffect(() => {
    const listener = (next: OfferParserQuota) => setQuota(next);
    quotaListeners.add(listener);
    setQuota(sharedQuota);

    if (loadOnMount && !hasLoadedOnce) {
      void refreshSharedOfferQuota();
    }

    return () => {
      quotaListeners.delete(listener);
    };
  }, [loadOnMount]);

  const refreshQuota = useCallback(async () => {
    setIsRefreshing(true);
    try {
      return await refreshSharedOfferQuota();
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const updateQuota = useCallback((next: OfferParserQuota) => {
    setSharedOfferQuota(next);
  }, []);

  const openQuotaModal = useCallback((context: AiQuotaModalContext = "overview") => {
    setModalContext(context);
    setIsModalOpen(true);
  }, []);

  const closeQuotaModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  return {
    quota,
    isExhausted: isOfferQuotaExhausted(quota),
    isRefreshing,
    refreshQuota,
    updateQuota,
    isModalOpen,
    modalContext,
    openQuotaModal,
    closeQuotaModal,
  };
}
