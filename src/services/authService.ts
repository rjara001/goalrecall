import { User as FirebaseAuthUser, AuthProvider } from "firebase/auth";
import {
  auth,
  googleProvider,
  githubProvider,
  linkedinProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  isFirebaseConfigured,
} from "../firebase";
import { SupportedLanguage } from "../i18n/types";
import { shouldUseRedirectFallback } from "../utils/authErrors";

export type SocialProviderKey = "google" | "github" | "linkedin";
export type ResolvedAuthProvider = "google" | "password" | "github" | "linkedin";

export function resolveAuthProvider(
  fbUser: Pick<FirebaseAuthUser, "providerData"> | null | undefined
): ResolvedAuthProvider {
  const providerIds = (fbUser?.providerData || []).map((p) => p.providerId);
  if (providerIds.includes("google.com")) return "google";
  if (providerIds.includes("github.com")) return "github";
  if (providerIds.includes("oidc.linkedin.com")) return "linkedin";
  if (providerIds.includes("password")) return "password";
  return "google";
}

export function isEmailVerificationRequired(
  fbUser: Pick<FirebaseAuthUser, "providerData" | "emailVerified"> | null | undefined
): boolean {
  if (!fbUser) return false;
  const providerIds = (fbUser.providerData || []).map((p) => p.providerId);
  const hasOAuthProvider = providerIds.some((id) => id !== "password");
  if (hasOAuthProvider) return false;
  return !fbUser.emailVerified;
}

export function isAuthenticatedUserEligible(
  fbUser: Pick<FirebaseAuthUser, "providerData" | "emailVerified"> | null | undefined
): boolean {
  return Boolean(fbUser) && !isEmailVerificationRequired(fbUser);
}

export function getProviderLabel(provider: ResolvedAuthProvider | SocialProviderKey): string {
  switch (provider) {
    case "github":
      return "GitHub";
    case "linkedin":
      return "LinkedIn";
    case "password":
      return "Email";
    case "google":
    default:
      return "Google";
  }
}

function getSocialProviderInstance(providerKey: SocialProviderKey): AuthProvider | null {
  switch (providerKey) {
    case "google":
      return googleProvider;
    case "github":
      return githubProvider;
    case "linkedin":
      return linkedinProvider;
  }
}

function assertAuthReady() {
  if (!isFirebaseConfigured() || !auth) {
    throw new Error("El servicio de autenticación no está configurado.");
  }
  return auth;
}

function buildContinueUrl(): string | undefined {
  if (typeof window === "undefined" || !window.location?.origin) {
    return undefined;
  }
  return `${window.location.origin}/`;
}

function resolveSendAuthEmailEndpoint(): string {
  const customEndpoint =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_AUTH_EMAIL_ENDPOINT;
  if (typeof customEndpoint === "string" && customEndpoint.trim()) {
    return customEndpoint.trim();
  }

  const isLoopback =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const useEmulator =
    typeof import.meta !== "undefined" &&
    import.meta.env &&
    (import.meta.env.VITE_EMULATOR === "true" ||
      import.meta.env.VITE_FIREBASE_USE_EMULATOR === "true") &&
    isLoopback;

  if (useEmulator) {
    const host = window.location.hostname;
    const port = import.meta.env.VITE_FIREBASE_EMULATOR_FUNCTIONS_PORT || "5101";
    return `http://${host}:${port}/goalrecall-bb4d0/us-central1/sendAuthEmail`;
  }

  return "/api/auth/send-email";
}

interface SendAuthEmailError extends Error {
  code?: string;
}

async function requestSendAuthEmail(params: {
  type: "verifyEmail" | "resetPassword";
  email?: string;
  locale?: SupportedLanguage;
  idToken?: string;
}): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.idToken) {
    headers.Authorization = `Bearer ${params.idToken}`;
  }

  const response = await fetch(resolveSendAuthEmailEndpoint(), {
    method: "POST",
    headers,
    body: JSON.stringify({
      type: params.type,
      email: params.email,
      locale: params.locale || "es",
      continueUrl: buildContinueUrl(),
    }),
  });

  if (response.ok) {
    return;
  }

  let payload: { error?: string; retryAfterSeconds?: number } = {};
  try {
    payload = (await response.json()) as { error?: string; retryAfterSeconds?: number };
  } catch {
    // Ignore non-JSON error body
  }

  if (response.status === 429 || payload.error === "RATE_LIMITED") {
    const waitMsg =
      typeof payload.retryAfterSeconds === "number"
        ? `Demasiados intentos. Espera ${payload.retryAfterSeconds} segundos antes de volver a intentarlo.`
        : "Demasiados intentos. Espera unos minutos antes de volver a intentarlo.";
    const err = new Error(waitMsg) as SendAuthEmailError;
    err.code = "auth/too-many-requests";
    throw err;
  }

  const err = new Error(
    payload.error || `No se pudo enviar el correo de autenticación (HTTP ${response.status}).`
  ) as SendAuthEmailError;
  err.code = response.status === 400 && payload.error === "INVALID_EMAIL" ? "auth/invalid-email" : undefined;
  throw err;
}

export async function signInWithSocialProvider(
  providerKey: SocialProviderKey
): Promise<{ user: FirebaseAuthUser | null; redirected: boolean }> {
  const firebaseAuth = assertAuthReady();
  const provider = getSocialProviderInstance(providerKey);
  if (!provider) {
    throw new Error(`El proveedor ${getProviderLabel(providerKey)} no está disponible.`);
  }

  try {
    const result = await signInWithPopup(firebaseAuth, provider);
    return { user: result.user, redirected: false };
  } catch (err: unknown) {
    const errObj = err as { code?: string; message?: string };
    if (shouldUseRedirectFallback(errObj?.code || errObj?.message)) {
      await signInWithRedirect(firebaseAuth, provider);
      return { user: null, redirected: true };
    }
    throw err;
  }
}

export async function signUpWithEmail(params: {
  name: string;
  email: string;
  password: string;
  locale?: SupportedLanguage;
}): Promise<{ email: string }> {
  const firebaseAuth = assertAuthReady();
  const trimmedName = params.name.trim();
  const trimmedEmail = params.email.trim();

  const cred = await createUserWithEmailAndPassword(
    firebaseAuth,
    trimmedEmail,
    params.password
  );

  if (trimmedName) {
    await updateProfile(cred.user, { displayName: trimmedName });
  }

  try {
    const idToken = await cred.user.getIdToken(true);
    await requestSendAuthEmail({
      type: "verifyEmail",
      locale: params.locale,
      idToken,
    });
  } catch (err) {
    console.error("[authService] sendAuthEmail (signUpWithEmail) failed:", err);
    await signOut(firebaseAuth).catch(() => undefined);
    throw err;
  }

  await signOut(firebaseAuth).catch(() => undefined);

  return { email: trimmedEmail };
}

export type EmailSignInResult =
  | { status: "verified"; user: FirebaseAuthUser }
  | { status: "unverified"; user: FirebaseAuthUser };

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<EmailSignInResult> {
  const firebaseAuth = assertAuthReady();
  const cred = await signInWithEmailAndPassword(
    firebaseAuth,
    params.email.trim(),
    params.password
  );

  if (!cred.user.emailVerified) {
    return { status: "unverified", user: cred.user };
  }

  return { status: "verified", user: cred.user };
}

export async function resendVerificationEmail(
  user: FirebaseAuthUser,
  locale?: SupportedLanguage
): Promise<void> {
  try {
    const idToken = await user.getIdToken();
    await requestSendAuthEmail({
      type: "verifyEmail",
      locale,
      idToken,
    });
  } catch (err) {
    console.error("[authService] sendAuthEmail (resendVerificationEmail) failed:", err);
    throw err;
  }
  if (auth) {
    await signOut(auth).catch(() => undefined);
  }
}

export async function resetPassword(
  email: string,
  locale?: SupportedLanguage
): Promise<void> {
  assertAuthReady();
  try {
    await requestSendAuthEmail({
      type: "resetPassword",
      email: email.trim(),
      locale,
    });
  } catch (err) {
    console.error("[authService] sendAuthEmail (resetPassword) failed:", err);
    throw err;
  }
}
