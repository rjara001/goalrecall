# Plan P1: Suscripción de Pago (Stripe), Catálogo `plans.json` y Ampliación de Cuota IA

> **Estado:** Pendiente de aprobación explícita (Paso 2 del protocolo de issues).  
> **Referencias normativas:**  
> - `../engineering-playbooks/AGENTS.md`  
> - `../engineering-playbooks/blueprints/billing-stripe-firebase/BLUEPRINT.md`  
> - `../engineering-playbooks/blueprints/billing-stripe-firebase/plans.schema.json`  
> - `../engineering-playbooks/blueprints/billing-stripe-firebase/firestore.rules.ref`  
> - `../engineering-playbooks/blueprints/billing-stripe-firebase/checklist.md`  
> - `../engineering-playbooks/blueprints/ai-quota-and-usage/BLUEPRINT.md`

---

## 1. Contexto y Objetivo

### Estado actual observado en GoalRecall
1. **Plan del usuario (`free` / `pro`):**
   - `src/types/index.ts` define `UserProfile.plan?: "free" | "pro"`.
   - `src/utils/firestore/sanitizer.ts` lee únicamente `plan` desde `users/{uid}` (no mapea estado de suscripción ni campos de Stripe).
   - `src/components/AuthContext.tsx` tiene un stub `upgradeToPro()` que hace `fetch("/stripe/checkout-session")` sin Bearer ID Token y sin respaldo en Cloud Functions ni en `firebase.json` rewrites.
2. **Modales (`ProUpgradeModal` y `AiQuotaModal`):**
   - `src/components/ProUpgradeModal.tsx` recibe `onUpgradeToPro?: () => Promise<void>` opcional, pero sus consumidores (`src/features/offers/components/AiQuotaModal.tsx` y `src/features/cv-upload/components/CvUploadModal.tsx`) no le pasan `onUpgradeToPro`, mostrando solo la lista de espera por email.
   - `AiQuotaModal.tsx` muestra el consumo de usos y un botón `"Subir a Plan Pro"` cuando `userPlan !== "pro"`, pero no gestiona usuarios ya `pro` (Customer Portal), estado `past_due`, `cancelAtPeriodEnd`, ni flujo post-checkout `?session=success`.
3. **Cuota mensual de IA (`users/{uid}/usage/{YYYY-MM}`):**
   - `functions/src/offers/offerAiInfra.ts` hardcodea `DEFAULT_MONTHLY_PARSE_LIMIT = 15` y `DEFAULT_MONTHLY_TOKEN_CAP = 75_000`.
   - `parseJobOffer.ts`, `matchJobOffer.ts` y `validateCvAgainstOffer.ts` llaman a `preCheckMonthlyQuota` y `consumeMonthlyQuota` con esos límites fijos sin consultar el plan efectivo del usuario (`users/{uid}`). Además, `preCheckMonthlyQuota` y `consumeMonthlyQuota` reutilizan `offerParsesLimit` guardado en el doc de `usage/{YYYY-MM}` si existe, lo que impediría reflejar inmediatamente un upgrade `free -> pro` a mitad de mes.
   - `src/features/offers/services/offerAiParser.ts` también hardcodea `DEFAULT_MONTHLY_OFFER_PARSE_LIMIT = 15` y `DEFAULT_MONTHLY_TOKEN_CAP = 75_000` como fallback de cliente.
4. **Reglas de Firestore (`firestore.rules`):**
   - `users/{userId}` usa `isValidUserProfile(data, userId)` con `hasOnly([...])` y bloquea cambios a `plan` en `update` (`incoming().plan == existing().plan`).
   - No contempla todavía los campos estándar de billing (`subscriptionStatus`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `cancelAtPeriodEnd`, `currentPeriodEnd`, `paymentFailedAt`, `planOverride`), por lo que si Admin SDK los escribe en `users/{uid}`, un `update` posterior del perfil por parte del usuario fallaría por `hasOnly(...)`.
   - No existe la regla `match /stripeEvents/{eventId} { allow read, write: if false; }`.
   - `users/{userId}/usage/{period}` ya tiene `allow read` para el owner y `allow write: if false`.
5. **Dependencias:**
   - `stripe` está en `package.json` raíz (`^23.1.0`), pero **no** en `functions/package.json`.

### Objetivo
Implementar de punta a punta la suscripción de pago con Stripe, el catálogo único `plans.json`, el blindaje en `firestore.rules`, la resolución dinámica de `resolveEffectivePlan` conectada a la cuota mensual de IA (`users/{uid}/usage/{YYYY-MM}`) y la integración completa en `ProUpgradeModal`, `AiQuotaModal` y gestión de suscripción (Customer Portal), cumpliendo exactamente los blueprints de `engineering-playbooks`.

---

## 2. Impacto Técnico

### Archivos nuevos
- `plans.json` (en raíz, compartido con `src/` y sincronizado/copiado a `functions/src/plans.json` o `functions/lib/plans.json` en build, validado contra `plans.schema.json`).
- `src/utils/plans.ts` y `functions/src/billing/plans.ts` (lectura tipada de `plans.json`, `resolveTierFromPriceId`, `resolveEffectivePlan`, `getPlanQuotas`, `getPlanEntitlements`).
- `functions/src/billing/stripeBilling.ts` (endpoints `onRequest` 2nd Gen: `createCheckoutSession`, `createBillingPortalSession`, `stripeWebhook`, idempotencia en `stripeEvents/{eventId}`, resolución de secretos).
- `src/services/billingService.ts` y `src/hooks/useBilling.ts` (estado de billing, `startCheckout`, `openBillingPortal`, `refreshBillingState`, persistencia pre-auth `pendingCheckoutPlan` en `sessionStorage`, manejo de `?session=success`).
- Tests unitarios y de reglas:
  - `functions/src/billing/__tests__/stripeBilling.test.ts` (o test con `bun test` en `tests/` según runner del repo) para ciclo de vida/idempotencia de Stripe y `resolveEffectivePlan` + cuotas.
  - `tests/firestore.billing.rules.test.ts` (con `@firebase/rules-unit-testing` contra emulador de Firestore).

### Archivos modificados
- `functions/package.json`: agregar dependencia `stripe` y asegurar copia/resolución de `plans.json` en `build`.
- `functions/tsconfig.json`: habilitar `"resolveJsonModule": true` para importar `plans.json`.
- `functions/src/index.ts`: exportar `stripeCheckoutSession`, `stripeBillingPortal`, `stripeWebhook`.
- `functions/src/offers/offerAiInfra.ts`, `parseJobOffer.ts`, `matchJobOffer.ts`, `validateCvAgainstOffer.ts`: resolver `effectivePlan` desde `users/{uid}` vía `resolveEffectivePlan`, leer `monthlyUses` y `technicalTokenCap` desde `plans.json` y actualizar el límite vigente en `usage/{YYYY-MM}` si el plan cambió en el mes.
- `firebase.json`: agregar `rewrites` para `/api/stripe/checkout-session`, `/api/stripe/manage-subscription` y `/api/stripe/webhook`.
- `firestore.rules`:
  - Permitir lectura opcional de campos de billing en `isValidUserProfile` (manteniendo `hasOnly` acotado y cuidando el límite de expresiones).
  - Aplicar `billingFieldsUnchanged()` en `match /users/{userId}` `allow update`.
  - Agregar `match /stripeEvents/{eventId} { allow read, write: if false; }`.
- `src/types/index.ts`: extender `UserProfile` y definir `SubscriptionStatus`, `BillingState`, `BillingActions`.
- `src/utils/firestore/sanitizer.ts`: mapear campos de billing desde `users/{uid}` en `sanitizeUserProfileFromFirestore`.
- `src/features/offers/services/offerAiParser.ts`: reemplazar constantes hardcoded por lectura dinámica desde `plans.json` según el plan efectivo del usuario.
- `src/components/ProUpgradeModal.tsx`, `src/features/offers/components/AiQuotaModal.tsx`, `src/features/offers/components/OffersWorkspace.tsx`, `src/features/cv-upload/components/CvUploadModal.tsx`, `src/App.tsx`: conectar CTAs de Checkout / Customer Portal, banner de `past_due` / `cancelAtPeriodEnd`, flujo pre-auth y refresco post-checkout (`?session=success`).

### Colecciones Firestore afectadas
- `users/{uid}`: campos `plan`, `planOverride`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `subscriptionStatus`, `cancelAtPeriodEnd`, `currentPeriodEnd`, `paymentFailedAt`, `updatedAt`.
- `stripeEvents/{eventId}`: registro atómico de idempotencia (`eventId`, `type`, `status`, `userId`, `createdAt`, `processedAt`, `error`).
- `users/{uid}/usage/{YYYY-MM}`: lectura de cuota y actualización dinámica de `offerParsesLimit` / `monthlyTokenCap` según `effectivePlan`.

---

## 3. Plan de Pasos Detallado

### Paso 1: Catálogo centralizado de planes (`plans.json`) y utilidades compartidas
1. Crear `plans.json` en la raíz del proyecto cumpliendo estrictamente `../engineering-playbooks/blueprints/billing-stripe-firebase/plans.schema.json`:
   - `version: "1.0.0"`, `defaultPlanId: "free"`.
   - Plan `free`: `isPaid: false`, `stripePriceIds: { monthly: null, yearly: null }`, `quotas: { monthlyUses: 15, technicalTokenCap: 75000, rateLimitPerMinute: 10, resourceLimits: { maxOffers: 25, maxExperiences: 50 } }`, `entitlements: { aiOfferParse: true, aiOfferMatch: true, aiCvValidation: true, unlimitedAiQuota: false, prioritySupport: false }`, `degradationPolicy` hacia `"free"`.
   - Plan `pro`: `isPaid: true`, `stripePriceIds: { monthly: "STRIPE_PRICE_ID_PRO_MONTHLY", yearly: "STRIPE_PRICE_ID_PRO_YEARLY" }`, `quotas: { monthlyUses: 500, technicalTokenCap: 2500000, rateLimitPerMinute: 60, resourceLimits: { maxOffers: null, maxExperiences: null } }`, `entitlements` Pro, `degradationPolicy` (`onPastDue`: `grace_period` 7 días -> `free`; `onCanceled`/`onUnpaid`/`onIncompleteExpired`: `downgrade` -> `free`).
2. Validar `plans.json` contra `plans.schema.json` (mediante script/test automatizado).
3. Implementar `resolveEffectivePlan(userBilling)` y helpers de consulta (`getPlanQuotas`, `getPlanEntitlements`, `resolveTierFromPriceId`) sin hardcodear límites ni precios en componentes o Cloud Functions.
   - Regla de `resolveEffectivePlan`:
     1. Si `planOverride` existe y está en `plans.json`, retornarlo.
     2. Si `plan` no existe o es `"free"`, retornar `defaultPlanId` (`"free"`).
     3. Evaluar `subscriptionStatus` contra `degradationPolicy` del plan:
        - `"canceled"`, `"unpaid"`, `"incomplete_expired"` → `fallbackPlanId` (`"free"`).
        - `"past_due"` → si `action === "grace_period"` y `paymentFailedAt` está dentro de `gracePeriodDays`, mantener el plan; si expiró, degradar a `fallbackPlanId`.
        - `"active"` (incluso con `cancelAtPeriodEnd === true`) o `"trialing"` → mantener el plan pago.

### Paso 2: Modelo de datos y blindaje en `firestore.rules`
1. Actualizar `src/types/index.ts` con `SubscriptionStatus` y los campos de billing opcionales en `UserProfile`.
2. Actualizar `src/utils/firestore/sanitizer.ts` para leer y sanitizar `subscriptionStatus`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `cancelAtPeriodEnd`, `currentPeriodEnd`, `paymentFailedAt` y `planOverride` desde Firestore sin exponer errores si faltan.
3. Actualizar `firestore.rules`:
   - Mantener `rules_version = '2023-10';`.
   - Agregar el helper `billingFieldsUnchanged()` tomado de `firestore.rules.ref` (`tier`, `plan`, `planOverride`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `subscriptionStatus`, `cancelAtPeriodEnd`, `currentPeriodEnd`, `paymentFailedAt`).
   - En `isValidUserProfile(data, userId)`, incluir los campos opcionales de billing en `hasOnly([...])` manteniendo validación modular (sin exceder el límite de expresiones de Firestore) para que las actualizaciones de perfil del cliente sigan funcionando cuando Admin SDK haya escrito campos de billing.
   - En `match /users/{userId}` `allow update`, exigir `billingFieldsUnchanged()` (y `allow create` con `incoming().plan == 'free'` y sin campos de billing privilegiados).
   - Agregar `match /stripeEvents/{eventId} { allow read, write: if false; }`.

### Paso 3: Backend (Cloud Functions 2nd Gen + Stripe + Cuota IA)
1. Instalar `stripe` en `functions/package.json` y habilitar `resolveJsonModule` en `functions/tsconfig.json` (sincronizando `plans.json` en `functions/src/plans.json` o `functions/lib/plans.json` durante `npm run build`).
2. Implementar en `functions/src/billing/stripeBilling.ts` tres funciones `onRequest` (`firebase-functions/v2/https`) con `{ invoker: "public", maxInstances: 10, timeoutSeconds: 30, memory: "256MiB" }` y secretos vinculados (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`):
   - `stripeCheckoutSession`:
     - Verificar `Authorization: Bearer <idToken>` (+ App Check si aplica).
     - Validar `priceId` contra `plans.json` + env vars `STRIPE_PRICE_ID_PRO_MONTHLY` / `STRIPE_PRICE_ID_PRO_YEARLY`, y validar `successUrl` / `cancelUrl` contra orígenes permitidos (anti Open Redirect).
     - Consultar `users/{uid}`: si ya tiene `stripeCustomerId` y suscripción `active`/`trialing`, retornar error controlado / URL de portal para evitar suscripciones duplicadas; si tiene `stripeCustomerId` inactivo, reutilizar `customer`; si no, usar `customer_email`.
     - Crear Checkout Session (`mode: "subscription"`) propagando `metadata: { userId: uid, tier }` tanto en `session.metadata` como en `subscription_data.metadata`.
   - `stripeBillingPortal`:
     - Verificar `Authorization: Bearer <idToken>`.
     - Leer `users/{uid}.stripeCustomerId`; si no existe, responder `400`.
     - Validar `returnUrl` contra orígenes permitidos y crear `stripe.billingPortal.sessions.create({ customer, return_url })`.
   - `stripeWebhook` (`cors: false`):
     - Resolver `webhookSecret` en runtime priorizando `process.env.STRIPE_WEBHOOK_SECRET_LOCAL` en desarrollo local (`FUNCTIONS_EMULATOR === "true"`) sobre `process.env.STRIPE_WEBHOOK_SECRET`.
     - Verificar firma HMAC con `stripe.webhooks.constructEvent((req as any).rawBody, sig, webhookSecret)`; responder `400` si falta firma o falla verificación.
     - Ejecutar transacción atómica sobre `stripeEvents/{event.id}`: si `status === "processed"`, responder `200 { received: true, duplicate: true }`. Si no, marcar `status: "processing"`.
     - Procesar eventos mínimos:
       - `checkout.session.completed`
       - `customer.subscription.updated` (respetando `cancel_at_period_end: true` sin degradar hasta `deleted`)
       - `customer.subscription.deleted` (downgrade a `free`, `subscriptionStatus: "canceled"`, `cancelAtPeriodEnd: false`)
       - `invoice.payment_failed` (`subscriptionStatus: "past_due"`, `paymentFailedAt: serverTimestamp()`)
       - `invoice.paid` (limpiar `paymentFailedAt: null`, restaurar `subscriptionStatus: "active"`)
     - Marcar `stripeEvents/{event.id}` como `status: "processed"` solo tras actualizar `users/{uid}` (o `status: "failed"` en caso de error).
3. Exportar las 3 funciones en `functions/src/index.ts` y agregar los rewrites en `firebase.json`:
   - `/api/stripe/checkout-session` → `stripeCheckoutSession`
   - `/api/stripe/manage-subscription` → `stripeBillingPortal`
   - `/api/stripe/webhook` → `stripeWebhook`
4. Conectar `resolveEffectivePlan` con la cuota mensual de IA en `functions/src/offers/offerAiInfra.ts` y sus consumidores (`parseJobOffer.ts`, `matchJobOffer.ts`, `validateCvAgainstOffer.ts`):
   - Leer `users/{uid}`, calcular `effectivePlan = resolveEffectivePlan(userData)` y obtener `monthlyUses` y `technicalTokenCap` desde `plans.json`.
   - Pasar esos límites resueltos a `readCurrentQuotaSummary`, `preCheckMonthlyQuota` y `consumeMonthlyQuota` (usando siempre el límite del `effectivePlan` vigente en lugar de quedarse pegado al `offerParsesLimit` previo del doc `usage/{YYYY-MM}` cuando hay upgrade/downgrade).
   - Mantener el contrato `429 MONTHLY_QUOTA_EXCEEDED` con `details` / `quota` y `resetAt`.

### Paso 4: Frontend (`ProUpgradeModal`, `AiQuotaModal` y gestión de suscripción)
1. Crear `src/services/billingService.ts` y `src/hooks/useBilling.ts`:
   - `startCheckout(priceId, tier)` enviando `Authorization: Bearer <idToken>` a `/api/stripe/checkout-session` (con soporte `VITE_FUNCTIONS_URL` igual que `offerAiParser.ts`).
   - `openBillingPortal()` enviando `Authorization: Bearer <idToken>` a `/api/stripe/manage-subscription`.
   - Persistencia pre-auth (`pendingCheckoutPlan` en `sessionStorage`) y reanudación automática al iniciar sesión.
   - Detección de `?session=success` en URL, limpieza del query param con `history.replaceState`, banner optimista y `refreshBillingState()` con reintentos escalonados (`0ms`, `1500ms`, `3500ms`) + sincronización del perfil/cuota.
   - Limpiar o alinear `src/components/AuthContext.tsx` para evitar el endpoint legacy `/stripe/checkout-session` sin auth.
2. Actualizar `src/features/offers/services/offerAiParser.ts`:
   - Resolver `createDefaultOfferQuota(userPlan)` y fallbacks desde `plans.json` (cero límites hardcoded).
3. Actualizar `src/components/ProUpgradeModal.tsx` y `src/features/offers/components/AiQuotaModal.tsx`:
   - En `ProUpgradeModal`: mostrar precios/límites desde `plans.json`, selector mensual/anual si hay `VITE_STRIPE_PRICE_ID_PRO_MONTHLY` / `YEARLY`, CTA de Checkout para usuarios `free`, y CTA de **Gestionar suscripción (Customer Portal)** si el usuario ya es `pro` o tiene `hasActiveCustomer`.
   - En `AiQuotaModal`: conectar el CTA `"Subir a Plan Pro"` al flujo de Checkout (o abrir `ProUpgradeModal` conectado a `startCheckout`), mostrar banner de `past_due` / `cancelAtPeriodEnd` con acceso directo a `openBillingPortal()`, y mostrar botón de gestión de suscripción para usuarios `pro`.
   - Conectar `OffersWorkspace.tsx` y `CvUploadModal.tsx` con el hook/acciones de billing.

### Paso 5: Verificación, pruebas y cierre
1. Pruebas unitarias (`bun test`):
   - Validación de `plans.json` contra `plans.schema.json` y paridad con la copia de `functions/`.
   - Tests de `resolveEffectivePlan` (override, `active`, `cancelAtPeriodEnd`, `past_due` dentro y fuera de `gracePeriodDays`, `canceled`, `unpaid`, `incomplete_expired`) y resolución de cuota en `free` vs `pro`.
   - Tests de idempotencia y ciclo de vida de eventos Stripe (firma inválida `400`, duplicado `evt_...` retorna `{ received: true, duplicate: true }`, `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `invoice.paid`).
2. Pruebas de `firestore.rules` contra emulador de Firestore:
   - Verificar que un usuario autenticado NO puede modificar `plan`, `subscriptionStatus`, `stripeCustomerId`, `planOverride`, etc. en `users/{uid}`.
   - Verificar que un usuario sí puede actualizar campos de perfil permitidos cuando existen campos de billing en `users/{uid}`.
   - Verificar que `stripeEvents/{eventId}` deniega lectura y escritura al cliente.
3. Validación técnica obligatoria:
   - `npx tsc --noEmit` (frontend)
   - `npm run lint:functions` (`tsc --noEmit -p functions/tsconfig.json`)
   - `bun test`
   - `npx vite build`
4. Mover este plan a `docs/issues/done/` tras aprobación final del usuario.

---

## 4. Criterios de Aceptación
- [ ] `plans.json` existe, cumple `plans.schema.json` y ni frontend ni Cloud Functions hardcodean límites de cuotas, topes de tokens o precios.
- [ ] `firestore.rules` bloquea modificaciones de cliente sobre campos de billing (`billingFieldsUnchanged()`), bloquea acceso cliente a `stripeEvents/{eventId}` y permite actualizaciones legítimas del perfil de usuario.
- [ ] Cloud Functions 2nd Gen (`stripeCheckoutSession`, `stripeBillingPortal`, `stripeWebhook`) verifican Auth Bearer / firma HMAC con `rawBody`, aplican idempotencia transaccional en `stripeEvents/{eventId}` y soportan `STRIPE_WEBHOOK_SECRET_LOCAL`.
- [ ] `resolveEffectivePlan` gobierna `preCheckMonthlyQuota` y `consumeMonthlyQuota` en `users/{uid}/usage/{YYYY-MM}` reflejando upgrades y degradaciones sin quedarse pegado a límites antiguos.
- [ ] `ProUpgradeModal` y `AiQuotaModal` permiten iniciar Checkout si es `free`, reanudan intención pre-auth, refrescan estado tras `?session=success`, y abren Customer Portal si ya es `pro` o está `past_due`/`cancelAtPeriodEnd`.
- [ ] Todos los tests unitarios, validación de `firestore.rules` en emulador, `npx tsc --noEmit`, `npm run lint:functions` y `npx vite build` pasan tras el último cambio.
