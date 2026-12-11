# Plan: Corregir guardado y parpadeo al hacer scroll en `OfferIngestModal`

## Contexto y Objetivo
Al usar el modal de ingreso de ofertas (`OfferIngestModal.tsx`), se presentan dos problemas:
1. **Botón de guardar poco visible / aparentemente inactivo al hacer click:**
   - El footer con los botones `Cancelar` y `Guardar oferta` está dentro del contenedor scrolleable en lugar de permanecer fijo (`shrink-0`), por lo que queda oculto al expandir los campos estructurados.
   - El `<input type="url">` sin `noValidate` en el `<form>` puede bloquear silenciosamente `onSubmit` si el usuario ingresa una URL sin esquema (`https://`) mientras el campo está fuera de vista.
   - El banner de error (`errorMsg`) se renderiza arriba del scroll, por lo que cualquier error al guardar (validación, permisos o `hasMinimumOfferContentPayload`) pasa desapercibido desde la parte inferior del modal.
   - Si el usuario solo agrega tags en `stackCore` sin `role`/`company`/`rawText`, `hasAnySavableContent` habilita el botón pero `hasMinimumOfferContentPayload` rechaza el guardado; conviene asegurar un `role` fallback o alinear la validación.
2. **Parpadeos al hacer scroll en el modal:**
   - El contenedor raíz usa `bg-[#2B1810]/35 backdrop-blur-xs` y aplica `max-h-[90vh] overflow-y-auto` directamente sobre la tarjeta con `rounded-[12px]`, lo que provoca repintados del compositor y parpadeos al scrollear en macOS/Chrome/Safari.
   - Otros modales del proyecto (`ExperienceModal.tsx`, `QuickLogModal.tsx`) evitan esto usando `bg-[#2B1810]/60 backdrop-blur-sm` en el backdrop y `overflow-hidden flex flex-col max-h-[90vh]` en la tarjeta, con header fijo (`shrink-0`), cuerpo scrolleable (`flex-1 overflow-y-auto overscroll-contain`) y footer fijo (`shrink-0`).

## Impacto Técnico
- **Archivo afectado:**
  - `src/features/offers/components/OfferIngestModal.tsx`
- **Sin cambios en:**
  - `firestore.rules`, `functions/`, ni tipos compartidos.

## Plan de Pasos Detallado
1. Refactorizar el layout de `OfferIngestModal.tsx` al patrón estándar de modales del proyecto:
   - Backdrop: `bg-[#2B1810]/60 backdrop-blur-sm` (eliminando `backdrop-blur-xs` que genera ruido visual).
   - Tarjeta del modal: `bg-elevated border border-border rounded-[12px] max-w-2xl w-full shadow-lg max-h-[90vh] overflow-hidden flex flex-col`.
   - Header fijo (`shrink-0`) con título, subtítulo y botón cerrar (`X`).
   - Formulario (`flex-1 min-h-0 flex flex-col`) con `noValidate` para evitar bloqueos silenciosos de `type="url"` y validar explícitamente si hiciera falta.
   - Cuerpo scrolleable (`flex-1 overflow-y-auto overscroll-contain px-6 sm:px-7 py-5 space-y-4`) separado del header y del footer.
   - Footer fijo (`shrink-0`) siempre visible con `errorMsg` (si existe, justo encima o visible sin tener que scrollear arriba) y los botones `Cancelar` y `Guardar oferta` (`type="submit"`).
2. Asegurar en `handleSubmit` que si `hasAnySavableContent` es verdadero pero no hay `rawText`/`url`/`company`/`role` (ej. solo `stackCore` cargado manualmente), se envíe `role: resolvedRole || "Rol sin especificar"` para cumplir `hasMinimumOfferContentPayload` sin fallar silenciosamente.
3. Verificar compilación con `npx tsc --noEmit` y `npx vite build`.
4. Mover este plan a `docs/issues/done/` al finalizar.

## Criterios de Aceptación
- [ ] El botón `Guardar oferta` permanece siempre visible en el footer fijo del modal y ejecuta `handleSubmit` al hacer click.
- [ ] Cualquier error al guardar se muestra de forma visible sin quedar oculto arriba del scroll.
- [ ] El scroll dentro del modal es fluido y sin parpadeos sobre el backdrop.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
