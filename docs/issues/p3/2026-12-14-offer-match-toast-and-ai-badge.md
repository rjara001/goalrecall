# Toast específico en "Hacer match" e indicador "con IA" en extracción

## Contexto y Objetivo
1. **Cuál proceso usa IA:**
   - **Usa IA:** **Extraer y parsear** (`OfferIngestModal.tsx` → `parseJobOfferWithAi`). Ya cuenta con el ícono de magia (`Sparkles`), pero falta el apellido **"con IA"** / **"with AI"** en su etiqueta.
   - **No usa IA:** **Hacer match con tu historial** (`OffersWorkspace.tsx` → `evaluateOfferAlignment`), ya que es un motor determinista local. Por tanto, **no** lleva apellido "con IA" ni ícono de magia.
2. **Toast tras hacer match:**
   - Actualmente `handleRecalculateAlignment` llama a `onSaveOffer`, que dispara el toast genérico `"Oferta guardada exitosamente"`. Debe mostrar un mensaje específico de match actualizado (ej. `"Match con tu historial actualizado"` / `"History match updated"`).

## Impacto Técnico
- `src/features/offers/components/OfferIngestModal.tsx`: actualizar etiqueta a `"Extraer y parsear con IA"` / `"Extract & parse with AI"` (manteniendo el ícono `Sparkles`).
- `src/hooks/useWorkspaceData.ts`: aceptar parámetro opcional `options?: { successMessage?: string }` en `handleSaveJobOffer` para personalizar el toast sin romper otros call sites.
- `src/features/offers/components/OffersWorkspace.tsx`: actualizar la firma de `onSaveOffer` y pasar `successMessage` específico desde `handleRecalculateAlignment`.
- Colecciones Firestore / Backend: sin cambios.

## Plan de Pasos
1. Actualizar el texto del botón en `src/features/offers/components/OfferIngestModal.tsx` para incluir `"con IA"` / `"with AI"`.
2. Añadir `options?: { successMessage?: string }` a `handleSaveJobOffer` en `src/hooks/useWorkspaceData.ts` y a `onSaveOffer` en `src/features/offers/components/OffersWorkspace.tsx`.
3. Pasar `successMessage` específico en `handleRecalculateAlignment` (ej. `"Match con tu historial actualizado"` / `"History match updated"`).
4. Verificar `npx tsc --noEmit` y `npx vite build`.

## Criterios de Aceptación
- El botón de extracción muestra el ícono `Sparkles` y el texto `"Extraer y parsear con IA"` (ES) / `"Extract & parse with AI"` (EN).
- El botón de match no muestra ícono de magia ni "con IA", y al completar muestra un toast específico de match actualizado en lugar de `"Oferta guardada exitosamente"`.
- `npx tsc --noEmit` y `npx vite build` pasan sin errores.
