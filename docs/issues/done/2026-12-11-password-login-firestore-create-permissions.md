# P0: Error de permisos en Firestore al crear perfil tras login con email/password

## Contexto y Objetivo

Al crear un usuario con email/password, verificar su correo electrónico (`emailVerified: true`) e iniciar sesión por primera vez, la hidratación del workspace (`hydrateFromFirebaseUser` -> `loadWorkspaceFromFirestore` -> `ensureUserProfileDoc`) falla al intentar crear el documento `users/{uid}`:

- `operationType: "create"` en `users/OXZhG8LWNSWuQeS4Q2vzbpRt91j1`
- `error: "Missing or insufficient permissions."`
- El error ocurre en el bundle de producción (`index-CJpZ0DHB.js`).

### Diagnóstico inicial

1. En `src/utils/firestore/repository.ts` (`ensureUserProfileDoc`), `getDoc(userRef)` se ejecuta antes que `setDoc(userRef, createPayload)` y **no** lanza error. Esto indica que `allow get: if isOwner(userId) && isValidId(userId)` pasó (el usuario está autenticado, `email_verified == true` y `uid == userId`).
2. El fallo ocurre específicamente en `setDoc(userRef, createPayload)` (`allow create`).
3. Revisando el `firestore.rules` local:
   - `isValidUserProfile` ya incluye `'password'` en `data.authProvider in ['google', 'password', 'github', 'linkedin']` y los campos generados por `buildUserProfileCreatePayload` coinciden con las reglas locales.
   - Sin embargo, `package.json` solo define `deploy:hosting` (`npx firebase-tools deploy --only hosting`), por lo que es muy probable que las reglas desplegadas en la base de datos de producción (`ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181` en `firebase.json`) estén desactualizadas respecto al `firestore.rules` local (por ejemplo, sin `'password'` en `authProvider` o con validaciones previas).
4. También conviene verificar contra el emulador local de Firestore que `createPayload` generado para un usuario `password` pase `firestore.rules` sin errores ocultos.

**Objetivo:** Confirmar si el problema es desfase de despliegue de `firestore.rules` o un caso borde en las reglas/payload, corregirlo y validar que el login con usuario `password` verificado cree `users/{uid}` correctamente. Adicionalmente, corregir el badge hardcoded `"Cuenta de Google"` en el perfil autenticado y reemplazar el avatar por defecto de mujer por un avatar neutro/incógnito cuando el usuario no tiene `photoURL`.

---

## Impacto Técnico

- `firestore.rules` (verificación contra emulador y despliegue a la base `ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181`; si requiere edición, delegar a `firestore-rules-author`)
- `src/utils/firestore/repository.ts` (`buildInitialProfileFromAuth`: avatar neutro/incógnito por defecto en lugar de la foto de Unsplash)
- `src/components/auth/AuthenticatedProfileView.tsx` (mostrar etiqueta dinámica según `currentUser.authProvider` en lugar de `"Cuenta de Google"` hardcoded)
- `src/services/authService.ts` (verificación de frescura de token si aplica)
- `package.json` (opcional: agregar script `deploy:rules` para mantener sincronizado el despliegue de reglas)

---

## Plan de Pasos

1. **Reproducir / verificar reglas localmente**:
   - Validar el payload generado por `buildInitialProfileFromAuth` + `buildUserProfileCreatePayload` para un usuario `password` verificado contra `firestore.rules` usando el emulador de Firestore.
2. **Corregir reglas si hay fallo local (vía `firestore-rules-author`) y desplegar `firestore.rules`**:
   - Si el emulador reproduce algún rechazo en `firestore.rules`, delegar el ajuste a `firestore-rules-author`.
   - Desplegar las reglas actualizadas a Firebase (`npx firebase-tools deploy --only firestore:rules`) para la base configurada en `firebase.json`.
3. **Corregir badge de proveedor y avatar neutro por defecto**:
   - En `src/components/auth/AuthenticatedProfileView.tsx`, reemplazar el texto fijo `"Cuenta de Google"` por una etiqueta derivada de `currentUser.authProvider` (Google, GitHub, LinkedIn, Email / contraseña).
   - En `src/utils/firestore/repository.ts` (`buildInitialProfileFromAuth`), reemplazar la URL de Unsplash (`photo-1534528741775-53994a69daeb`) por un avatar neutro/incógnito (silueta en SVG data URI o vacío con fallback) cuando `fbUser.photoURL` no exista.
4. **Hardening opcional**:
   - Agregar script `"deploy:rules": "npx firebase-tools deploy --only firestore:rules"` en `package.json` para evitar futuros desfases al desplegar.
5. **Validación**:
   - Ejecutar `npx tsc --noEmit` y `npx vite build`.
   - Verificar inicio de sesión con usuario email/password verificado (emulador y/o producción).
   - Mover este plan a `docs/issues/done/`.

---

## Criterios de Aceptación

- [ ] El login con un usuario `email/password` recién verificado crea exitosamente `users/{uid}` sin errores `Missing or insufficient permissions`.
- [ ] `firestore.rules` desplegado en producción coincide con la versión del repositorio.
- [ ] El perfil en `AuthenticatedProfileView` muestra el proveedor real del usuario (ej. `Cuenta de Email` para `password`) y no `Cuenta de Google`.
- [ ] Un usuario sin `photoURL` (como email/password) recibe un avatar neutro/incógnito en lugar de la foto de Unsplash.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
