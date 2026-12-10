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
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  isFirebaseConfigured,
} from "../firebase";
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
    await sendEmailVerification(cred.user);
  } catch (err) {
    console.error("[authService] sendEmailVerification (signUpWithEmail) failed:", err);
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

export async function resendVerificationEmail(user: FirebaseAuthUser): Promise<void> {
  try {
    await sendEmailVerification(user);
  } catch (err) {
    console.error("[authService] sendEmailVerification (resendVerificationEmail) failed:", err);
    throw err;
  }
  if (auth) {
    await signOut(auth).catch(() => undefined);
  }
}

export async function resetPassword(email: string): Promise<void> {
  const firebaseAuth = assertAuthReady();
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
  } catch (err) {
    console.error("[authService] sendPasswordResetEmail (resetPassword) failed:", err);
    throw err;
  }
}
