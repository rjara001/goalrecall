# Clarificar etiqueta de creación de experiencia en menú "Crear / Registrar"

## Contexto y Objetivo
En el menú desplegable del botón naranjo **"Crear / Registrar"** (`TimelineStatsHeader.tsx`), la opción que abre el modal para crear una nueva experiencia laboral (`onAddExperience`) aparece etiquetada con `t.timeline.addCompanyBtn` (**"Añadir Empresa"** en español), lo cual oculta a primera vista que se trata de la acción para crear una **Experiencia**.

El objetivo es actualizar esa etiqueta para que muestre explícitamente **"Añadir Experiencia"** (usando `t.timeline.addExperience`, que ya existe traducida en todos los idiomas soportados), manteniendo el subtítulo descriptivo *"Empresa, rol o periodo laboral"*.

## Impacto técnico
- **Archivos afectados**:
  - `src/components/timeline/TimelineStatsHeader.tsx` (línea 372): reemplazar `{t.timeline.addCompanyBtn}` por `{t.timeline.addExperience}`.
  - (Opcional / limpieza): verificar si `addCompanyBtn` queda sin uso en `src/i18n/types.ts` y `src/i18n/translations/*.ts` o mantenerlo para no romper compatibilidad si algún test lo referencia.
- **Colecciones Firestore / Backend**: Sin impacto (cambio puramente de UI / i18n).

## Plan de pasos detallado
1. Verificar en `src/i18n/types.ts` y `src/i18n/translations/*.ts` que `t.timeline.addExperience` está presente en todos los idiomas.
2. En `src/components/timeline/TimelineStatsHeader.tsx`, reemplazar `{t.timeline.addCompanyBtn}` por `{t.timeline.addExperience}` dentro del botón de creación de experiencia del menú **"Crear / Registrar"**.
3. Ejecutar `npx tsc --noEmit` y `npx vite build` para validar compilación y tipado sin errores.
4. Mover este plan a `docs/issues/done/` al completar y esperar aprobación final del usuario.

## Criterios de aceptación
- [ ] En el menú **"Crear / Registrar"** de `TimelineStatsHeader.tsx`, la opción para crear experiencia muestra **"Añadir Experiencia"** (y su traducción correspondiente en el resto de idiomas).
- [ ] Al hacer clic en esa opción se sigue abriendo el modal de creación de experiencia (`onAddExperience()`).
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
