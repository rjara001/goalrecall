import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { User as FirebaseAuthUser } from "firebase/auth";
import { isFirebaseConfigured, auth, signOut } from "../../firebase";
import {
  resendVerificationEmail,
  resetPassword,
  signInWithEmail,
  signInWithSocialProvider,
  signUpWithEmail,
  SocialProviderKey,
} from "../../services/authService";
import { describeAuthError, isUserCancellation } from "../../utils/authErrors";
import { formatFirestoreUiError } from "../../utils/firestore/errors";
import { useI18n } from "../../i18n";

type AuthMode = "signin" | "signup" | "reset";

export interface AuthFormPanelProps {
  onLogin: (fbUser: FirebaseAuthUser) => Promise<void>;
  onClose?: () => void;
  onBusyChange?: (busy: boolean) => void;
  continueGoogleLabel?: string;
  signingInLabel?: string;
  firebaseNotConfiguredLabel?: string;
}

export const AuthFormPanel: React.FC<AuthFormPanelProps> = ({
  onLogin,
  onClose,
  onBusyChange,
  continueGoogleLabel = "Continuar con Google",
  signingInLabel = "Conectando...",
  firebaseNotConfiguredLabel = "El inicio de sesión no está configurado correctamente en este momento.",
}) => {
  const { language } = useI18n();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [activeSocial, setActiveSocial] = useState<SocialProviderKey | null>(null);
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [unverifiedUser, setUnverifiedUser] = useState<FirebaseAuthUser | null>(null);

  const isBusy = Boolean(activeSocial) || isSubmittingEmail || isResendingVerification;

  const updateBusy = (nextBusy: boolean) => {
    onBusyChange?.(nextBusy);
  };

  const clearFeedback = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setUnverifiedUser(null);
  };

  const switchMode = (nextMode: AuthMode) => {
    if (isBusy) return;
    if (unverifiedUser && auth) {
      void signOut(auth).catch(() => undefined);
    }
    clearFeedback();
    setPassword("");
    setConfirmPassword("");
    setMode(nextMode);
  };

  const handleAuthError = (err: unknown, contextLabel = "auth") => {
    console.error(`[AuthFormPanel] ${contextLabel} error:`, err);
    const errObj = err as { code?: string; message?: string };
    const rawCode = errObj?.code?.trim();
    const rawMessage = errObj?.message?.trim();
    if (isUserCancellation(rawCode || rawMessage)) {
      setErrorMessage(
        "Se cerró la ventana de autenticación antes de completar el inicio de sesión."
      );
      return;
    }
    const errorInfo = describeAuthError(err);
    if (rawCode) {
      const detail =
        rawMessage && rawMessage !== errorInfo.fallbackMessage ? ` — ${rawMessage}` : "";
      setErrorMessage(`${errorInfo.fallbackMessage} [${rawCode}${detail}]`);
      return;
    }
    setErrorMessage(formatFirestoreUiError(err, errorInfo.fallbackMessage));
  };

  const handleSocialLogin = async (providerKey: SocialProviderKey) => {
    clearFeedback();
    if (!isFirebaseConfigured()) {
      setErrorMessage(firebaseNotConfiguredLabel);
      return;
    }

    setActiveSocial(providerKey);
    updateBusy(true);
    try {
      const { user, redirected } = await signInWithSocialProvider(providerKey);
      if (redirected) return;
      if (user) {
        await onLogin(user);
        onClose?.();
      }
    } catch (err) {
      console.error(`[AuthFormPanel] ${providerKey} sign-in error:`, err);
      handleAuthError(err);
    } finally {
      setActiveSocial(null);
      updateBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    clearFeedback();

    if (!isFirebaseConfigured()) {
      setErrorMessage(firebaseNotConfiguredLabel);
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Ingresa tu correo electrónico.");
      return;
    }

    if (mode === "reset") {
      setIsSubmittingEmail(true);
      updateBusy(true);
      try {
        await resetPassword(trimmedEmail, language);
        setSuccessMessage(
          `Enviamos un enlace de recuperación a ${trimmedEmail}. Revisa tu bandeja de entrada o carpeta de spam.`
        );
      } catch (err) {
        handleAuthError(err, "resetPassword");
      } finally {
        setIsSubmittingEmail(false);
        updateBusy(false);
      }
      return;
    }

    if (!password) {
      setErrorMessage("Ingresa tu contraseña.");
      return;
    }

    if (mode === "signup") {
      if (!name.trim()) {
        setErrorMessage("Ingresa tu nombre completo.");
        return;
      }
      if (password.length < 6) {
        setErrorMessage("La contraseña debe tener al menos 6 caracteres.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage("Las contraseñas no coinciden.");
        return;
      }

      setIsSubmittingEmail(true);
      updateBusy(true);
      try {
        const { email: registeredEmail } = await signUpWithEmail({
          name,
          email: trimmedEmail,
          password,
          locale: language,
        });
        setPassword("");
        setConfirmPassword("");
        setMode("signin");
        setSuccessMessage(
          `Cuenta creada para ${registeredEmail}. Te enviamos un correo de verificación; confírmalo antes de iniciar sesión.`
        );
      } catch (err) {
        handleAuthError(err, "signUpWithEmail");
      } finally {
        setIsSubmittingEmail(false);
        updateBusy(false);
      }
      return;
    }

    // mode === "signin"
    setIsSubmittingEmail(true);
    updateBusy(true);
    try {
      const res = await signInWithEmail({ email: trimmedEmail, password });
      if (res.status === "unverified") {
        setUnverifiedUser(res.user);
        setErrorMessage(
          "Tu correo electrónico aún no está verificado. Revisa tu bandeja de entrada o reenvía el enlace."
        );
        return;
      }
      await onLogin(res.user);
      onClose?.();
    } catch (err) {
      handleAuthError(err, "signInWithEmail");
    } finally {
      setIsSubmittingEmail(false);
      updateBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser || isResendingVerification) return;
    setIsResendingVerification(true);
    updateBusy(true);
    try {
      await resendVerificationEmail(unverifiedUser, language);
      setUnverifiedUser(null);
      setErrorMessage(null);
      setSuccessMessage(
        "Correo de verificación reenviado. Revisa tu bandeja de entrada y luego inicia sesión."
      );
    } catch (err) {
      handleAuthError(err, "resendVerificationEmail");
    } finally {
      setIsResendingVerification(false);
      updateBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-[9px] bg-panel border border-border space-y-1.5 shadow-sm">
        <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-secondary">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
          <span>Acceso Seguro a GoalRecall</span>
        </div>
        <p className="text-[13px] text-text-secondary leading-[1.45]">
          Sincroniza tu bitácora, CV, experiencias y vitrina profesional de forma privada en tu cuenta.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary flex items-start gap-2.5 text-[13px]"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-[9px] bg-panel border border-border-strong text-text-primary space-y-2 text-[13px]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          {unverifiedUser && (
            <div className="pl-6">
              <button
                type="button"
                disabled={isResendingVerification}
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent hover:underline disabled:opacity-60 cursor-pointer"
              >
                {isResendingVerification ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MailCheck className="w-3.5 h-3.5" />
                )}
                <span>Reenviar correo de verificación</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Social Providers */}
      <div className="space-y-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleSocialLogin("google")}
          className="w-full py-2.5 px-4 bg-elevated hover:bg-accent-subtle disabled:opacity-60 text-text-primary font-semibold text-[13px] rounded-[6px] flex items-center justify-center gap-2.5 transition-colors shadow-sm border border-border-strong cursor-pointer disabled:cursor-not-allowed"
        >
          {activeSocial === "google" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-text-secondary" />
              <span>{signingInLabel}</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{continueGoogleLabel}</span>
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleSocialLogin("github")}
            className="w-full py-2.5 px-3 bg-elevated hover:bg-accent-subtle disabled:opacity-60 text-text-primary font-semibold text-[13px] rounded-[6px] flex items-center justify-center gap-2 transition-colors shadow-sm border border-border-strong cursor-pointer disabled:cursor-not-allowed"
          >
            {activeSocial === "github" ? (
              <Loader2 className="w-4 h-4 animate-spin text-text-secondary" />
            ) : (
              <svg
                className="w-4 h-4 shrink-0 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
            )}
            <span>GitHub</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleSocialLogin("linkedin")}
            className="w-full py-2.5 px-3 bg-elevated hover:bg-accent-subtle disabled:opacity-60 text-text-primary font-semibold text-[13px] rounded-[6px] flex items-center justify-center gap-2 transition-colors shadow-sm border border-border-strong cursor-pointer disabled:cursor-not-allowed"
          >
            {activeSocial === "linkedin" ? (
              <Loader2 className="w-4 h-4 animate-spin text-text-secondary" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#0A66C2"
                  d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
                />
              </svg>
            )}
            <span>LinkedIn</span>
          </button>
        </div>
      </div>

      {/* Divider */}
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="shrink mx-3 text-[11px] font-mono uppercase tracking-[0.06em] text-text-secondary">
          o con tu correo
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      {/* Email / Password Form */}
      <form onSubmit={handleEmailSubmit} className="space-y-3" noValidate>
        {mode === "signup" && (
          <div className="space-y-1">
            <label
              htmlFor="auth-name"
              className="block text-[12px] font-medium text-text-secondary"
            >
              Nombre completo
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              disabled={isBusy}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Ana García"
              className="w-full px-3 py-2 text-[13px] bg-panel border border-border rounded-[6px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent disabled:opacity-60"
            />
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="auth-email"
            className="block text-[12px] font-medium text-text-secondary"
          >
            Correo electrónico
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            disabled={isBusy}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            className="w-full px-3 py-2 text-[13px] bg-panel border border-border rounded-[6px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent disabled:opacity-60"
          />
        </div>

        {mode !== "reset" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="auth-password"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Contraseña
              </label>
              {mode === "signin" && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => switchMode("reset")}
                  className="text-[11px] font-medium text-accent hover:underline cursor-pointer disabled:opacity-60"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                disabled={isBusy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3 pr-9 py-2 text-[13px] bg-panel border border-border rounded-[6px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent disabled:opacity-60"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
                aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}

        {mode === "signup" && (
          <div className="space-y-1">
            <label
              htmlFor="auth-confirm-password"
              className="block text-[12px] font-medium text-text-secondary"
            >
              Confirmar contraseña
            </label>
            <input
              id="auth-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              disabled={isBusy}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-[13px] bg-panel border border-border rounded-[6px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent disabled:opacity-60"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={isBusy}
          className="w-full py-2.5 px-4 bg-accent hover:opacity-95 disabled:opacity-60 text-white font-semibold text-[13px] rounded-[6px] flex items-center justify-center gap-2 transition-opacity shadow-sm cursor-pointer disabled:cursor-not-allowed"
        >
          {isSubmittingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>
            {mode === "signin"
              ? "Iniciar sesión"
              : mode === "signup"
              ? "Crear cuenta"
              : "Enviar enlace de recuperación"}
          </span>
        </button>
      </form>

      {/* Mode Switch Footer */}
      <div className="pt-1 text-center text-[12px] text-text-secondary">
        {mode === "signin" && (
          <>
            <span>¿No tienes cuenta? </span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => switchMode("signup")}
              className="font-semibold text-accent hover:underline cursor-pointer disabled:opacity-60"
            >
              Crear cuenta
            </button>
          </>
        )}
        {mode === "signup" && (
          <>
            <span>¿Ya tienes cuenta? </span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => switchMode("signin")}
              className="font-semibold text-accent hover:underline cursor-pointer disabled:opacity-60"
            >
              Iniciar sesión
            </button>
          </>
        )}
        {mode === "reset" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => switchMode("signin")}
            className="font-semibold text-accent hover:underline cursor-pointer disabled:opacity-60"
          >
            Volver a iniciar sesión
          </button>
        )}
      </div>
    </div>
  );
};
