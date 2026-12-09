# Plan: Sincronizar filtro "Solo paralelos" con Mapa de Trayectoria y aclarar contador

**Prioridad:** P2  
**Fecha:** 2026-12-09  
**Estado:** Pendiente de aprobación

---

## 1. Contexto y Objetivo

Actualmente en `ParallelTimelineView`:
1. Al cambiar el filtro a **"Solo paralelos"** (`parallel_only`) o **"Por organización"** (`by_organization`), el listado inferior (`visibleSegments`) sí se filtra, pero el **Mapa de Trayectoria (Gantt)** superior sigue leyendo `tracksResult.organizations` y `tracksResult.segments` sin filtrar. Por ello, visualmente parece que el tab **"Solo paralelos"** no hace nada (especialmente si las experiencias paralelas ya están arriba o si todas pertenecen al mismo tramo).
2. El badge del botón **"Solo paralelos"** muestra `tracksResult.stats.parallelSegments` (`1` cuando 3 experiencias solapadas forman un único clúster conectado), lo cual resulta confuso porque el usuario ve 3 experiencias solapadas y no queda claro si `1` indica un tramo/bloque paralelo o un único solape.

**Objetivo:**
- Hacer que el **Mapa de Trayectoria (Gantt)** respete `visibleSegments` (y el filtro activo) para que cambiar de tab actualice tanto el Gantt como los carriles cronológicos (incluyendo su rango de años y conteo de carriles).
- Aclarar el contador de experiencias/tramos paralelos para que refleje con claridad cuántas experiencias/carriles participan en actividad paralela (o mostrar ambos de forma inequívoca en el UI).

---

## 2. Impacto Técnico

Archivos afectados:
- `src/utils/timelineTracks.ts`:
  - Evaluar añadir a `TimelineTracksResult.stats` el conteo de pistas/experiencias paralelas (`parallelTracks`: número de `tracks` dentro de segmentos donde `seg.parallel === true`), manteniendo `parallelSegments` para compatibilidad.
- `src/components/ParallelTimelineView.tsx`:
  - Derivar las organizaciones, pistas, conteo de carriles y rango de años del **Mapa de Trayectoria (Gantt)** a partir de `visibleSegments` (respetando también `selectedOrgKey` cuando `filterMode === "by_organization"`).
  - Actualizar el badge del botón **"Solo paralelos"** y/o su `title`/etiqueta para mostrar de forma clara el número de experiencias/carriles en paralelo (p. ej. `3` en lugar de `1` bloque, o `1 tramo · 3 exp.` / `parallelTracks` con tooltip explicativo).
- Tests unitarios (si existen o nuevos en `tests/` / `src/utils/timelineTracks.test.ts`):
  - Verificar `parallelTracks` y `parallelSegments` en `buildTimelineTracks`.
  - Verificar `npx tsc --noEmit`, `bun test` y `npx vite build`.

No hay cambios en Firestore, Cloud Functions ni `firestore.rules`.

---

## 3. Plan de Pasos Detallado

1. **Actualizar estadísticas en `src/utils/timelineTracks.ts`**:
   - Añadir `parallelTracks: number` a `TimelineTracksResult["stats"]`, calculado como la suma de `seg.tracks.length` para los segmentos con `seg.parallel === true`.
2. **Sincronizar el Gantt con `visibleSegments` en `src/components/ParallelTimelineView.tsx`**:
   - Calcular `ganttOrganizations` y sus `orgTracks` a partir de `visibleSegments` en lugar de `tracksResult.segments`.
   - En modo `by_organization`, filtrar además las pistas del Gantt por `selectedOrgKey` (por si un segmento paralelo incluye otras organizaciones).
   - Recalcular el rango del eje X (`minYear` / `maxYear`) a partir de las pistas visibles del Gantt cuando haya pistas visibles (con fallback al rango global si `visibleSegments` está vacío).
   - Ocultar el Gantt cuando `visibleSegments.length === 0` (para que coincida con el estado vacío de filtro).
3. **Clarificar el contador en el tab "Solo paralelos"**:
   - Mostrar `tracksResult.stats.parallelTracks` en el badge del botón **"Solo paralelos"** (con `title` descriptivo indicando tramos paralelos y experiencias solapadas), manteniendo el resumen en la cabecera claro.
4. **Validación**:
   - Ejecutar `bun run lint` (`tsc --noEmit`), `bun test` y `npx vite build`.

---

## 4. Criterios de Aprobación / Aceptación

- [ ] Al pulsar **"Solo paralelos"**, el **Mapa de Trayectoria (Gantt)** se actualiza mostrando únicamente las organizaciones/experiencias con actividad paralela y ajustando el contador de carriles y rango de años.
- [ ] Al pulsar **"Por organización"**, el **Mapa de Trayectoria (Gantt)** muestra únicamente la organización seleccionada.
- [ ] Al volver a **"Todo"**, se muestran todas las organizaciones y segmentos.
- [ ] Con 3 experiencias solapadas en 1 clúster, el indicador del tab **"Solo paralelos"** refleja de forma clara las **3** experiencias/carriles paralelos (en lugar de mostrar un `1` ambiguo).
- [ ] `bun run lint`, `bun test` y `npx vite build` pasan sin errores.
