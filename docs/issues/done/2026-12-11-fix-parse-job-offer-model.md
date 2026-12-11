# Fix: Error `LLM_EXTRACTION_FAILED` en `parseJobOffer` por modelo deprecado (`gemini-2.5-flash-lite`)

## Contexto y Objetivo
Al analizar una oferta en `https://goalrecall.com/api/offers/parse`, el endpoint devuelve HTTP 502 con:
```json
{
  "code": "LLM_EXTRACTION_FAILED",
  "error": "No se pudo analizar la oferta automáticamente. Puedes completar los campos manualmente."
}
```
Al revisar los logs de producción de la Cloud Function `parseJobOffer`, se observó que la API de Gemini rechaza la petición con `404 NOT_FOUND`:
> `This model models/gemini-2.5-flash-lite is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite for the latest features and improvements.`

El objetivo es actualizar el modelo por defecto de `parseJobOffer` a `gemini-3.5-flash-lite` para restaurar el análisis automático de ofertas.

## Impacto Técnico
- **Archivo afectado**: `functions/src/offers/parseJobOffer.ts`
- **Constante**: `DEFAULT_MODEL` (línea 26), actualmente `"gemini-2.5-flash-lite"`.
- No se modifican colecciones de Firestore, reglas de seguridad ni contratos de API.

## Plan de Pasos
1. Actualizar `DEFAULT_MODEL` en `functions/src/offers/parseJobOffer.ts` de `"gemini-2.5-flash-lite"` a `"gemini-3.5-flash-lite"`.
2. Compilar Cloud Functions (`npm run build` dentro de `functions/`) para regenerar `functions/lib/` y verificar que no haya errores de TypeScript.
3. Ejecutar validaciones del proyecto (`npx tsc --noEmit` y `npx vite build`).
4. Mover este plan a `docs/issues/done/` una vez implementado y aprobado.

## Criterios de Aprobación
- `DEFAULT_MODEL` en `functions/src/offers/parseJobOffer.ts` apunta a `"gemini-3.5-flash-lite"`.
- Build de `functions` (`npm run build`), `npx tsc --noEmit` y `npx vite build` pasan sin errores.
- Al desplegar vía push a `main` (CD), `/api/offers/parse` deja de devolver `404` / `LLM_EXTRACTION_FAILED`.
