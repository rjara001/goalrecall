# Plan P1: Sección de Planes y Pricing en `LandingPage`

> **Estado:** Implementado (pendiente de aprobación final del usuario — Paso 4 del protocolo de issues).  
> **Contexto:** Actualmente [LandingPage.tsx](../../../src/components/LandingPage.tsx) no muestra los planes (`Free` y `Pro`), a pesar de que el catálogo [plans.json](../../../plans.json) y el flujo pre-auth (`pendingCheckoutPlan` en `sessionStorage`) ya están implementados.

---

## 1. Objetivo
Agregar una sección comparativa de planes (`Free` vs `Pro`) en `LandingPage`, leyendo dinámicamente cuotas y *entitlements* desde `plans.json` (cero límites hardcoded), con soporte bilingüe (`es`/`en`), selector mensual/anual y CTA inteligente:
- Usuario no autenticado → guarda `pendingCheckoutPlan` y abre el modal de Auth (`onOpenAuth`).
- Usuario `free` autenticado → inicia Stripe Checkout (`startCheckoutSession`).
- Usuario `pro` activo → abre Customer Portal (`openBillingPortalSession`).

---

## 2. Impacto Técnico
- **Archivo nuevo:** `src/components/landing/LandingPricingSection.tsx`
- **Archivos modificados:**
  - `src/components/LandingPage.tsx`: renderizar `<LandingPricingSection />` entre `<LandingFirstMateAndWorkflow />` y `<LandingProofAndFooter />`.
  - `src/i18n/landingLocales.ts`: textos ES/EN de la sección de pricing.
  - `src/components/Navbar.tsx` (opcional): enlace rápido `#pricing` o scroll a la sección de planes.

---

## 3. Plan de Pasos Detallado
1. **Textos i18n (`src/i18n/landingLocales.ts`):** Agregar bloque `pricing` en español e inglés (título, subtítulo, etiquetas mensual/anual, CTAs y badges).
2. **Componente `LandingPricingSection.tsx`:**
   - Leer `getPlanDefinition("free")`, `getPlanDefinition("pro")` y `getPlanQuotas(...)` desde `src/utils/plans.ts`.
   - Resolver `VITE_STRIPE_PRICE_ID_PRO_MONTHLY` / `VITE_STRIPE_PRICE_ID_PRO_YEARLY` vía `resolveFrontendStripePriceId`.
   - Evaluar `deriveBillingState(user)`:
     - En tarjeta `Free`: CTA para entrar/crear cuenta (`onOpenAuth` o `onEnterQuarters`).
     - En tarjeta `Pro`: si `!user`, guardar intención con `savePendingCheckoutPlan` y llamar `onOpenAuth()`; si es `free`, llamar `startCheckoutSession`; si ya es `pro` con cliente activo, llamar `openBillingPortalSession`.
3. **Integración en `LandingPage.tsx`:** Insertar `<LandingPricingSection id="pricing" ... />` manteniendo el diseño y tokens del tema (`bg-panel`, `border-border`, `bg-accent`).
4. **Verificación:** `npx tsc --noEmit`, `npx vite build` y mover el plan a `docs/issues/done/`.

---

## 4. Criterios de Aceptación
- [x] `LandingPage` muestra la comparativa `Free` vs `Pro` con cuotas leídas desde `plans.json` (sin valores hardcoded).
- [x] Un visitante anónimo que pulsa en `Pro` guarda `pendingCheckoutPlan` y abre Auth; tras autenticarse, `useBilling` retoma el checkout automáticamente.
- [x] Un usuario `free` autenticado inicia Stripe Checkout; un usuario `pro` abre Customer Portal.
- [x] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
