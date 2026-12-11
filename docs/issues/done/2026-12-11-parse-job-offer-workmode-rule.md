# Plan: Regla de clasificación `workMode` en `parseJobOffer` y bump de `OFFER_SCHEMA_VERSION`

## Contexto y Objetivo
Actualmente, ofertas laborales que permiten trabajo 100% remoto junto con una opción híbrida o presencial (por ejemplo, `"remote or hybrid"` o `"remote/office"`) pueden clasificarse de forma ambigua como `"hybrid"` o `"flexible"` en `parseJobOffer`.

El objetivo es:
1. Añadir una regla explícita en `SYSTEM_INSTRUCTION` dentro de `functions/src/offers/parseJobOffer.ts` para priorizar `"remote"` siempre que el trabajo remoto completo esté disponible como opción, reservando `"hybrid"` únicamente para cuando se requiera asistencia presencial parcial.
2. Incrementar `OFFER_SCHEMA_VERSION` en `functions/src/offers/offerSchema.ts` a `"2026-12-11.v2"` para invalidar entradas cacheadas en Firestore con la versión anterior (`"2026-12-11.v1"`).

## Impacto Técnico
- **Archivos afectados:**
  - `functions/src/offers/parseJobOffer.ts` (constante `SYSTEM_INSTRUCTION`, líneas 30–36)
  - `functions/src/offers/offerSchema.ts` (constante `OFFER_SCHEMA_VERSION`, línea 3)
- **Colecciones / Datos:**
  - `parsedOfferCache`: los documentos cacheados con `schemaVersion: "2026-12-11.v1"` dejarán de coincidir tanto por el hash (`computeOfferHash(cleaned.cleanedText, OFFER_SCHEMA_VERSION)`) como por la verificación `cacheData?.schemaVersion === OFFER_SCHEMA_VERSION`.
- **Sin cambios en:**
  - `firestore.rules`, `firestore.indexes.json`, ni código cliente (`src/`).

## Plan de Pasos Detallado
1. En `functions/src/offers/parseJobOffer.ts`, añadir a `SYSTEM_INSTRUCTION`:
   `- For workMode: always classify as "remote" if full remote work is an available option (including "remote or hybrid" / "remote/office"); use "hybrid" only when partial on-site attendance is required.`
2. En `functions/src/offers/offerSchema.ts`, actualizar `OFFER_SCHEMA_VERSION` de `"2026-12-11.v1"` a `"2026-12-11.v2"`.
3. Ejecutar `npm --prefix functions run build` y `npx tsc --noEmit` (en raíz si aplica) para verificar que la compilación pasa sin errores.
4. Verificar `git status` y `git diff` para dejar los cambios listos para commit.
5. Mover este plan a `docs/issues/done/` al finalizar.

## Criterios de Aprobación / Aceptación
- [ ] `SYSTEM_INSTRUCTION` en `functions/src/offers/parseJobOffer.ts` incluye la nueva regla de `workMode`.
- [ ] `OFFER_SCHEMA_VERSION` en `functions/src/offers/offerSchema.ts` es `"2026-12-11.v2"`.
- [ ] `npm --prefix functions run build` finaliza con código de salida 0 y sin errores.
- [ ] Cambios limpios y listos para commit (sin archivos ajenos modificados).
