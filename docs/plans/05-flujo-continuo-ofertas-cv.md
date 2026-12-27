# Plan 05: Flujo continuo Ofertas → CV (agnóstico al dominio)

**Fecha:** 2026-12-26  
**Estado:** Implementado (`npm run lint`, `npm run lint:functions` y `npm run build` en verde; pendiente `bun test` en entorno con `bun` instalado)

## Objetivo de producto y UX
Rediseñar el flujo de **Ofertas → CV** en una sola vista continua con un stepper de progreso `(1) Oferta -> (2) Intersección -> (3) Re-redactar -> (4) Salida` (sin pestañas ni pantallas aisladas), agnóstico al dominio (no limitado a IT/software) y respaldado por un único snapshot canónico, ocultando la fontanería de IA/cuotas de la navegación principal y manteniendo intacta la bóveda base.

---

## 1. Contratos agnósticos al dominio y fix `cert-1`
- **`src/types/offerFlow.ts`** (re-exportado desde `src/types/index.ts`):
  - `Signal`: `{ id, label, category: 'competencia' | 'dominio' | 'entorno' | 'habilitacion', weight: 'direct' | 'preferred' }`
  - `HighlightSpan`: `{ experienceId?, logId?, start, end, matchLevel: 'direct' | 'adjacent' | 'dimmed', signalId }`
  - `OfferDraft`: `{ baseVaultRef, overrides, visibility, exportName, language: 'ES' | 'EN', parallelResolution? }`
  - `CanonicalOfferCvSnapshot`: único snapshot canónico que alimenta conteo/lente de intersección, vista previa en vivo, modo texto limpio y exportadores (`PDF` / `DOCX` / `MD`).
- **Fix en origen de `cert:cert-1` vs `cert-1`:**
  - `src/features/cv-export/types.ts` y `src/features/cv-export/services/cvExportBuilder.ts`: `CvExportCertItem` expone `rawId` sin prefijo manteniendo `cert:` / `cvcert:` para `CvExportModal`.
  - `src/features/offers/services/offerAiParser.ts` (`buildVaultMatchSummary`) y `src/features/offers/services/honestAlignmentEngine.ts` usan `c.rawId || c.id` para emitir el ID limpio (`"cert-1"`).

## 2. Motor de señales y snapshot canónico
- **`src/features/offers/services/signalIntersectionEngine.ts`**:
  - `extractSignalsFromOffer`: mapea requisitos a `'competencia' | 'dominio' | 'entorno' | 'habilitacion'` sin asumir stacks ni etiquetas IT.
  - `buildHighlightSpansForText`: tope estricto de 3–5 spans no solapados por bloque.
  - `evaluateSignalIntersection`: evalúa `direct` (verde), `adjacent` (ámbar) y `dimmed` (gris suave plegable) sobre el texto efectivo del borrador.
  - `createInitialOfferDraft` y `preserveOverridesOnReevaluation`: preservan `overrides` sin mutar la bóveda base.
- **`src/features/offers/services/offerToCvExportBridge.ts`**:
  - `buildCanonicalOfferCvSnapshot` y `buildExportFilenameFromDraft`: generan el `CanonicalOfferCvSnapshot` con etiquetas agnósticas (`"Competencias y Habilidades"` / `"Skills & Competencies"`), aplicando `overrides`, `visibility`, `parallelResolution` e idioma (`ES` / `EN`).
- **Compatibilidad de exportadores:**
  - `cvPdfExporter.ts`, `cvDocxExporter.ts` y `cvMarkdownExporter.ts` consumen el mismo `snapshot.document`.
  - `CvExportModal.tsx` (desde Bóveda/CV) se mantiene intacto.

## 3. UI continua `(1) -> (2) -> (3) -> (4)`
- **`src/features/offers/components/OfferFlowStepper.tsx`**: brújula de progreso continua (no pestañas).
- **`src/features/offers/components/OfferLensHeader.tsx`** *(Paso 1)*: oferta fijada como lente de lectura en cabecera.
- **`src/features/offers/components/OfferCvIntersectionFolio.tsx`** *(Pasos 2 y 3)*:
  - CV completo plegable por rol con semántica de color (`direct` verde, `adjacent` ámbar, `dimmed` gris suave plegable).
  - Toggle global **"Marcas y colores" / "Texto limpio"**.
  - Edición inline sobre el mismo folio (`OfferDraft.overrides`) y resolución contextual de solapes de fechas.
  - Margen lateral de solo lectura con señales cubiertas, transferibles y brechas reales (nunca inyectadas en el CV).
- **`src/features/offers/components/OfferExportBar.tsx`** *(Paso 4)*: nombre editable (`exportName`), selector `ES` / `EN` y descarga directa `PDF` / `DOCX` / `MD` desde `snapshot.document`.
- **`src/features/offers/components/OffersWorkspace.tsx`**: reemplaza `.c-tabs` por el flujo continuo y oculta `OfferQuotaBadge` y la telemetría de tokens de la navegación principal.

## 4. Tests y verificación
- **`src/features/offers/services/signalIntersectionEngine.test.ts`**:
  - Perfiles no-IT (salud, finanzas, operaciones) sin etiquetas IT forzadas.
  - Tope de 3–5 `HighlightSpan` por bloque y preservación de `overrides` sin mutar la bóveda base.
  - Paridad entre vista previa, `"Texto limpio"` y exportación `PDF` / `DOCX` / `MD`.
- **Verificación ejecutada:**
  - `npm run lint` (`tsc --noEmit`): OK
  - `npm run lint:functions` (`tsc --noEmit -p functions/tsconfig.json`): OK
  - `npm run build` (`vite build`): OK
  - `bun test`: pendiente de ejecutar en una terminal con `bun` disponible en `PATH`.
