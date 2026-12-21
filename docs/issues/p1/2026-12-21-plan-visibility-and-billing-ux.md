# Plan P1: Visibilidad equilibrada de planes (`Free`, `Pro`, `Power`) y cuota IA

## Contexto y Objetivo
Actualmente, la información del plan efectivo (`Free`, `Pro`, `Power`) y la cuota mensual de IA tienen baja visibilidad en la interfaz autenticada:
- En `Navbar.tsx`, el badge del plan efectivo está oculto dentro del menú desplegable de perfil (y el header muestra un badge estático `PRO`).
- En `OffersWorkspace.tsx`, `OfferQuotaBadge.tsx` muestra un contador numérico sin barra de progreso visual ni soporte completo para los 6 idiomas, y `OffersWorkspace` mapea `"power"` a `"free"` al pasarlo a `AiQuotaModal` y `offerEntitlements`.
- En el menú de perfil y ajustes falta un bloque compacto de **"Plan y facturación"** con usos del mes y CTA contextual.
- `AiQuotaModal.tsx` y `CvUploadModal.tsx` usan textos bilingües `isEn ? ... : ...` en lugar de los 6 idiomas (`es`, `en`, `pt`, `fr`, `de`, `ja`) y `AiQuotaModal` no contempla `power` en `isProCustomer`.

**Objetivo:** Mejorar la visibilidad de los planes, el consumo mensual de IA y las acciones de suscripción de forma discreta y no invasiva, usando siempre `plans.json` / `src/utils/plans.ts` y `deriveBillingState(user)` como fuente única de verdad.

### Restricciones explícitas
- **NO** añadir pop-ups automáticos al iniciar sesión.
- **NO** añadir banners permanentes de marketing en el dashboard.
- Reservar banners únicamente para estados de cobro (`billing.isPastDue` o `billing.cancelAtPeriodEnd`).

---

## Impacto Técnico
- **Fuente de verdad y tipos:**
  - `plans.json`, `src/utils/plans.ts` (`getPlanDefinition`, `getPlanQuotas`, `resolveEffectivePlan`)
  - `src/services/billingService.ts` (`deriveBillingState`, `startCheckoutSession`, `openBillingPortalSession`)
  - `src/hooks/useBilling.ts`
  - `src/features/offers/hooks/useOfferAiQuota.ts` (lectura compartida de `usage/{YYYY-MM}`)
- **Componentes UI:**
  - `src/App.tsx` / `src/components/AppModals.tsx` (callbacks de upgrade/portal hacia `Navbar` y `SettingsBackupModal`, más banner condicional solo para `past_due` / `cancelAtPeriodEnd`)
  - `src/components/Navbar.tsx` (badge visible en barra principal, acción sutil para `free` / portal para `pro` y `power`, y resumen "Plan y facturación" en menú de perfil)
  - `src/components/SettingsBackupModal.tsx` (sección/tarjeta compacta "Plan y facturación" en Ajustes)
  - `src/features/offers/components/OffersWorkspace.tsx` y `src/features/offers/components/OfferQuotaBadge.tsx` (contador `usados / límite este mes`, barra de progreso minimalista con estado ámbar >= 80 %, y corrección de mapeo para `power`)
  - `src/features/offers/components/AiQuotaModal.tsx`, `src/features/cv-upload/components/CvUploadModal.tsx`, `src/components/ProUpgradeModal.tsx` (consistencia del flujo de upgrade `pro`/`power`, portal e i18n)
- **Internacionalización (6 idiomas: `es`, `en`, `pt`, `fr`, `de`, `ja`):**
  - `src/i18n/types.ts`
  - `src/i18n/translations/{es,en,pt,fr,de,ja}.ts`
  - `src/components/settings/settingsLocales.ts` (si aplica para la sección en Ajustes)

---

## Plan de Pasos Detallado

1. **i18n en los 6 idiomas (`es`, `en`, `pt`, `fr`, `de`, `ja`):**
   - Añadir claves en `src/i18n/types.ts` y en `src/i18n/translations/*.ts` para:
     - Badges y acciones de plan en Navbar (`Plans` / `Upgrade`, `Manage subscription`).
     - Sección "Plan y facturación" (plan actual, usos del mes `X / Y`, estado de cobro `past_due` / `cancelAtPeriodEnd`, CTAs `Ver planes` / `Gestionar suscripción`).
     - Indicador pasivo de cuota en IA (`AI · X/Y this month`, tooltip, barra de progreso).
     - Etiquetas compartidas de `ProUpgradeModal`, `AiQuotaModal` y `CvUploadModal` para eliminar fallbacks `isEn ? ... : ...` en las nuevas/actualizadas etiquetas.

2. **Navbar y menú de perfil (`src/components/Navbar.tsx` + `src/App.tsx`):**
   - Conectar `billing` (desde `useBilling` en `App.tsx`) y `quota` (desde `useOfferAiQuota({ loadOnMount: Boolean(user) })`) hacia `Navbar` y `ProUpgradeModal`.
   - En la barra principal (usuarios autenticados): mostrar el badge del plan efectivo (`activePlanDef.displayName`: `Free` / `Pro` / `Power`).
     - Si `effectivePlan === "free"`: mostrar acción sutil junto al badge o en el mismo pill (`Planes` / `Mejorar`) que abra `ProUpgradeModal` (o navegue a `#pricing` si no hay modal).
     - Si `effectivePlan` es `pro` o `power`: hacer clicable el badge para abrir el Portal de Stripe (`openBillingPortal`) si `hasActiveCustomer`, o abrir el detalle/gestión de plan.
   - En el menú desplegable de perfil: añadir bloque compacto **"Plan y facturación"** con plan actual, usos del mes (`used / limit`), y CTA contextual (`Ver planes` para `free`, `Gestionar suscripción` para `pro`/`power` con `stripeCustomerId`).

3. **Sección "Plan y facturación" en Ajustes (`src/components/SettingsBackupModal.tsx`):**
   - Incluir un resumen compacto equivalente en el modal de Ajustes (plan efectivo vía `deriveBillingState(currentUser)`, usos del mes, y CTA contextual `Ver planes` / `Gestionar suscripción`).

4. **Indicador pasivo de cuota en el workspace de IA (`OffersWorkspace.tsx` + `OfferQuotaBadge.tsx`):**
   - Corregir en `OffersWorkspace.tsx` el paso de `effectivePlan` (evitar degradar `"power"` a `"free"`).
   - En `OfferQuotaBadge.tsx`: mostrar `usados / límite este mes` usando `quota.used` (proveniente de `usage/{YYYY-MM}`) y límite resuelto desde `plans.ts` (`quota.limit || getPlanQuotas(effectivePlan).monthlyUses`).
   - Añadir una barra de progreso minimalista debajo o integrada en el badge, con cambio sutil a ámbar cuando `used / limit >= 0.8` (80 %) y clicable para abrir `AiQuotaModal` / `ProUpgradeModal`.

5. **Consistencia de modales y banner de cobro (`AiQuotaModal.tsx`, `CvUploadModal.tsx`, `ProUpgradeModal.tsx`, `App.tsx`):**
   - En `AiQuotaModal.tsx`: actualizar `isProCustomer` para contemplar `effectivePlan === "pro" || effectivePlan === "power"` (usando `getPlanDefinition(effectivePlan).isPaid`), conectar upgrade hacia `ProUpgradeModal` con soporte para `pro` y `power`, y usar las nuevas traducciones de los 6 idiomas.
   - En `CvUploadModal.tsx`: pasar `billingState`, `language` y `onOpenBillingPortal` a `ProUpgradeModal` para asegurar el flujo completo de checkout `pro`/`power` y portal.
   - En `App.tsx`: mostrar banner discreto **únicamente** cuando `billing.isPastDue` o `billing.cancelAtPeriodEnd` sea `true` (con CTA directo al Portal de facturación), sin pop-ups ni banners promocionales.

6. **Verificación:**
   - Ejecutar `npx tsc --noEmit`.
   - Ejecutar `npx vite build`.
   - Ejecutar tests unitarios relevantes (`npx vitest run`).
   - Validar visualmente en navegador/emulador que:
     - Usuario `free` ve badge `Free` + acción sutil, contador `usados / 15` y CTA `Ver planes`.
     - Usuario `pro` / `power` ve badge `Pro` / `Power`, límite `144` / `500`, y CTA `Gestionar suscripción` si tiene `stripeCustomerId`.
     - No existen pop-ups automáticos al iniciar sesión ni banners de marketing; solo aparece banner en `past_due` o `cancelAtPeriodEnd`.

---

## Criterios de Aceptación
- [ ] `Navbar.tsx` muestra el badge del plan efectivo (`Free` / `Pro` / `Power`) en la barra principal para usuarios autenticados, con acción sutil hacia planes (`free`) o estado/portal (`pro`/`power`).
- [ ] `OffersWorkspace.tsx` / `OfferQuotaBadge.tsx` muestra `usados / límite este mes` (`usage/{YYYY-MM}` + `plans.ts`) con barra de progreso minimalista que cambia a ámbar con `>= 80 %` y abre detalle/planes al hacer clic.
- [ ] Menú de perfil y modal de Ajustes muestran la sección compacta "Plan y facturación" con plan actual, usos del mes y CTA contextual.
- [ ] `AiQuotaModal.tsx`, `CvUploadModal.tsx` y `ProUpgradeModal.tsx` soportan `pro` y `power` consistentemente desde `plans.ts` y `deriveBillingState(user)`.
- [ ] Todas las nuevas etiquetas están traducidas en los 6 idiomas (`es`, `en`, `pt`, `fr`, `de`, `ja`).
- [ ] Sin pop-ups automáticos ni banners permanentes de marketing; banners reservados solo para `past_due` o `cancelAtPeriodEnd`.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
