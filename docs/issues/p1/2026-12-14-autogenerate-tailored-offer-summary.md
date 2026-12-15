# Plan P1: Autogeneración de resumen de perfil adaptado a la oferta (`tailoredSummary`)

## Contexto y Objetivo
Actualmente, al analizar y hacer match de una oferta laboral con IA (`parseJobOffer` con `vaultSummary` o `matchJobOffer`), GoalRecall extrae los metadatos/requisitos de la vacante y clasifica el alineamiento honesto (`matched`, `partial`, `gap`), pero no genera un borrador de **Perfil Profesional / Introducción adaptada a la oferta** (`tailoredSummary`).

El objetivo es generar automáticamente un borrador conciso de `tailoredSummary` dentro de la **misma llamada unificada de Structured Outputs** (`parse_and_match` y `match`), sin llamadas adicionales de IA, integrado en la caché SHA-256 (`parsedOfferCache/{hash}`) y respetando la cuota mensual (`users/{uid}/usage/{period}`), bajo **regla estricta de cero alucinaciones** (usando únicamente experiencias, logros, skills, certificaciones e idiomas reales presentes en `VAULT_SUMMARY`). Además, el usuario podrá revisar/editar este borrador en la ingesta y detalle de la oferta y aplicarlo opcionalmente al exportar el CV enfocado, manteniendo **intacto** el resumen base del perfil/CV (`user.bio` / `storedCv.summary`) cuando no se aplique o tras editarlo para una oferta.

---

## Impacto Técnico

### Colecciones de Firestore afectadas
- `/users/{userId}/offers/{offerId}`: nuevo campo opcional `tailoredSummary` (`string`, `0..4000` caracteres), limpiado con `deleteField()` en updates cuando queda vacío/`undefined`.
- `/parsedOfferCache/{hash}` (solo Cloud Functions vía `firebase-admin`): almacena `tailoredSummary` junto con `offer` y/o `alignment` bajo nuevas versiones de esquema (`2026-12-14.parse_and_match.v2` y `2026-12-14.match.v2`).
- `/users/{userId}` y `/users/{userId}/cv/{cvDocId}`: **sin mutaciones** (solo lectura del resumen base).

### Archivos involucrados
1. **Tipos, sanitización y reglas de seguridad:**
   - `src/types/offer.ts` (`JobOffer.tailoredSummary`, `ParseJobOfferResponse.tailoredSummary`, `MatchJobOfferResponse.tailoredSummary`; reexportado desde `src/types/index.ts`).
   - `src/utils/firestore/sanitizer.ts` (`buildJobOfferFields`, `docToJobOffer`).
   - `firestore.rules` (`isValidJobOffer` y `allow update` en `match /offers/{offerId}` — edición delegada al subagente especialista `firestore-rules-author`).
2. **Backend Cloud Functions (2nd Gen - `functions/src/offers/`):**
   - `functions/src/offers/offerSchema.ts` (`OFFER_PARSE_AND_MATCH_SCHEMA_VERSION`, `OFFER_MATCH_SCHEMA_VERSION`, `OFFER_MATCH_RESPONSE_SCHEMA`, `OFFER_PARSE_AND_MATCH_RESPONSE_SCHEMA`, tipos `ParseJobOfferResponse` / `MatchJobOfferResponse`).
   - `functions/src/offers/offerAiInfra.ts` (`normalizeTailoredSummary` con acotación de longitud, limpieza y guardia anti-alucinación cuando la bóveda no tiene evidencia).
   - `functions/src/offers/parseJobOffer.ts` (`PARSE_AND_MATCH_SYSTEM_INSTRUCTION`, lectura/escritura de `tailoredSummary` en `parsedOfferCache` y payload HTTP).
   - `functions/src/offers/matchJobOffer.ts` (`MATCH_ONLY_SYSTEM_INSTRUCTION`, inclusión de `offerRole` y `offerSummary` normalizados en `computeCompositeHash`, lectura/escritura de `tailoredSummary` en `parsedOfferCache` y payload HTTP).
3. **Frontend — Ingesta, Workspace de Ofertas y Exportación de CV:**
   - `src/features/offers/services/offerAiParser.ts` (`buildVaultMatchSummary` con fallback a `user.bio` cuando `storedCv.summary` no está definido; tipado de `tailoredSummary` en respuestas).
   - `src/features/offers/services/honestAlignmentEngine.ts` (no copiar `user.bio`/`storedCv.summary` por defecto dentro de `suggestedSelection.targetSummary`, dejando `targetSummary` solo para overrides explícitos por oferta).
   - `src/features/offers/components/OfferIngestModal.tsx` (mostrar y permitir editar/limpiar el borrador `tailoredSummary` autogenerado antes de crear la oferta).
   - `src/features/offers/components/OfferHonestReviewPanel.tsx`, `src/features/offers/components/OfferTailoredSelectionPanel.tsx` y `src/features/offers/components/OffersWorkspace.tsx` (persistir `tailoredSummary` al recalcular match con IA, mostrar bloque de revisión/edición en el detalle de la oferta y acciones rápidas para aplicar el resumen adaptado a `tailoredSelection.targetSummary` o restaurar el resumen base).
   - `src/features/cv-export/types.ts`, `src/features/cv-export/services/cvExportBuilder.ts` y `src/features/cv-export/components/CvExportModal.tsx` (preservar el resumen base intacto por defecto si `tailoredSelection.targetSummary` no fue aplicado, exponer `tailoredSummary` y `baseSummary` en `offerContext` / opciones de `buildInitialCvExportDraft`, y ofrecer en `CvExportModal` botones de 1 clic para aplicar la sugerencia adaptada o volver al resumen base sin tocar el perfil guardado).
4. **Tests unitarios:**
   - `src/utils/firestore/sanitizer.test.ts`
   - `functions/src/offers/offerTailoredSummary.test.ts` (o extensión en tests de `functions/src/offers/`)
   - `src/features/offers/services/offersCore.test.ts`
   - `src/features/cv-export/services/cvExport.test.ts`

---

## Plan de Pasos Detallado

1. **Extender modelo `JobOffer`, sanitizador y `firestore.rules`:**
   - Añadir `tailoredSummary?: string` en `JobOffer`, `ParseJobOfferResponse` y `MatchJobOfferResponse` (`src/types/offer.ts`).
   - En `src/utils/firestore/sanitizer.ts`:
     - En `buildJobOfferFields`: sanitizar `tailoredSummary` con `optionalTrimmedString(offer.tailoredSummary, 4000)`; si existe incluirlo, y si es `isUpdate` y viene vacío/`undefined` emitir `deleteField()`.
     - En `docToJobOffer`: hidratar `tailoredSummary: optionalTrimmedString(raw.tailoredSummary, 4000)`.
   - Actualizar `firestore.rules` (vía `firestore-rules-author`) agregando `'tailoredSummary'` a `isValidJobOffer` (`0..4000` chars) y a `affectedKeys().hasOnly(...)` en `match /offers/{offerId}`.

2. **Extender Structured Outputs, prompts anti-alucinación y caché SHA-256 en `functions/src/offers/`:**
   - Incrementar `OFFER_PARSE_AND_MATCH_SCHEMA_VERSION` (`2026-12-14.parse_and_match.v2`) y `OFFER_MATCH_SCHEMA_VERSION` (`2026-12-14.match.v2`) para invalidar entradas de caché previas sin `tailoredSummary`.
   - Crear `OFFER_MATCH_RESPONSE_SCHEMA` (con `matched`, `partial`, `gap`, `tailoredSummary`) y añadir `tailoredSummary: { type: Type.STRING, nullable: true }` en `OFFER_PARSE_AND_MATCH_RESPONSE_SCHEMA`.
   - Implementar `normalizeTailoredSummary(raw: unknown, vault: VaultMatchSummary): string | undefined` en `offerAiInfra.ts`:
     - Normaliza espacios, acota estrictamente a `<= 800` caracteres (2–4 oraciones ágiles para ATS, mientras `sanitizer.ts` y `firestore.rules` permiten hasta `4000` caracteres para edición manual) y devuelve `undefined` si la cadena es muy corta (`< 20` chars) o si `vault` carece por completo de evidencia real (`experiences`, `logs`, `skills`, `certifications` y `cvSummary` vacíos).
   - Actualizar `PARSE_AND_MATCH_SYSTEM_INSTRUCTION` y `MATCH_ONLY_SYSTEM_INSTRUCTION` con reglas explícitas para `tailoredSummary`:
     - 2 a 4 oraciones concisas orientadas a ATS (sin pronombres en primera persona como "Yo"/"I"), en el idioma principal de la oferta (o del CV si la oferta es ambigua).
     - Priorizar rol, stack cubierto (`matched`/`partial` real) e impactos reales de `VAULT_SUMMARY`.
     - **Prohibición estricta** de mencionar tecnologías en `gap`, empresas, años de experiencia, certificaciones o métricas inexistentes en `VAULT_SUMMARY`.
   - En `matchJobOffer.ts`, incluir `offerRole` y `offerSummary` normalizados en `computeCompositeHash` junto con `mode`, `schemaVersion`, `requirements` y `vaultSummary`.
   - Persistir y devolver `tailoredSummary` tanto en ejecución fresca como en *cache hit* (`cached: true`, `0` tokens, `0` cuota consumida) en `parseJobOffer` y `matchJobOffer`.

3. **Mapear en ingesta y detalle de oferta (`OfferIngestModal` y `OffersWorkspace`):**
   - En `offerAiParser.ts`, hacer que `buildVaultMatchSummary` use `vault.storedCv?.summary || vault.user?.bio` (recortado a `1000` chars) como `cvSummary` para que usuarios con perfil en `user.bio` sin CV importado también aporten contexto base verificable.
   - En `honestAlignmentEngine.ts`, dejar `suggestedSelection.targetSummary` como `existingOffer?.tailoredSelection?.targetSummary || existingOffer?.tailoredCv?.targetSummary || undefined` para distinguir limpiamente entre resumen base del usuario y override explícito de la oferta.
   - En `OfferIngestModal.tsx`, capturar `result.tailoredSummary`, exponerlo como campo editable dentro de los campos estructurados ("Resumen de perfil adaptado sugerido por IA") y guardarlo en `newOffer.tailoredSummary`.
   - En `OffersWorkspace.tsx`:
     - Al ejecutar `handleRecalculateAlignment` con IA, actualizar `tailoredSummary: result.tailoredSummary ?? currentOffer.tailoredSummary`.
     - En `OfferHonestReviewPanel.tsx`, mostrar tarjeta del borrador `tailoredSummary` (si existe o para redactarlo/editarlo), permitiendo editar y guardar el borrador en la oferta o aplicarlo con 1 clic a `tailoredSelection.targetSummary`.
     - En `OfferTailoredSelectionPanel.tsx`, añadir controles rápidos junto a "Resumen profesional enfocado" para **"Usar resumen adaptado IA"** (`offer.tailoredSummary`) y **"Restaurar resumen base"** (`user.bio || storedCv.summary`), sin mutar `user` ni `storedCv`.

4. **Integrar sugerencia no destructiva en exportación de CV (`cvExportBuilder.ts` y `CvExportModal.tsx`):**
   - Extender `CvExportDraft.offerContext` (`src/features/cv-export/types.ts`) con `tailoredSummary?: string` y `baseSummary?: string`.
   - En `buildInitialCvExportDraft` (`cvExportBuilder.ts`):
     - Añadir opción opcional `useTailoredSummary?: boolean`.
     - Si la oferta tiene `tailoredSelection.targetSummary` (o `tailoredCv.targetSummary`) aplicado explícitamente, usar ese texto; si `useTailoredSummary === true`, usar `offer.tailoredSummary || baseSummary`; en caso contrario, mantener `baseSummary` (`user?.bio || storedCv?.summary || ""`) intacto por defecto y poblar `offerContext.tailoredSummary` y `offerContext.baseSummary`.
   - En `CvExportModal.tsx`:
     - Cuando `draft.offerContext?.tailoredSummary` exista, mostrar en la pestaña `Encabezado` (y un aviso compacto contextual si aún no está aplicado) acciones de 1 clic para **"Aplicar resumen adaptado a la oferta"** y **"Usar resumen base del CV"**, manteniendo editable `draft.summary` solo para el documento exportado sin alterar jamás `user.bio` ni `storedCv.summary`.

5. **Tests unitarios y validación integral:**
   - `src/utils/firestore/sanitizer.test.ts`: serialización, truncado (`4000` chars), hidratación (`docToJobOffer`) y limpieza con `deleteField()` de `tailoredSummary`.
   - `functions/src/offers/offerTailoredSummary.test.ts` (ejecutable con `bun test` y `node --test`): validación de `normalizeTailoredSummary` (bóveda vacía devuelve `undefined`, recorte/sanitización) y sensibilidad del hash SHA-256 (`computeCompositeHash`) ante cambios en versión de esquema, oferta y `vaultSummary`.
   - `src/features/offers/services/offersCore.test.ts` y `src/features/cv-export/services/cvExport.test.ts`: verificar que `buildInitialCvExportDraft` / `buildCanonicalCvDocumentForOffer` mantienen el resumen base intacto cuando `tailoredSummary` solo es sugerencia no aplicada, aplican `tailoredSummary` cuando se activa `useTailoredSummary` o `tailoredSelection.targetSummary`, y jamás mutan `UserProfile.bio` ni `ExtractedCvData.summary`.
   - Ejecutar `npx tsc --noEmit`, `npm run lint:functions`, `bun test` (`npm test`) y `npx vite build`.
   - Mover el archivo del plan a `docs/issues/done/2026-12-14-autogenerate-tailored-offer-summary.md` al concluir Paso 3.

---

## Criterios de Aceptación
- [x] `parseJobOffer` (modo `parse_and_match`) y `matchJobOffer` devuelven `tailoredSummary` en la misma llamada de IA, sin llamadas extra, respaldado únicamente por datos de `VAULT_SUMMARY` y acotado a `<= 800` caracteres.
- [x] Un *cache hit* SHA-256 en `parsedOfferCache` devuelve también `tailoredSummary` con `cached: true`, `0` tokens y `0` consumo de cuota mensual.
- [x] `JobOffer.tailoredSummary` se persiste, hidrata y limpia (`deleteField()`) cumpliendo `sanitizer.ts` y `firestore.rules` (`0..4000` chars).
- [x] El usuario puede revisar y editar `tailoredSummary` en la ingesta y en el detalle de la oferta, y aplicarlo o revertirlo al resumen base en `Adaptar CV` y `CvExportModal`.
- [x] El perfil base (`user.bio`) y el CV base (`storedCv.summary`) permanecen intactos en todo momento.
- [x] `npx tsc --noEmit`, `npm run lint:functions`, tests unitarios de la funcionalidad y `npx vite build` pasan sin errores.
