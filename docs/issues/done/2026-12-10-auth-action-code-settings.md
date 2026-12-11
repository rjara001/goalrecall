    # Plan: Añadir `actionCodeSettings` en `authService.ts`

    ## Contexto y Objetivo
    Actualmente, `sendEmailVerification` (en `signUpWithEmail` y `resendVerificationEmail`) y `sendPasswordResetEmail` en `src/services/authService.ts` se invocan sin `actionCodeSettings`. Como resultado, Firebase Auth no recibe `continueUrl` y deja al usuario en la página genérica `https://goalrecall-bb4d0.firebaseapp.com/__/auth/action` tras verificar su correo o restablecer su contraseña, sin botón de retorno directo al origen de la aplicación (`https://goalrecall.com`).

    El objetivo es construir un `ActionCodeSettings` reutilizable usando `window.location.origin` (con fallback seguro si `window` no está definido) y pasarlo a `sendEmailVerification` y `sendPasswordResetEmail`.

    ## Impacto Técnico
    - **Archivo afectado**: `src/services/authService.ts`
    - **Colecciones / Reglas Firestore**: Sin cambios.
    - **Dominios autorizados**: `goalrecall.com`, `www.goalrecall.com`, `goalrecall-bb4d0.web.app`, `goalrecall-bb4d0.firebaseapp.com` y `localhost` ya están autorizados en Identity Platform.

    ## Plan de Pasos
    1. Definir un helper `buildActionCodeSettings(): ActionCodeSettings | undefined` en `src/services/authService.ts` que devuelva `{ url: `${window.location.origin}/`, handleCodeInApp: false }` cuando `typeof window !== "undefined"` y `window.location?.origin` esté disponible.
    2. Pasar `buildActionCodeSettings()` como segundo argumento a `sendEmailVerification(cred.user, ...)` en `signUpWithEmail` y `sendEmailVerification(user, ...)` en `resendVerificationEmail`.
    3. Pasar `buildActionCodeSettings()` como tercer argumento a `sendPasswordResetEmail(firebaseAuth, email.trim(), ...)` en `resetPassword`.
    4. Verificar compilación con `npx tsc --noEmit` y `npm run build`.

    ## Criterios de Aceptación
    - `signUpWithEmail`, `resendVerificationEmail` y `resetPassword` pasan `actionCodeSettings` con `url` basado en `window.location.origin`.
    - `npx tsc --noEmit` pasa sin errores.
    - `npm run build` compila limpio.
