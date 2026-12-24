import React, { useState, useRef, useEffect } from "react";
import { resolveAvatarUrl } from "../utils/storage/keys";
import {
  Plus,
  FileUp,
  BookOpen,
  Inbox,
  Eye,
  ShieldCheck,
  Lock,
  LogOut,
  Settings as SettingsIcon,
  LogIn,
  Camera,
  Layers,
  Home,
  Briefcase,
  ChevronDown,
  Download,
  Share2,
  Crown,
} from "lucide-react";
import { UserProfile } from "../types";
import { useI18n, LanguageSelector } from "../i18n";
import { deriveBillingState } from "../services/billingService";
import { getPlanDefinition } from "../utils/plans";
import { ActiveView, QuartersTab } from "../hooks/useAppRouting";
import { BrandLogo } from "./BrandLogo";

interface NavbarProps {
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  activeQuartersTab: QuartersTab;
  setActiveQuartersTab: (tab: QuartersTab) => void;
  onOpenQuickLog: () => void;
  onOpenCvUpload: () => void;
  onOpenCvExport?: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenShareModal?: () => void;
  onOpenAvatarModal?: () => void;
  onOpenPlans?: () => void;
  onLogout: () => void;
  user: UserProfile | null;
  unreadInboxCount: number;
  publicLogsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  setActiveView,
  activeQuartersTab,
  setActiveQuartersTab,
  onOpenQuickLog,
  onOpenCvUpload,
  onOpenCvExport,
  onOpenAuth,
  onOpenSettings,
  onOpenShareModal,
  onOpenAvatarModal,
  onOpenPlans,
  onLogout,
  user,
  publicLogsCount,
}) => {
  const { t } = useI18n();
  const billingState = deriveBillingState(user);
  const activePlanDef = getPlanDefinition(billingState.effectivePlan);
  const isPaidPlan = activePlanDef.planId !== "free";
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    if (isProfileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isProfileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 isolate bg-panel border-b border-border px-4 lg:px-8 py-2.5 shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Zone 1: Wordmark Brand */}
        <button
          onClick={() => {
            if (user) {
              setActiveView("quarters");
              setActiveQuartersTab("timeline");
              if (typeof window !== "undefined" && window.location.pathname !== "/quarters") {
                window.history.pushState(null, "", "/quarters");
              }
            } else {
              setActiveView("landing");
              if (typeof window !== "undefined" && window.location.pathname !== "/") {
                window.history.pushState(null, "", "/");
              }
            }
          }}
          className="flex items-center gap-2.5 shrink-0 text-left group"
        >
          <BrandLogo className="w-8 h-8 rounded-[6px] border border-border group-hover:border-border-strong transition-colors" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-heading font-semibold tracking-[-0.02em] text-[16px] text-text-primary group-hover:text-accent transition-colors">
                Goal Recall
              </span>
            </div>
            <p className="font-mono text-[12px] text-text-secondary hidden sm:block leading-none mt-0.5">
              {t.common.tagline}
            </p>
          </div>
        </button>

        {/* Zone 2: Navigation & Mode Switcher */}
        <nav className="flex items-center gap-2 overflow-x-auto py-1">
          {!user ? (
            <div className="flex items-center gap-1.5 text-[13px]">
              <button
                onClick={() => setActiveView("features")}
                className={`px-3 py-1.5 rounded-[6px] transition-colors font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeView === "features"
                    ? "text-accent bg-accent-subtle border border-border"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t.nav.features}</span>
              </button>

              <button
                onClick={() => {
                  const scrollToPricing = () => {
                    document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" });
                  };
                  if (activeView !== "landing") {
                    setActiveView("landing");
                    if (typeof window !== "undefined") {
                      window.setTimeout(scrollToPricing, 60);
                    }
                  } else {
                    scrollToPricing();
                  }
                }}
                className="px-3 py-1.5 rounded-[6px] transition-colors font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 text-text-secondary hover:text-text-primary hover:bg-accent-subtle"
              >
                <Crown className="w-3.5 h-3.5 text-accent" />
                <span>{t.nav.pricing}</span>
              </button>

              <button
                onClick={() => setActiveView("docs")}
                className={`px-3 py-1.5 rounded-[6px] transition-colors font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeView === "docs"
                    ? "text-accent bg-accent-subtle border border-border"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle"
                }`}
                title="Documentación y Guía del Usuario (/docs)"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t.nav.docs}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[13px] shrink-0">
              <button
                onClick={() => {
                  setActiveView("quarters");
                  setActiveQuartersTab("timeline");
                  if (typeof window !== "undefined" && window.location.pathname !== "/quarters") {
                    window.history.pushState(null, "", "/quarters");
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 ${
                  activeView === "quarters"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t.nav.logbook}</span>
              </button>

              <button
                onClick={() => {
                  setActiveView("offers");
                  if (typeof window !== "undefined" && window.location.pathname !== "/offers") {
                    window.history.pushState(null, "", "/offers");
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 ${
                  activeView === "offers" || activeView === "qa_bank"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>{t.nav.offers}</span>
              </button>

              <button
                onClick={() => {
                  setActiveView("public");
                  if (typeof window !== "undefined" && window.location.pathname !== "/public") {
                    window.history.pushState(null, "", "/public");
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 ${
                  activeView === "public"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.nav.publicShowcase}</span>
                <span className="sm:hidden">{t.nav.publicView}</span>
              </button>

              <button
                onClick={() => setActiveView("docs")}
                className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold rounded-[6px] transition-colors whitespace-nowrap shrink-0 ${
                  activeView === "docs"
                    ? "bg-accent-subtle text-accent"
                    : "text-text-secondary hover:text-text-primary hover:bg-accent-subtle/60"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t.nav.docs}</span>
              </button>
            </div>
          )}
        </nav>

        {/* Zone 3: Actions & Profile */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          {!user ? (
            <div className="flex items-center gap-2">
              <LanguageSelector />
              <button
                onClick={onOpenAuth}
                className="px-3 py-1.5 text-[13px] font-semibold text-text-primary hover:bg-accent-subtle border border-border-strong rounded-[6px] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-text-secondary" />
                <span>{t.nav.signIn}</span>
              </button>
              <button
                onClick={onOpenAuth}
                className="px-3.5 py-1.5 text-[13px] font-semibold text-accent-text bg-accent hover:bg-accent-hover rounded-[6px] shadow-sm transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>{t.nav.startFree}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onOpenPlans) {
                    onOpenPlans();
                  } else {
                    setActiveView("landing");
                    if (typeof window !== "undefined") {
                      window.history.pushState(null, "", "/#pricing");
                    }
                  }
                }}
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border font-mono text-[11.5px] tracking-[0.02em] transition-colors cursor-pointer ${
                  isPaidPlan
                    ? "bg-accent-subtle border-border-strong text-accent font-semibold hover:bg-accent/15"
                    : "bg-elevated border-border text-text-secondary font-medium hover:border-border-strong hover:text-text-primary"
                }`}
                title={
                  isPaidPlan && billingState.cancelAtPeriodEnd
                    ? `${activePlanDef.displayName} · Cancels at period end`
                    : activePlanDef.displayName
                }
              >
                {isPaidPlan && <Crown className="w-3 h-3" />}
                <span>{activePlanDef.displayName}</span>
                {isPaidPlan && billingState.cancelAtPeriodEnd && (
                  <span className="text-[10px] font-normal text-text-secondary">
                    · Cancels
                  </span>
                )}
              </button>

              {/* Primary Action Button: + Nuevo Logro */}
              <button
                onClick={onOpenQuickLog}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm transition-colors whitespace-nowrap shrink-0"
                title={`${t.nav.newLog} (⌘K / Ctrl+K)`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{t.nav.newLog}</span>
                <kbd className="hidden md:inline-block font-mono text-[12px] bg-elevated/20 text-accent-text px-1.5 py-0.5 rounded-[4px] font-medium">
                  ⌘K
                </kbd>
              </button>

              {/* User Profile Button with Clean Dropdown Menu */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className={`flex items-center gap-2 p-1 pl-1.5 pr-2.5 bg-elevated border rounded-[9px] text-[13px] text-text-primary transition-colors ${
                    isProfileMenuOpen
                      ? "border-border-strong bg-accent-subtle"
                      : "border-border hover:border-border-strong"
                  }`}
                  aria-expanded={isProfileMenuOpen}
                  aria-label="User profile and settings"
                >
                  <img
                    src={resolveAvatarUrl(user.avatar)}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-[6px] object-cover border border-border"
                  />
                  <span className="font-semibold text-text-primary max-w-[90px] truncate text-[13px] hidden sm:inline-block">
                    {user.name.split(" ")[0]}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-text-secondary transition-transform ${
                      isProfileMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isProfileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-elevated border border-border rounded-[12px] shadow-lg py-2 z-50">
                    {/* User Header */}
                    <div className="px-4 py-2.5 border-b border-border">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={resolveAvatarUrl(user.avatar)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-[9px] object-cover border border-border"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold text-text-primary truncate">
                            {user.name}
                          </p>
                          <p className="font-mono text-[12px] text-text-secondary truncate">
                            {user.email || user.title || t.nav.guest}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[12px] text-text-secondary font-mono">
                        <span className="flex items-center gap-1">
                          <Lock className="w-3 h-3 text-accent" />
                          {t.nav.privateVaultActive}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-[4px] border inline-flex items-center gap-1 ${
                            isPaidPlan
                              ? "bg-accent-subtle border-border-strong text-accent font-semibold"
                              : "bg-panel border-border text-text-secondary"
                          }`}
                        >
                          {isPaidPlan && <Crown className="w-3 h-3" />}
                          {activePlanDef.displayName}
                        </span>
                      </div>
                    </div>

                    {/* Actions Group */}
                    <div className="py-1 text-[13px]">
                      {onOpenShareModal && (
                        <button
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            onOpenShareModal();
                          }}
                          className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                        >
                          <Share2 className="w-4 h-4 text-accent" />
                          <div>
                            <span className="font-medium block">Compartir Vitrina Pública</span>
                            <span className="font-mono text-[12px] text-text-secondary block">
                              goalrecall/u/{user.username || "usuario"}
                            </span>
                          </div>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          onOpenCvUpload();
                        }}
                        className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                      >
                        <FileUp className="w-4 h-4 text-text-secondary" />
                        <div>
                          <span className="font-medium block">{t.nav.importCv}</span>
                          <span className="text-[12px] text-text-secondary block">
                            {t.nav.importCvDesc}
                          </span>
                        </div>
                      </button>

                      {onOpenCvExport && (
                        <button
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            onOpenCvExport();
                          }}
                          className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                        >
                          <Download className="w-4 h-4 text-text-secondary" />
                          <div>
                            <span className="font-medium block">Exportar CV</span>
                            <span className="text-[12px] text-text-secondary block">
                              PDF, Word (.docx) y Markdown
                            </span>
                          </div>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          onOpenSettings();
                        }}
                        className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                      >
                        <SettingsIcon className="w-4 h-4 text-text-secondary" />
                        <div>
                          <span className="font-medium block">{t.nav.settings}</span>
                          <span className="text-[12px] text-text-secondary block">
                            {t.nav.settingsDesc}
                          </span>
                        </div>
                      </button>

                      {onOpenAvatarModal && (
                        <button
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            onOpenAvatarModal();
                          }}
                          className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                        >
                          <Camera className="w-4 h-4 text-text-secondary" />
                          <span className="font-medium">{t.nav.changeAvatar}</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setActiveView("docs");
                        }}
                        className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                      >
                        <BookOpen className="w-4 h-4 text-accent" />
                        <span className="font-medium">{t.nav.userGuide}</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setActiveView("features");
                          if (typeof window !== "undefined" && window.location.pathname !== "/features") {
                            window.history.pushState(null, "", "/features");
                          }
                        }}
                        className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                      >
                        <Layers className="w-4 h-4 text-text-secondary" />
                        <span className="font-medium">{t.nav.featuresGuide}</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setActiveView("landing");
                          if (typeof window !== "undefined" && window.location.pathname !== "/") {
                            window.history.pushState(null, "", "/");
                          }
                        }}
                        className="w-full text-left px-4 py-2 text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 transition-colors"
                      >
                        <Home className="w-4 h-4 text-text-secondary" />
                        <div>
                          <span className="font-medium block">{t.nav.viewPublicLanding}</span>
                          <span className="text-[12px] text-text-secondary block">
                            Explorar landing comercial
                          </span>
                        </div>
                      </button>

                      <div className="border-t border-border mt-1 pt-2 px-4 pb-1 flex items-center justify-between">
                        <span className="font-mono text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium">
                          {t.common.language}
                        </span>
                        <LanguageSelector />
                      </div>
                    </div>

                    <div className="border-t border-border mt-1 pt-1">
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full text-left px-4 py-2 text-text-secondary hover:text-text-primary hover:bg-accent-subtle flex items-center gap-2.5 text-[13px] font-medium transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t.nav.signOut}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
