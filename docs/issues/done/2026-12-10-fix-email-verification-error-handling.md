# Fix: Flujo y manejo explícito de errores en envío de correos de verificación

## Contexto y Objetivo
Al probar el registro con Email/Password en local (`npm run dev`), el usuario se crea en Firebase Auth, pero los correos de verificación (`sendEmailVerification`) no están llegando o cualquier fallo en `accounts:sendOobCode` no se diagnostica claramente en la UI ni en consola.

Además, al inspeccionar el repositorio se observó que:
1. En `.env`, `VITE_EMULATOR="true"` está activo; cuando se conecta al Auth Emulator (`127.0.0.1:9199` / `localhost:9199`), Firebase Emulator **no envía correos reales** a Gmail ni a correos temporales (solo imprime el enlace de verificación en la terminal/UI del emulador). Para envíos reales a `goalrecall-bb4d0` se debe usar `VITE_EMULATOR="false"`.
2. En `src/services/authService.ts`:
   - `signUpWithEmail` ejecuta `await sendEmailVerification(cred.user)` sin `actionCodeSettings` y sin `catch` vacío, pero si `sendEmailVerification` falla después de `createUserWithEmailAndPassword`, no cierra la sesión temporal ni distingue el fallo de envío de correo frente al fallo de creación de cuenta.
   - `resendVerificationEmail` y `resetPassword` tampoco capturan/silencian errores, pero delegan el manejo de error genérico a `AuthFormPanel.tsx`.
3. En `src/components/auth/AuthFormPanel.tsx`:
   - `handleAuthError` no registra el error en `console.error` (a diferencia de `handleSocialLogin`) y pasa por `formatFirestoreUiError`, lo que puede ocultar el código exacto (`err.code`) de Firebase Auth en pantalla.
   - En `mode === "signup"`, `mode === "reset"` y `handleResendVerification`, no hay manejo explícito para mostrar código y mensaje exacto si `sendEmailVerification` (`accounts:sendOobCode`) o `sendPasswordResetEmail` fallan.

El objetivo es endurecer el flujo de `signUpWithEmail`, `resendVerificationEmail`, `resetPassword` y `AuthFormPanel.tsx` para que:
- Nunca se silencien errores de `sendEmailVerification` ni `sendPasswordResetEmail`.
- Si `sendEmailVerification` falla tras crear la cuenta, se cierre la sesión o se permita reintentar limpiamente, y se muestre en pantalla y en consola el código (`code`) y mensaje exacto del error.

## Impacto Técnico
- [src/services/authService.ts](file:///Users/rodrigo.jara/dev-personal/goalrecall/src/services/authService.ts):
  - `signUpWithEmail`: envolver `sendEmailVerification(cred.user)` en un `try/catch` explícito que registre en consola (`console.error`), ejecute `signOut` en caso de fallo y relance un error enriquecido con `code` y `message` de Firebase Auth.
  - `resendVerificationEmail`: registrar errores de `sendEmailVerification(user)` en `console.error` y relanzar sin silenciar; asegurar `signOut` solo tras éxito (o en `finally` si corresponde sin ocultar el error original).
  - `resetPassword`: registrar errores de `sendPasswordResetEmail` en `console.error` y relanzar sin silenciar.
- [src/components/auth/AuthFormPanel.tsx](file:///Users/rodrigo.jara/dev-personal/goalrecall/src/components/auth/AuthFormPanel.tsx):
  - `handleAuthError`: registrar `console.error("[AuthFormPanel] Auth error:", err)` y, cuando exista `err.code`, mostrar en pantalla tanto el mensaje legible como el código y mensaje exacto (`[${code}] ${message}`) para facilitar diagnóstico en local (especialmente errores de `accounts:sendOobCode` como `auth/too-many-requests`, `auth/invalid-continue-uri`, `auth/unauthorized-continue-uri`, etc.).
- [src/utils/authErrors.ts](file:///Users/rodrigo.jara/dev-personal/goalrecall/src/utils/authErrors.ts):
  - Añadir clasificación explícita en `describeAuthError` para códigos relacionados con `sendOobCode` (`auth/invalid-continue-uri`, `auth/unauthorized-continue-uri`, `auth/missing-continue-uri`).

## Plan de Pasos
1. Actualizar `src/utils/authErrors.ts` para cubrir códigos de error de `accounts:sendOobCode` (`invalid-continue-uri`, `unauthorized-continue-uri`, `missing-continue-uri`).
2. Actualizar `src/services/authService.ts` (`signUpWithEmail`, `resendVerificationEmail`, `resetPassword`) para loggear errores en consola, mantener `await sendEmailVerification(user)` sin `actionCodeSettings` y sin `catch` vacíos, y asegurar que un fallo en `sendEmailVerification` durante `signUpWithEmail` no deje la sesión colgada ni oculte el error original.
3. Actualizar `src/components/auth/AuthFormPanel.tsx` para registrar en `console.error` los errores de `signup`, `signin`, `reset` y `handleResendVerification`, y mostrar en UI el código y mensaje exacto del error cuando Firebase Auth devuelva un error (ej. `accounts:sendOobCode`).
4. Ejecutar `npx tsc --noEmit` y `npm run build` para verificar compilación sin errores.
5. Mover este plan a `docs/issues/done/` al finalizar.

## Criterios de Aprobación / Aceptación
- `signUpWithEmail`, `resendVerificationEmail` y `resetPassword` ejecutan las llamadas de Firebase Auth con `await`, sin `actionCodeSettings` problemáticos y sin silenciar errores.
- Si `sendEmailVerification` (`accounts:sendOobCode`) falla en local, `AuthFormPanel.tsx` muestra en pantalla y en consola el código (`auth/...`) y mensaje exacto del error.
- `npx tsc --noEmit` y `npm run build` pasan con 0 errores.
