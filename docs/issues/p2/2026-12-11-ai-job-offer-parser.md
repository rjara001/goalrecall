# P1: Extracción / Parsing de Ofertas de Empleo con IA (Token-Optimized)

**Fecha:** 2026-12-11  
**Prioridad:** P1  
**Estado:** En progreso  

---

## 1. Contexto y Objetivo

Implementar el módulo de **Extracción / Parsing de Ofertas de Empleo con IA** en **GoalRecall** con foco central en:
- Minimizar el consumo de tokens mediante limpieza determinista previa, caché por hash SHA-256 en Firestore, Structured Outputs (`responseSchema` estricto) con `gemini-2.5-flash-lite` y `temperature: 0`.
- Presentar al usuario una interfaz simple basada en **procesamientos disponibles este mes (`X de Y`)**, ocultando tecnicismos de tokens en la UI mientras se auditan estrictamente en backend (`promptTokensUsed`, `outputTokensUsed`, `totalTokensUsed`, `monthlyTokenCap`).
- Permitir al usuario revisar y editar todos los campos autorrellenados antes de guardar la oferta, y continuar con carga manual si agota su cuota mensual.

---

## 2. Impacto Técnico

### Backend (`functions/src/offers/`)
- `functions/src/offers/textCleaner.ts`:
  - Normalización de saltos de línea, tabulaciones, caracteres invisibles/zero-width y espacios repetidos.
  - Eliminación de boilerplate típico de portales (LinkedIn, InfoJobs, Wellfound, Greenhouse, Lever, Workday): botones de Apply/Postular/Guardar, avisos legales de igualdad de oportunidades al final, disclaimers de cookies y footers repetitivos.
  - Recorte duro seguro a **10.000 caracteres** preservando cabecera (8.000) + cola (2.000).
  - Validación de longitud mínima (< 80 caracteres).
  - Hash determinista `sha256(cleanedText + ":" + SCHEMA_VERSION)`.
- `functions/src/offers/offerSchema.ts`:
  - Tipos `ParsedJobOffer`, `OfferParserQuota`, `ParseJobOfferResponse`, `SCHEMA_VERSION`, y `responseSchema` estricto usando `Type` de `@google/genai`.
- `functions/src/offers/parseJobOffer.ts`:
  - Cloud Function 2nd Gen (`onRequest` from `firebase-functions/v2/https`) con `cors: true`, `invoker: "public"`, `maxInstances: 10`, `timeoutSeconds: 30`, `memory: "256MiB"`.
  - Verificación obligatoria de Firebase Auth (`Bearer <idToken>`) y App Check opcional/verificado si está presente.
  - Base de datos Firestore configurada: `ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181`.
  - Capa 2: Lectura de caché `parsedOfferCache/{hash}` con TTL de 30 días (0 tokens, sin descontar procesamiento).
  - Capa 3: Llamada a `@google/genai` con `gemini-2.5-flash-lite` (configurable vía `OFFER_PARSER_MODEL`), `temperature: 0`, `responseMimeType: "application/json"`, `responseSchema` estricto e instrucción de sistema mínima.
  - Capa 4: Control atómico de cuota en `users/{uid}/usage/{YYYY-MM}` (`runTransaction`) verificando `offerParsesUsed < offerParsesLimit` (default `15`, env `MONTHLY_OFFER_PARSE_LIMIT`) y `totalTokensUsed < monthlyTokenCap` (default `75000`, env `MONTHLY_OFFER_TOKEN_CAP`), incrementando contador y tokens reales de `response.usageMetadata` solo en llamadas reales al LLM.
- `functions/src/index.ts`:
  - Exportar `parseJobOffer`.
- `firebase.json`:
  - Rewrite `"/api/offers/parse" -> function: "parseJobOffer"`.

### Seguridad (`firestore.rules`)
- `users/{userId}/usage/{period}`: `allow get, list: if isOwner(userId); allow write: if false;`.
- `parsedOfferCache/{hash}`: `allow read, write: if false;`.
- Ampliar `isValidJobOffer` y `update` `affectedKeys().hasOnly(...)` en `/users/{userId}/offers/{offerId}` para soportar campos estructurados adicionales (`publishedAt`, `seniority`, `benefits`, `highlights`, `redFlags`, `stack`, `salaryRaw`) cuando el usuario guarda la oferta editada.

### Frontend (`src/`)
- `src/types/offer.ts` y `src/utils/firestore/sanitizer.ts`:
  - Extender `JobOffer` con campos opcionales (`publishedAt`, `seniority`, `stack`, `benefits`, `highlights`, `redFlags`, `salaryRaw`) y sanitización segura.
- `src/features/offers/services/offerAiParser.ts`:
  - Cliente HTTP hacia `/api/offers/parse` con Firebase ID Token + lectura de cuota mensual actual desde `users/{uid}/usage/{YYYY-MM}` (para mostrar `X de Y` incluso antes del primer análisis).
- `src/features/offers/components/OfferIngestModal.tsx` y `src/features/offers/components/OfferMetadataEditor.tsx`:
  - Bloque superior en el formulario de ingreso de oferta con:
    - Textarea para pegar texto crudo de la oferta + contador sutil de caracteres y aviso automático si excede 10.000 caracteres.
    - Botón **"Analizar oferta"** (deshabilitado si `remaining === 0` o texto vacío).
    - Indicador simple: **"Procesamientos disponibles este mes: X de Y"**.
    - Autorrellenado de campos estructurados editables (Fecha publicación, Rol, Empresa, Modalidad, Ubicación, Salario, Stack como tags editables, Beneficios, Puntos clave/Highlights, Red flags) antes de guardar.
    - Flujo manual siempre disponible si se agota la cuota.

### Tests
- `functions/src/offers/textCleaner.test.ts`: Tests unitarios para limpieza de boilerplate, recorte 8000+2000, rechazo < 80 chars y consistencia de hash SHA-256.

---

## 3. Plan Paso a Paso

1. Crear el plan en `docs/issues/p1/2026-12-11-ai-job-offer-parser.md`.
2. Implementar `functions/src/offers/textCleaner.ts`, `offerSchema.ts`, `parseJobOffer.ts` y exportar `parseJobOffer` en `functions/src/index.ts`.
3. Añadir tests unitarios en `functions/src/offers/textCleaner.test.ts` y ejecutarlos.
4. Actualizar `firestore.rules` y `firebase.json`.
5. Actualizar `src/types/offer.ts`, `src/utils/firestore/sanitizer.ts`, crear `src/features/offers/services/offerAiParser.ts` y actualizar `OfferIngestModal.tsx` / `OfferMetadataEditor.tsx` / `OffersWorkspace.tsx`.
6. Validar `npm --prefix functions run build`, `npx tsc --noEmit`, `npx vite build` y tests.
7. Desplegar `functions:parseJobOffer,firestore:rules` en `goalrecall-bb4d0` y mover el plan a `docs/issues/done/`.

---

## 4. Criterios de Aceptación

- [ ] Pipeline de 4 capas implementado en `functions/src/offers/` (`textCleaner.ts`, `offerSchema.ts`, `parseJobOffer.ts`).
- [ ] Hits de caché en `parsedOfferCache/{hash}` (TTL 30 días) no consumen tokens ni descuentan procesamientos.
- [ ] Cuota mensual y techo duro de tokens auditados atómicamente en `users/{uid}/usage/{YYYY-MM}`.
- [ ] `firestore.rules` bloquea escrituras desde cliente en `usage` y todo acceso directo a `parsedOfferCache`.
- [ ] UI en **Oferta** muestra **"Procesamientos disponibles este mes: X de Y"** sin jerga técnica de tokens, autorrellena campos editables y permite flujo manual si `remaining === 0`.
- [ ] Tests unitarios de `textCleaner.ts`, `npm --prefix functions run build`, `npx tsc --noEmit` y `npx vite build` pasan sin errores.
- [ ] Despliegue exitoso de `functions:parseJobOffer` y `firestore:rules` en `goalrecall-bb4d0`.
