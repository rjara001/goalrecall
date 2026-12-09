# Ticket: Click en ítem del timeline → foco directo en campos de fecha (P2)

## Contexto y Objetivo
Hoy, al hacer clic en un ítem de la línea de tiempo (`ParallelTimelineView`: barras del Mapa de Trayectoria, tarjetas de experiencia, logros), se abre el editor correspondiente, pero el usuario tiene que buscar a mano la sección de fechas (en `ExperienceModal` el acordeón "Fechas & Período" viene cerrado si no hay fechas; en `QuickLogModal` el panel de contexto con "Fecha del Hito" viene oculto por defecto).

**Objetivo:** cuando el editor se abre desde el timeline, debe abrirse con la sección de fechas desplegada, desplazada a la vista y con el primer campo de fecha enfocado, para corregir fechas rápido.

El resto de puntos de entrada (lista de logros, botón "Editar", etc.) **no cambia** su comportamiento.

## Impacto Técnico
Solo UI / estado local. **Sin cambios en Firestore, reglas, índices ni Cloud Functions.**

| Archivo | Cambio |
|---|---|
| `src/hooks/useAppModals.ts` | Nuevo estado `editFocusTarget: "dates" \| null`. `openEditExperience(exp, opts?)` y `openEditLog(log, opts?)` aceptan `{ focus?: "dates" }`. Se resetea al cerrar el modal. |
| `src/App.tsx` | En `onEditItem` de `ParallelTimelineView` pasar `{ focus: "dates" }`. Propagar `editFocusTarget` a `AppModals`. |
| `src/components/TimelineView.tsx` | Mismo cambio en su `onEditItem` (props `onEditExperience` / `onEditLog` aceptan opts opcionales). |
| `src/components/AppModals.tsx` | Prop nueva `editFocusTarget`, pasada como `focusTarget` a `ExperienceModal` y `QuickLogModal`. |
| `src/components/ExperienceModal.tsx` | Prop `focusTarget?: "dates"`. Si está presente: `setIsDatesOpen(true)` en el efecto de inicialización; `ref` en el input "Fecha Inicio" + contenedor; tras render → `scrollIntoView({ block: "center", behavior: "smooth" })` y `focus()`. |
| `src/components/QuickLogModal.tsx` + `quick-log/useQuickLogForm.ts` + `quick-log/QuickLogContextPanel.tsx` | Prop `focusTarget?: "dates"`. Si está presente: `setIsContextVisible(true)`; `ref` en el input `type="date"` "Fecha del Hito"; scroll + focus tras render. |

Tipos: el literal `"dates"` se define como `EditFocusTarget` en `src/types/index.ts` (fuente única de verdad).

### Fuera de alcance
- **Productos/proyectos**: no tienen campos editables de inicio/fin (solo `createdAt`). Al hacer clic siguen abriendo su editor normal. Si se quiere rango de fechas en productos, va en un ticket aparte (implica cambio de modelo + reglas).

## Plan de Pasos Detallado
1. Añadir `export type EditFocusTarget = "dates";` en `src/types/index.ts`.
2. `useAppModals.ts`: estado `editFocusTarget`, extender `openEditExperience` / `openEditLog` con `opts?: { focus?: EditFocusTarget }`, limpiar en `closeQuickLog` / cierre de experiencia y en los demás `open*` (para no "arrastrar" el foco).
3. `App.tsx` y `TimelineView.tsx`: pasar `{ focus: "dates" }` desde `onEditItem` (solo kinds `experience` y `achievement`).
4. `AppModals.tsx`: nueva prop y propagación.
5. `ExperienceModal.tsx`: abrir acordeón de fechas + `useEffect` que, con `isOpen && focusTarget === "dates"`, haga scroll/focus en el input de inicio (usando `requestAnimationFrame` para esperar al render del acordeón).
6. `QuickLogModal` / `useQuickLogForm` / `QuickLogContextPanel`: abrir panel de contexto + scroll/focus en "Fecha del Hito" (`forwardRef` o prop `dateInputRef`).
7. Validación: `npx tsc --noEmit`, `npx vite build`, tests existentes (`vitest`) en verde.
8. Prueba manual: Timeline → clic barra experiencia, clic tarjeta experiencia, clic logro; y verificar que editar desde la lista de logros **no** fuerza el foco.
9. Mover este archivo a `docs/issues/done/` y esperar aprobación final.

## Criterios de Aceptación
1. Clic en barra del Mapa de Trayectoria o en tarjeta de experiencia → `ExperienceModal` abre con "Fechas & Período" desplegado, visible en pantalla y el cursor en "Fecha Inicio".
2. Clic en un logro del timeline → `QuickLogModal` abre con el panel de contexto desplegado y el foco en "Fecha del Hito".
3. Funciona tanto si la experiencia/logro ya tenía fechas como si no.
4. Abrir los mismos editores desde otros sitios (lista de logros, botón editar, inbox) mantiene el comportamiento actual (sin forzar foco).
5. Cerrar y reabrir un modal sin `focus` no hereda el foco anterior.
6. Clic en producto del timeline → comportamiento actual sin cambios.
7. `npx tsc --noEmit` sin errores nuevos; `npx vite build` OK; tests existentes pasan.
8. Sin cambios en Firestore / reglas / funciones; no se introducen anti-patrones de AGENTS.md §➍.

## Validación Final
- `npx tsc --noEmit`: 0 errores.
- `npx vite build`: OK.
- `bun test`: no ejecutado (bun no instalado en el entorno del agente); no hay tests que cubran estos componentes.
- Sin cambios en Firestore / reglas / funciones.
- Pendiente: prueba manual del usuario y aprobación final.
