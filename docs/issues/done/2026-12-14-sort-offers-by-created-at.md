# P2: Ordenar ofertas laborales por fecha de creación

## Contexto y Objetivo
Actualmente, el listado de ofertas en `OffersWorkspace` / `OfferListSidebar` se muestra en el orden en que llegan los documentos desde el estado/Firestore, sin un mecanismo para que el usuario ordene por fecha de creación (`createdAt`).

El objetivo es permitir al usuario ordenar las ofertas por su fecha de creación en dos direcciones:
- **Más recientes primero (`newest` / descendente)**: orden por defecto, para priorizar las ofertas recién agregadas.
- **Más antiguas primero (`oldest` / ascendente)**: para revisar ofertas anteriores en orden cronológico.

## Impacto Técnico
- **Tipos (`src/types/offer.ts`)**: `JobOffer` ya cuenta con `createdAt: number` y `updatedAt: number`. No requiere cambios de esquema en Firestore (`/users/{uid}/offers/{offerId}`).
- **Lógica de ordenamiento (`src/features/offers/services/offerSorting.ts` o integración en `src/features/offers/services/offerParser.ts`)**:
  - Definir tipo `OfferSortOrder = "newest" | "oldest"`.
  - Implementar helper puro `sortOffersByCreatedAt(offers: JobOffer[], order: OfferSortOrder): JobOffer[]` que ordene sin mutar el array original, usando `createdAt` (con fallback a `updatedAt ?? 0` si algún documento legado no tuviera `createdAt`) y desempate estable por `updatedAt` y luego `id`.
- **Estado y filtrado (`src/features/offers/components/OffersWorkspace.tsx`)**:
  - Agregar estado `sortOrder` (`"newest"` por defecto).
  - Aplicar `sortOffersByCreatedAt` al resultado de `filteredOffers` dentro de `useMemo`.
  - Asegurar que la oferta seleccionada por defecto (`currentOffer`) respete la lista ordenada cuando no haya una selección previa explícita.
- **UI (`src/features/offers/components/OfferListSidebar.tsx`)**:
  - Recibir `sortOrder` y `onChangeSortOrder` por props.
  - Agregar un control compacto y accesible (botón toggle o `<select>`) en la cabecera/barra de filtros del sidebar para alternar entre `"Más recientes"` / `"Más antiguas"` (`"Newest"` / `"Oldest"` en inglés), con soporte bilingüe (`es`/`en`).
  - Mostrar la fecha de creación formateada de forma discreta en la línea de metadata de cada tarjeta de oferta para dar feedback visual claro del orden aplicado.
- **Tests (`src/features/offers/services/offersCore.test.ts` o `offerSorting.test.ts`)**:
  - Cubrir ordenamiento `newest` y `oldest`, inmutabilidad del array de entrada y fallback cuando `createdAt` es `undefined` o `0`.

## Plan de Pasos
1. Crear el helper puro de ordenamiento `sortOffersByCreatedAt` y el tipo `OfferSortOrder` en `src/features/offers/services/offerSorting.ts`.
2. Agregar pruebas unitarias para `sortOffersByCreatedAt` (casos ascendente, descendente, fallback de fechas faltantes e inmutabilidad).
3. Actualizar `OfferListSidebar.tsx` para incluir el selector/toggle de orden por fecha de creación (bilingüe `es`/`en`) y mostrar la fecha de creación en cada ítem de la lista.
4. Conectar el estado `sortOrder` y el ordenamiento en `OffersWorkspace.tsx`, pasando las props a `OfferListSidebar`.
5. Verificar con `npx tsc --noEmit`, `npx vite build` y la ejecución de tests unitarios con Vitest.

## Criterios de Aceptación
- [ ] El usuario puede alternar el orden de las ofertas entre **Más recientes primero** y **Más antiguas primero** desde la barra lateral de ofertas.
- [ ] El ordenamiento funciona en combinación con el filtro por estado (`statusFilter`) y la búsqueda de texto (`searchQuery`).
- [ ] Cada tarjeta de oferta muestra su fecha de creación de forma legible sin romper el diseño actual.
- [ ] Ofertas sin `createdAt` válido no rompen el ordenamiento (fallback seguro).
- [ ] `npx tsc --noEmit`, `npx vite build` y los tests unitarios pasan sin errores.
