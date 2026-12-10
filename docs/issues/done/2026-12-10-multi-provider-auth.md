# P2: Ampliación del Sistema de Autenticación Multi-Proveedor (Email/Password, GitHub y LinkedIn OIDC)

**Prioridad:** P2  
**Estado:** Pendiente de aprobación (Paso 2)  
**Fecha:** 2026-12-10  

---

## 1. Contexto y Objetivo

Actualmente **GoalRecall** soporta únicamente **Google Sign-In** (`GoogleAuthProvider`) mediante Firebase Auth. Además, tanto el frontend (`useWorkspaceData.ts`, `AuthModal.tsx`, `repository.ts`, `sanitizer.ts`) como `firestore.rules` asumen `authProvider === "google"` y `emailVerified === true` de forma estricta.

El objetivo de esta tarea es habilitar 3 nuevos métodos de autenticación en Firebase Auth manteniendo la consistencia del perfil en Firestore (`users/{uid}`), el soporte bilingüe/localizado (con mensajes de error claros en español) y una UI coherente con el sistema de diseño actual de GoalRecall:

1. **Usuario / Contraseña** (`EmailAuthProvider`): registro con nombre (`updateProfile`), inicio de sesión y recuperación de contraseña (`sendPasswordResetEmail`).
2. **GitHub** (`GithubAuthProvider`).
3. **LinkedIn** vía OpenID Connect (`OAuthProvider('oidc.linkedin')`).

---

## 2. Hallazgos de la Inspección Actual

- **`src/firebase.ts`**: Solo inicializa `googleProvider` (`GoogleAuthProvider`). Exporta `auth`, `googleProvider`, `signInWithPopup`, `signInWithRedirect`, `getRedirectResult`, `onAuthStateChanged`, `signOut`.
- **`src/types/index.ts`**: `UserProfile.authProvider` está tipado como `"google" | "custom"`.
- **`src/utils/firestore/repository.ts`**:
  - `buildInitialProfileFromAuth(fbUser)` hardcodea `authProvider: "google"`, usa `fbUser.displayName?.trim() || "Profesional Técnico"` y `fbUser.photoURL || <avatar_por_defecto>`.
  - `saveUserProfileFirestore` también fuerza `authProvider: "google"` al retornar.
  - `requireVerifiedUid()` exige `current.emailVerified === true` en todas las operaciones de escritura/lectura.
- **`src/utils/firestore/sanitizer.ts`**:
  - `buildUserProfileCreatePayload` hardcodea `authProvider: "google" as const`.
  - `docToUserProfile` hardcodea `authProvider: "google"`.
- **`firestore.rules`**:
  - `isOwner(userId)` exige `isSignedIn() && isVerifiedEmail() && request.auth.uid == userId` (`request.auth.token.email_verified == true`).
  - `isValidUserProfile(data, userId)` (línea 103) exige `&& data.authProvider == 'google'`. **Esto bloquearía la creación de documentos `users/{uid}` para cualquier otro proveedor si no se actualiza.**
- **`src/hooks/useWorkspaceData.ts`**:
  - `hydrateFromFirebaseUser` y `onAuthStateChanged` cierran la sesión si `!fbUser.emailVerified` con un mensaje específico de Google, y el toast de bienvenida muestra `${workspace.user.name} · Google ✨`.
- **`src/utils/authErrors.ts`**: Solo clasifica cancelación de popup, COOP/redirect fallback, `unauthorized-domain`, `network-request-failed` y `configuration-not-found`. No mapea errores de email/password ni `auth/account-exists-with-different-credential`.
- **`src/components/AuthModal.tsx` y `src/components/auth/UnauthenticatedAuthView.tsx`**: Solo muestran el botón de Google y textos centrados en Google.

---

## 3. Impacto Técnico (Archivos y Colecciones Afectadas)

- **Firebase / Auth Services:**
  - `src/firebase.ts` (o nuevo módulo `src/services/authService.ts` + exportaciones en `src/firebase.ts`)
  - `src/utils/authErrors.ts` (mapeo completo de errores de Firebase Auth en español)
- **Tipos y Firestore:**
  - `src/types/index.ts` (`AuthProviderType`: `"google" | "password" | "github" | "linkedin" | "custom"`)
  - `src/utils/firestore/sanitizer.ts` (aceptar `authProvider` dinámico, sin campos `undefined`)
  - `src/utils/firestore/repository.ts` (detectar proveedor desde `fbUser.providerData[0]?.providerId` en `buildInitialProfileFromAuth`, eliminar hardcode `"google"`)
  - `firestore.rules` (actualizar `isValidUserProfile` para permitir `data.authProvider in ['google', 'password', 'github', 'linkedin']`)
- **Hooks y UI:**
  - `src/hooks/useWorkspaceData.ts` (mensajes y toast agnósticos al proveedor, soporte para flujo de verificación de correo en `EmailAuthProvider`)
  - `src/components/AuthModal.tsx`
  - `src/components/auth/UnauthenticatedAuthView.tsx`
  - `src/components/auth/authLocales.ts` y `src/i18n/translations/{es,en}.ts` / `src/i18n/types.ts` (si aplica)

---

## 4. Plan de Implementación Detallado

### Fase 1: Servicios de Autenticación y Manejo de Errores
1. **Proveedores en `src/firebase.ts`:**
   - Instanciar y exportar `githubProvider = new GithubAuthProvider()` (con scope `user:email` y `read:user`).
   - Instanciar y exportar `linkedinProvider = new OAuthProvider("oidc.linkedin")` (con scopes `openid`, `profile`, `email`).
   - Exportar funciones modulares de `firebase/auth`: `createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `sendPasswordResetEmail`, `sendEmailVerification`, `updateProfile`.
2. **Servicio unificado (`src/services/authService.ts`):**
   - `signUpWithEmail({ name, email, password })`: crea usuario con `createUserWithEmailAndPassword`, actualiza `displayName` con `updateProfile`, envía correo de verificación con `sendEmailVerification` (necesario para cumplir `isVerifiedEmail()` en `firestore.rules` y `requireVerifiedUid()`).
   - `signInWithEmail({ email, password })`: ejecuta `signInWithEmailAndPassword`; si `!user.emailVerified`, mantiene/usa el objeto `user` activo para permitir reenviar el correo de verificación (botón inline "Reenviar correo de verificación" o envío automático antes de `signOut(auth)`), evitando hidratar sesión hasta verificar.
   - `resendVerificationEmail(user)`: ejecuta `sendEmailVerification(user)` antes de cerrar sesión.
   - `resetPassword(email)`: ejecuta `sendPasswordResetEmail(auth, email)`.
   - `signInWithSocialProvider(providerKey: "google" | "github" | "linkedin")`: ejecuta `signInWithPopup` con fallback a `signInWithRedirect` cuando corresponda (`shouldUseRedirectFallback`). Para proveedores OAuth (`google`, `github`, `linkedin`), no se bloquea el acceso si `emailVerified` es `false`.
3. **Errores de Firebase en español (`src/utils/authErrors.ts`):**
   - Mapear explícitamente:
     - `auth/account-exists-with-different-credential`: *"Ya existe una cuenta registrada con este correo usando otro método de acceso. Inicia sesión con el proveedor original."*
     - `auth/wrong-password` / `auth/invalid-credential`: *"Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo."*
     - `auth/user-not-found`: *"No existe ninguna cuenta registrada con este correo electrónico."*
     - `auth/email-already-in-use`: *"Este correo ya está registrado. Inicia sesión o recupera tu contraseña."*
     - `auth/weak-password`: *"La contraseña es demasiado débil. Usa al menos 6 caracteres."*
     - `auth/invalid-email`: *"El formato del correo electrónico no es válido."*
     - `auth/too-many-requests`: *"Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo."*
     - `auth/popup-blocked` / `auth/popup-closed-by-user` / `auth/unauthorized-domain` / `auth/network-request-failed`.

### Fase 2: Consistencia en Firestore (`users/{uid}`) y Reglas
1. **Detección de proveedor y sanitización (`src/types/index.ts`, `repository.ts`, `sanitizer.ts`):**
   - Definir helper `resolveAuthProvider(fbUser: FirebaseAuthUser)` que mapee `providerData[0]?.providerId`:
     - `"google.com"` → `"google"`
     - `"github.com"` → `"github"`
     - `"oidc.linkedin"` → `"linkedin"`
     - `"password"` → `"password"`
   - En `buildInitialProfileFromAuth(fbUser)`:
     - Garantizar que **ningún campo sea `undefined`** al construir el payload de Firestore (`name` con fallback a prefijo del email o `"Profesional Técnico"`, `avatar` con fallback al preset por defecto si `fbUser.photoURL` es `null`, `title: ""`, `bio: ""`, `location: ""`, `skills: []`).
     - Incluir `github` o `linkedin` solo si existen como string válido (sin `undefined`).
   - En `buildUserProfileCreatePayload` y `docToUserProfile`: preservar el `authProvider` real en lugar de hardcodear `"google"`.
2. **Actualización de `firestore.rules`:**
   - En `isOwner(userId)`: permitir operación si `isVerifiedEmail()` es verdadero **o** si `request.auth.firebase.sign_in_provider != 'password'` (de modo que GitHub y LinkedIn OIDC no queden bloqueados si el proveedor no marca `email_verified == true`, manteniendo el bloqueo estricto para `password`).
   - En `isValidUserProfile(data, userId)`, cambiar `data.authProvider == 'google'` por:
     ```javascript
     && data.authProvider in ['google', 'password', 'github', 'linkedin']
     ```
3. **Verificación de email en `useWorkspaceData.ts` y `repository.ts`:**
   - Aplicar el bloqueo estricto de `emailVerified` únicamente cuando el usuario accede con `password` (`providerId === "password"`), permitiendo OAuth (`google`, `github`, `linkedin`) aunque `emailVerified` venga en `false`.
   - Ajustar mensajes para no mencionar exclusivamente "tu cuenta de Google", y mostrar el proveedor real en el toast de bienvenida.

### Fase 3: UI de Acceso (Login / Registro / Reset)
1. **Componente compartido `src/components/auth/AuthFormPanel.tsx`:**
   - Extraer un componente reutilizable con los 3 botones sociales, el separador y el formulario de correo/contraseña con los 3 modos, y usarlo tanto en `UnauthenticatedAuthView.tsx` como en `AuthModal.tsx` para evitar duplicar lógica ni estilos.
   - Mantener la estética actual de GoalRecall (`bg-canvas`, `bg-panel`, `border-border`, `rounded-[12px]`, `font-heading`, `font-mono`, `text-text-primary`, `bg-elevated`).
   - **Bloque Social (3 botones):**
     - Botón **Continuar con Google** (icono SVG Google).
     - Botón **Continuar con GitHub** (icono SVG GitHub).
     - Botón **Continuar con LinkedIn** (icono SVG LinkedIn).
   - **Separador visual** (`o con tu correo`).
   - **Formulario Email / Contraseña con 3 modos conmutables:**
     1. **Iniciar sesión:** Correo + Contraseña + enlace *"¿Olvidaste tu contraseña?"* + botón submit + enlace *"¿No tienes cuenta? Crear cuenta"*.
     2. **Crear cuenta:** Nombre completo + Correo + Contraseña + Confirmar contraseña + botón submit + enlace *"¿Ya tienes cuenta? Iniciar sesión"*. (Tras registro exitoso, mostrar banner informativo para verificar el correo antes de entrar).
     3. **Recuperar contraseña:** Correo + botón *"Enviar enlace de recuperación"* + confirmación visual + enlace *"Volver a iniciar sesión"*.
   - Estados de carga independientes (`activeProvider` / `isSubmitting`) para deshabilitar botones durante la petición y mostrar alertas de error/éxito inline (`role="alert"`).

### Fase 4: Validación
- Ejecutar `npx tsc --noEmit` y `npx vite build` sin errores.
- Verificar `firestore.rules` (consistencia de `isValidUserProfile`).
- Probar flujos en local/emulador (registro email, login email, reset password, botones sociales y manejo de errores).

---

## 5. Checklist de Firebase Console (`Sign-in method`)

Para que los 3 nuevos métodos queden operativos en producción y desarrollo, se debe configurar en **Firebase Console → Authentication → Sign-in method**:

1. **Correo electrónico / Contraseña (Email/Password):**
   - Habilitar **Correo electrónico/contraseña**.
   - (Opcional) Mantener deshabilitado *Vínculo de correo electrónico (sin contraseña)* si no se usará magic link.
   - En **Authentication → Templates**, revisar la plantilla de *Verificación de dirección de correo electrónico* y *Restablecimiento de contraseña*.
2. **GitHub:**
   - En **GitHub → Settings → Developer settings → OAuth Apps**, crear una OAuth App.
   - Copiar el **Authorization callback URL** que muestra Firebase Console (`https://<PROJECT_ID>.firebaseapp.com/__/auth/handler`) y pegarlo en GitHub.
   - Pegar **Client ID** y **Client Secret** en Firebase Console → GitHub y habilitar.
3. **LinkedIn (OpenID Connect):**
   - En **LinkedIn Developers**, crear una app y solicitar/activar el producto **"Sign In with LinkedIn using OpenID Connect"**.
   - En **Auth → OAuth 2.0 settings**, añadir el **Authorized redirect URL** de Firebase (`https://<PROJECT_ID>.firebaseapp.com/__/auth/handler`).
   - En **Firebase Console → Authentication → Sign-in method → Add new provider → OpenID Connect**:
     - **Grant type:** `Authorization code`
     - **Name:** `LinkedIn`
     - **Provider ID:** debe quedar exactamente `oidc.linkedin` (para coincidir con `new OAuthProvider('oidc.linkedin')`).
     - **Client ID** y **Client Secret:** copiados desde LinkedIn Developers.
     - **Issuer (URL):** `https://www.linkedin.com/oauth`
4. **Dominios autorizados:**
   - En **Authentication → Settings → Authorized domains**, confirmar que estén `localhost`, `127.0.0.1` y el dominio de producción.

---

## 6. Criterios de Aceptación

- [ ] Se puede registrar una cuenta nueva con nombre, correo y contraseña, se guarda `displayName` con `updateProfile` y se envía correo de verificación.
- [ ] Se puede iniciar sesión con correo/contraseña y recuperar contraseña mediante `sendPasswordResetEmail`.
- [ ] Se puede iniciar sesión con Google, GitHub y LinkedIn OIDC (`oidc.linkedin`).
- [ ] Todos los errores de Firebase Auth relevantes se muestran en español de forma clara en la UI.
- [ ] Todos los proveedores crean el documento `users/{uid}` en Firestore con la misma estructura válida según `firestore.rules` y sin campos `undefined`.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
