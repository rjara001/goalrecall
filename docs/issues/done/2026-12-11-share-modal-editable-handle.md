# P2: Permitir editar el handle (`/u/:username`) en ShareDeckModal siempre que el enlace no esté publicado

## 1. Contexto y Objetivo
Actualmente en `src/components/ShareDeckModal.tsx`, cuando el enlace público no está creado (`!isLinkCreated`, por ejemplo tras eliminar un link anterior o antes de publicar por primera vez) y el handle propuesto está libre (`!isHandleTakenByOther`), el input principal (`cleanHandleUrl`) permanece `readOnly` y no se muestra el editor de handle. Esto impide al usuario elegir un identificador personalizado desde el modal antes de pulsar **Crear Link**.

**Objetivo:**
- Hacer editable el handle (`/u/:username`) dentro de `ShareDeckModal` siempre que `!isCheckingStatus && !isLinkCreated` (no solo cuando haya colisión con otro usuario).
- Validar disponibilidad en vivo con `checkUsernameAvailabilityFirestore` mientras el usuario escribe, manteniendo el botón **Crear Link** deshabilitado si el handle es inválido o está ocupado.

---

## 2. Impacto Técnico
- **Archivos afectados**:
  - `src/components/ShareDeckModal.tsx`: habilitar la edición inline del handle cuando `!isCheckingStatus && !isLinkCreated`, ejecutar la verificación de disponibilidad reactiva para cualquier edición de `editableHandle`, y deshabilitar **Crear Link** cuando el handle no sea válido o no esté disponible.
- **Colecciones Firestore afectadas**:
  - Lectura de disponibilidad en `publicShowcases/{username}` (sin cambios en reglas ni índices).

---

## 3. Plan de Pasos Detallado
1. Generalizar el `useEffect` de verificación de `editableHandle` en `ShareDeckModal.tsx` para ejecutarse siempre que `isOpen && !isLinkCreated && !isCheckingStatus` (cuando `editableHandle` cambie respecto al `defaultUserHandle` o si `isHandleTakenByOther` es `true`).
2. Renderizar el editor de handle (`goalrecall.com/u/` + `<input>` + feedback de disponibilidad + sugerencias si está ocupado) cuando `!isCheckingStatus && !isLinkCreated`, mostrando el banner de advertencia solo cuando `isHandleTakenByOther` sea `true`.
3. Verificar con `npx tsc --noEmit` y `npx vite build`.

---

## 4. Criterios de Aceptación
- [ ] Tras eliminar un enlace publicado en `ShareDeckModal`, el usuario puede editar el handle directamente antes de volver a pulsar **Crear Link**.
- [ ] El modal valida disponibilidad en tiempo real y bloquea **Crear Link** si el handle tiene menos de 3 caracteres o ya está tomado por otro usuario.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
