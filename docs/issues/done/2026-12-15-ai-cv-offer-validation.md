# P2: Validación de CV contra Oferta con IA (Formato/Estilo y Encaje de Fondo)

**Fecha:** 2026-12-15  
**Prioridad:** P2  
**Estado:** Pendiente de aprobación  

---

## 1. Contexto y Objetivo

Implementar en **GoalRecall** una validación asistida por IA del CV generado/seleccionado para una oferta frente al texto y requisitos de dicha oferta, integrada en la pestaña **Adaptar CV** (`OfferTailoredSelectionPanel.tsx`) de `OffersWorkspace.tsx` (con acceso directo al documento canónico que se exportará).

El análisis devolverá observaciones estructuradas, accionables y concretas en **dos frentes separados**:

1. **`formatAndStyle` (Formato, estructura y estilo):**
   - **Problemas de formato o redacción:** detección de bullets duplicados o truncados con `...`, paréntesis o listas mal cerradas/cortadas en habilidades técnicas, repetición excesiva de tecnologías o relleno genérico.
   - **Inconsistencias cronológicas o de estructura:** múltiples puestos marcados como actuales (`Actualidad` / `Present`) o solapamientos sin contexto claro, mezcla de idiomas en una misma sección o falta de claridad entre rol principal, consultoría y productos propios.
   - **Legibilidad humana y ATS:** evaluación de claridad, concisión y escaneabilidad.

2. **`offerAlignment` (Ajuste a la oferta y encaje de fondo):**
   - **Evaluación de fondo más allá de keywords sueltas:** qué pesa a favor del perfil, qué enfoque falta en la narrativa (p. ej. foco *customer-facing*, resolución de problemas ambiguos, despliegue *end-to-end* frente a arquitectura puramente interna) y qué brechas o filtros duros existen (idioma, ubicación/reubicación, visa, años de experiencia o modalidad).
   - **Distinción explícita de brechas:** separar claramente entre una **brecha real de experiencia** (*experience_gap*) y una **brecha de redacción/enfoque en el CV** (*narrative_gap* — experiencia existente en el CV que está mal enfocada o poco visible para esta oferta).

**Reglas innegociables:**
- Basar cada observación **exclusivamente** en el CV proporcionado (snapshot canónico generado para la oferta) y en el texto/requisitos de la oferta (cero inventos o inferencias no respaldadas).
- Devolver puntos concretos y accionables (referenciando secciones, puestos, bullets o requisitos reales), evitando consejos genéricos.
- Reutilizar la infraestructura existente de IA de ofertas (`offerAiInfra.ts`: auth Bearer token, cuota mensual atómica, caché por hash SHA-256 en Firestore, `gemini-2.5-flash-lite` con `temperature: 0` y `responseSchema` estricto).

---

## 2. Impacto Técnico

### Tipos compartidos (`src/types/offer.ts`)
- Definir tipos de resultado de validación:
  - `CvValidationSeverity = "critical" | "warning" | "info"`
  - `CvFormatObservation`: `{ id: string; category: "formatting" | "truncation" | "duplication" | "chronology" | "language_mix" | "role_clarity" | "ats_conciseness"; severity: CvValidationSeverity; location: string; issue: string; suggestion: string }`
  - `CvAlignmentGapType = "strength" | "narrative_gap" | "experience_gap" | "hard_filter"`
  - `CvAlignmentObservation`: `{ id: string; kind: CvAlignmentGapType; severity: CvValidationSeverity; requirementOrAspect: string; evidenceInCv: string | null; observation: string; action: string }`
  - `OfferCvValidationResult`: `{ evaluatedAt: number; cvLanguage: string; formatAndStyle: { summary: string; observations: CvFormatObservation[] }; offerAlignment: { summary: string; strengths: CvAlignmentObservation[]; narrativeGaps: CvAlignmentObservation[]; experienceGaps: CvAlignmentObservation[]; hardFilters: CvAlignmentObservation[] } }`
- Añadir campo opcional `cvValidation?: OfferCvValidationResult` en `JobOffer` y ampliar `OfferAiOperation` con `"validate_cv"`.

### Backend (`functions/src/offers/`)
- **`functions/src/offers/offerSchema.ts`:**
  - Añadir `OFFER_CV_VALIDATE_SCHEMA_VERSION`, interfaces del payload/respuesta y `OFFER_CV_VALIDATE_RESPONSE_SCHEMA` usando `Type` de `@google/genai` (estructurando `formatAndStyle` y `offerAlignment` con arrays acotados y campos obligatorios).
- **`functions/src/offers/offerAiInfra.ts`:**
  - Añadir helper de sanitización del snapshot del CV (`sanitizeCvDocumentForValidation`) para enviar únicamente lo necesario (título, resumen, experiencias con empresa/rol/fechas/bullets, habilidades, certificaciones, idiomas) acotado en tamaño para optimizar tokens.
  - Añadir helper `normalizeAndValidateCvValidation` para garantizar integridad de salida, deduplicación, límites de longitud y evitar categorías inválidas.
- **`functions/src/offers/validateCvAgainstOffer.ts` (nuevo):**
  - Cloud Function 2nd Gen (`onRequest` de `firebase-functions/v2/https`) con `{ cors: resolveAllowedOrigins(), invoker: "public", maxInstances: 10, timeoutSeconds: 45, memory: "256MiB" }`.
  - Verificación obligatoria de `admin.auth().verifyIdToken` vía `verifyOfferRequestAuth`.
  - Validación de entrada (`offerText` / `requirements` y `cvSnapshot`), limpieza determinista con `textCleaner.ts`, hash compuesto (`cvHash + offerHash + SCHEMA_VERSION`) para caché en Firestore (`parsedOfferCache` o subcolección dedicada con TTL 30 días, 0 tokens en hit).
  - Pre-check y consumo atómico de cuota mensual en `users/{uid}/usage/{YYYY-MM}` (`consumeMonthlyQuota`) usando la misma infraestructura de `matchJobOffer.ts`.
  - Prompt del sistema estricto con regla **ZERO HALLUCINATION**, separación explícita de `formatAndStyle` vs `offerAlignment`, y distinción obligatoria entre `narrative_gap` y `experience_gap`.
- **`functions/src/index.ts` & `firebase.json`:**
  - Exportar `validateCvAgainstOffer` en `functions/src/index.ts`.
  - Añadir rewrite `"/api/offers/validate-cv"` -> `function: "validateCvAgainstOffer"` en `firebase.json`.

### Seguridad (`firestore.rules`)
- Revisar `firestore.rules` (delegando a `firestore-rules-author` si se requiere modificar reglas) para permitir guardar el campo opcional `cvValidation` dentro de `/users/{userId}/offers/{offerId}` en `isValidJobOffer` / `affectedKeys().hasOnly(...)` manteniendo validación estricta de `request.auth != null && request.auth.uid == userId`.

### Frontend (`src/features/offers/` & `src/features/cv-export/`)
- **`src/features/offers/services/offerAiParser.ts`:**
  - Añadir `validateCvAgainstOfferWithAi(params)` apuntando a `resolveOfferEndpoint("validateCvAgainstOffer", "/api/offers/validate-cv")` con ID Token de Firebase Auth, manejo de errores tipados y actualización de cuota/uso de tokens.
- **`src/features/offers/components/OfferCvValidationPanel.tsx` (nuevo):**
  - Componente presentacional con dos secciones/frentes claramente separados:
    1. **Formato, estructura y estilo (`formatAndStyle`)**: badges por severidad, ubicación exacta en el CV (`location`), problema detectado y acción concreta.
    2. **Ajuste a la oferta y encaje de fondo (`offerAlignment`)**: bloques diferenciados para *Qué pesa a favor*, *Brechas de redacción/enfoque* (corregibles editando el CV), *Brechas reales de experiencia* y *Filtros duros* (idioma, ubicación, visa, modalidad, años).
  - Botón para ejecutar / re-evaluar la validación, estado de carga, indicador de frescura (si el usuario cambió la selección del CV tras la última validación), y estado vacío / sin oferta con texto suficiente.
- **`src/features/offers/components/OfferTailoredSelectionPanel.tsx` y `OffersWorkspace.tsx`:**
  - Integrar la acción/panel de validación en la pestaña **Adaptar CV** (`cv_selection`), construyendo el snapshot canónico actual mediante `buildCanonicalCvDocumentForOffer` (`offerToCvExportBridge.ts`) para validar exactamente el CV que el usuario va a exportar (respetando `draftSelection` actual, incluyendo ediciones no guardadas aún o indicando guardar/validar).
  - Persistir `cvValidation` en la oferta (y mostrar consumo de tokens / caché de forma consistente con `OffersWorkspace.tsx`).

---

## 3. Plan de Pasos Detallado

1. **Contratos y tipos (`src/types/offer.ts` y `functions/src/offers/offerSchema.ts`):**
   - Definir las interfaces de `OfferCvValidationResult`, `CvFormatObservation` y `CvAlignmentObservation`.
   - Crear `OFFER_CV_VALIDATE_RESPONSE_SCHEMA` y `OFFER_CV_VALIDATE_SCHEMA_VERSION`.
2. **Backend IA (`functions/src/offers/`):**
   - Añadir sanitizador de `CvExportDocument` y normalizador de respuesta en `offerAiInfra.ts`.
   - Implementar `validateCvAgainstOffer.ts` (Gen 2 `onRequest`, auth, cache por hash, cuota mensual, prompt estricto anti-alucinación).
   - Exportar la función en `functions/src/index.ts` y registrar rewrite en `firebase.json`.
   - Añadir tests unitarios en `functions/src/offers/` para sanitización/normalización y casos borde.
3. **Reglas de Firestore (`firestore.rules`):**
   - Delegar a `firestore-rules-author` la actualización de `firestore.rules` para admitir `cvValidation` en `/users/{userId}/offers/{offerId}`.
4. **Cliente y UI (`src/features/offers/`):**
   - Implementar `validateCvAgainstOfferWithAi` en `offerAiParser.ts`.
   - Crear `OfferCvValidationPanel.tsx` con la vista separada en `formatAndStyle` y `offerAlignment` (distinguiendo `narrative_gap` vs `experience_gap` vs `hard_filter`).
   - Integrar el panel en `OfferTailoredSelectionPanel.tsx` y cablear el handler y persistencia en `OffersWorkspace.tsx` usando `buildCanonicalCvDocumentForOffer`.
   - Añadir tests unitarios de lógica/renderizado del panel o bridge si aplica.
5. **Validación final:**
   - Ejecutar `npx tsc --noEmit` (raíz y `functions/`), `npx vite build`, y tests unitarios relevantes (`vitest`).

---

## 4. Criterios de Aceptación

- [ ] Desde la pestaña **Adaptar CV** de una oferta, el usuario puede lanzar la validación de su CV seleccionado/generado contra la oferta actual.
- [ ] El backend (`validateCvAgainstOffer`) verifica Firebase Auth, respeta cuota mensual y caché por hash, usa `firebase-functions/v2/https` con `admin.apps.length` check y `responseSchema` estricto.
- [ ] La respuesta y la UI presentan dos frentes claramente separados: `formatAndStyle` y `offerAlignment`.
- [ ] `formatAndStyle` detecta e informa con ubicación concreta problemas reales presentes en el CV (bullets duplicados/truncados con `...`, paréntesis/listas cortadas, repetición, múltiples `Actualidad`, mezcla de idiomas, claridad entre rol principal/consultoría/productos propios, legibilidad ATS).
- [ ] `offerAlignment` evalúa fortalezas, enfoque narrativo faltante y filtros duros (idioma, ubicación/reubicación, visa, años, modalidad), distinguiendo explícitamente entre brecha real de experiencia y brecha de redacción/enfoque.
- [ ] Ninguna observación inventa datos ausentes en el CV o en la oferta; los resultados se persisten en la oferta (`firestore.rules` actualizadas).
- [ ] `npx tsc --noEmit`, `npx vite build` y los tests pasan sin errores.
