# Plan P1: Flujo Unificado de Parsing + Match Semántico Multilingüe con IA

**Prioridad:** P1  
**Fecha:** 2026-12-14  
**Estado:** Pendiente de aprobación (`Paso 2`)

---

## 1. Contexto y Objetivo

Actualmente la ingesta de ofertas (`OfferIngestModal.tsx`) realiza un parsing con IA (`parseJobOffer`) separado del cálculo de alineamiento, y el recálculo en el detalle de la oferta (`OffersWorkspace.tsx`) ejecuta únicamente el motor determinista local (`evaluateOfferAlignment`), lo cual limita el match cuando la oferta y la bóveda del usuario están en distintos idiomas o usan sinónimos semánticos no cubiertos por el diccionario estático.

El objetivo es unificar el flujo de **Parsing + Match Semántico Multilingüe con IA**, manteniendo las garantías de arquitectura del proyecto:
- **Tubería de cuotas mensual** compartida en `users/{uid}/usage/{YYYY-MM}` (`offerParsesUsed` / `offerParsesLimit` / `totalTokensUsed`).
- **Caché SHA-256** en Firestore para evitar consumo de cuota y tokens (`0` procesamientos, `0` tokens) ante entradas idénticas (mismo texto/requisitos + mismo resumen de bóveda + misma versión de esquema).
- **Telemetría de tokens por oferta** (`aiUsage` en `JobOffer`), visible de forma discreta en el detalle de la oferta.
- **Fallback explícito y gratuito** al motor determinista local (`evaluateOfferAlignment`) en el detalle de la oferta cuando la cuota mensual se agota (`remaining === 0`), sin bloquear al usuario.

---

## 2. Impacto Técnico (Archivos y Colecciones Afectadas)

### Colecciones Firestore
- `users/{uid}/offers/{offerId}`: nuevo campo opcional `aiUsage` (`OfferAiUsage`).
- `users/{uid}/usage/{YYYY-MM}`: misma cuota mensual unificada para `parse_and_match` y `match` (escritura exclusiva vía Cloud Functions con `firebase-admin`).
- `parsedOfferCache/{hash}`: soporte para cachear también respuestas unificadas (`parse_and_match`) y respuestas de solo match (`match`) mediante hash SHA-256 que incluya `vaultHash` cuando aplique.

### Archivos a modificar / crear
- **Tipos y Sanitización / Reglas:**
  - `src/types/offer.ts`: agregar `OfferAiUsage`, `OfferTokenUsage`, `VaultMatchSummary`, y extender `JobOffer` y `ParseJobOfferResponse` / `MatchJobOfferResponse`.
  - `src/utils/firestore/sanitizer.ts`: serializar e hidratar `aiUsage` en `buildJobOfferFields` y `docToJobOffer`.
  - `firestore.rules`: permitir y validar el campo opcional `aiUsage` en `isValidJobOffer`.
- **Backend (`functions/`):**
  - `functions/src/offers/offerSchema.ts`: esquemas Structured Outputs para match semántico multilingüe (`matched`, `partial`, `gap`, `summary`) y versión de esquema actualizada.
  - `functions/src/offers/parseJobOffer.ts`: aceptar opcionalmente `vaultSummary` para ejecutar `parse_and_match` en una sola llamada Gemini (o `parse` si no se envía bóveda), incluir `usage` (prompt/output/total/model/cached) en la respuesta y usar hash SHA-256 compuesto cuando hay `vaultSummary`.
  - `functions/src/offers/matchJobOffer.ts` (nuevo): Cloud Function `onRequest` (2nd Gen) para ejecutar únicamente el match semántico multilingüe usando los requisitos actuales de la oferta + `vaultSummary`, compartiendo la misma tubería de cuotas, caché SHA-256 y telemetría de tokens.
  - `functions/src/index.ts` y `firebase.json`: exportar `matchJobOffer` y agregar rewrite `/api/offers/match` -> `matchJobOffer`.
- **Frontend (`src/features/offers/`):**
  - `src/features/offers/services/offerAiParser.ts`: builder compacto `buildVaultMatchSummary(vault)`, actualización de `parseJobOfferWithAi` para soportar `parse_and_match`, nueva función `matchJobOfferWithAi`, y adaptador `mapAiAlignmentToOfferAlignment(...)` que enlaza evidencias con IDs reales de la bóveda.
  - `src/features/offers/components/OfferIngestModal.tsx`: renombrar botón a **"Analizar y hacer match con IA"** / **"Parse & match with AI"** con ícono `Sparkles`, enviar `vaultSummary`, precalcular `honestAlignment` y `aiUsage` (incluyendo `cumulativeTokens`) antes de guardar.
  - `src/features/offers/components/OffersWorkspace.tsx`: renombrar botón a **"Hacer match con IA"** / **"Match with AI"** con ícono `Sparkles`, ejecutar `matchJobOfferWithAi`, acumular `cumulativeTokens` en `aiUsage`, mostrar toast **"Match con tu historial actualizado"** / **"History match updated"**, habilitar fallback explícito a `evaluateOfferAlignment` cuando `remaining === 0`, y mostrar la telemetría discreta de tokens en el pie del detalle de la oferta (`--font-mono`, `--text-muted`).
- **Tests:**
  - `src/features/offers/services/offersCore.test.ts` y `src/utils/firestore/sanitizer.test.ts`: pruebas de sanitización de `aiUsage`, construcción de `VaultMatchSummary`, mapeo de match IA a `OfferHonestAlignment` y acumulación de tokens.

---

## 3. Plan de Pasos Detallado

1. **Modelo de datos, sanitizador y reglas de Firestore:**
   - Definir `OfferAiUsage` y tipos de request/response en `src/types/offer.ts`, extendiendo `JobOffer` con `aiUsage?: OfferAiUsage`.
   - Actualizar `buildJobOfferFields` y `docToJobOffer` en `src/utils/firestore/sanitizer.ts` para persistir y leer `aiUsage` de forma segura (eliminando `undefined` con `stripUndefinedDeep` o `deleteField()`).
   - Actualizar `isValidJobOffer` en `firestore.rules` añadiendo `'aiUsage'` a `hasOnly` y validando estructura y tipos del mapa `aiUsage`.

2. **Backend (Cloud Functions 2nd Gen + Gemini Structured Outputs + Cuota + Caché SHA-256):**
   - Extender `functions/src/offers/offerSchema.ts` con el schema de match semántico multilingüe (`matched`, `partial`, `gap`, `overallScore`, `summary`) y helpers de normalización con límites estrictos.
   - Actualizar `functions/src/offers/parseJobOffer.ts` para:
     - Soportar `vaultSummary` opcional en el body y ejecutar `parse_and_match` en una sola llamada a `@google/genai`.
     - Calcular SHA-256 incluyendo el hash del `vaultSummary` normalizado para garantizar caché exacto.
     - Devolver `alignment` (cuando hay `vaultSummary`) y `usage: { model, cached, promptTokens, outputTokens, totalTokens }`.
   - Crear `functions/src/offers/matchJobOffer.ts` (`onRequest` 2nd Gen, Auth Bearer obligatorio, verificación de cuota en `users/{uid}/usage/{YYYY-MM}`, caché SHA-256 de `(requirements + vaultSummary + schemaVersion)`, transacción atómica de cuota/tokens, respuesta con `alignment`, `quota`, `cached`, `usage`).
   - Exportar `matchJobOffer` en `functions/src/index.ts` y registrar rewrite `/api/offers/match` en `firebase.json`.

3. **Servicio Frontend (`offerAiParser.ts`):**
   - Implementar `buildVaultMatchSummary(vault: VaultContext)` extrayendo un resumen compacto y determinista de `experiences`, `logs`, `certifications` y `storedCv` (con IDs reales para trazabilidad).
   - Actualizar `parseJobOfferWithAi` para enviar `vaultSummary` y devolver `alignment` + `usage`.
   - Implementar `matchJobOfferWithAi` apuntando a `/api/offers/match` (o `VITE_FUNCTIONS_URL/matchJobOffer`).
   - Implementar helper `buildOfferAiUsage(prevUsage, responseUsage, operation)` para calcular `cumulativeTokens` correctamente (sumando `0` cuando `cached === true`).

4. **UI de Ingesta (`OfferIngestModal.tsx`):**
   - Renombrar el botón de análisis a **"Analizar y hacer match con IA"** (EN: **"Parse & match with AI"**) con ícono `Sparkles`.
   - Pasar `vault` (o construir `VaultMatchSummary`) en el modal para ejecutar parsing + match en una sola llamada.
   - Guardar en estado el `honestAlignment` devuelto por la IA y el `aiUsage` resultante (`operation: "parse_and_match"`), incluyéndolos al guardar la oferta (con fallback a `evaluateOfferAlignment` si el usuario edita o ingresa manualmente sin IA).

5. **UI de Detalle (`OffersWorkspace.tsx`):**
   - Renombrar el botón a **"Hacer match con IA"** (EN: **"Match with AI"**) con ícono `Sparkles`.
   - Consultar/sincronizar la cuota actual (`fetchCurrentOfferQuota`).
   - Si `quota.remaining > 0`, invocar `matchJobOfferWithAi` con los `requirements` actuales de la oferta + `vault`, actualizar `honestAlignment`, `tailoredSelection` y `aiUsage` (acumulando `cumulativeTokens`), y mostrar el toast **"Match con tu historial actualizado"** (EN: **"History match updated"**).
   - Si `quota.remaining === 0` (o la llamada devuelve `MONTHLY_QUOTA_EXCEEDED`), habilitar fallback explícito al motor determinista local gratis (`evaluateOfferAlignment`) sin bloquear el flujo, informando al usuario.
   - Renderizar de forma discreta la telemetría de tokens (`aiUsage`) en el pie de la pestaña *"Análisis de requisitos"* (en `--font-mono`, `--text-muted`):
     - Si `cached`: `0 tokens (desde caché)` / `0 tokens (from cache)`
     - Si ejecutó IA: `X tokens (prompt: Y · output: Z) · acumulado oferta: W tokens`

6. **Pruebas y Validación:**
   - Añadir tests unitarios para `aiUsage` en `sanitizer.test.ts` y para `buildVaultMatchSummary`, `buildOfferAiUsage` y mapeo de alineamiento en `offersCore.test.ts`.
   - Ejecutar `npx tsc --noEmit`, `cd functions && npx tsc --noEmit`, `npx vitest run` y `npx vite build`.
   - Mover este plan a `docs/issues/done/` al finalizar.

---

## 4. Criterios de Aprobación

- [ ] **Ingesta unificada:** Desde `OfferIngestModal.tsx`, el botón **"Analizar y hacer match con IA"** (`Sparkles`) extrae campos y precalcula `honestAlignment` + `aiUsage` en una sola llamada, consumiendo `1` procesamiento (o `0` en *cache hit*).
- [ ] **Match en detalle:** Desde `OffersWorkspace.tsx`, el botón **"Hacer match con IA"** (`Sparkles`) ejecuta solo el match semántico multilingüe sobre los requisitos actuales, muestra el toast **"Match con tu historial actualizado"** / **"History match updated"** y actualiza `aiUsage.cumulativeTokens`.
- [ ] **Fallback sin cuota:** Con `remaining === 0`, el usuario puede ejecutar el fallback determinista local (`evaluateOfferAlignment`) sin bloqueo.
- [ ] **Telemetría visible:** El pie del detalle muestra `0 tokens (desde caché)` o `X tokens (prompt: Y · output: Z) · acumulado oferta: W tokens` en `--font-mono` y `--text-muted`.
- [ ] **Seguridad y build:** `firestore.rules` valida `aiUsage`, `sanitizer.ts` persiste/hidrata correctamente, y `tsc --noEmit`, `vitest` y `vite build` pasan sin errores.
