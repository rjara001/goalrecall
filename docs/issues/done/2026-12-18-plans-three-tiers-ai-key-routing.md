# Plan: Catálogo de 3 Planes (Free / Pro / Power), Routing de API Key por Plan y UI de Pricing

**Prioridad:** P1  
**Estado:** Pendiente de aprobación  
**Fecha:** 2026-12-18  
**Referencias:**
- `../engineering-playbooks/AGENTS.md` (Regla: prohibido fallback `FREE -> PAID` en API keys)
- `../engineering-playbooks/blueprints/ai-quota-and-usage/BLUEPRINT.md` (Sección 4: Routing de API Key por Plan)
- `../engineering-playbooks/blueprints/billing-stripe-firebase/plans.schema.json` (campo `aiKeyTier`)

---

## 1. Contexto y Objetivo

Actualmente GoalRecall define únicamente 2 planes (`free` y `pro` con 500 usos/mes) en `plans.json` y `functions/src/plans.json`, sin el campo `aiKeyTier`, sin precios visibles centralizados para la UI, y usando una única `GEMINI_API_KEY` para todas las peticiones de IA en Cloud Functions (`parseJobOffer`, `matchJobOffer`, `validateCvAgainstOffer` y `apiExtractCv`).

El objetivo es:
1. Configurar el catálogo de 3 planes (`free`, `pro`, `power`) alineado con `plans.schema.json` (`aiKeyTier`).
2. Enrutar las claves de Gemini (`GEMINI_API_KEY_FREE` vs `GEMINI_API_KEY_PAID`) según `effectivePlan` y `aiKeyTier`, con prohibición estricta de fallback `FREE -> PAID` y manejo limpio de `429`.
3. Actualizar la UI (`LandingPricingSection.tsx`, `ProUpgradeModal.tsx`, `Navbar.tsx`) para mostrar los 3 planes con precios reales en euros y CTAs conectados a Checkout / Portal según `deriveBillingState`.

---

## 2. Impacto Técnico

### Archivos afectados
- **Catálogo y utilidades de planes:**
  - `plans.json` y `functions/src/plans.json`
  - `functions/src/billing/plans.ts`
  - `src/utils/plans.ts`
  - `src/types/index.ts` (si se requiere ampliar tipos de `PlanId` o `BillingState`)
- **Backend IA y Secretos (`functions/src/`):**
  - `functions/src/offers/offerAiInfra.ts`
  - `functions/src/offers/parseJobOffer.ts`
  - `functions/src/offers/matchJobOffer.ts`
  - `functions/src/offers/validateCvAgainstOffer.ts`
  - `functions/src/index.ts` (`apiExtractCv`)
- **Frontend UI y locales (`src/`):**
  - `src/components/landing/LandingPricingSection.tsx`
  - `src/components/ProUpgradeModal.tsx`
  - `src/components/Navbar.tsx`
  - `src/i18n/landingLocales.ts` (y traducciones de `Navbar` si aplica)
- **Tests:**
  - `functions/src/billing/plans.test.ts` (o test unitario dedicado al selector de API key y resolución de planes)

---

## 3. Plan de Pasos Detallado

### Paso 1: Catálogo de 3 planes y precios visibles
- Actualizar `plans.json` y `functions/src/plans.json` (manteniendo ambos sincronizados y 100 % válidos frente a `plans.schema.json`, que tiene `additionalProperties: false` en `planDefinition`):
  - **`free`**: `isPaid: false`, `aiKeyTier: "free"`, `monthlyUses: 15`, `technicalTokenCap: 75000`.
  - **`pro`**: `isPaid: true`, `aiKeyTier: "paid"`, `monthlyUses: 144`, `technicalTokenCap` proporcional, `stripePriceIds` (`STRIPE_PRICE_ID_PRO_MONTHLY`, `STRIPE_PRICE_ID_PRO_YEARLY`).
  - **`power`**: `isPaid: true`, `aiKeyTier: "paid"`, `monthlyUses: 468`, `technicalTokenCap` proporcional, `stripePriceIds` (`STRIPE_PRICE_ID_POWER_MONTHLY`, `STRIPE_PRICE_ID_POWER_YEARLY`).
- Añadir `aiKeyTier?: "free" | "paid"` a `PlanDefinition` en `functions/src/billing/plans.ts` y `src/utils/plans.ts`.
- Definir en `src/utils/plans.ts` la estructura tipada de precios visibles (`PLAN_DISPLAY_PRICING` / `getPlanDisplayPricing(planId)` con `currency: "EUR"`, `monthlyAmount`, `yearlyAmount`: Free `0`, Pro `9`, Power `39`) consumida por `LandingPricingSection.tsx` y `ProUpgradeModal.tsx` sin romper la validación estricta de `plans.schema.json`.

### Paso 2: Routing de API Key por Plan y Manejo de `429` en `functions/`
- Implementar `resolveAiApiKeyForPlan(effectivePlan, env)` (y metadatos seguros de observabilidad: `keyTier`, `source`, `keySuffix` de 4 caracteres):
  - Si `aiKeyTier === "free"` (o `effectivePlan` desconocido/degradado por `canceled`, `past_due` vencido, `unpaid`, `incomplete_expired`): usar `GEMINI_API_KEY_FREE` (con fallback a `GEMINI_API_KEY` **solo** en local/emulador/tests cuando `FUNCTIONS_EMULATOR === "true"` o `NODE_ENV === "test"`).
  - Si `aiKeyTier === "paid"` (`pro` o `power` activos): usar `GEMINI_API_KEY_PAID` (con fallback a `GEMINI_API_KEY` **solo** en local/emulador/tests).
  - **Prohibido** cualquier fallback de `FREE -> PAID`.
- Declarar `secrets: ["GEMINI_API_KEY_FREE", "GEMINI_API_KEY_PAID"]` (vía `defineSecret` en `firebase-functions/params`) en `parseJobOffer`, `matchJobOffer`, `validateCvAgainstOffer` y `apiExtractCv`, leyendo `process.env` siempre dentro del handler de la petición.
- En `apiExtractCv` (`functions/src/index.ts`), verificar `uid` y resolver `effectivePlan` desde Firestore (con fail-safe a `free`) antes de seleccionar la API key.
- Garantizar que ante `429` / `RESOURCE_EXHAUSTED` del proveedor Gemini en cualquiera de los 4 endpoints de IA se devuelva HTTP `429` limpio (sin reintentar ni caer en `PAID`) para que la UI muestre espera o CTA de upgrade.

### Paso 3: Actualización de UI (`LandingPricingSection.tsx`, `ProUpgradeModal.tsx`, `Navbar.tsx`)
- **`LandingPricingSection.tsx`**:
  - Pasar de grid de 2 columnas a 3 tarjetas (`Free 0 €`, `Pro 9 €`, `Power 39 €`) con toggle mensual/anual y cifras visibles desde `getPlanDisplayPricing`.
  - Conectar cada CTA a `deriveBillingState(user)`: inicio gratuito/acceso, Checkout para `pro`/`power` con el `tier` y `priceId` correspondiente, o Billing Portal si ya es cliente activo.
- **`ProUpgradeModal.tsx`**:
  - Mostrar opciones/precios reales para `pro` (9 €/mes) y `power` (39 €/mes) con sus cuotas dinámicas (`144` / `468` usos/mes) y CTAs conectados a Checkout / Portal según `deriveBillingState`.
- **`Navbar.tsx`**:
  - Mostrar indicador claro del plan efectivo actual (`Free`, `Pro` o `Power` según `deriveBillingState(user)`) y acceso directo para hacer upgrade o gestionar suscripción.

### Paso 4: Verificación y Cierre
- Añadir tests unitarios para `resolveAiApiKeyForPlan` y `resolveEffectivePlan`:
  - `free` → `GEMINI_API_KEY_FREE` (nunca `GEMINI_API_KEY_PAID`, incluso si `GEMINI_API_KEY_FREE` está vacía).
  - `pro` / `power` activos → `GEMINI_API_KEY_PAID`.
  - `pro` / `power` degradados (`canceled`, `unpaid`, `past_due` vencido) → `free` → `GEMINI_API_KEY_FREE`.
  - Compatibilidad con `GEMINI_API_KEY` solo en entorno emulador/local.
- Ejecutar `bun test`, `npx tsc --noEmit`, `npm run lint:functions` y `npx vite build`.

---

## 4. Criterios de Aceptación

- [ ] `plans.json` y `functions/src/plans.json` son idénticos, contienen `free`, `pro` y `power` con `aiKeyTier`, `monthlyUses` (`15`, `144`, `468`) y cumplen `plans.schema.json`.
- [ ] Ningún endpoint de IA (`parseJobOffer`, `matchJobOffer`, `validateCvAgainstOffer`, `apiExtractCv`) realiza fallback `FREE -> PAID`; ante `429` de Gemini responden HTTP `429` limpio.
- [ ] `LandingPricingSection.tsx`, `ProUpgradeModal.tsx` y `Navbar.tsx` reflejan los 3 planes, sus precios reales (`0 €`, `9 €`, `39 €`) y sus CTAs conectados a Checkout / Portal según `deriveBillingState`.
- [ ] Tests unitarios, `npx tsc --noEmit`, `npm run lint:functions` y `npx vite build` pasan sin errores tras el último cambio.
