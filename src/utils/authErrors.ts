/**
 * Auth error classification and user-friendly description utility
 * Mirrors the glimmind pattern for Firebase Auth errors.
 */

export interface AuthErrorInfo {
  code: string;
  message: string;
  translationKey: string;
}

export function isUserCancellation(errorCodeOrMessage?: string): boolean {
  if (!errorCodeOrMessage) return false;
  const lower = errorCodeOrMessage.toLowerCase();
  return (
    lower.includes("auth/popup-closed-by-user") ||
    lower.includes("auth/cancelled-popup-request") ||
    lower.includes("cancelled") ||
    lower.includes("canceled") ||
    lower.includes("user closed the popup")
  );
}

export function isCoopIsolationError(errorCodeOrMessage?: string): boolean {
  if (!errorCodeOrMessage) return false;
  const lower = errorCodeOrMessage.toLowerCase();
  return (
    lower.includes("cross-origin-opener-policy") ||
    lower.includes("coop") ||
    lower.includes("auth/popup-blocked") ||
    lower.includes("auth/unauthorized-domain") ||
    lower.includes("blocked by client")
  );
}

export function shouldUseRedirectFallback(errorCodeOrMessage?: string): boolean {
  if (!errorCodeOrMessage) return false;
  const lower = errorCodeOrMessage.toLowerCase();
  return (
    isCoopIsolationError(lower) ||
    lower.includes("auth/popup-blocked") ||
    lower.includes("auth/operation-not-supported-in-this-environment")
  );
}

export function describeAuthError(error: any): { key: string; fallbackMessage: string } {
  const code = (error?.code || "").toLowerCase();
  const message = (error?.message || "").toLowerCase();

  if (isUserCancellation(code) || isUserCancellation(message)) {
    return {
      key: "popup_closed_by_user",
      fallbackMessage:
        "Se cerró la ventana de autenticación antes de completar el inicio de sesión.",
    };
  }

  if (code.includes("auth/account-exists-with-different-credential")) {
    return {
      key: "account_exists_with_different_credential",
      fallbackMessage:
        "Ya existe una cuenta con este correo electrónico. Inicia sesión con el método que usaste originalmente (por ejemplo, Google o correo y contraseña).",
    };
  }

  const isOAuthInvalidCredential =
    code.includes("auth/invalid-credential") &&
    (message.includes("error getting access token") ||
      message.includes("oauth") ||
      message.includes("federated") ||
      message.includes("oidc") ||
      message.includes("linkedin") ||
      message.includes("provider"));

  if (isOAuthInvalidCredential) {
    return {
      key: "oauth_invalid_credential",
      fallbackMessage:
        "No se pudo validar la sesión con el proveedor externo. Inténtalo de nuevo o usa otro método de acceso.",
    };
  }

  if (
    code.includes("auth/wrong-password") ||
    code.includes("auth/invalid-credential") ||
    code.includes("auth/invalid-login-credentials")
  ) {
    return {
      key: "wrong_password",
      fallbackMessage:
        "Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.",
    };
  }

  if (code.includes("auth/user-not-found")) {
    return {
      key: "user_not_found",
      fallbackMessage:
        "No existe ninguna cuenta registrada con este correo electrónico.",
    };
  }

  if (code.includes("auth/email-already-in-use")) {
    return {
      key: "email_already_in_use",
      fallbackMessage:
        "Este correo ya está registrado. Inicia sesión o recupera tu contraseña.",
    };
  }

  if (code.includes("auth/weak-password")) {
    return {
      key: "weak_password",
      fallbackMessage:
        "La contraseña es demasiado débil. Usa al menos 6 caracteres.",
    };
  }

  if (code.includes("auth/invalid-email")) {
    return {
      key: "invalid_email",
      fallbackMessage: "El formato del correo electrónico no es válido.",
    };
  }

  if (code.includes("auth/too-many-requests")) {
    return {
      key: "too_many_requests",
      fallbackMessage:
        "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
    };
  }

  if (code.includes("auth/popup-blocked")) {
    return {
      key: "popup_blocked",
      fallbackMessage:
        "El navegador bloqueó la ventana emergente de acceso. Permite las ventanas emergentes e inténtalo de nuevo.",
    };
  }

  if (code.includes("auth/unauthorized-domain")) {
    return {
      key: "firebase_unauthorized_domain",
      fallbackMessage: "Este dominio no está autorizado para iniciar sesión.",
    };
  }

  if (code.includes("auth/network-request-failed") || message.includes("network")) {
    return {
      key: "auth_network_error",
      fallbackMessage:
        "Error de conexión de red al comunicarse con el servicio de autenticación.",
    };
  }

  if (
    code.includes("auth/invalid-continue-uri") ||
    code.includes("auth/unauthorized-continue-uri") ||
    code.includes("auth/missing-continue-uri")
  ) {
    return {
      key: "invalid_continue_uri",
      fallbackMessage:
        "La URL de redirección para el correo de verificación no es válida o no está autorizada.",
    };
  }

  if (
    code.includes("auth/configuration-not-found") ||
    code.includes("auth/invalid-api-key") ||
    code.includes("auth/operation-not-allowed")
  ) {
    return {
      key: "firebase_not_configured_correctly",
      fallbackMessage:
        "Este método de inicio de sesión no está habilitado o configurado correctamente.",
    };
  }

  return {
    key: "auth_failed",
    fallbackMessage:
      error?.message || "No se pudo completar la autenticación. Inténtalo de nuevo.",
  };
}
