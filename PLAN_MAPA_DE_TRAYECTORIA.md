# Plan Técnico y de UI: Mapa de Trayectoria (Gantt Editorial)

## 1. Diagnóstico de archivos afectados

| Category | File | Role | Changes needed |
|---|---|---|---|
| **Logic engine** | `src/utils/timelineTracks.ts:1233-1258` | Overlap adjacency graph (>= 2 months tolerance) | Refine overlap detection to use **sub-intervalos reales** instead of grouping sequential companies into giant blocks. The current `>= 2` month check is correct but needs to operate on normalized month-level slices, not just start/end comparison between two units. | Need to ensure the BFS connected-components correctly segment by **real sub-intervals** (not just >=2 months between any two orgs). |
| **Logic engine** | `src/utils/overlapDetector.ts:650-799` | `computeComponentOverlaps` sweep-line | Adjust sweep-line to mark **actividad paralela** (`--accent`/`-subtle`) only on actual overlap slices where >=2 distinct orgs are active. The current logic already does this but needs validation that it operates on **normalized YYYY-MM** month spans. |
| **View component** | `src/components/ParallelTimelineView.tsx` | Renders the Gantt grid, tracks, achievements | Insert **Mapa de Trayectoria** banner above the experience cards. The component already has the data (segments, tracks, overlaps, organizations, stats) — we need to add the editorial header and ensure the Gantt bars use CSS tokens, not hardcoded `#FFF`/`#000`. |
| **Date utilities** | `src/utils/experienceDateUtils.ts` | Date parsing/normalization | Ensure `importedAt` is never used as a milestone date (already handled via `resolveLogTimestamp` at line 269-287 which returns `Number.MIN_SAFE_INTEGER` for createdAt). No changes needed — this is already correct. |
| **Types** | `src/types/index.ts:178` | `UserProfile.plan` enum | No changes needed. Plan system already gates features correctly. |

---

## 2. Cálculo porcentual del Gantt (fechas YYYY-MM a left/width)

### Mapeo de `YYYY-MM` → posición y dimensión

1. **Rango dinámico**: Calcular `minStartMonthIndex` y `maxEndMonthIndex` en tiempo real a partir de todos los `TrackUnit.span` values (experiencias + proyectos + logros sin asignar). No hay hardcodeado `2022-2026` — el eje se adapta al conjunto de datos real.

2. **Conversión mes → índice**: Cada mes `YYYY-MM` se traduce a `monthIndex = year * 12 + (month - 1)` (0-based, donde enero = 0).

3. **Fórmula de posición (`left`)**:
   ```
   leftPercent = ((startMonthIndex - minStartMonthIndex) / (maxEndMonthIndex - minStartMonthIndex)) * 100
   left = `leftPercent%`
   ```
   - Si `minStartMonthIndex === maxEndMonthIndex` (único mes de datos), `left = 0%`.

4. **Fórmula de ancho (`width`)**:
   ```
   widthPercent = ((endMonthIndex - startMonthIndex + 1) / (maxEndMonthIndex - minStartMonthIndex + 1)) * 100
   width = `widthPercent%`
   ```
   - El `+1` porque los índices son inclusive (un solo mes = 1 mes de ancho).
   - Si el rango total es 0, width = 100% (o handling de borde).

5. **Manejo de `Present` / fecha actual**:
   - Cuando una experiencia tiene `isCurrent: true`, su `endMonthIndex` se omite del cálculo de `maxEndMonthIndex` y en su lugar se usa un ancho ilimitado indicado visualmente con una flecha/etiqueta "Actualidad" al final del track.
   - La etiqueta del año en el eje muestra el año de inicio y, si ongoing, el año actual (2026).

### Alineación de etiquetas de años

- Los años del eje se calculan como `Math.floor(monthIndex / 12)`.
- Se muestran en los puntos de división anuales: `2022, 2023, 2024, 2025, 2026` (o el rango que cubran los datos).
- Las etiquetas usan la tipografía monoespaciada `tabular-nums` y color `--text-primary` (`#2B1810`).

### Zonas de actividad paralela (`--accent` / `--accent-subtle`)

- Se insertan **solo** en los slices del sweep-line donde `activeOrgCount >= 2`.
- El fondo usa `--accent-subtle` (`#FDE4D6`) con una franja superior en `--accent` (`#E85D2A`).
- El ancho de la zona paralela es el `widthPercent` calculado igual que los tracks, pero superpuesto sobre los tracks correspondientes.
- **No se dibuja** si no hay solapamiento real >= 2 meses entre organizaciones distintas.

---

## 3. Mapeo dinámico de datos

### Filas del Gantt (tracks)

Cada `TimelineSegment` produce un conjunto de `TimelineTrack` items. La vista `ParallelTimelineView` los itera y renderiza:

| Dato fuente | Cómo se mapea a UI |
|---|---|
| `segment.tracks` | Cada track = una fila horizontal con barra de organización y logros. |
| `track.organization` / `track.organizationKey` | Color de fondo via token `--bar-N` (usar secuencia ciclada de `--accent` y tonos cálidos). |
| `track.periodLabel` / `track.axisStartLabel` / `track.axisEndLabel` | Texto etiqueta debajo de la barra. |
| `track.achievements` | Filas pequeñas dentro de la tarjeta (ya renderizadas por `renderAchievementRow`). |
| `track.projects` | Secciones dentro de la tarjeta (renderizadas por `renderProjectSection`). |
| `segment.parallel` | Bandera para mostrar el indicador de "cruce" móvil y las zonas de actividad paralela. |
| `segment.overlaps` | Enlaces `TimelineOverlapLink` que definen dónde dibujar las franjas de `--accent-subtle`. |
| `segment.organizations` / `segment.organizationKeys` | Resumen en la cabecera superior. |
| `tracksResult.stats` | Contador dinámico `{totalTracks} tracks · {totalOrgs} organizations` en la cabecera. |

### Efecto de filtros

- **`filterMode: "parallel_only"`**: Solo muestra segmentos donde `parallel === true`.
- **`filterMode: "by_organization"`**: Filtra por `selectedOrgKey`, oculta los demás.
- **Todos los filtros** son de lectura/curaduría — no mutan el historial de la bóveda ni los datos de Firestore. Solo filtran la visualización en memoria.

### Tooltips y clics

- Cada track/achievement/project es interactivo vía `onEditItem` y `onToggleSelection`.
- Los tooltips pueden mostrarse al pasar el ratón, mostrando el rango completo (`startDate – endDate`) y tecnologías asociadas, usando los tokens CSS.

---

## 4. Casos borde y criterios de aceptación

| Caso | Descripción | Criterio de aceptación |
|---|---|---|
| **Empleos secuenciales con empalme de 1 mes** | Ejemplo: Job A termina en junio 2024, Job B empieza en julio 2024. | **No debe considerarse paralelo**. El tolerancia `>= 2 meses` en `computeAdjacency` y `computeComponentOverlaps` ya evita esto. El Gantt debe mostrar las dos barras una después de otra sin zona de solapamiento `--accent-subtle`. |
| **Actividad paralela continua** | Consultoría / freelance / proyectos personales que se superponen con empleo formal de >= 2 meses. | **Sí debe mostrar zona `--accent-subtle`** entre las barras correspondientes. El color de la franja es `--accent` (`#E85D2A`) sobre `--accent-subtle` (`#FDE4D6`). |
| **Logros importados sin fecha propia** | Achievement con `date === String(log.createdAt)` (fecha de importación). | **Nunca usar `createdAt`** como fecha del hito (ya está protegido en `resolveLogTimestamp` línea 269-287). En su lugar, mostrar el rango de la experiencia padre o "Sin fecha". |
| **Ausencia de duplicados (jerarquía Experiencia → Proyecto → Logro)** | Un mismo logro aparece bajo su proyecto explícito y también como `directAchievement`. | **Cada logro se muestra una sola vez**. El código en `buildTrackHierarchy` (línea 486-520) ya tiene lógica para: 1) verificar coincidencia por `relatedAchievementIds`, 2) agrupar por `log.project`, 3) si no hay proyecto, empujar a `directAchievements`. No debe haber repetición. |
| **Ausencia de mutaciones silenciosas** | El Gantt y los filtros no deben modificar nada en Firestore ni en el vault. | **Validado**: todos los selectores y handlers son de solo lectura. Los cambios de config (resolución de conflictos) pasan por `TimelineOverlapBanner` y se guardan en una config explícita, nunca en los datos brutos. |
| **Zona de actividad paralela solo donde corresponde** | Datos con 3 orgs donde la Org1 y Org2 se superponen 3 meses, y Org2 y Org3 se superponen 3 meses, pero Org1 y Org3 no se superponen. | Debe aparecer una zona `--accent-subtle` contigua entre Org1 y Org2, y otra zona contigua entre Org2 y Org3, pero **no** una zona única que cubra desde Org1 hasta Org3. El algoritmo de *merged runs* del sweep-line maneja esto correctamente al unir slices contiguos. |
| **Rango temporal único (un solo mes de datos)** | El usuario tiene solo una experiencia de un mes (ej. "Enero 2025"). | El eje debe mostrar solo ese mes, `left = 0%`, `width = 100%`, y no dibujar zonas de paralela (ya que no hay >= 2 orgs). |
| **Validación con tests + `tsc --noEmit`** | Ejecutar suite de tests y TypeScript checker. | **Tests**: `src/utils/timelineTracks.test.ts`, `src/utils/overlapDetector.test.ts` deben pasar. **Build**: `npx tsc --noEmit` debe tener cero errores. |

---

## 5. Resumen de cambios planeados (sin ejecutar todavía)

### Archivos a modificar (lógica y UI):

1. **`src/components/ParallelTimelineView.tsx`**
   - Añadir encabezado editorial `Mapa de Trayectoria · Solapamiento visual` con contador `{totalTracks} tracks · {totalOrgs} organizations` usando tipografía `tabular-nums` y colores `--panel`/`--elevated`/`--border`/`--accent`.
   - Insertar antes de la lista de tracks un canvas/HTML Gantt que:
     - Calcula `minStartMonthIndex` / `maxEndMonthIndex` dinámicamente de `tracksResult.stats`.
     - Para cada segment/Track: compute `left` y `width` usando las fórmulas del punto 2.
     - Dibuja franjas `--accent-subtle`/`--accent` solo donde `segment.parallel` y los overlaps correspondientes existan.
     - Ejes de años alineados con `formatYearLabel`/`formatNumericPeriodLabel`.
   - Ajustar estilos CSS para usar tokens `--panel`/`--elevated`/`--border` en lugar de valores hardcoded.

2. **`src/utils/timelineTracks.ts`**
   - Revisar `computeComponentOverlaps` para asegurar que la detección de slices use **sub-intervalos reales** por mes (`YYYY-MM`) y no solo comparación start/end entre dos unidades.
   - Verificar que la tolerancia `>= 2 meses` se aplique correctamente sobre los slices contiguos del sweep-line, no como un todo global.

3. **`src/utils/overlapDetector.ts`**
   - Pequeños ajustes en `computeComponentOverlaps` si es necesario para asegurar que las zonas de actividad paralela se superpongan exactamente sobre los tracks correspondientes.

### No tocar (ya está correcto):

- `src/utils/experienceDateUtils.ts` — `resolveLogTimestamp` ya descarta `importedAt/createdAt`.
- `src/types/index.ts` — schema de plan free/pro ya existe.
- Lógica de solapamiento `>= 2 meses` — es la filosofía correcta para evitar marcar transiciones de empleo como paralelas.

---

**Fin del plan.** Espero la aprobación antes de editar algún archivo.