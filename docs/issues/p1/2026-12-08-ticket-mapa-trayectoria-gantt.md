# Ticket: Mapa de Trayectoria - Gantt Editorial (P1)

## Contexto y Objetivo
Integrar un componente **Mapa de Trayectoria** (Gantt editorial en HTML/CSS puro) encima de las tarjetas de experiencia en `ParallelTimelineView`, usando la paleta *Atardecer Tropical*. Debe resolver la lógica de solapamientos, fechas y jerarquía Experiencia → Proyecto → Logros sin duplicación, cumpliendo las reglas de negocio definidas.

**Áreas afectadas:**
- `src/components/ParallelTimelineView.tsx` — vista y rendering del Gantt
- `src/utils/timelineTracks.ts` — motor de tracks, detección de superposición, componentes conectados
- `src/utils/overlapDetector.ts` — algoritmo sweep-line de slices por mes
- `src/utils/experienceDateUtils.ts` — ya protegido contra `importedAt` (sin cambios)

## Impacto Técnico
1. **Header editorial**: Añadir `"Mapa de Trayectoria · Solapamiento visual"` con contador dinámico `{totalTracks} tracks · {totalOrgs} organizations` usando tipografía `tabular-nums` y tokens CSS `--panel`/`--elevated`/`--border`/`--accent`/`--accent-subtle`.
2. **Gantt de tiempo real**: Eje calculado dinámicamente a partir de los rangos reales de las experiencias (`minStartMonthIndex` / `maxEndMonthIndex`). No hay hardcodeado `2022-2026`. Fórmulas de `left` y `width` porcentuales sobre el rango computado.
3. **Franja de actividad paralela** (`--accent`/`-subtle`): Solo donde haya solapamiento real >= 2 meses entre organizaciones distintas. No se marca transición de 1 mes de empleo.
4. **Jerarquía sin duplicados**: Experiencia → Proyecto → Logro, cada logro mostrado una sola vez. Ya está protegido en `resolveLogTimestamp` que descarta `createdAt`.
5. **Filtros de solo lectura**: `filterMode: "all" | "parallel_only" | "by_organization"` — sin mutaciones en Firestore.

## Plan de Pasos Detallado

| # | Tarea | Archivo | Descripción |
|---|---|---|---|
| 1 | Crear encabezado editorial | `ParallelTimelineView.tsx` | Insertar banner `Mapa de Trayectoria` antes de la lista de tracks. Usar `tracksResult.stats.totalTracks` y `tracksResult.stats.totalOrgs`. |
| 2 | Implementar cálculo dinámico del Gantt | `ParallelTimelineView.tsx` | Computar `minStartMonthIndex` / `maxEndMonthIndex` de todos los tracks. Aplicar fórmulas `left`/`width` porcentuales. Añadir etiquetas de años con `tabular-nums`. |
| 3 | Dibujar franjas de actividad paralela | `ParallelTimelineView.tsx` | Para cada `segment.parallel`, insertar zona `--accent-subtle` con franja `--accent` solo donde correspondan los overlaps del segment. |
| 4 | Refinar lógica de superposición en `timelineTracks.ts` | `src/utils/timelineTracks.ts` | Verificar que `computeComponentOverlaps` use sub-intervalos reales por mes (`YYYY-MM`) y tolerancia `>= 2 meses` correcta. Ajustar si es necesario la detección de slices contiguos. |
| 5 | Probar y validar | `npx tsc --noEmit` / `npx vite build` | Ejecutar TypeScript checker y build. Verificar que tests de `timelineTracks.test.ts` y `overlapDetector.test.ts` pasen. |
| 6 | Mover plan a done | `docs/issues/done/` | Después de aprobación, mover este archivo a `docs/issues/done/`. |

## Criterios de Aceptación

1. **Empleos secuenciales con empalme de 1 mes** → No se considera paralelo; Gantt muestra barras separadas sin zona `--accent-subtle`.
2. **Actividad paralela continua** (consultoría/freelance superpuesta >= 2 meses) → Se muestra zona `--accent-subtle`/`--accent` entre las barras correspondientes.
3. **Logros importados sin fecha propia** → Nunca usa `createdAt`; muestra rango de experiencia padre o "Sin fecha".
4. **Sin duplicados en jerarquía Experiencia → Proyecto → Logro** → Cada logro aparece una sola vez.
5. **Cero mutaciones silenciosas** → Gantt y filtros son de solo lectura; no alteran historial de bóveda/Firestore.
6. **Zona paralela solo donde corresponde** → Si Org1-Org2 se superponen 3 meses y Org2-Org3 también, aparecen dos zonas contiguas, no una única que cubra desde Org1 hasta Org3.
7. **Build y tests pasan** → `npx tsc --noEmit` cero errores; `npx vite build` exitoso; tests de overlap detector y timeline tracks pasan.

## Validación Final

- [ ] `npx tsc --noEmit` — cero errores nuevos
- [ ] `npx vite build` — build exitoso
- [ ] `npm test` o tests específicos de timeline/overlap — todos pasan
- [ ] Revisar `firestore.rules` cubre colecciones modificadas (si aplica)
- [ ] Plan movido a `docs/issues/done/` con aprobación del usuario