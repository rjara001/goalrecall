# Eliminar pestañeos (flicker) al hacer scroll en WorkspaceTopBar

## Contexto y Objetivo
Al hacer scroll en las vistas principales del workspace, reaparecen pequeños pestañeos visuales. Al auditar los elementos `sticky` de la aplicación:
- `Navbar.tsx` (`sticky top-0 z-40 isolate bg-panel`) y `FeaturesView.tsx` (`sticky top-0 z-30 isolate bg-panel`) usan fondo sólido y `isolate` sin `backdrop-blur`.
- En cambio, `WorkspaceTopBar.tsx` (línea 120) usa `sticky top-0 z-30 h-14 bg-canvas/95 backdrop-blur-xs` **sin `isolate`**. En navegadores Chromium/WebKit sobre macOS, `backdrop-filter` (`backdrop-blur-xs`) combinado con `position: sticky` sobre contenido scrolleable provoca repintados y pestañeos de compositing durante el scroll.
- Asimismo, `WorkspaceSidebar.tsx` (línea 491) usa `sticky top-0 h-screen z-30` sin `isolate`.

El objetivo es eliminar el `backdrop-blur-xs` y la transparencia `/95` en `WorkspaceTopBar.tsx`, usando fondo sólido `bg-canvas` con `isolate` (igual que `Navbar.tsx` y `FeaturesView.tsx`), y añadir `isolate` al `<aside>` sticky de `WorkspaceSidebar.tsx` para estabilizar las capas de compositing durante el scroll.

## Impacto técnico
- **Archivos afectados**:
  - `src/components/WorkspaceTopBar.tsx` (línea 120): reemplazar `bg-canvas/95 backdrop-blur-xs` por `isolate bg-canvas`.
  - `src/components/WorkspaceSidebar.tsx` (línea 491): añadir `isolate` al `<aside>` `sticky top-0`.
- **Colecciones Firestore / Backend**: Sin impacto.

## Plan de pasos detallado
1. En `src/components/WorkspaceTopBar.tsx` (línea 120), cambiar `bg-canvas/95 backdrop-blur-xs` a `isolate bg-canvas` manteniendo el borde y dimensiones actuales.
2. En `src/components/WorkspaceSidebar.tsx` (línea 491), agregar `isolate` a la clase del `<aside>` `sticky top-0`.
3. Ejecutar `npx tsc --noEmit` y `npx vite build` para verificar compilación y tipado sin errores.
4. Mover este plan a `docs/issues/done/` y esperar aprobación final del usuario.

## Criterios de aceptación
- [ ] `WorkspaceTopBar` no utiliza `backdrop-blur-xs` ni transparencia sobre el área de scroll y tiene `isolate`.
- [ ] `WorkspaceSidebar` tiene `isolate` en su contenedor `sticky`.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
- [ ] No se producen pestañeos al hacer scroll vertical en las vistas del workspace.
