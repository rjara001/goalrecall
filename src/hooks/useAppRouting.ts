import { useCallback, useEffect, useRef, useState } from "react";
import { LogEntry, Product, TechnicalCertification, UserProfile } from "../types";
import { auth } from "../firebase";
import { isAuthenticatedUserEligible } from "../services/authService";
import { getPublicShowcaseFirestore } from "../utils/firestore/repository";
import { parseSharedDeckFromUrl } from "../utils/publicDeckShare";

export type ActiveView = "landing" | "quarters" | "timeline" | "public" | "features" | "docs" | "offers" | "qa_bank" | "audit";
export type QuartersTab = "timeline" | "synthesis" | "inbox" | "docs" | "offers";

export interface SharedDeckState {
  userProfile: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}

export const resolvePathForView = (view: ActiveView): string => {
  switch (view) {
    case "docs":
      return "/docs";
    case "features":
      return "/features";
    case "offers":
      return "/offers";
    case "qa_bank":
      return "/qa-bank";
    case "audit":
      return "/audit";
    case "public":
      return "/public";
    case "timeline":
      return "/timeline";
    case "quarters":
      return "/quarters";
    default:
      return "/";
  }
};

export const extractPublicUsernameFromLocation = (pathname: string, hash: string): string | null => {
  const p = pathname.toLowerCase();
  const h = hash.toLowerCase();
  if (p.startsWith("/u/")) {
    const raw = pathname.slice(3).split("/")[0]?.trim();
    return raw || null;
  }
  if (h.startsWith("#/u/")) {
    const raw = hash.slice(4).split("/")[0]?.trim();
    return raw || null;
  }
  return null;
};

export const resolveInitialActiveView = (
  pathname: string,
  hash: string,
  hasAuthenticatedUser: boolean
): ActiveView => {
  const p = pathname.toLowerCase();
  const h = hash.toLowerCase();

  if (p.startsWith("/u/") || h.startsWith("#/u/")) return "public";
  if (p === "/docs" || h === "#docs" || p.startsWith("/docs")) return "docs";
  if (p === "/features" || h === "#features") return "features";
  if (p === "/offers" || h === "#offers") return "offers";
  if (p === "/qa-bank" || h === "#qa-bank" || p.startsWith("/qa-bank/")) return "qa_bank";
  if (p === "/audit" || h === "#audit" || p.startsWith("/audit/")) return "audit";
  if (p === "/timeline" || h === "#timeline" || p.startsWith("/timeline/")) return "timeline";
  if (p === "/public" || h === "#public" || h.includes("#deck=")) return "public";
  if (p === "/quarters" || h === "#quarters") return "quarters";

  return hasAuthenticatedUser ? "quarters" : "landing";
};

export const useAppRouting = () => {
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window === "undefined") return "landing";
    return resolveInitialActiveView(
      window.location.pathname,
      window.location.hash,
      isAuthenticatedUserEligible(auth?.currentUser)
    );
  });

  const activeViewRef = useRef<ActiveView>(activeView);
  activeViewRef.current = activeView;

  const [activeQuartersTab, setActiveQuartersTab] = useState<QuartersTab>("timeline");
  const [sharedDeck, setSharedDeck] = useState<SharedDeckState | null>(null);
  const [publicShowcaseSlug, setPublicShowcaseSlug] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return extractPublicUsernameFromLocation(window.location.pathname, window.location.hash);
  });
  const [usernameLookupError, setUsernameLookupError] = useState<string | null>(null);
  const [isLoadingPublicUser, setIsLoadingPublicUser] = useState<boolean>(false);

  const handleNavigateView = useCallback((view: ActiveView) => {
    setActiveView(view);
    if (view !== "public") {
      setPublicShowcaseSlug(null);
    }
    if (typeof window !== "undefined") {
      const targetPath = resolvePathForView(view);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, "", targetPath);
      }
    }
  }, []);

  const loadPublicShowcaseByUsername = useCallback(async (targetUsername: string) => {
    const clean = targetUsername.toLowerCase().trim();
    if (!clean) return;

    setPublicShowcaseSlug(clean);
    setIsLoadingPublicUser(true);
    setUsernameLookupError(null);

    try {
      const data = await getPublicShowcaseFirestore(clean);
      if (data && data.userProfile) {
        setSharedDeck({
          userProfile: data.userProfile,
          logs: data.logs || [],
          products: data.products || [],
          certifications: data.certifications || [],
        });
        setUsernameLookupError(null);
        setPublicShowcaseSlug(clean);
        setActiveView("public");
        return;
      }

      setUsernameLookupError(`No se encontró la vitrina pública para el usuario "@${clean}".`);
      setSharedDeck(null);
      setActiveView("public");
    } catch (err) {
      console.error("Error loading public showcase from Firestore:", err);
      setUsernameLookupError(`No fue posible cargar la vitrina para el usuario "@${clean}".`);
      setSharedDeck(null);
      setActiveView("public");
    } finally {
      setIsLoadingPublicUser(false);
    }
  }, []);

  const clearSharedDeckAndGoHome = useCallback(() => {
    if (sharedDeck) {
      if (typeof window !== "undefined") {
        window.location.hash = "";
      }
      setSharedDeck(null);
    }
    setUsernameLookupError(null);
    handleNavigateView("landing");
  }, [handleNavigateView, sharedDeck]);

  // Check for shared recruiter deck or /u/:username on mount & hash changes
  useEffect(() => {
    const checkRouteOrDeck = () => {
      const p = window.location.pathname;
      const h = window.location.hash;

      const username = extractPublicUsernameFromLocation(p, h);
      if (username) {
        void loadPublicShowcaseByUsername(username);
        return;
      }

      const deckMatch = h.includes("deck=") || window.location.search.includes("deck=");
      if (deckMatch) {
        parseSharedDeckFromUrl().then((deck) => {
          if (deck) {
            setSharedDeck(deck);
            setUsernameLookupError(null);
      setPublicShowcaseSlug(null);
            setActiveView("public");
          }
        });
      }
    };

    checkRouteOrDeck();
    window.addEventListener("hashchange", checkRouteOrDeck);
    return () => window.removeEventListener("hashchange", checkRouteOrDeck);
  }, [loadPublicShowcaseByUsername]);

  // Browser navigation & history handling
  useEffect(() => {
    const handlePopState = () => {
      const p = window.location.pathname.toLowerCase();
      const h = window.location.hash.toLowerCase();

      const username = extractPublicUsernameFromLocation(
        window.location.pathname,
        window.location.hash
      );
      if (username) {
        void loadPublicShowcaseByUsername(username);
        return;
      }

      if (h.includes("deck=") || window.location.search.includes("deck=")) {
        parseSharedDeckFromUrl().then((deck) => {
          if (deck) {
            setSharedDeck(deck);
            setUsernameLookupError(null);
      setPublicShowcaseSlug(null);
            setActiveView("public");
          }
        });
        return;
      }

      setUsernameLookupError(null);
      setPublicShowcaseSlug(null);

      if (p === "/docs" || h === "#docs" || p.startsWith("/docs")) {
        setActiveView("docs");
      } else if (p === "/features" || h === "#features") {
        setActiveView("features");
      } else if (p === "/offers" || h === "#offers") {
        setActiveView("offers");
      } else if (p === "/qa-bank" || h === "#qa-bank" || p.startsWith("/qa-bank/")) {
        setActiveView("qa_bank");
      } else if (p === "/audit" || h === "#audit" || p.startsWith("/audit/")) {
        setActiveView("audit");
      } else if (p === "/timeline" || h === "#timeline" || p.startsWith("/timeline/")) {
        setActiveView("timeline");
      } else if (p === "/public" || h === "#public") {
        setActiveView("public");
      } else if (p === "/quarters" || h === "#quarters") {
        setActiveView("quarters");
      } else {
        setActiveView(isAuthenticatedUserEligible(auth?.currentUser) ? "quarters" : "landing");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [loadPublicShowcaseByUsername]);

  const shouldRedirectLandingToQuarters = useCallback(() => {
    return activeViewRef.current === "landing";
  }, []);

  return {
    activeView,
    setActiveView,
    activeQuartersTab,
    setActiveQuartersTab,
    sharedDeck,
    setSharedDeck,
    publicShowcaseSlug,
    usernameLookupError,
    setUsernameLookupError,
    isLoadingPublicUser,
    handleNavigateView,
    clearSharedDeckAndGoHome,
    shouldRedirectLandingToQuarters,
  };
};
