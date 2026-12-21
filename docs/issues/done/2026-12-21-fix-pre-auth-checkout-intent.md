# Plan P1: Reanudación de compra post-login con intención pendiente

## Contexto y Objetivo
Cuando un usuario sin sesión iniciada pulsa un plan de pago (`Pro` o `Power`) en `LandingPricingSection.tsx` o `ProUpgradeModal.tsx`, actualmente se abre el modal de login y, tras autenticarse:
- Si no había `priceId` resuelto en ese momento, no se guardaba la intención.
- No se persistía `billingCycle` (`monthly` / `yearly`) ni un TTL de expiración (`createdAt`).
- En `useBilling.ts`, `startCheckout` fallaba silenciosamente (`.catch(() => {})`) y `App.tsx` no mostraba `billing.billingError` ni reabría `ProUpgradeModal` con la selección previa.

**Objetivo:** Persistir la intención de compra temporalmente en `sessionStorage` con TTL de ~15 minutos, reanudar automáticamente el flujo tras el login y mostrar feedback claro en UI si ocurre un error, con pruebas unitarias y build verificado.

---

## Impacto Técnico
- `src/services/billingService.ts`:
  - Actualizar `PendingCheckoutPlan` (o helper dedicado) para guardar `{ plan: "pro" | "power", billingCycle: "monthly" | "yearly", createdAt: number, priceId?: string }` en `sessionStorage`.
  - Implementar helpers `savePendingCheckoutPlan`, `readPendingCheckoutPlan` / `consumePendingCheckoutPlan` con validación de TTL (15 min = `15 * 60 * 1000` ms), limpiando siempre la clave al consumirla o si expiró / es inválida.
- `src/services/billingService.test.ts`:
  - Pruebas unitarias para guardar, leer/consumir, expirar por TTL y limpiar en `sessionStorage`.
- `src/components/landing/LandingPricingSection.tsx` y `src/components/ProUpgradeModal.tsx`:
  - Guardar `{ plan, billingCycle, createdAt }` al hacer clic en `Pro` o `Power` sin sesión (independiente de si `priceId` se resolvió en cliente o no).
  - En `ProUpgradeModal.tsx`, aceptar `initialPlan`, `initialBillingCycle`, `initialError` y `onRequireAuth` opcionales para preseleccionar el plan/ciclo restaurado y abrir auth si falta sesión.
- `src/hooks/useBilling.ts` y `src/App.tsx`:
  - Al detectar usuario autenticado (`auth?.currentUser && user`), consumir la intención pendiente válida una sola vez (limpiándola antes/al consumir para evitar re-disparos en recargas).
  - Reabrir `ProUpgradeModal` con ese `plan` y `billingCycle` preseleccionados e iniciar el Checkout automáticamente (mostrando estado de carga), o dejar el selector listo con el error visible en `ProUpgradeModal` / toast si el Checkout falla.

---

## Plan de Pasos Detallado
1. **Helper de intención pendiente con TTL en `billingService.ts`:**
   - Definir `PENDING_CHECKOUT_TTL_MS = 15 * 60 * 1000`.
   - Soportar `{ plan, billingCycle, createdAt, priceId? }` en `savePendingCheckoutPlan` y `consumePendingCheckoutPlan` (con `nowMs` inyectable para testear TTL determinísticamente).
   - Garantizar limpieza de `sessionStorage` tanto al consumir como al detectar expiración o JSON corrupto.
2. **Captura de intención pre-login en UI (`LandingPricingSection.tsx` y `ProUpgradeModal.tsx`):**
   - Guardar siempre `{ plan: planId, billingCycle, createdAt: Date.now(), priceId }` cuando `!user` (o ante `UNAUTHENTICATED`) antes de abrir el modal de auth.
3. **Reanudación automática y manejo de error post-login (`useBilling.ts`, `App.tsx`, `ProUpgradeModal.tsx`):**
   - Exponer/consumir la intención válida cuando `auth?.currentUser && user` están listos.
   - Reabrir `ProUpgradeModal` con `plan` y `billingCycle` restaurados, disparar el Checkout con estado de carga visible y, si falla, mostrar `checkoutError` dentro del modal (además de `showToast`) dejando el selector operativo para reintentar.
4. **Pruebas y validación:**
   - Crear `src/services/billingService.test.ts` cubriendo guardado, consumo único, expiración por TTL y limpieza.
   - Ejecutar `npx vitest run src/services/billingService.test.ts`, `npx tsc --noEmit` y `npx vite build`.

---

## Criterios de Aceptación
- [ ] Al pulsar `Pro` o `Power` sin sesión, se guarda `{ plan, billingCycle, createdAt }` en `sessionStorage` con TTL de 15 min y se abre el login.
- [ ] Tras autenticarse, se consume y limpia la intención válida, se reanuda el flujo con `ProUpgradeModal` (plan y ciclo restaurados) e inicia Checkout con estado de carga.
- [ ] Si la intención expiró (> 15 min), se limpia sin disparar Checkout ni abrir modales.
- [ ] Si el Checkout falla post-login, se muestra error visible en UI y el selector queda listo para reintentar.
- [ ] Tests unitarios de `billingService`, `npx tsc --noEmit` y `npx vite build` pasan sin errores.
