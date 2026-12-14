# Plan: Evitar falso positivo de actividad paralela en transiciones de 1 mes en el borde

- **Prioridad:** P2
- **Estado:** Pendiente de aprobación
- **Fecha:** 2026-12-14

## Contexto y Objetivo

Actualmente, `detectTimelineOverlaps` en `src/utils/overlapDetector.ts` representa las fechas de experiencias y logros a granularidad de mes (`MonthSpan`) con extremos inclusivos `[startMonthIndex, endMonthIndex]`.

Cuando el usuario cambia de empresa dentro del mismo mes calendario —por ejemplo, **AndBank** (`Aug 2022 – Sep 2023`) y **Raisin** (`Sep 2023 – Oct 2024`)—, ambas experiencias incluyen el índice de `Sep 2023`. El barrido (*sweep-line*) detecta 2 organizaciones activas en `Sep 2023` y dispara el banner **"Actividad paralela detectada en Sep 2023"**, obligando al usuario en **Selección CV** y **Exportar CV** a priorizar una empresa o etiquetar la otra como actividad paralela.

**Objetivo:** Tratar el solapamiento de **1 solo mes en el borde** (`fin de A === inicio de B`) como una **transición secuencial normal**, manteniendo la detección estricta cuando exista paralelismo real.

## Impacto Técnico

- `src/utils/overlapDetector.ts`: Ajustar `detectTimelineOverlaps` para filtrar segmentos de conflicto de duración 1 mes que correspondan únicamente a una transición limpia de salida/entrada en el borde.
- `src/utils/overlapDetector.test.ts`: Agregar pruebas unitarias para cubrir transiciones de borde vs. conflictos reales de 1 mes o más.
- Consumidores que se benefician automáticamente (sin cambios requeridos en UI ni tipos):
  - `src/features/offers/components/OfferTailoredSelectionPanel.tsx`
  - `src/features/cv-export/components/CvExportModal.tsx`
  - `src/utils/consistencyAudit.ts`

## Plan de Pasos Detallado

1. **Definir helper de transición de borde en `src/utils/overlapDetector.ts`:**
   En `detectTimelineOverlaps`, cuando un segmento candidato tenga `segStart === segEnd` (duración exacta de 1 mes `M`) y `ongoingOrgCount < 2`:
   - Verificar si para todo par de organizaciones distintas presentes en `active`, la intersección en `M` es exclusivamente una transición de borde:
     - Un intervalo **sale** en `M`: `!iv.isOngoing && iv.endMonthIndex === M && iv.startMonthIndex < M`
     - El otro intervalo **entra** en `M`: `iv.startMonthIndex === M && (iv.isOngoing || iv.endMonthIndex > M)`
   - Si todas las organizaciones activas en `M` se dividen únicamente en intervalos que salen en `M` e intervalos que entran en `M` (sin ningún intervalo que abarque `M` estrictamente por ambos lados `start < M < end`, ni intervalos de 1 solo mes `start === M === end`), descartar ese segmento como transición secuencial normal.
2. **Validar casos borde cubiertos por la regla:**
   - `Aug 2022 – Sep 2023` + `Sep 2023 – Oct 2024`: **no** es conflicto (transición limpia).
   - `Aug 2022 – Sep 2023` + `Sep 2023 – Actual`: **no** es conflicto (transición limpia).
   - `Aug 2022 – Oct 2024` + `Sep 2023 – Sep 2023`: **sí** es conflicto (actividad de 1 mes contenida dentro de otra experiencia).
   - `Sep 2023 – Actual` + `Sep 2023 – Actual`: **sí** es conflicto (`ongoingOrgCount >= 2`).
   - `Aug 2022 – Oct 2023` + `Sep 2023 – Oct 2024`: **sí** es conflicto (2 meses compartidos: Sep y Oct 2023).
   - `Sep 2023 – Sep 2023` + `Sep 2023 – Sep 2023`: **sí** es conflicto (ambas ocurren íntegramente en el mismo mes).
3. **Añadir tests en `src/utils/overlapDetector.test.ts`:**
   - Cubrir cada uno de los escenarios anteriores con `detectTimelineOverlaps`.
4. **Verificación:**
   - Ejecutar `bun test src/utils/overlapDetector.test.ts` (y suite relacionada si aplica).
   - Ejecutar `npx tsc --noEmit` y `npx vite build`.

## Criterios de Aceptación

- [ ] Dos experiencias secuenciales que comparten únicamente el mes de salida/entrada (`Aug 2022 – Sep 2023` y `Sep 2023 – Oct 2024`) no generan conflicto en `detectTimelineOverlaps`.
- [ ] Experiencias contenidas de 1 mes, solapamientos de 2+ meses o múltiples experiencias `isCurrent` siguen detectándose como conflicto.
- [ ] Tests unitarios nuevos y existentes en `src/utils/overlapDetector.test.ts` pasan sin modificar aserciones previas.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
