# Fix: Regularizar configuración local de Stripe / Functions y visibilidad de errores HTTP

## Contexto y Objetivo
Al hacer clic en Upgrade en `ProUpgradeModal`, el navegador llamaba a `http://localhost:3010/api/stripe/checkout-session` recibiendo `404 Not Found` y mostrando `Could not start checkout. Please try again shortly. (No se pudo iniciar el checkout.)`.
Se detectó que en `.env.local` la variable `VITE_FUNCTIONS_URL` estaba concatenada sin salto de línea al final de `VITE_STRIPE_PRICE_ID_POWER_YEARLY`, por lo que Vite no la cargaba. Además, `src/services/billingService.ts` ocultaba el status HTTP y la URL cuando la respuesta de error no era JSON válido.

## Impacto Técnico
- `.env.local`: separar `VITE_FUNCTIONS_URL="http://127.0.0.1:5101/goalrecall-bb4d0/us-central1"` en su propia línea.
- `src/services/billingService.ts`: incluir el `status` HTTP y la URL llamada cuando `!response.ok` y el cuerpo no sea JSON válido con `error`.
- `functions/.env`: verificación de presencia/estado de `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET_LOCAL` (solo lectura).

## Plan de Pasos
1. Corregir el salto de línea en `.env.local` para exponer `VITE_FUNCTIONS_URL`.
2. Actualizar `src/services/billingService.ts` con un helper compartido para extraer respuestas JSON y reportar `HTTP <status>` + URL cuando `!response.ok` sin JSON de error.
3. Verificar `functions/.env` sin imprimir secretos.
4. Ejecutar `npx tsc --noEmit` y `npx vite build`.

## Criterios de Aceptación
- `.env.local` tiene `VITE_FUNCTIONS_URL` en su propia línea y los 4 `VITE_STRIPE_PRICE_ID_*` coinciden con `functions/.env`.
- `billingService.ts` expone el código HTTP y endpoint en errores no-JSON.
- `npx tsc --noEmit` y `npx vite build` pasan sin errores.
