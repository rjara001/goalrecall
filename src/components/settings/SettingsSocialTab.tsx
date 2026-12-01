import React from "react";
import {
  AlertCircle,
  BookOpen,
  Camera,
  Check,
  Code2,
  ExternalLink,
  Eye,
  Github,
  Globe,
  Layers,
  Linkedin,
  Loader2,
  Minus,
  Palette,
  Plus,
  Rocket,
  Sparkles,
  Twitter,
} from "lucide-react";
import { EmploymentSocialLinks, UserProfile } from "../../types";
import { SettingsLocaleText } from "./settingsLocales";

interface UsernameStatusState {
  checking: boolean;
  available?: boolean;
  reason?: string;
  suggestions?: string[];
}

interface SettingsSocialTabProps {
  st: SettingsLocaleText;
  currentUser?: UserProfile | null;
  links: EmploymentSocialLinks;
  setLinks: React.Dispatch<React.SetStateAction<EmploymentSocialLinks>>;
  availabilityStatus: string;
  setAvailabilityStatus: (val: string) => void;
  username: string;
  setUsername: (val: string) => void;
  usernameStatus: UsernameStatusState;
  saveSuccess: boolean;
  isSaving?: boolean;
  saveError?: string | null;
  isOtherNetworksOpen: boolean;
  setIsOtherNetworksOpen: (val: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenAvatarModal?: () => void;
  onTestLink: (url?: string) => void;
}

export const SettingsSocialTab: React.FC<SettingsSocialTabProps> = ({
  st,
  currentUser,
  links,
  setLinks,
  availabilityStatus,
  setAvailabilityStatus,
  username,
  setUsername,
  usernameStatus,
  saveSuccess,
  isSaving = false,
  saveError = null,
  isOtherNetworksOpen,
  setIsOtherNetworksOpen,
  onSubmit,
  onOpenAvatarModal,
  onTestLink,
}) => {
  const secondaryCount = [
    links.portfolio,
    links.behance,
    links.leetcode,
    links.wellfound,
    links.stackoverflow,
    links.techBlog,
    links.twitter,
  ].filter((v) => !!v?.trim()).length;

  const secondaryFields: Array<{
    key: keyof EmploymentSocialLinks;
    label: string;
    placeholder: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "portfolio",
      label: st.personalPortfolio,
      placeholder: "https://yourportfolio.dev",
      icon: <Globe className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "behance",
      label: st.designPortfolio,
      placeholder: "https://behance.net/profile",
      icon: <Palette className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "leetcode",
      label: st.codingPlatform,
      placeholder: "https://leetcode.com/u/username",
      icon: <Code2 className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "wellfound",
      label: st.startupPlatform,
      placeholder: "https://wellfound.com/u/username",
      icon: <Rocket className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "stackoverflow",
      label: st.techReputation,
      placeholder: "https://stackoverflow.com/users/id/name",
      icon: <Layers className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "techBlog",
      label: st.techBlog,
      placeholder: "https://dev.to/username",
      icon: <BookOpen className="w-3.5 h-3.5 text-accent" />,
    },
    {
      key: "twitter",
      label: st.techCommunity,
      placeholder: "https://x.com/username",
      icon: <Twitter className="w-3.5 h-3.5 text-accent" />,
    },
  ];

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {saveError && (
        <div
          role="alert"
          className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary flex items-start gap-2 animate-in fade-in"
        >
          <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span className="font-medium text-[13px]">{saveError}</span>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3 rounded-[9px] bg-accent-subtle border border-border-strong text-text-primary flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-accent shrink-0" />
          <span className="font-medium text-[13px]">{st.savedSuccess}</span>
        </div>
      )}

      <div className="flex items-start gap-2.5 p-3.5 rounded-[9px] bg-panel border border-border text-text-secondary text-[13px] shadow-sm">
        <Eye className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-heading font-semibold text-text-primary text-[15px] leading-[1.3]">
            <span>{st.showcaseNoticeTitle}</span>
          </div>
          <p className="text-[13px] text-text-secondary leading-[1.5]">{st.showcaseNoticeDesc}</p>
        </div>
      </div>

      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Enlace Personalizado de tu Vitrina Pública</span>
          </label>
          <span className="text-[12px] font-mono text-accent bg-accent-subtle px-[9px] py-[3px] rounded-full border border-border-strong">
            goalrecall/u/{username || "usuario"}
          </span>
        </div>
        <p className="text-[13px] text-text-secondary leading-[1.5]">
          Define tu identificador único (handle) para compartir un enlace directo con reclutadores
          (ej. <code className="font-mono text-text-primary">rjara001</code>).
        </p>
        <div className="flex items-center mt-1.5">
          <span className="px-3 py-2 bg-canvas border border-r-0 border-border rounded-l-[6px] text-text-secondary font-mono text-[13px] select-none">
            /u/
          </span>
          <input
            type="text"
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))
            }
            placeholder="rjara001"
            className={`w-full px-3 py-2 bg-elevated border rounded-r-[6px] text-[13px] text-text-primary font-mono focus:outline-none transition-colors ${
              usernameStatus.available === false
                ? "border-accent"
                : usernameStatus.available === true
                ? "border-border-strong"
                : "border-border focus:border-border-strong"
            }`}
          />
        </div>

        {usernameStatus.checking ? (
          <p className="text-[12px] text-text-secondary font-mono animate-pulse">
            Verificando disponibilidad de la URL...
          </p>
        ) : usernameStatus.available === false ? (
          <div className="space-y-1.5">
            <p className="text-[12px] text-accent flex items-center gap-1 font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{usernameStatus.reason || "Esta URL no está disponible."}</span>
            </p>
            {usernameStatus.suggestions && usernameStatus.suggestions.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[12px] text-text-secondary font-mono">Sugerencias libres:</span>
                {usernameStatus.suggestions.map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    onClick={() => setUsername(sug)}
                    className="px-2 py-0.5 rounded-full bg-accent-subtle border border-border-strong text-accent hover:bg-elevated text-[12px] font-mono transition-colors"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : usernameStatus.available === true && username.length >= 3 ? (
          <p className="text-[12px] text-text-secondary flex items-center gap-1 font-mono">
            <Check className="w-3.5 h-3.5 text-accent" />
            <span>URL disponible: goalrecall/u/{username}</span>
          </p>
        ) : null}
      </div>

      {currentUser && (
        <div className="p-3.5 rounded-[9px] bg-panel border border-border shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-11 h-11 rounded-[9px] object-cover border border-border-strong bg-elevated"
            />
            <div>
              <h5 className="font-heading font-semibold text-text-primary text-[15px] leading-[1.3] flex items-center gap-1.5">
                <span>{st.profilePhoto}</span>
                <span className="text-[12px] font-mono text-accent bg-accent-subtle px-2 py-0.5 rounded-full border border-border-strong">
                  {currentUser.name.split(" ")[0]}
                </span>
              </h5>
              <p className="text-[13px] text-text-secondary mt-0.5">{st.photoDesc}</p>
            </div>
          </div>

          {onOpenAvatarModal && (
            <button
              type="button"
              onClick={onOpenAvatarModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold transition-colors shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-accent" />
              <span>{st.changePhoto}</span>
            </button>
          )}
        </div>
      )}

      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-2">
        <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary">{st.statusLabel}</label>
        <p className="text-[13px] text-text-secondary">{st.statusDesc}</p>
        <select
          value={availabilityStatus}
          onChange={(e) => setAvailabilityStatus(e.target.value)}
          className="w-full mt-1.5 px-3 py-2 bg-elevated border border-border rounded-[6px] text-text-primary text-[13px] focus:outline-none focus:border-border-strong transition-colors"
        >
          <option value="🟢 Disponible de inmediato (Full Remote)">{st.optFullRemote}</option>
          <option value="🟢 Disponible de inmediato (Híbrido / Presencial)">{st.optHybrid}</option>
          <option value="💼 Abierto a ofertas interesantes (Confidencial)">{st.optOpen}</option>
          <option value="⚡ Freelance / Contratos de Consultoría">{st.optFreelance}</option>
          <option value="🔒 Empleado actualmente (No buscando activamente)">{st.optEmployed}</option>
        </select>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[12px] font-mono font-medium text-text-secondary uppercase tracking-[0.08em] flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>{st.primaryNetworks}</span>
          </h4>
          <span className="text-[12px] font-mono text-accent bg-accent-subtle border border-border-strong px-[9px] py-[3px] rounded-full">
            {st.notEmptyNotice}
          </span>
        </div>

        <div className="p-3.5 bg-panel border border-border hover:border-border-strong rounded-[9px] space-y-1.5 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-semibold text-text-primary text-[14px]">
              <div className="w-6 h-6 rounded-[6px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
                <Linkedin className="w-3.5 h-3.5" />
              </div>
              <span>LinkedIn</span>
              <span className="text-[12px] font-mono font-medium text-accent bg-accent-subtle px-2 py-0.5 rounded-full border border-border-strong">
                {st.highPriority}
              </span>
            </label>

            {links.linkedin && (
              <button
                type="button"
                onClick={() => onTestLink(links.linkedin)}
                className="text-[12px] font-mono text-accent hover:text-accent-hover flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{st.openLink}</span>
              </button>
            )}
          </div>

          <input
            type="url"
            value={links.linkedin}
            onChange={(e) => setLinks({ ...links, linkedin: e.target.value })}
            placeholder="https://linkedin.com/in/username"
            className="w-full px-3 py-2 bg-elevated border border-border rounded-[6px] text-text-primary text-[13px] placeholder:text-text-muted focus:outline-none focus:border-border-strong font-mono"
          />
        </div>

        <div className="p-3.5 bg-panel border border-border hover:border-border-strong rounded-[9px] space-y-1.5 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-semibold text-text-primary text-[14px]">
              <div className="w-6 h-6 rounded-[6px] bg-elevated border border-border flex items-center justify-center text-text-primary">
                <Github className="w-3.5 h-3.5" />
              </div>
              <span>GitHub</span>
              <span className="text-[12px] font-mono font-medium text-text-secondary bg-elevated px-2 py-0.5 rounded-full border border-border">
                {st.codeProjects}
              </span>
            </label>

            {links.github && (
              <button
                type="button"
                onClick={() => onTestLink(links.github)}
                className="text-[12px] font-mono text-accent hover:text-accent-hover flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{st.openLink}</span>
              </button>
            )}
          </div>

          <input
            type="url"
            value={links.github}
            onChange={(e) => setLinks({ ...links, github: e.target.value })}
            placeholder="https://github.com/username"
            className="w-full px-3 py-2 bg-elevated border border-border rounded-[6px] text-text-primary text-[13px] placeholder:text-text-muted focus:outline-none focus:border-border-strong font-mono"
          />
        </div>
      </div>

      <div className="border border-border rounded-[9px] overflow-hidden bg-panel shadow-sm">
        <button
          type="button"
          onClick={() => setIsOtherNetworksOpen(!isOtherNetworksOpen)}
          className="w-full flex items-center justify-between p-3.5 hover:bg-accent-subtle text-left transition-colors group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded-[6px] bg-elevated border border-border flex items-center justify-center text-accent group-hover:border-border-strong transition-colors">
              {isOtherNetworksOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </div>
            <div>
              <span className="text-[14px] font-semibold text-text-primary transition-colors">
                {st.otherNetworks}
              </span>
              <span className="text-[13px] text-text-secondary block">{st.otherNetworksDesc}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {secondaryCount > 0 && (
              <span className="text-[12px] font-mono font-medium px-[9px] py-[3px] rounded-full bg-accent-subtle text-accent border border-border-strong">
                {secondaryCount} {st.configured}
              </span>
            )}
            <span className="text-[13px] font-bold text-accent font-mono">
              {isOtherNetworksOpen ? "−" : "+"}
            </span>
          </div>
        </button>

        {isOtherNetworksOpen && (
          <div className="p-4 pt-3 space-y-3.5 border-t border-border bg-canvas animate-in fade-in slide-in-from-top-1 duration-150">
            {secondaryFields.map(({ key, label, placeholder, icon }) => {
              const value = links[key] || "";
              return (
                <div key={String(key)} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-[12px] font-mono font-medium text-text-secondary">
                      {icon}
                      <span>{label}</span>
                    </label>
                    {value && (
                      <button
                        type="button"
                        onClick={() => onTestLink(value)}
                        className="text-[12px] font-mono text-accent hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> {st.openLink}
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={value}
                    onChange={(e) => setLinks({ ...links, [key]: e.target.value })}
                    placeholder={placeholder}
                    className="w-full px-3 py-1.5 bg-elevated border border-border rounded-[6px] text-text-primary text-[13px] placeholder:text-text-muted focus:outline-none focus:border-border-strong font-mono"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSaving || usernameStatus.checking || usernameStatus.available === false}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-accent-text font-semibold rounded-[6px] transition-colors text-[13px] shadow-sm"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{st.saveBtn}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
