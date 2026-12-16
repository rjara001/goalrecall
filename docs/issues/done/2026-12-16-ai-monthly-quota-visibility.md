# Plan: Visibilidad de cuota mensual de IA y desglose de error 429 (`MONTHLY_QUOTA_EXCEEDED`)

**Prioridad:** P2  
**Fecha:** 2026-12-16  
**Área:** Frontend (`src/types`, `src/features/offers`, `src/features/cv-export`) + Cloud Functions (`functions/src/offers`)

---

## Contexto y Objetivo

Actualmente el consumo mensual de IA se almacena en Firestore en `users/{uid}/usage/{YYYY-MM}` (compartido entre `parseJobOffer`, `matchJobOffer` y `validateCvAgainstOffer`), pero la interfaz solo muestra procesamientos (`used / limit`) y oculta el consumo de tokens (`totalTokensUsed` / `monthlyTokenCap`). Además, cuando un endpoint responde `429` (`MONTHLY_QUOTA_EXCEEDED`), no se especifica si el bloqueo ocurrió por límite de procesamientos o por tope mensual de tokens.

El objetivo es:
1. Leer bajo demanda (al cargar o al pulsar refrescar, sin polling ni escrituras extra) tanto los procesamientos como los tokens usados/límite del mes en curso.
2. Sincronizar el estado local de cuota tras cada respuesta exitosa o `429` de `parseJobOffer`, `matchJobOffer` y `validateCvAgainstOffer`.
3. Mostrar un indicador compacto y discreto de cuota mensual (procesamientos y tokens, con estado de alerta y botón manual de refresco) en `OffersWorkspace`, `OfferIngestModal` y `CvExportModal`.
4. Mostrar un mensaje claro ante `429` (`MONTHLY_QUOTA_EXCEEDED`) indicando qué límite se alcanzó (procesamientos vs. tokens vs. ambos) junto con los valores de `quota`.

---

## Impacto Técnico

- **Tipos compartidos:**
  - `src/types/offer.ts` (`OfferParserQuota`: añadir campos opcionales `tokensUsed`, `tokenCap`, `tokensRemaining`, `exceededBy`)
  - `functions/src/offers/offerSchema.ts` (mantener sincronizado `OfferParserQuota`)
- **Backend (Cloud Functions 2nd Gen):**
  - `functions/src/offers/offerAiInfra.ts` (`buildQuotaSummary`, `readCurrentQuotaSummary`, `preCheckMonthlyQuota`, `consumeMonthlyQuota`)
  - `functions/src/offers/parseJobOffer.ts`
  - `functions/src/offers/matchJobOffer.ts`
  - `functions/src/offers/validateCvAgainstOffer.ts`
- **Servicios Frontend:**
  - `src/features/offers/services/offerAiParser.ts` (`fetchCurrentOfferQuota`, `parseUsageDocToQuota`, `isOfferQuotaExhausted`, `isOfferQuotaNearLimit`, `formatMonthlyQuotaExceededMessage`)
- **Componentes UI:**
  - `src/features/offers/components/OfferQuotaBadge.tsx` (nuevo componente compacto con estado visual y botón de refresco)
  - `src/features/offers/components/OffersWorkspace.tsx`
  - `src/features/offers/components/OfferIngestModal.tsx`
  - `src/features/cv-export/components/CvExportModal.tsx`
- **Tests:**
  - `src/features/offers/services/offerQuota.test.ts` (nuevo archivo de tests unitarios)

---

## Plan de Pasos

1. Extender `OfferParserQuota` en `functions/src/offers/offerSchema.ts` y `src/types/offer.ts` con `tokensUsed`, `tokenCap`, `tokensRemaining` y `exceededBy`.
2. Actualizar `offerAiInfra.ts` y los 3 endpoints (`parseJobOffer.ts`, `matchJobOffer.ts`, `validateCvAgainstOffer.ts`) para devolver el resumen completo de cuota (procesamientos + tokens + `exceededBy`) tanto en respuestas `200` como en `429`.
3. Actualizar `src/features/offers/services/offerAiParser.ts` para leer `totalTokensUsed` y `monthlyTokenCap` desde `users/{uid}/usage/{YYYY-MM}` y añadir helpers puros de estado y formateo de error `429`.
4. Crear `OfferQuotaBadge.tsx` e integrarlo en `OffersWorkspace.tsx`, `OfferIngestModal.tsx` y `CvExportModal.tsx` con refresco manual y mensajes claros de `MONTHLY_QUOTA_EXCEEDED`.
5. Añadir tests unitarios en `src/features/offers/services/offerQuota.test.ts` y validar `npx tsc --noEmit`, `bun test` y `npx vite build`.
6. Mover este plan a `docs/issues/done/`.

---

## Criterios de Aceptación

- La UI muestra procesamientos (`used / limit`) y tokens (`tokensUsed / tokenCap`) del mes actual sin polling ni escrituras adicionales en Firestore.
- Existe un botón manual para refrescar la cuota al instante.
- El estado local de cuota se actualiza tras respuestas de `parseJobOffer`, `matchJobOffer` y `validateCvAgainstOffer` (éxito o `429`).
- Ante `429` (`MONTHLY_QUOTA_EXCEEDED`), la UI explica claramente si se alcanzó el límite de procesamientos o el tope de tokens (o ambos) con los valores disponibles.
- `npx tsc --noEmit`, `npx tsc --noEmit -p functions/tsconfig.json`, `bun test` y `npx vite build` pasan sin errores.
