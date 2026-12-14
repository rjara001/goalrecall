# P2: Corregir despliegue de selector de idioma y cursor en Job Pipeline

## Contexto y Objetivo
Se reportan dos problemas de usabilidad en la interfaz:
1. **Dropdown de idioma (`LanguageSelector`) en la barra lateral inferior izquierda**: Al estar ubicado en la parte inferior izquierda de `WorkspaceSidebar`, el menú desplegable abre por defecto hacia abajo (`mt-2`) y alineado a la derecha (`right-0`), provocando que quede oculto o recortado fuera del viewport/sidebar.
2. **Cursor en Job Pipeline (`OfferListSidebar`)**: Al pasar el mouse sobre las ofertas en el listado de Job Pipeline (y sus controles interactivos), no aparece la mano (`cursor-pointer`), ya que Tailwind v4 no aplica `cursor: pointer` por defecto a elementos `<button>`.

## Impacto Técnico
- **`src/i18n/index.tsx` (`LanguageSelector`)**:
  - Añadir props opcionales para controlar la dirección y alineación del menú desplegable (ej. `menuPlacement?: "bottom-right" | "top-left" | "top-right" | "bottom-left"`, manteniendo `"bottom-right"` como valor por defecto para no afectar otros usos como `Navbar`).
  - Cuando `menuPlacement === "top-left"`, posicionar el dropdown con `bottom-full left-0 mb-2` y agregar `cursor-pointer` a los botones del selector.
- **`src/components/WorkspaceSidebar.tsx`**:
  - Pasar `menuPlacement="top-left"` a `<LanguageSelector />` en el pie del sidebar para que se despliegue hacia arriba y alineado a la izquierda, completamente visible sobre el panel lateral.
- **`src/features/offers/components/OfferListSidebar.tsx`**:
  - Agregar `cursor-pointer` a las tarjetas/botones de selección de ofertas en el listado de Job Pipeline, así como a los botones de filtro, ordenamiento y creación (`Nueva oferta`).

## Plan de Pasos
1. Extender `LanguageSelector` en `src/i18n/index.tsx` con la prop `menuPlacement` (default `"bottom-right"`) y soporte para `"top-left"` (`bottom-full left-0 mb-2`), además de `cursor-pointer` en sus botones.
2. Actualizar `<LanguageSelector menuPlacement="top-left" />` en `src/components/WorkspaceSidebar.tsx`.
3. Agregar `cursor-pointer` a los botones interactivos de `src/features/offers/components/OfferListSidebar.tsx` (ítems de oferta, filtros de estado, botón de orden y botón Nueva oferta).
4. Verificar compilación y tipos con `npx tsc --noEmit` y `npx vite build`.

## Criterios de Aceptación
- [ ] Al hacer clic en el selector de idioma en la parte inferior izquierda del sidebar, el menú se despliega hacia arriba y alineado a la izquierda, siendo completamente visible y seleccionable.
- [ ] Otros usos de `LanguageSelector` (como en `Navbar`) mantienen su comportamiento actual (`bottom-right`).
- [ ] Al posicionar el cursor sobre las ofertas y controles del `Job Pipeline` (`OfferListSidebar`), el cursor cambia a mano (`cursor-pointer`).
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
