# Rename de botones: "Analizar oferta" y "Recalcular con tu historial"

## Contexto y Objetivo
Los nombres actuales de dos acciones en el flujo de ofertas generan confusión sobre qué hace cada proceso:
1. **"Analizar oferta"** (`OfferIngestModal.tsx`): solo extrae y parsea con IA los campos estructurados del texto de la vacante (no evalúa el historial).
2. **"Recalcular con tu historial"** (`OffersWorkspace.tsx`): no re-analiza la oferta con IA, sino que ejecuta el match local (`evaluateOfferAlignment`) entre los requisitos ya guardados de la oferta y la bóveda/historial actual del usuario.

El objetivo es renombrar ambos botones (en español e inglés) para reflejar con precisión qué hace cada acción.

## Propuesta de textos (a confirmar en aprobación)
- En [`OfferIngestModal.tsx`](file:///Users/rodrigo.jara/dev-personal/goalrecall/src/features/offers/components/OfferIngestModal.tsx):
  - ES: **"Extraer datos"** o **"Extraer y parsear"** (estado cargando: *"Extrayendo..."*)
  - EN: **"Extract data"** o **"Extract & parse"** (estado cargando: *"Extracting..."*)
- En [`OffersWorkspace.tsx`](file:///Users/rodrigo.jara/dev-personal/goalrecall/src/features/offers/components/OffersWorkspace.tsx):
  - ES: **"Hacer match con tu historial"** (o **"Evaluar match con historial"**)
  - EN: **"Match with your history"**

*(Nota: también existe `saveAndAnalyzeBtn` en `src/i18n/viewLocales.ts` para la vista legacy/alternativa; se mantendrá fuera de alcance salvo que se pida incluirlo).*

## Impacto Técnico
- **Archivos afectados:**
  - `src/features/offers/components/OfferIngestModal.tsx` (texto del botón de extracción IA y su estado `isAnalyzing`)
  - `src/features/offers/components/OffersWorkspace.tsx` (texto del botón de match contra el historial)
- **Colecciones Firestore / Backend:** Ninguna (cambio puramente de copy en UI).

## Plan de Pasos
1. Confirmar con el usuario la redacción exacta de ambos botones.
2. Actualizar el label (ES/EN) del botón de extracción en `src/features/offers/components/OfferIngestModal.tsx`.
3. Actualizar el label (ES/EN) del botón de match en `src/features/offers/components/OffersWorkspace.tsx`.
4. Verificar `npx tsc --noEmit` y `npx vite build`.

## Criterios de Aceptación
- El botón del modal de ingesta deja claro que extrae/parsea los datos de la oferta (sin dar a entender que hace el match).
- El botón del workspace de ofertas deja claro que hace el match contra el historial/bóveda (sin usar "Recalcular").
- Compilación TypeScript (`npx tsc --noEmit`) y build (`npx vite build`) pasan sin errores.
