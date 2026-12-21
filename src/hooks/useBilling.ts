import { useCallback, useEffect, useMemo, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { BillingActions, BillingState, UserProfile } from "../types";
import {
  type BillingCycle,
  deriveBillingState,
  openBillingPortalSession,
  startCheckoutSession,
} from "../services/billingService";
import { docToUserProfile } from "../utils/firestore/sanitizer";
import { refreshSharedOfferQuota } from "../features/offers/hooks/useOfferAiQuota";

export interface UseBillingResult extends BillingState, BillingActions {
  checkoutSuccessBanner: boolean;
  dismissCheckoutSuccessBanner: () => void;
  billingError: string | null;
  clearBillingError: () => void;
  isLoadingBilling: boolean;
}

export function useBilling(
  user?: UserProfile | null,
  onUserProfileRefreshed?: (profile: UserProfile) => void
): UseBillingResult {
  const [billingOverrideUser, setBillingOverrideUser] = useState<UserProfile | null>(null);
  const [checkoutSuccessBanner, setCheckoutSuccessBanner] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [isLoadingBilling, setIsLoadingBilling] = useState(false);

  const effectiveUser = billingOverrideUser || user;
  const billingState = useMemo(() => deriveBillingState(effectiveUser), [effectiveUser]);

  useEffect(() => {
    if (user) {
      setBillingOverrideUser(null);
    }
  }, [user]);

  const refreshBillingState = useCallback(async () => {
    const uid = auth?.currentUser?.uid;
    if (!uid || !db) return;
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists()) {
        const refreshed = docToUserProfile(
          snap.data() as Record<string, unknown>,
          uid
        );
        setBillingOverrideUser(refreshed);
        onUserProfileRefreshed?.(refreshed);
      }
      await refreshSharedOfferQuota();
    } catch (err) {
      console.warn("[useBilling] refreshBillingState failed:", err);
    }
  }, [onUserProfileRefreshed]);

  const startCheckout = useCallback(
    async (
      priceId: string,
      tier = "pro",
      billingCycle: BillingCycle = "monthly"
    ) => {
      setBillingError(null);
      setIsLoadingBilling(true);
      try {
        await startCheckoutSession({ priceId, tier, billingCycle });
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : "";
        const msg =
          rawMsg === "STRIPE_PRICE_ID_NOT_CONFIGURED"
            ? "El pago con Stripe aún no está configurado en este entorno."
            : rawMsg || "Error al iniciar pago.";
        setBillingError(msg);
        throw err;
      } finally {
        setIsLoadingBilling(false);
      }
    },
    []
  );

  const openBillingPortal = useCallback(async () => {
    setBillingError(null);
    setIsLoadingBilling(true);
    try {
      await openBillingPortalSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al abrir el portal.";
      setBillingError(msg);
      throw err;
    } finally {
      setIsLoadingBilling(false);
    }
  }, []);

  // Handle ?session=success redirect from Stripe Checkout
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const sessionParam = url.searchParams.get("session");
    if (sessionParam !== "success") return;

    url.searchParams.delete("session");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    setCheckoutSuccessBanner(true);

    const timers = [0, 1500, 3500].map((delay) =>
      window.setTimeout(() => {
        void refreshBillingState();
      }, delay)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [refreshBillingState]);

  return {
    ...billingState,
    startCheckout,
    openBillingPortal,
    refreshBillingState,
    checkoutSuccessBanner,
    dismissCheckoutSuccessBanner: () => setCheckoutSuccessBanner(false),
    billingError,
    clearBillingError: () => setBillingError(null),
    isLoadingBilling,
  };
}
