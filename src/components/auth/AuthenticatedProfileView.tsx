import React from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Edit3,
  Loader2,
  LogOut,
} from "lucide-react";
import { UserProfile } from "../../types";
import { resolveAvatarUrl } from "../../utils/storage/keys";
import { AuthLocaleText, UsernameCheckStatus, sanitizeUsernameHandle } from "./authLocales";

interface AuthenticatedProfileViewProps {
  currentUser: UserProfile;
  at: AuthLocaleText;
  tAuthNameLabel: string;
  tCommonCancel: string;
  tCommonSave: string;
  onOpenAvatarModal?: () => void;
  onLogoutAndClose: () => void;
  isEditingProfile: boolean;
  setIsEditingProfile: (v: boolean) => void;
  editName: string;
  setEditName: (v: string) => void;
  editUsername: string;
  setEditUsername: (v: string) => void;
  editUsernameStatus: UsernameCheckStatus;
  editTitle: string;
  setEditTitle: (v: string) => void;
  editLocation: string;
  setEditLocation: (v: string) => void;
  editBio: string;
  setEditBio: (v: string) => void;
  isSavingProfile: boolean;
  profileSaveError: string | null;
  onSaveProfile: (e: React.FormEvent) => void;
}

export const AuthenticatedProfileView: React.FC<AuthenticatedProfileViewProps> = ({
  currentUser,
  at,
  tAuthNameLabel,
  tCommonCancel,
  tCommonSave,
  onOpenAvatarModal,
  onLogoutAndClose,
  isEditingProfile,
  setIsEditingProfile,
  editName,
  setEditName,
  editUsername,
  setEditUsername,
  editUsernameStatus,
  editTitle,
  setEditTitle,
  editLocation,
  setEditLocation,
  editBio,
  setEditBio,
  isSavingProfile,
  profileSaveError,
  onSaveProfile,
}) => {
  return (
    <div className="space-y-5">
      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-3">
        <div className="flex items-start gap-3.5">
          <div className="relative group shrink-0">
            <img
              src={resolveAvatarUrl(currentUser.avatar)}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-[9px] object-cover border border-border-strong bg-elevated"
            />
            {onOpenAvatarModal && (
              <button
                type="button"
                onClick={onOpenAvatarModal}
                title={at.changePhoto}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-accent hover:bg-accent-hover text-accent-text flex items-center justify-center shadow-sm transition-colors"
              >
                <Camera className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary truncate">
                {currentUser.name}
              </h4>
              <span className="text-[12px] font-mono px-[9px] py-[3px] rounded-full bg-accent-subtle text-accent border border-border-strong font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>
                  {currentUser.authProvider === "google"
                    ? "Cuenta de Google"
                    : currentUser.authProvider === "github"
                      ? "Cuenta de GitHub"
                      : currentUser.authProvider === "linkedin"
                        ? "Cuenta de LinkedIn"
                        : currentUser.authProvider === "password"
                          ? "Cuenta de Email"
                          : "Cuenta verificada"}
                </span>
              </span>
            </div>

            <p className="text-[13px] text-accent font-medium truncate mt-0.5">
              {currentUser.title}
            </p>

            <p className="text-[12px] text-text-secondary font-mono mt-1 truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        {currentUser.bio && (
          <p className="text-[14px] text-text-secondary bg-elevated p-3 rounded-[6px] border border-border leading-[1.5]">
            {currentUser.bio}
          </p>
        )}

        <div className="flex items-center justify-between pt-2.5 border-t border-border text-[13px]">
          <button
            type="button"
            disabled={isSavingProfile}
            onClick={() => setIsEditingProfile(!isEditingProfile)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary font-semibold text-[13px] rounded-[6px] transition-colors disabled:opacity-50"
          >
            <Edit3 className="w-3.5 h-3.5 text-accent" />
            <span>{isEditingProfile ? at.closeEdit : at.editProfile}</span>
          </button>

          <button
            type="button"
            disabled={isSavingProfile}
            onClick={onLogoutAndClose}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-accent-subtle text-text-primary border border-border-strong font-semibold text-[13px] rounded-[6px] transition-colors disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5 text-accent" />
            <span>{at.logout}</span>
          </button>
        </div>
      </div>

      {isEditingProfile && (
        <form
          onSubmit={onSaveProfile}
          className="p-4 bg-panel border border-border rounded-[9px] space-y-3 animate-in fade-in text-[14px]"
        >
          <div className="flex items-center justify-between">
            <h5 className="font-mono font-medium text-[12px] uppercase tracking-[0.08em] text-text-secondary">
              {at.editDetails}
            </h5>
            {onOpenAvatarModal && (
              <button
                type="button"
                onClick={onOpenAvatarModal}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[12px] font-semibold transition-colors"
              >
                <Camera className="w-3 h-3 text-accent" />
                <span>{at.changePhoto}</span>
              </button>
            )}
          </div>

          {profileSaveError && (
            <div
              role="alert"
              className="p-3 rounded-[9px] bg-elevated border border-border-strong text-text-primary flex items-start gap-2 text-[13px]"
            >
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{profileSaveError}</span>
            </div>
          )}

          <div>
            <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
              {tAuthNameLabel}
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          <div>
            <label className="font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1 flex items-center justify-between">
              <span>Usuario / Handle Público</span>
              <span className="text-[12px] font-mono text-accent normal-case tracking-normal">
                /u/{editUsername || "usuario"}
              </span>
            </label>
            <div className="flex items-center">
              <span className="px-3 py-2 bg-canvas border border-r-0 border-border rounded-l-[6px] text-text-secondary font-mono text-[13px] select-none">
                /u/
              </span>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(sanitizeUsernameHandle(e.target.value))}
                placeholder="rjara001"
                className={`w-full bg-elevated border rounded-r-[6px] px-3 py-2 font-mono text-[13px] text-text-primary focus:outline-none transition-colors ${
                  editUsernameStatus.available === false
                    ? "border-accent"
                    : editUsernameStatus.available === true
                    ? "border-border-strong"
                    : "border-border focus:border-border-strong"
                }`}
              />
            </div>
            {editUsernameStatus.available === false && (
              <div className="mt-1.5 space-y-1">
                <p className="text-[12px] text-accent font-medium">
                  {editUsernameStatus.reason}
                </p>
                {editUsernameStatus.suggestions && (
                  <div className="flex gap-1.5 flex-wrap items-center">
                    <span className="text-[12px] text-text-secondary font-mono">Sugerencias:</span>
                    {editUsernameStatus.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setEditUsername(s)}
                        className="text-[12px] font-mono text-accent bg-accent-subtle px-2 py-0.5 rounded-full border border-border-strong hover:bg-elevated transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
              {at.jobTitle}
            </label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          <div>
            <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
              {at.location}
            </label>
            <input
              type="text"
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          <div>
            <label className="block font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-text-secondary mb-1">
              {at.bio}
            </label>
            <textarea
              rows={3}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full bg-elevated border border-border rounded-[6px] px-3 py-2 text-[14px] leading-[1.5] text-text-primary focus:outline-none focus:border-border-strong resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSavingProfile}
              onClick={() => setIsEditingProfile(false)}
              className="px-3.5 py-1.5 text-[13px] font-semibold bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] transition-colors disabled:opacity-50"
            >
              {tCommonCancel}
            </button>
            <button
              type="submit"
              disabled={isSavingProfile || editUsernameStatus.available === false}
              className="px-4 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-text font-semibold text-[13px] rounded-[6px] shadow-sm flex items-center gap-1.5 transition-colors"
            >
              {isSavingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSavingProfile ? "Guardando..." : tCommonSave}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
