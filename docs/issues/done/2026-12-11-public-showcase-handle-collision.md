# P1: Evitar colisión de handle público (`/u/:username`) y falso estado "Activo & Público" en ShareDeckModal

## 1. Contexto y Objetivo
Al registrar un usuario nuevo cuyo prefijo de email o nombre genera un handle por defecto ya existente en `/publicShowcases/{username}` (por ejemplo, `rjara001`), ocurren dos problemas encadenados:

1. **Asignación de handle sin verificar disponibilidad (`src/utils/firestore/repository.ts`)**:
   `ensureUserProfileDoc` → `buildInitialProfileFromAuth` asigna `username: generateDefaultUsernameHandle(name, email)` sin comprobar si `publicShowcases/{candidate}` ya pertenece a otro `uid`.
2. **Falso positivo de enlace activo en `ShareDeckModal` (`src/components/ShareDeckModal.tsx`)**:
   Al abrir el modal de compartir, `getPublicShowcaseFirestore(userHandle)` consulta `publicShowcases/{userHandle}` (que es de lectura pública) y hace `setIsLinkCreated(Boolean(showcase))` **sin verificar `showcase.ownerId === user.id`**. Como resultado, el usuario nuevo ve su enlace como si ya estuviera publicado (`"Activo & Público"` en `/u/rjara001`), mostrando la vitrina de otra cuenta.

**Objetivo:**
- Garantizar que `ShareDeckModal` solo marque `isLinkCreated = true` cuando `showcase.ownerId === user.id`.
- Cuando `showcase` exista pero pertenezca a otro usuario (`showcase.ownerId !== user.id`), informar claramente en `ShareDeckModal` que el handle está ocupado y permitir elegir o usar un handle disponible (o auto-resolver uno libre al crear el perfil).
- En `ensureUserProfileDoc`, verificar disponibilidad del handle por defecto contra `publicShowcases` y, si está ocupado por otro usuario, resolver automáticamente un sufijo disponible antes de guardar el perfil inicial.

---

## 2. Impacto Técnico
- **Archivos afectados**:
  - `src/components/ShareDeckModal.tsx`: validar `showcase.ownerId === user.id` al comprobar estado del enlace; manejar estado `isHandleTakenByOther` con feedback claro y acción/enlace para editar el handle o sugerir uno disponible.
  - `src/utils/firestore/repository.ts`: en `ensureUserProfileDoc`, resolver un `username` único disponible usando `checkUsernameAvailabilityFirestore` cuando el candidato inicial esté ocupado por otro `uid`.
  - Tests unitarios: añadir cobertura para verificar que `ShareDeckModal` / lógica de resolución de handle no marque como propio un showcase ajeno y resuelva colisiones.
- **Colecciones Firestore afectadas**:
  - Lectura en `publicShowcases/{username}` (ya permitida por `allow get: if isValidUsernameHandle(username);` en `firestore.rules`).
  - Escritura en `users/{uid}` al crear perfil inicial con handle disponible.
  - Sin cambios requeridos en `firestore.rules` ni `firestore.indexes.json`.

---

## 3. Plan de Pasos Detallado
1. **Validar propiedad (`ownerId`) en `ShareDeckModal.tsx`**:
   - En el `useEffect` que llama `getPublicShowcaseFirestore(userHandle)`, comprobar `Boolean(showcase && showcase.ownerId === user.id)` para `setIsLinkCreated`.
   - Añadir estado `isHandleTakenByOther` cuando `showcase !== null && showcase.ownerId !== user.id`.
   - Si `isHandleTakenByOther` es `true`, mostrar un aviso claro indicando que `/u/${userHandle}` pertenece a otra cuenta y permitir cambiar el handle directamente (o elegir una sugerencia disponible) antes de crear el enlace.
2. **Resolver handle disponible en `ensureUserProfileDoc` (`src/utils/firestore/repository.ts`)**:
   - Extraer helper `resolveAvailableUsernameHandle(baseCandidate: string, uid: string): Promise<string>` que consulte `checkUsernameAvailabilityFirestore(candidate, uid)`.
   - Si no está disponible, probar sufijos determinísticos/seguros (p. ej. `${base}_${uid.slice(0, 4).toLowerCase()}`, `${base}01`, etc., respetando máximo 30 caracteres y `isValidUsernameHandle`) hasta encontrar uno libre.
   - Invocarlo en `ensureUserProfileDoc` antes de escribir `createPayload`.
3. **Pruebas y Validación**:
   - Añadir/actualizar tests unitarios para la resolución de handles y validación de `ownerId`.
   - Ejecutar `npx tsc --noEmit`, `npx vitest run` (tests relevantes) y `npx vite build`.

---

## 4. Criterios de Aceptación
- [ ] Un usuario nuevo nunca recibe un `username` inicial que ya esté ocupado en `publicShowcases` por otro `uid`.
- [ ] Si un usuario existente tiene un `username` que coincide con un documento en `publicShowcases` de otro `ownerId`, `ShareDeckModal` **no** muestra `"Activo & Público"` ni `"Copiar Link"` apuntando al perfil ajeno.
- [ ] `ShareDeckModal` permite resolver/cambiar el handle ocupado y publicar su propio enlace `/u/:username` correctamente.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
