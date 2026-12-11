# Plan: Restringir CORS en `parseJobOffer` a dominios de GoalRecall

## Contexto y Objetivo
Al revisar los últimos detalles previos al despliegue de `parseJobOffer`, se verificó que:
1. El orden de `runTransaction` vs. caché, validación y errores de Gemini es correcto.
2. `firebase.json` y `parseJobOffer.ts` ya apuntan a la base de datos nombrada `ai-studio-captainslog-2d448140-c80d-412d-8afd-b58de12e4181`.
3. Sin embargo, `parseJobOffer` usa `cors: true` con `invoker: "public"`, lo que deja CORS abierto a cualquier origen en producción.

El objetivo es restringir `cors` en `parseJobOffer` a los dominios oficiales de GoalRecall en producción, permitiendo orígenes locales (`localhost` / `127.0.0.1`) únicamente cuando se ejecuta en el emulador (`FUNCTIONS_EMULATOR === "true"`).

## Impacto Técnico
- **Archivo afectado**: `functions/src/offers/parseJobOffer.ts`
- **Colecciones afectadas**: Ninguna (solo configuración `onRequest` de Cloud Functions 2nd Gen).

## Plan de Pasos
1. Definir `ALLOWED_ORIGINS` en `functions/src/offers/parseJobOffer.ts` con:
   - `https://goalrecall.com`
   - `https://www.goalrecall.com`
   - `https://goalrecall-bb4d0.web.app`
   - `https://goalrecall-bb4d0.firebaseapp.com`
   - Orígenes adicionales opcionales vía `process.env.ALLOWED_ORIGINS` (separados por coma).
   - Regex `/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/` únicamente cuando `process.env.FUNCTIONS_EMULATOR === "true"`.
2. Reemplazar `cors: true` por `cors: resolveAllowedOrigins()` en la configuración de `onRequest` de `parseJobOffer`.
3. Verificar compilación con `npm --prefix functions run build` y `npx tsc --noEmit`.
4. Mover este plan a `docs/issues/done/` tras finalizar y esperar aprobación final del issue.

## Criterios de Aceptación
- `parseJobOffer` no usa `cors: true` en producción.
- Solo los dominios de GoalRecall (y `localhost`/`127.0.0.1` en emulador) son aceptados por CORS.
- La verificación obligatoria de `Bearer <idToken>` se mantiene intacta en todas las llamadas.
- `npm --prefix functions run build` y `npx tsc --noEmit` pasan sin errores.
