# P0: Error `Missing or insufficient permissions` al guardar oferta analizada

## Contexto y Objetivo
Al analizar una oferta con IA en `OfferIngestModal` y luego intentar guardarla, Firestore rechaza la operación `create` en `users/{userId}/offers/{offerId}` con:
`Missing or insufficient permissions.`

### Causa raíz identificada
1. En el commit `94b9958` (`feat(offers): add token-optimized AI job offer parser and quota tracking`) se añadieron nuevos campos al documento `JobOffer` (`publishedAt`, `seniority`, `salaryRaw`, `stack`, `benefits`, `highlights`, `redFlags`) en `src/utils/firestore/sanitizer.ts` y `OfferIngestModal.tsx`, y se actualizó `firestore.rules` localmente para permitirlos en `isValidJobOffer` (además de añadir `/users/{userId}/usage/{period}`).
2. Sin embargo, el workflow de despliegue a producción (`.github/workflows/deploy.yml`) **solo despliega `hosting` y `functions`**, y **no despliega `firestore:rules` ni `firestore:indexes`**.
3. Como resultado, producción sigue ejecutando las reglas anteriores a `94b9958`, que rechazan cualquier oferta que incluya los nuevos campos generados por el análisis de IA debido a `data.keys().hasOnly([...])`.

### Objetivo
1. Asegurar que el pipeline de CD (`.github/workflows/deploy.yml`) despliegue `firestore:rules` y `firestore:indexes` automáticamente en cada push a `main`.
2. Verificar (si corresponde, delegando a `firestore-rules-author`) que `firestore.rules` cubra al 100% los campos generados por `buildJobOfferCreatePayload` y `OfferIngestModal.tsx` tras el análisis con IA.

## Impacto técnico
- `.github/workflows/deploy.yml`: añadir despliegue de `firestore:rules,firestore:indexes` antes o junto al despliegue de `functions`.
- `firestore.rules`: verificación de `isValidJobOffer` frente al payload real generado por `buildJobOfferCreatePayload` (solo modificar si se detecta algún desajuste adicional).
- Colección afectada: `users/{userId}/offers/{offerId}` (y `users/{userId}/usage/{period}`).

## Plan de pasos detallado
1. Verificar con tests/emulador o inspección estática que `buildJobOfferCreatePayload` tras `handleAnalyzeWithAi` cumple exactamente con `isValidJobOffer` en `firestore.rules`.
2. Actualizar `.github/workflows/deploy.yml` para incluir el despliegue de `firestore:rules,firestore:indexes` con `--project goalrecall-bb4d0 --non-interactive`.
3. Ejecutar validaciones locales (`npx tsc --noEmit`, `npx vite build`, tests de offers/sanitizer).
4. Mover este plan a `docs/issues/done/` al finalizar.

## Criterios de aceptación
- `.github/workflows/deploy.yml` incluye el despliegue automático de `firestore:rules` y `firestore:indexes` al hacer push a `main`.
- `npx tsc --noEmit` y `npx vite build` pasan sin errores.
- Al hacer push a `main`, el CD actualiza las reglas en producción y guardar una oferta analizada con IA en `users/{userId}/offers/{offerId}` se completa sin error de permisos.
