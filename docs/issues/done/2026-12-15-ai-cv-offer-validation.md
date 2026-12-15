# Plan P2: Precisión y alineación de validación IA del CV y matching de oferta

## 1. Contexto y Objetivo
La validación IA del CV contra la oferta (`validateCvAgainstOffer`) y el matching previo (`buildVaultMatchSummary`) presentan falsos positivos, omisiones y desfases respecto al PDF exportado debido a:

1. **Truncamiento artificial previo a la validación:** `sanitizeCvSnapshotForValidation` recorta con `clampStr` (`slice(0, maxLen)`) los bullets a 350 chars, `experience.summary` a 400 chars, `summary` a 1500 chars y `skills` a 60 ítems (60 chars), mientras `VALIDATE_CV_SYSTEM_INSTRUCTION` pide detectar truncamientos —provocando falsos críticos por cortes hechos por el propio backend. **No debe truncarse contenido válido del CV al generar/auditar**; el ajuste y depuración de contenido pertenece a la instancia de **Bitácora**.
2. **Cortes ciegos en el matching del historial:** `buildVaultMatchSummary` y `sanitizeVaultMatchSummary` cortan `skills` por orden alfabético en 60 ítems y `logs` por `id` en 60 ítems, dejando fuera habilidades o logros relevantes (p. ej. `Python`, `TypeScript`, `LLMs`, `Claude`, `MCP`) y marcándolos como faltantes.
3. **Desfase de snapshot y contexto temporal:** `buildCvValidationSnapshotFromDocument` envía `flatSkills` sin `skillGroups`, las validaciones desde el modal (`CvExportModal.tsx`) se quedan en estado local sin distinguir claramente que corresponden al borrador/edición local frente a la oferta guardada, y `validateCvAgainstOffer.ts` no inyecta la fecha actual (`TODAY_DATE`), no audita orden cronológico inverso explícitamente ni respeta adecuadamente `parallelRoleLabel`.
4. **Calibración de severidades (`narrativeGaps`):** Pedir hasta 6 `narrativeGaps` sin criterios estrictos entre `warning`, `info` y `[]` (cuando el encaje ya es sólido) genera alertas `Atención` de relleno (p. ej., keywords de AWS o TDD).

**Objetivo:** Mantener normalización segura sin truncamientos destructivos, priorizar el matching frente a la oferta sin descartes ciegos, alinear el snapshot validado con el PDF exportado (`skillGroups`), mantener clara la frontera entre estado local del modal y persistencia en la oferta, inyectar `TODAY_DATE` y reglas claras de cronología/paralelismo/severidad en la validación IA, y cubrir todo con tests unitarios.

---

## 2. Impacto Técnico

### Archivos y símbolos afectados
- **`functions/src/offers/offerAiInfra.ts`**:
  - `sanitizeCvSnapshotForValidation` (líneas 706-779): mantener normalización segura de strings (`trim`, limpieza de caracteres de control/invisibles) sin truncar contenido válido del CV ni cortar a mitad de palabra (`bullets`, `summary`, `experiences[].summary`, `skills`, `technologies`); si en algún extremo hiciera falta acotar por seguridad/token budget, usar un umbral amplio sin cortes silenciosos ni a mitad de palabra.
  - `sanitizeVaultMatchSummary` (líneas 251-326): ampliar umbrales y evitar descartes ciegos por orden alfabético o `id`.
- **`functions/src/offers/offerSchema.ts`** / **`src/types/index.ts`**:
  - Revisar `CvValidationSnapshotInput` / `CvValidationSnapshotPayload` para soportar `skillGroups` opcional cuando `groupSkillsByCategory` esté activo.
- **`functions/src/offers/validateCvAgainstOffer.ts`**:
  - `promptPayload` (líneas 213-228): inyectar `TODAY_DATE` (fecha ISO actual) para evaluar fechas futuras de forma determinista.
  - `VALIDATE_CV_SYSTEM_INSTRUCTION` (líneas 39-60):
    - Exigir validación de orden cronológico inverso en `chronology`.
    - Respetar `parallelRoleLabel` y roles paralelos legítimos sin marcarlos como solapamientos inválidos.
    - Calibrar `narrativeGaps` para usar `warning` únicamente en ausencias centrales al rol, degradar sugerencias de énfasis/keywords a `info` y devolver `[]` cuando el encaje ya sea sólido.
- **`src/features/offers/services/offerAiParser.ts`**:
  - `buildVaultMatchSummary` (líneas 141-219): priorizar primero los ítems (`skills`, `experiences`, `logs`) que hacen match con los términos/requisitos de la oferta (cuando haya contexto de oferta) y mantener el resto sin descartarlos a ciegas por orden alfabético (`skills.slice(0, 60)`) o por `id` (`logs.slice(0, 60)`), con un umbral amplio que cubra el historial real.
  - `buildCvValidationSnapshotFromDocument` (líneas 300-332): incluir `skillGroups` cuando `doc.groupSkillsByCategory` esté activo para que el validador vea la misma estructura que el PDF.
- **`src/features/cv-export/components/CvExportModal.tsx`** y **`src/features/offers/components/OffersWorkspace.tsx`**:
  - Mantener la frontera clara: la validación ejecutada sobre ediciones locales/borrador en `CvExportModal` permanece en estado local del modal (sin abrir escrituras `updateDoc` ambiguas hacia la oferta), mostrando claramente si corresponde a un borrador/edición local distinto al estado guardado o al PDF exportado; la persistencia en la oferta sigue gestionándose en `OffersWorkspace`.
- **Tests**:
  - `functions/src/offers/offerCvValidation.test.ts`
  - `src/features/offers/services/offersCore.test.ts`

---

## 3. Plan de Pasos Detallado

1. **Snapshot con normalización segura y sin truncamiento destructivo (`offerAiInfra.ts`, `offerSchema.ts`, `src/types/index.ts`)**
   - Actualizar `sanitizeCvSnapshotForValidation` para normalizar strings de forma segura (`trim`, eliminar caracteres de control/invisibles) sin truncar contenido válido del CV ni cortar a mitad de palabra en `summary`, `bullets`, `experience.summary` o `skills` (usando solo un límite de seguridad extremo si hiciera falta por token budget, sin cortes silenciosos).
   - Añadir soporte opcional para `skillGroups` en el contrato del snapshot de validación.
2. **Matching priorizado sin pérdida silenciosa (`offerAiParser.ts`, `offerAiInfra.ts`)**
   - Actualizar `buildVaultMatchSummary` (aceptando opcionalmente texto/requisitos de la oferta) y `sanitizeVaultMatchSummary` para priorizar primero los ítems (`skills`, `experiences`, `logs`) que hacen match con los términos/requisitos de la oferta y conservar el resto con un umbral amplio sin descartes ciegos por orden alfabético o `id`.
3. **Validación IA, `TODAY_DATE`, Cronología y Severidades (`validateCvAgainstOffer.ts`)**
   - Inyectar `TODAY_DATE` en `promptPayload`.
   - Actualizar `VALIDATE_CV_SYSTEM_INSTRUCTION` con reglas explícitas de orden cronológico inverso, respeto a `parallelRoleLabel`, y calibración estricta de `narrativeGaps` (`warning` vs `info` vs `[]`).
4. **Alineación de Snapshot y UI (`offerAiParser.ts`, `CvExportModal.tsx`, `OffersWorkspace.tsx`)**
   - Incluir `skillGroups` en `buildCvValidationSnapshotFromDocument` cuando `doc.groupSkillsByCategory` esté activo.
   - En `CvExportModal.tsx` y `OffersWorkspace.tsx`, dejar explícito cuándo la validación corresponde a un borrador/edición local no persistida (estado local del modal, sin `updateDoc` implícitos) vs. la validación persistida en la oferta.
5. **Tests y Verificación**
   - Añadir/actualizar tests unitarios en `functions/src/offers/offerCvValidation.test.ts` y `src/features/offers/services/offersCore.test.ts`.
   - Ejecutar `npx tsc --noEmit`, tests (`npx vitest run` y tests de `functions`) y `npx vite build`.
   - Al completar y validar, mover el plan a `docs/issues/done/`.

---

## 4. Criterios de Aceptación
- `sanitizeCvSnapshotForValidation` limpia caracteres de control y normaliza espacios sin truncar contenido válido del CV ni cortar a mitad de palabra.
- `buildVaultMatchSummary` y `sanitizeVaultMatchSummary` priorizan coincidencias con la oferta y no descartan silenciosamente skills o logs relevantes por corte alfabético o por `id`.
- `validateCvAgainstOffer` envía `TODAY_DATE`, audita orden cronológico inverso, respeta `parallelRoleLabel` y calibra `narrativeGaps` (`warning` solo para ausencias centrales al rol).
- `buildCvValidationSnapshotFromDocument` incluye `skillGroups` cuando `groupSkillsByCategory` está activo, y `CvExportModal` / `OffersWorkspace` distinguen claramente validaciones locales de borrador/edición (sin `updateDoc` implícitos) frente al estado guardado de la oferta.
- `npx tsc --noEmit`, suite de tests y `npx vite build` pasan sin errores tras el último cambio.
