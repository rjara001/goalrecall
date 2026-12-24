import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { BillingActions, BillingState, UserProfile } from "../types";
import {
  type BillingCycle,
  deriveBillingState,
  openBillingPortalSession,
  startCheckoutSession,
  syncBillingSubscription,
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

function hasBillingFieldsChanged(
  prev: UserProfile | null | undefined,
  next: UserProfile
): boolean {
  if (!prev) return true;
  return (
    prev.plan !== next.plan ||
    prev.planOverride !== next.planOverride ||
    prev.stripeCustomerId !== next.stripeCustomerId ||
    prev.stripeSubscriptionId !== next.stripeSubscriptionId ||
    prev.stripePriceId !== next.stripePriceId ||
    prev.subscriptionStatus !== next.subscriptionStatus ||
    Boolean(prev.cancelAtPeriodEnd) !== Boolean(next.cancelAtPeriodEnd) ||
    (prev.currentPeriodEnd ?? null) !== (next.currentPeriodEnd ?? null) ||
    (prev.paymentFailedAt ?? null) !== (next.paymentFailedAt ?? null)
  );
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

  const effectiveUserRef = useRef<UserProfile | null | undefined>(effectiveUser);
  effectiveUserRef.current = effectiveUser;

  const onUserProfileRefreshedRef = useRef(onUserProfileRefreshed);
  onUserProfileRefreshedRef.current = onUserProfileRefreshed;

  const lastFocusRefreshRef = useRef<number>(0);
  const pendingStripeSyncRef = useRef<boolean>(false);
  const pendingSessionIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (user) {
      setBillingOverrideUser(null);
    }
  }, [user]);

  const applyRefreshedProfile = useCallback((refreshed: UserProfile) => {
    setBillingOverrideUser(refreshed);
    onUserProfileRefreshedRef.current?.(refreshed);
  }, []);

  const refreshBillingState = useCallback(
    async (options?: { syncWithStripe?: boolean; sessionId?: string }) => {
      const uid = auth?.currentUser?.uid || effectiveUserRef.current?.id;
      if (!uid || !db) return;
      try {
        if (options?.syncWithStripe) {
          await syncBillingSubscription(options.sessionId).catch((syncErr) => {
            console.warn("[useBilling] syncBillingSubscription failed:", syncErr);
          });
        }
        const snap = await getDoc(doc(db, "users", uid));
        if (snap.exists()) {
          const refreshed = docToUserProfile(
            snap.data() as Record<string, unknown>,
            uid
          );
          applyRefreshedProfile(refreshed);
        }
        await refreshSharedOfferQuota();
      } catch (err) {
        console.warn("[useBilling] refreshBillingState failed:", err);
      }
    },
    [applyRefreshedProfile]
  );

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

  const openBillingPortal = useCallback(async (targetPriceId?: string) => {
    setBillingError(null);
    setIsLoadingBilling(true);
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : undefined;
      await openBillingPortalSession(
        targetPriceId
          ? {
              targetPriceId,
              ...(origin ? { returnUrl: `${origin}/?session=success` } : {}),
            }
          : origin
            ? { returnUrl: `${origin}/?portal=return` }
            : undefined
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al abrir el portal.";
      setBillingError(msg);
      throw err;
    } finally {
      setIsLoadingBilling(false);
    }
  }, []);

  // Real-time subscription to users/{uid} so webhook updates reflect immediately
  const activeUid = user?.id || auth?.currentUser?.uid;
  useEffect(() => {
    if (!activeUid || !db) return;
    const unsubscribe = onSnapshot(
      doc(db, "users", activeUid),
      (snap) => {
        if (!snap.exists()) return;
        const refreshed = docToUserProfile(
          snap.data() as Record<string, unknown>,
          activeUid
        );
        if (hasBillingFieldsChanged(effectiveUserRef.current, refreshed)) {
          applyRefreshedProfile(refreshed);
          void refreshSharedOfferQuota();
        }
      },
      (err) => {
        console.warn("[useBilling] onSnapshot failed:", err);
      }
    );
    return () => unsubscribe();
  }, [activeUid, applyRefreshedProfile]);

  // Refresh billing state on tab visibility / window focus (e.g. returning from portal)
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined" || !activeUid) {
      return;
    }
    const triggerRefresh = () => {
      const now = Date.now();
      if (now - lastFocusRefreshRef.current < 3000) return;
      lastFocusRefreshRef.current = now;
      void refreshBillingState();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        triggerRefresh();
      }
    };
    window.addEventListener("focus", triggerRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("focus", triggerRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [activeUid, refreshBillingState]);

  // Handle ?session=success or ?portal=return redirect from Stripe
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const sessionParam = url.searchParams.get("session");
    const sessionIdParam = url.searchParams.get("session_id") || undefined;
    const portalParam = url.searchParams.get("portal");
    if (sessionParam !== "success" && portalParam !== "return") return;

    if (sessionParam === "success") {
      url.searchParams.delete("session");
      url.searchParams.delete("session_id");
      setCheckoutSuccessBanner(true);
    }
    if (portalParam === "return") {
      url.searchParams.delete("portal");
    }
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);

    pendingStripeSyncRef.current = true;
    pendingSessionIdRef.current = sessionIdParam;
    void refreshBillingState({ syncWithStripe: true, sessionId: sessionIdParam });

    const timers = [1500, 3500].map((delay) =>
      window.setTimeout(() => {
        void refreshBillingState();
      }, delay)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [refreshBillingState]);

  // Run pending Stripe reconciliation once Firebase Auth UID becomes available after redirect
  useEffect(() => {
    if (!activeUid || !pendingStripeSyncRef.current) return;
    pendingStripeSyncRef.current = false;
    const sessionId = pendingSessionIdRef.current;
    pendingSessionIdRef.current = undefined;
    void refreshBillingState({ syncWithStripe: true, sessionId });
  }, [activeUid, refreshBillingState]);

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
