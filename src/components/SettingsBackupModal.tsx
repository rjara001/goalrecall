import React, { useEffect, useState } from "react";
import { Briefcase, Database, Globe, Share2, X } from "lucide-react";
import {
  buildBackupExportJson,
  parseBackupJson,
  ParsedBackupBundle,
} from "../utils/storage/backupStorage";
import { checkUsernameAvailabilityFirestore } from "../utils/firestore/repository";
import { formatFirestoreUiError } from "../utils/firestore/errors";
import {
  CareerGoal,
  EmploymentSocialLinks,
  JobOffer,
  LogEntry,
  Product,
  TechnicalCertification,
  UserProfile,
  VisitorMessage,
  WorkExperience,
} from "../types";
import { useI18n } from "../i18n";
import { SETTINGS_TEXTS } from "./settings/settingsLocales";
import { SettingsSocialTab } from "./settings/SettingsSocialTab";
import { SettingsBackupTab } from "./settings/SettingsBackupTab";
import { SettingsLanguageTab } from "./settings/SettingsLanguageTab";

interface SettingsBackupState {
  user: UserProfile | null;
  logs: LogEntry[];
  experiences: WorkExperience[];
  inbox: VisitorMessage[];
  jobOffers: JobOffer[];
  products: Product[];
  certifications: TechnicalCertification[];
  careerGoals: CareerGoal[];
}

interface SettingsBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalLogs: number;
  currentUser?: UserProfile | null;
  backupState: SettingsBackupState;
  onImportBackupData?: (bundle: ParsedBackupBundle) => Promise<number>;
  onUpdateProfile?: (updated: UserProfile) => Promise<void> | void;
  onOpenAvatarModal?: () => void;
}

export const SettingsBackupModal: React.FC<SettingsBackupModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  backupState,
  onImportBackupData,
  onUpdateProfile,
  onOpenAvatarModal,
}) => {
  const { t, language, currentLanguageInfo } = useI18n();
  const st = SETTINGS_TEXTS[language] || SETTINGS_TEXTS.en;

  const [activeTab, setActiveTab] = useState<"social" | "backup" | "language">("social");
  const [importStatus, setImportStatus] = useState<{ success: boolean; msg: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSavingSocial, setIsSavingSocial] = useState(false);
  const [socialSaveError, setSocialSaveError] = useState<string | null>(null);
  const [isOtherNetworksOpen, setIsOtherNetworksOpen] = useState(false);

  const [links, setLinks] = useState<EmploymentSocialLinks>({
    linkedin: "",
    github: "",
    portfolio: "",
    behance: "",
    leetcode: "",
    wellfound: "",
    stackoverflow: "",
    techBlog: "",
    twitter: "",
  });

  const [availabilityStatus, setAvailabilityStatus] = useState<string>(
    "🟢 Disponible de inmediato (Full Remote)"
  );
  const [username, setUsername] = useState<string>("");
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
    suggestions?: string[];
  }>({ checking: false });

  useEffect(() => {
    if (isOpen) {
      if (currentUser) {
        setLinks({
          linkedin: currentUser.socialLinks?.linkedin || currentUser.linkedin || "",
          github: currentUser.socialLinks?.github || currentUser.github || "",
          portfolio: currentUser.socialLinks?.portfolio || "",
          behance: currentUser.socialLinks?.behance || "",
          leetcode: currentUser.socialLinks?.leetcode || "",
          wellfound: currentUser.socialLinks?.wellfound || "",
          stackoverflow: currentUser.socialLinks?.stackoverflow || "",
          techBlog: currentUser.socialLinks?.techBlog || "",
          twitter: currentUser.socialLinks?.twitter || "",
        });
        if (currentUser.availabilityStatus) {
          setAvailabilityStatus(currentUser.availabilityStatus);
        }
        setUsername(currentUser.username || "");
        setUsernameStatus({ checking: false, available: true });
      }
      setSaveSuccess(false);
      setSocialSaveError(null);
      setImportStatus(null);
    }
  }, [isOpen, currentUser]);

  useEffect(() => {
    if (!isOpen || !username) {
      setUsernameStatus({ checking: false });
      return;
    }

    const clean = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");

    if (currentUser?.username && currentUser.username.toLowerCase() === clean) {
      setUsernameStatus({ checking: false, available: true });
      return;
    }

    if (clean.length < 3) {
      setUsernameStatus({
        checking: false,
        available: false,
        reason: "Mínimo 3 caracteres alfanuméricos.",
      });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ checking: true });
    const timer = setTimeout(async () => {
      try {
        const result = await checkUsernameAvailabilityFirestore(clean, currentUser?.id);
        if (!cancelled) {
          setUsernameStatus({
            checking: false,
            available: result.available,
            reason: result.reason,
            suggestions: result.suggestions,
          });
        }
      } catch {
        if (!cancelled) {
          setUsernameStatus({ checking: false, available: true });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, isOpen, currentUser]);

  if (!isOpen) return null;

  const handleExport = () => {
    const jsonStr = buildBackupExportJson(backupState);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `goal-recall-backup-${new Date().toISOString().substring(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const parsed = parseBackupJson(content);
      if (!parsed.success || !parsed.data) {
        setImportStatus({ success: false, msg: parsed.error || "Import failed." });
        return;
      }

      if (!onImportBackupData) {
        setImportStatus({
          success: false,
          msg: "Debes iniciar sesión con Google para importar respaldos.",
        });
        return;
      }

      setIsImporting(true);
      setImportStatus(null);
      try {
        const writtenCount = await onImportBackupData(parsed.data);
        setImportStatus({
          success: true,
          msg: `${parsed.count} logros analizados y ${writtenCount} registros guardados.`,
        });
      } catch (err) {
        setImportStatus({
          success: false,
          msg: formatFirestoreUiError(err, "No se pudo importar el respaldo."),
        });
      } finally {
        setIsImporting(false);
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSocialLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSocial) return;
    if (!currentUser) {
      setSocialSaveError("Debes iniciar sesión con Google para guardar cambios de perfil.");
      return;
    }
    if (usernameStatus.available === false) {
      setSocialSaveError(usernameStatus.reason || "El handle /u/ elegido no está disponible.");
      return;
    }

    const cleanLinks: EmploymentSocialLinks = {
      linkedin: links.linkedin?.trim() || "",
      github: links.github?.trim() || "",
      portfolio: links.portfolio?.trim() || "",
      behance: links.behance?.trim() || "",
      leetcode: links.leetcode?.trim() || "",
      wellfound: links.wellfound?.trim() || "",
      stackoverflow: links.stackoverflow?.trim() || "",
      techBlog: links.techBlog?.trim() || "",
      twitter: links.twitter?.trim() || "",
    };

    const cleanUsername = username.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "");

    const updatedUser: UserProfile = {
      ...currentUser,
      username: cleanUsername || currentUser.username,
      github: cleanLinks.github,
      linkedin: cleanLinks.linkedin,
      socialLinks: cleanLinks,
      availabilityStatus,
    };

    setIsSavingSocial(true);
    setSocialSaveError(null);
    setSaveSuccess(false);

    try {
      if (onUpdateProfile) {
        await onUpdateProfile(updatedUser);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err) {
      setSocialSaveError(
        formatFirestoreUiError(err, "No se pudieron guardar los ajustes.")
      );
    } finally {
      setIsSavingSocial(false);
    }
  };

  const testLink = (url?: string) => {
    if (!url) return;
    const targetUrl =
      url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex items-center justify-center p-4 bg-[#2B1810]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl bg-canvas border border-border rounded-[12px] shadow-lg overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-3 border-b border-border bg-panel shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-heading text-[18px] leading-[1.2] font-semibold text-text-primary flex items-center gap-2">
                  {st.headerTitle}
                </h3>
                <p className="text-[13px] text-text-secondary">{st.headerSubtitle}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={isSavingSocial || isImporting}
              onClick={onClose}
              className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-4">
            <button
              type="button"
              onClick={() => setActiveTab("social")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors border ${
                activeTab === "social"
                  ? "bg-accent-subtle text-accent border-border-strong shadow-sm"
                  : "text-text-secondary border-transparent hover:text-text-primary hover:bg-accent-subtle"
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{st.tabSocial}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("backup")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors border ${
                activeTab === "backup"
                  ? "bg-accent-subtle text-accent border-border-strong shadow-sm"
                  : "text-text-secondary border-transparent hover:text-text-primary hover:bg-accent-subtle"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{st.tabBackup}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("language")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[13px] font-semibold transition-colors border ${
                activeTab === "language"
                  ? "bg-accent-subtle text-accent border-border-strong shadow-sm"
                  : "text-text-secondary border-transparent hover:text-text-primary hover:bg-accent-subtle"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {t.common.language} ({currentLanguageInfo.flag}{" "}
                {currentLanguageInfo.code.toUpperCase()})
              </span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4 text-[14px] overflow-y-auto flex-1">
          {activeTab === "social" ? (
            <SettingsSocialTab
              st={st}
              currentUser={currentUser}
              links={links}
              setLinks={setLinks}
              availabilityStatus={availabilityStatus}
              setAvailabilityStatus={setAvailabilityStatus}
              username={username}
              setUsername={setUsername}
              usernameStatus={usernameStatus}
              saveSuccess={saveSuccess}
              isSaving={isSavingSocial}
              saveError={socialSaveError}
              isOtherNetworksOpen={isOtherNetworksOpen}
              setIsOtherNetworksOpen={setIsOtherNetworksOpen}
              onSubmit={handleSaveSocialLinks}
              onOpenAvatarModal={onOpenAvatarModal}
              onTestLink={testLink}
            />
          ) : activeTab === "backup" ? (
            <SettingsBackupTab
              st={st}
              importStatus={importStatus}
              isImporting={isImporting}
              onExport={handleExport}
              onFileUpload={handleFileUpload}
            />
          ) : (
            <SettingsLanguageTab st={st} />
          )}
        </div>

        <div className="px-6 py-3 border-t border-border bg-panel flex items-center justify-between">
          <p className="text-[12px] font-mono text-text-secondary">{st.footerNotice}</p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-[13px] font-semibold bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary rounded-[6px] transition-colors"
          >
            {st.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
