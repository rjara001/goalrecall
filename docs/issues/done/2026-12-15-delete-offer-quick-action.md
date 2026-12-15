# P2: Botón de eliminación rápida (`×`) en «Ofertas registradas»

## 1. Contexto y Objetivo

Actualmente, la lista lateral **«Ofertas registradas»** (`OfferListSidebar.tsx`) solo permite seleccionar una oferta de la lista. Para eliminar ofertas duplicadas, archivadas o mal parseadas, el usuario debe entrar al detalle de cada oferta y buscar la acción de borrado allí.

**Objetivo:** Agregar un botón discreto de eliminación rápida (`×`) al extremo derecho de cada fila en la lista lateral «Ofertas registradas», con confirmación inline ligera (`Eliminar` / `Cancelar`), manejo limpio de selección activa en `OffersWorkspace` y persistencia en Firestore.

---

## 2. Impacto Técnico

### Archivos afectados
- `src/features/offers/components/OfferListSidebar.tsx`
  - Agregar prop `onDeleteOffer: (id: string) => Promise<void> | void` (y opcionalmente `isDeleting?: boolean`).
  - Reemplazar el `<button className="c-offer-mini">` por un contenedor `<div>` con un `<button>` interno para seleccionar la oferta (evitando `<button>` anidados inválidos en HTML) y un botón discreto `×` (`aria-label` / `title` accesible: `"Eliminar oferta"` / `"Delete offer"`) al extremo derecho.
  - Implementar estado local `confirmingDeleteId` para mostrar confirmación inline ligera (`Eliminar` / `Cancelar`) en la fila correspondiente, con `e.stopPropagation()` en todos los botones de acción.
- `src/features/offers/components/OffersWorkspace.tsx`
  - Pasar `onDeleteOffer={handleDelete}` (e `isBusy` si aplica) a `<OfferListSidebar />`.
  - Ajustar `handleDelete(offerId)` para que:
    - Si `offerId` corresponde a la oferta actualmente seleccionada (`currentOffer?.id === offerId` o `selectedOfferId === offerId`), actualice `selectedOfferId` a la siguiente oferta disponible en `filteredOffers` (o `offers`, o `""` si no quedan ofertas).
    - Si `offerId` **no** es la oferta seleccionada actualmente, mantenga intacto `selectedOfferId`.
- `src/utils/firestore/repository.ts` (verificación)
  - Ya implementa `deleteJobOfferFirestore(offerId)` (líneas 2315–2325) usando `deleteDoc(doc(firestore, "users", uid, "offers", safeId))` con `requireVerifiedUid()` y `handleFirestoreError(...)`. Se verificará que no requiere cambios adicionales.
- `firestore.rules` (verificación)
  - Ya define en `/users/{userId}/offers/{offerId}` (línea 927): `allow delete: if isOwner(userId) && isValidId(offerId) && hasParentUser(userId);`. Se verificará que permite el borrado al propietario autenticado sin cambios requeridos.
- Tests unitarios en `src/features/offers/services/offerDeleteSelection.test.ts` (o test de lógica/componente compatible con `bun test`)
  - Cubrir eliminación de oferta de la lista, selección de siguiente oferta cuando se elimina la activa, conservación de selección cuando se elimina otra oferta, y estado vacío cuando no quedan ofertas.

### Colecciones Firestore involucradas
- `users/{userId}/offers/{offerId}` (operación `delete`).

---

## 3. Plan de Pasos Detallado

1. **Actualizar `OfferListSidebar.tsx`:**
   - Añadir `onDeleteOffer: (id: string) => Promise<void> | void` y `isDeleting?: boolean` a `OfferListSidebarProps`.
   - Separar el botón de selección de fila del botón de eliminación (`×`) usando un contenedor `div.c-offer-mini` para evitar botones anidados.
   - Al pulsar `×` (`e.stopPropagation()`), activar confirmación inline en esa fila con botones `Eliminar` / `Cancelar` (bilingüe ES/EN).
   - Al confirmar `Eliminar`, invocar `await onDeleteOffer(offer.id)` y limpiar `confirmingDeleteId`.

2. **Actualizar `OffersWorkspace.tsx`:**
   - Extraer helper puro (exportable para testear) o lógica clara en `handleDelete(offerId)` para resolver el siguiente `selectedOfferId` tras eliminar una oferta:
     - Si la oferta eliminada estaba activa (`offerId === currentOffer?.id` o `offerId === selectedOfferId`), seleccionar la siguiente oferta disponible en `filteredOffers` (o `offers`, o `""` si queda vacía).
     - Si la oferta eliminada no estaba activa, conservar la selección actual.
   - Pasar `onDeleteOffer={handleDelete}` e `isDeleting={isBusy}` a `<OfferListSidebar />`.

3. **Verificar persistencia y reglas (`repository.ts` y `firestore.rules`):**
   - Confirmar que `useWorkspaceData.ts` (`handleDeleteJobOffer` -> `deleteJobOfferFirestore`) actualiza el estado `jobOffers` en memoria inmediatamente tras `deleteDoc`, actualizando el contador `OFERTAS REGISTRADAS · N` sin recargar.
   - Confirmar que `firestore.rules` permite `delete` para `isOwner(userId)`.

4. **Tests y validación:**
   - Agregar tests unitarios en `src/features/offers/` verificando la lógica de eliminación y actualización de `selectedOfferId` (incluyendo eliminar oferta activa, eliminar oferta no activa y eliminar la última oferta).
   - Ejecutar `npx tsc --noEmit`, `npm test` (`bun test`) y `npx vite build`.
   - Mover este plan a `docs/issues/done/` al finalizar.

---

## 4. Criterios de Aprobación / Aceptación

- Cada fila de «Ofertas registradas» muestra un botón discreto `×` con `aria-label` y `title` accesibles (`"Eliminar oferta"` / `"Delete offer"`).
- Hacer clic en `×` no selecciona la fila ni dispara navegación (`e.stopPropagation()`), y muestra confirmación inline (`Eliminar` / `Cancelar`).
- Al confirmar, la oferta se elimina de Firestore (`users/{userId}/offers/{offerId}`) y del estado local, actualizando el contador `OFERTAS REGISTRADAS · N` sin recargar la página.
- Si se elimina la oferta seleccionada, `selectedOfferId` pasa automáticamente a la siguiente oferta disponible (o queda vacío si no hay más ofertas); si se elimina otra oferta, se conserva la selección actual.
- `npx tsc --noEmit`, `npm test` y `npx vite build` pasan sin errores.
