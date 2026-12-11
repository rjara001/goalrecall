# Plan: Migrar correos de Auth (`verifyEmail` y `resetPassword`) a Cloud Function 2nd Gen + Resend con i18n

## Contexto y Objetivo
Actualmente, los correos de verificación de cuenta y recuperación de contraseña en GoalRecall se envían desde el cliente mediante `sendEmailVerification` y `sendPasswordResetEmail` de Firebase Auth (`src/services/authService.ts`) usando el SMTP personalizado con Resend (`noreply@goalrecall.com`). Sin embargo, las plantillas nativas de Firebase Auth no permiten personalizar el HTML ni adaptar el contenido dinámicamente al sistema `i18n` de la aplicación (`es`, `en`, `pt`, `fr`, `de`, `ja`).

El objetivo es migrar el envío de correos transaccionales de autenticación (`verifyEmail` y `resetPassword`) a una **Cloud Function 2nd Gen** (`sendAuthEmail`) que genere los enlaces oficiales mediante `firebase-admin/auth` (`generateEmailVerificationLink` / `generatePasswordResetLink`) y envíe correos HTML responsive + texto plano a medida usando el SDK oficial de **Resend**, respetando el idioma activo (`locale`) del usuario y aplicando rate-limiting transaccional en Firestore.

---

## Impacto Técnico (Archivos y Colecciones Afectadas)

### Archivos a crear
1. `functions/src/email/i18n.ts` — Diccionario de traducciones (`es`, `en`, `pt`, `fr`, `de`, `ja`) y normalizador de `locale` para correos de Auth.
2. `functions/src/email/templates.ts` — Generador de plantillas HTML (CSS inline, responsive, escape XSS) y fallback en texto plano para `verifyEmail` y `resetPassword`.
3. `functions/src/email/rateLimit.ts` — Helper transaccional en Firestore (`authEmailRateLimits`) para limitar envíos por email e IP.
4. `functions/src/email/sendAuthEmail.ts` — Handler `onRequest` 2nd Gen que valida entradas, verifica token/genera enlaces con `firebase-admin/auth`, aplica rate-limit y envía vía Resend.

### Archivos a modificar
1. `functions/package.json` (y `functions/package-lock.json`) — Agregar dependencia `resend`.
2. `functions/src/index.ts` — Re-exportar `sendAuthEmail` desde `./email/sendAuthEmail`.
3. `functions/.env.example` — Documentar `RESEND_API_KEY` y `RESEND_FROM_EMAIL`.
4. `firebase.json` — Agregar rewrite `{ "source": "/api/auth/send-email", "function": "sendAuthEmail" }` antes del catch-all `**`.
5. `firestore.rules` — Declarar explícitamente `match /authEmailRateLimits/{docId} { allow read, write: if false; }`.
6. `src/services/authService.ts` — Reemplazar `sendEmailVerification` y `sendPasswordResetEmail` por llamadas `fetch` a `/api/auth/send-email` (con resolución al emulador en dev local) aceptando `locale?: SupportedLanguage`.
7. `src/components/auth/AuthFormPanel.tsx` — Pasar `language` (desde `useI18n()`) a `signUpWithEmail`, `resendVerificationEmail` y `resetPassword`, y manejar el error `RATE_LIMITED`.
8. `vite.config.ts` *(opcional si se usa `vite dev` sin Hosting emulator)* — Proxy `/api` hacia el emulador de Functions o resolución directa desde `authService.ts` cuando `VITE_EMULATOR === "true"`.

### Colecciones y Reglas Firestore
- Nueva colección interna `authEmailRateLimits/{keyHash}` en la base de datos nombrada (`FIRESTORE_DATABASE_ID`).
- Acceso exclusivo vía `firebase-admin` en Cloud Functions (`allow read, write: if false;` en `firestore.rules`).

---

## Arquitectura Propuesta

### 1. Firma y Contrato de `sendAuthEmail` (`onRequest` 2nd Gen)
Siguiendo `AGENTS.md` y el patrón de `apiExtractCv` / `apiMyfeedin` en `functions/src/index.ts`:
- **Secretos (`firebase-functions/params`):**
  ```ts
  import { defineSecret } from "firebase-functions/params";
  const resendApiKey = defineSecret("RESEND_API_KEY");
  ```
- **Configuración:** `{ cors: true, invoker: "public", maxInstances: 10, timeoutSeconds: 30, memory: "256MiB", secrets: [resendApiKey] }`.
- **Método:** `POST` (`/api/auth/send-email`).
- **Payload:**
  ```ts
  interface SendAuthEmailRequest {
    type: "verifyEmail" | "resetPassword";
    email?: string;
    locale?: "es" | "en" | "pt" | "fr" | "de" | "ja";
    continueUrl?: string;
  }
  ```
- **Validación de `continueUrl` (Anti Open-Redirect):**
  - Whitelist de orígenes permitidos: `https://goalrecall.com`, `https://www.goalrecall.com`, `https://goalrecall-bb4d0.web.app`, `https://goalrecall-bb4d0.firebaseapp.com`, y `http://localhost:*` / `http://127.0.0.1:*` solo cuando `FUNCTIONS_EMULATOR === "true"`. Fallback seguro: `https://goalrecall.com/`.
- **Autenticación, Autorización y Reescritura de `actionLink`:**
  - `verifyEmail`: exige `Authorization: Bearer <idToken>` validado con `admin.auth().verifyIdToken(idToken)`. Usa directamente `decoded.email` y `decoded.email_verified` (y `decoded.name` si existe) **sin** llamar a `admin.auth().getUser(decoded.uid)` para evitar race conditions tras `createUserWithEmailAndPassword` y ahorrar una llamada de red. Si `decoded.email_verified === true`, responde `200 { ok: true, alreadyVerified: true }`. Genera enlace con `generateEmailVerificationLink(decoded.email, { url: safeContinueUrl, handleCodeInApp: false })`.
  - `resetPassword`: no requiere JWT. Valida formato del `email`. Para prevenir enumeración de usuarios, si `generatePasswordResetLink` falla con `auth/user-not-found`, registra internamente y retorna `200 { ok: true }` idéntico al caso exitoso.
  - **Normalización de dominio en `actionLink` (Anti Domain-Mismatch / Spam):**
    - `firebase-admin` genera por defecto `https://goalrecall-bb4d0.firebaseapp.com/__/auth/action?...`. Enviar enlaces a `.firebaseapp.com` desde `@goalrecall.com` provoca *domain mismatch* en filtros antispam (ej. Yahoo).
    - En producción (cuando `FUNCTIONS_EMULATOR !== "true"`), reescribir determinísticamente mediante `new URL(actionLink)`: `parsed.protocol = "https:"`, `parsed.host = "goalrecall.com"` (conservando `/__/auth/action` y todos los query params). En emulador local, conservar el host del emulador (`127.0.0.1:9199` / `localhost:9199`).
- **Rate-Limiting Transaccional (`authEmailRateLimits`) + TTL:**
  - Claves SHA-256 (`email:<hash>` y `ip:<hash>`).
  - **Extracción segura de IP:** No confiar en el primer valor de `x-forwarded-for` (spoofable por el cliente). En Cloud Run / Firebase Hosting, usar la IP confiable del último salto agregado por el balanceador de Google (`x-forwarded-for` tomando el último segmento válido no-privado o `req.ip` provisto por Express/Cloud Run).
  - `verifyEmail`: máx. 3 envíos cada 15 min por email, cooldown mínimo de 60 s.
  - `resetPassword`: máx. 3 envíos cada 15 min por email y máx. **25 solicitudes cada 15 min por IP** (evita falsos positivos en oficinas/CGNAT).
  - **Política TTL:** Cada documento incluye `expiresAt` (`Timestamp` de Firestore, ej. +24 h) para habilitar la política TTL nativa de Firestore sobre `authEmailRateLimits.expiresAt` y evitar crecimiento indefinido de la colección.
  - Respuesta al exceder límite: `429 { error: "RATE_LIMITED", retryAfterSeconds }`.

### 2. Módulo `i18n` en Backend y Plantillas Resend
- **Idiomas:** `es` (fallback), `en`, `pt`, `fr`, `de`, `ja`.
- **Remitente:** `GoalRecall <noreply@goalrecall.com>` (configurable vía `RESEND_FROM_EMAIL`).
- **Plantillas:**
  - HTML responsive basado en tablas con CSS inline (`max-width: 560px`, botón CTA de alto contraste, enlace copiable de respaldo, escape HTML contra XSS).
  - Versión en texto plano (`text`) para entregabilidad y clientes sin HTML.
  - Modo emulador: si `FUNCTIONS_EMULATOR === "true"` y falta `RESEND_API_KEY`, loguear `actionLink` y payload en consola del emulador.

---

## Plan de Pasos Detallado
1. Instalar `resend` en `functions/` y actualizar `functions/.env.example`.
2. Crear `functions/src/email/i18n.ts` con los textos localizados para los 6 idiomas.
3. Crear `functions/src/email/templates.ts` con las plantillas HTML inline + texto plano para `verifyEmail` y `resetPassword`.
4. Crear `functions/src/email/rateLimit.ts` usando transacciones de `getFirestore(admin.app(), FIRESTORE_DATABASE_ID)`.
5. Crear `functions/src/email/sendAuthEmail.ts` (`onRequest` 2nd Gen) y exportarlo en `functions/src/index.ts`.
6. Actualizar `firebase.json` (rewrite `/api/auth/send-email`) y `firestore.rules` (regla explícita `authEmailRateLimits`).
7. Actualizar `src/services/authService.ts` y `src/components/auth/AuthFormPanel.tsx` para consumir `/api/auth/send-email` con el `locale` activo de `useI18n()`.
8. Ejecutar validaciones (`cd functions && npm run build`, `npx tsc --noEmit`, `npx vite build`) y pruebas en emuladores y producción.

---

## Riesgos, Secretos y Plan de Pruebas (QA)

### Secretos requeridos y configuración en producción
- `RESEND_API_KEY`: configurado mediante `defineSecret("RESEND_API_KEY")` (`firebase-functions/params`).
  - **Producción (Google Secret Manager):** `firebase functions:secrets:set RESEND_API_KEY` antes del deploy.
  - **Local (Emulador):** en `functions/.env` / `functions/.env.local` (ignorado por git; `functions/.env.example` solo documenta la clave vacía).
- `RESEND_FROM_EMAIL` (opcional, default `GoalRecall <noreply@goalrecall.com>`).
- **Política TTL en Firestore:** Habilitar TTL en Firebase Console / gcloud sobre el campo `expiresAt` de la colección `authEmailRateLimits`.
- **Respaldo y protección del endpoint nativo de Firebase Auth (`accounts:sendOobCode`):** Mantener el Custom SMTP de Resend en Firebase Console como respaldo (con cuota diaria restringida si se desea) o configurar protección en Identity Platform, ya que la `apiKey` del frontend sigue siendo pública.

### QA Local / Emulador (`auth:9199`, `firestore:8180`, `functions:5101`)
- `cd functions && npm run build`, `npx tsc --noEmit`, `npx vite build` sin errores.
- Registro con idioma `en` → verifica Bearer token, `locale: "en"` y generación de `oobCode`.
- Reenvío en `es` / `ja` y verificación de `429 RATE_LIMITED` al 4.º intento en <15 min.
- `resetPassword` con email existente e inexistente → ambos devuelven `200 { ok: true }`.
- Confirmar que `authEmailRateLimits` está bloqueada desde cliente por `firestore.rules`.

### QA Producción (`https://goalrecall.com`)
- Verificar dominio `goalrecall.com` en Resend y comprobar cabeceras **SPF (`PASS`)**, **DKIM (`PASS`)** y **DMARC (`PASS`)** en un correo recibido.
- Confirmar que el enlace del correo apunta a `https://goalrecall.com/__/auth/action?...` (sin domain mismatch a `.firebaseapp.com`) y que Firebase Hosting lo resuelve correctamente.
- Flujo E2E completo de verificación de cuenta y recuperación de contraseña con retorno a `https://goalrecall.com/`.

---

## Criterios de Aceptación
- `verifyEmail` y `resetPassword` se envían exclusivamente mediante la Cloud Function `sendAuthEmail` y el SDK de Resend.
- Los correos respetan el idioma activo del usuario (`es`, `en`, `pt`, `fr`, `de`, `ja`).
- `resetPassword` no expone si un correo existe o no (anti-enumeración).
- El rate-limiting protege ambos flujos en Firestore y `firestore.rules` bloquea acceso cliente a `authEmailRateLimits`.
- `cd functions && npm run build`, `npx tsc --noEmit` y `npx vite build` pasan sin errores.
