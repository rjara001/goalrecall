# P0: Corregir `permission-denied` en ofertas mediante parches parciales reales y optimización de `firestore.rules`

## Contexto y Objetivo
En producción, al pulsar **«Usar en CV de esta oferta»** (y en otras actualizaciones puntuales de ofertas ricas en datos de IA, como `users/Zi8nvLfoHWcCz0Jbct3aR7q0OjH2/offers/offer-1797289638522-rh2uz`), Firestore rechaza la operación `update` sobre `/users/{userId}/offers/{offerId}` con `Missing or insufficient permissions`.

### Causa raíz demostrada
1. **Payload completo innecesario en frontend (`OffersWorkspace.tsx` -> `updateJobOfferFirestore` -> `buildJobOfferUpdatePayload`):**
   - Aunque el usuario solo modifique un único campo (`tailoredSelection.targetSummary`, `tailoredSummary`, `status` o `notes`), `buildJobOfferUpdatePayload` serializa y reenvía los ~28–32 campos completos del documento (`description`, `rawInput` duplicado, `requirements`, `honestAlignment`, `aiUsage`, `tailoredSelection` completo, etc.).
2. **Límite de 1,000 expresiones evaluadas en `firestore.rules`:**
   - Al combinar un `updateMask` gigante (~32 claves en `affectedKeys().hasOnly([...])`) con `isValidJobOffer` (múltiples helpers anidados como `isValidString`, `hasNonEmptyOfferField`, `isValidOfferAiUsage`, `isValidOfferCvValidation`, `isBoundedMapList`), Firestore supera su límite duro de **1,000 expresiones evaluadas** (`Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached`) y aborta con `PERMISSION_DENIED`.

### Objetivo
1. **Frontend (parches parciales quirúrgicos):** Enviar únicamente los campos modificados + `updatedAt: serverTimestamp()` (incluyendo *dot-notation* `"tailoredSelection.targetSummary"` cuando `tailoredSelection` ya existe) y evitar duplicación innecesaria (`rawInput` idéntico a `description`, `selectedAchievementIds` idéntico a `selectedLogIds`) manteniendo 100% compatibilidad de lectura.
2. **Seguridad (`firestore.rules` vía subagente `firestore-rules-author`):** Reducir drásticamente el coste de evaluación de `isValidJobOffer` y `match /offers/{offerId}` muy por debajo de 1,000 expresiones, manteniendo intactas las garantías de propiedad, inmutabilidad, cotas y lista blanca de claves (incluyendo actualizaciones por *dot-notation* en `tailoredSelection`).

## Impacto técnico
- `src/utils/firestore/sanitizer.ts`: `JobOfferPatch`, `buildJobOfferPatchPayload`, optimización de duplicados en `buildJobOfferFields` / escritura de `tailoredSelection`.
- `src/utils/firestore/repository.ts`: `patchJobOfferFirestore`.
- `src/hooks/useWorkspaceData.ts`: `handlePatchJobOffer`.
- `src/features/offers/components/OffersWorkspace.tsx` y `src/App.tsx`: uso de parches parciales en `handleApplyTailoredSummaryToCv`, `handleStatusChange`, `handleSaveTailoredSummary`, `handleSaveSelection`, `handleSaveMetadata`, `handleUpdateRequirements`, `runLocalDeterministicMatch`, `handleRecalculateAlignment` y `handleValidateCv`.
- `firestore.rules`: optimización de `isValidJobOffer` y `match /offers/{offerId}` (delegado a `firestore-rules-author`).
- `src/utils/firestore/sanitizer.test.ts`: tests unitarios de `buildJobOfferPatchPayload` y compatibilidad de lectura.

## Plan de pasos detallado
1. Implementar `buildJobOfferPatchPayload` en `src/utils/firestore/sanitizer.ts` (soportando campos parciales de `JobOffer` y *dot-notation* `tailoredSelection.targetSummary` + `tailoredSelection.updatedAt`, con `deleteField()` al limpiar) y evitar duplicar `rawInput` / `selectedAchievementIds` al persistir.
2. Implementar `patchJobOfferFirestore` en `src/utils/firestore/repository.ts` y `handlePatchJobOffer` en `src/hooks/useWorkspaceData.ts` (conectado en `src/App.tsx`).
3. Actualizar `src/features/offers/components/OffersWorkspace.tsx` para que `handleApplyTailoredSummaryToCv` envíe exclusivamente `tailoredSelection.targetSummary` (o `tailoredSelection` mínimo si no existía el mapa) y las acciones puntuales (`status`, `tailoredSummary`, `notes`/metadata, `tailoredSelection`) envíen solo los campos modificados.
4. Delegar a `firestore-rules-author` la optimización de `isValidJobOffer` y `match /offers/{offerId}` en `firestore.rules`.
5. Añadir tests en `src/utils/firestore/sanitizer.test.ts`, reproducir en el emulador local de Firestore un documento con el volumen de `offer-1797289638522-rh2uz` (`create` + `update` parcial) y ejecutar `npx tsc --noEmit`, `bun test` y `npx vite build`.
6. Mover este plan a `docs/issues/done/` y esperar aprobación final del usuario.

## Criterios de aceptación
- `handleApplyTailoredSummaryToCv` envía únicamente `tailoredSelection.targetSummary` (y `tailoredSelection.updatedAt` + `updatedAt`) cuando `tailoredSelection` ya existe.
- La reproducción en el emulador de Firestore con un documento equivalente a `offer-1797289638522-rh2uz` pasa `create` y `update` parcial sin acercarse al límite de 1,000 expresiones.
- `firestore.rules` mantiene `isOwner`, `hasParentUser`, inmutabilidad de `id`/`userId`/`createdAt`, `updatedAt == request.time`, cotas y lista blanca de campos.
- `npx tsc --noEmit`, `bun test` y `npx vite build` pasan sin errores.
