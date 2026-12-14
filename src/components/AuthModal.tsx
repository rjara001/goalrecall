import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { User as FirebaseAuthUser } from "firebase/auth";
import { UserProfile } from "../types";
import { useI18n } from "../i18n";
import { formatFirestoreUiError } from "../utils/firestore/errors";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import { AUTH_TEXTS, sanitizeUsernameHandle } from "./auth/authLocales";
import { AuthenticatedProfileView } from "./auth/AuthenticatedProfileView";
import { UnauthenticatedAuthView } from "./auth/UnauthenticatedAuthView";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onLogin: (fbUser: FirebaseAuthUser) => Promise<void>;
  onLogout: () => Promise<void> | void;
  onUpdateProfile: (user: UserProfile) => Promise<void>;
  onOpenAvatarModal?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogin,
  onLogout,
  onUpdateProfile,
  onOpenAvatarModal,
}) => {
  const { t, language } = useI18n();
  const at = AUTH_TEXTS[language] || AUTH_TEXTS.en;

  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [editName, setEditName] = useState(currentUser?.name || "");
  const [editUsername, setEditUsername] = useState(currentUser?.username || "");
  const [editTitle, setEditTitle] = useState(currentUser?.title || "");
  const [editBio, setEditBio] = useState(currentUser?.bio || "");
  const [editLocation, setEditLocation] = useState(currentUser?.location || "");

  useEffect(() => {
    if (currentUser) {
      setEditName(currentUser.name);
      setEditUsername(currentUser.username || "");
      setEditTitle(currentUser.title);
      setEditBio(currentUser.bio);
      setEditLocation(currentUser.location);
    }
  }, [currentUser]);

  useEffect(() => {
    if (isOpen) {
      setProfileSaveError(null);
      // Al reabrir, descartar ediciones no guardadas y recargar valores actuales del perfil.
      if (currentUser) {
        setEditName(currentUser.name);
        setEditUsername(currentUser.username || "");
        setEditTitle(currentUser.title);
        setEditBio(currentUser.bio);
        setEditLocation(currentUser.location);
      }
    }
  }, [isOpen]);

  const editUsernameStatus = useUsernameAvailability({
    enabled: isEditingProfile,
    username: editUsername,
    currentUsername: currentUser?.username,
    userKey: currentUser?.id || "",
  });

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || isSavingProfile) return;
    if (editUsernameStatus.available === false) {
      setProfileSaveError(editUsernameStatus.reason || "El handle /u/ no está disponible.");
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveError(null);

    try {
      const cleanUsername = sanitizeUsernameHandle(editUsername.trim());
      await onUpdateProfile({
        ...currentUser,
        name: editName.trim() || currentUser.name,
        username: cleanUsername || currentUser.username,
        title: editTitle.trim(),
        bio: editBio.trim(),
        location: editLocation.trim(),
      });
      setIsEditingProfile(false);
    } catch (err) {
      setProfileSaveError(
        formatFirestoreUiError(err, "No se pudo actualizar tu perfil.")
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-lg bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-panel">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-8 h-8 rounded-[9px] border border-border-strong" />
            <div>
              <h3 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary">
                {currentUser ? at.activeSession : t.auth.loginTitle}
              </h3>
              <p className="text-[12px] text-text-secondary">
                {currentUser
                  ? `${at.connectedAs} ${currentUser.name}`
                  : "Acceso privado y sincronización automática con tu cuenta"}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isAuthBusy || isSavingProfile}
            onClick={onClose}
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {currentUser ? (
            <AuthenticatedProfileView
              currentUser={currentUser}
              at={at}
              tAuthNameLabel={t.auth.nameLabel}
              tCommonCancel={t.common.cancel}
              tCommonSave={t.common.save}
              onOpenAvatarModal={onOpenAvatarModal}
              onLogoutAndClose={() => {
                void Promise.resolve(onLogout()).finally(() => onClose());
              }}
              isEditingProfile={isEditingProfile}
              setIsEditingProfile={setIsEditingProfile}
              editName={editName}
              setEditName={setEditName}
              editUsername={editUsername}
              setEditUsername={setEditUsername}
              editUsernameStatus={editUsernameStatus}
              editTitle={editTitle}
              setEditTitle={setEditTitle}
              editLocation={editLocation}
              setEditLocation={setEditLocation}
              editBio={editBio}
              setEditBio={setEditBio}
              isSavingProfile={isSavingProfile}
              profileSaveError={profileSaveError}
              onSaveProfile={handleSaveProfile}
            />
          ) : (
            <UnauthenticatedAuthView
              at={at}
              tAuth={t.auth}
              onLogin={onLogin}
              onClose={onClose}
              onBusyChange={setIsAuthBusy}
            />
          )}
        </div>
      </div>
    </div>
  );
};
