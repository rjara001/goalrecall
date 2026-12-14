# Refactorización visual de "Ofertas & Match" — Patrón Master-Detail Limpio (Alternativa A)

## Contexto y Objetivo
La vista actual de **Ofertas & Match** presenta sobrecarga visual al mostrar simultáneamente demasiados controles, badges y listas completamente expandidas. El objetivo es refactorizar exclusivamente la estructura visual, layout, jerarquía y estilos de la vista para adoptar el patrón **"Master-Detail Limpio" (Alternativa A)** con la paleta **Atardecer Tropical**, manteniendo intacta toda la lógica de negocio, cálculo de KPIs/coincidencias, flujo de estados y llamadas a IA/Firestore.

## Impacto técnico
- **Archivos a modificar:**
  - `src/index.css`: añadir en `:root` los alias de tokens faltantes de Atardecer Tropical (`--text`, `--text-2`, `--success`, `--warning`, `--danger`, `--font-body`) sin sobrescribir los existentes, y definir las clases propias de la Alternativa A (`.a-bar`, `.a-selector`, `.a-chip`, `.a-notice`, `.a-body`, `.a-list`, `.a-list-head`, `.a-offer`, `.a-detail`, `.a-detail-head`, `.a-tabs`, `.a-tab`, `.a-kpis`, `.a-kpi`, `.a-req-section`, `.a-req-head`, `.a-req-body`, `.a-req-item`, etc.) con soporte responsive para evitar desbordes horizontales en desktop (`1280px+`) y pantallas pequeñas.
  - `src/features/offers/components/OffersWorkspace.tsx`:
    - Reestructurar el layout principal hacia el contenedor Master-Detail (`.a-bar`, `.a-notice` descartable en estado de sesión, `.a-body` en grid `300px 1fr` con `gap: 20px`, `padding: 20px`).
    - Implementar `.a-bar` con selector/dropdown de oferta activa (`min-width: 280px`, dot de estado, título y `▾ N ofertas`) conectado a `selectedOfferId`, más los 3 chips semánticos (`ok`, `warn`, `bad`) con los conteos reales de `computedForCurrent.alignment.counts`.
    - Refactorizar `.a-detail-head` con título en `Fraunces` (`26px`), subtítulo (`empresa · modalidad · ubicación`) y acción `"Exportar CV"` a la derecha (conectada a `handleOpenCanonicalExport(true)`), manteniendo el selector de estado accesible sin saturar la cabecera.
    - Refactorizar las 4 pestañas (`.a-tabs` / `.a-tab`) manteniendo `activeTab` (`honest_review`, `cv_selection`, `details`, `qa`).
    - Asegurar que no existan botones de `"Ver pipeline completo"` ni `"Editar requisitos"`.
  - `src/features/offers/components/OfferListSidebar.tsx`:
    - Adaptar la columna izquierda a `.a-list`, `.a-list-head` (`"Ofertas registradas"` + contador total) y tarjetas compactas `.a-offer` (`.active` con `border-color: var(--accent)` y `box-shadow: 0 0 0 2px var(--accent-subtle)`), badge de estado, metadatos en mono (`empresa · modalidad · fecha`) y mini-contadores semánticos (`ok` / `cercano` / `faltan`), preservando búsqueda, filtros y ordenamiento sin sobrecargar visualmente.
  - `src/features/offers/components/OfferHonestReviewPanel.tsx`:
    - Refactorizar los 3 KPIs al grid `.a-kpis` / `.a-kpi` (`En tu historial`, `Experiencia cercana`, `Te falta`) con pill semántica, número en `Fraunces` (`26px`) y descripción corta.
    - Refactorizar las secciones de requisitos (`.a-req-section`) con cabecera semántica y control colapsable `"Mostrar todos ▾"` / `"Mostrar menos ▴"` para no volcar todos los ítems expandidos de golpe.
    - Refactorizar cada ítem (`.a-req-item.ok` / `.warn` / `.bad`) con borde izquierdo de `3px` en color semántico, nombre en mono, badge de tipo (`Requerido` / `Deseable`), evidencia compacta y toggle (`ver evidencia ▾` / `ocultar ▴`), manteniendo las acciones existentes (cambio de prioridad y eliminar).
    - Conservar intacto el bloque/input inferior para **"Añadir requisito manualmente"** y su lógica de recálculo.
- **Colecciones / Backend / Lógica:** Sin cambios en Firestore, Cloud Functions, tipos ni servicios (`honestAlignmentEngine.ts`, `offerParser.ts`, `offerEntitlements.ts`, etc.).

## Plan de pasos detallado
1. **Tokens y estilos base (`src/index.css`):** Añadir alias de tokens de Atardecer Tropical en `:root` y las clases CSS propias de la Alternativa A (`.a-*`), cuidando `min-width: 0` en columnas de grid para prevenir desbordes horizontales en `1280px+`.
2. **Barra superior, aviso y detalle (`OffersWorkspace.tsx`):** Implementar `.a-bar` (dropdown/combobox funcional conectado a `offers` y `selectedOfferId` + chips semánticos), `.a-notice` descartable con botón ghost `"Entendido"`, `.a-body` (`300px 1fr`), `.a-detail-head` (título `26px` Fraunces, subtítulo y botón `"Exportar CV"`) y `.a-tabs`.
3. **Lista maestra compacta (`OfferListSidebar.tsx`):** Adaptar las tarjetas de oferta a `.a-list`, `.a-list-head` y `.a-offer` / `.a-offer.active` con metadatos en mono y mini-contadores semánticos.
4. **KPIs, requisitos colapsables e input manual (`OfferHonestReviewPanel.tsx`):** Implementar `.a-kpis`, `.a-req-section` colapsable (`Mostrar todos ▾`) e ítems `.a-req-item` con toggle de evidencia (`ver evidencia ▾`), manteniendo el bloque inferior `"Añadir requisito manualmente"`.
5. **Verificación:** Ejecutar `npx tsc --noEmit`, `npx vite build` y los tests unitarios existentes de `src/features/offers/` para confirmar cero regresiones.

## Criterios de aceptación
- La vista **Ofertas & Match** replica la estructura visual, jerarquía y tokens de la **Alternativa A (Master-Detail Limpio)**.
- No se modifica la lógica de negocio, cálculo de KPIs/coincidencias, flujo de estados ni llamadas a IA/Firestore.
- No existen los botones `"Ver pipeline completo"` ni `"Editar requisitos"`.
- El bloque `"Añadir requisito manualmente"` sigue funcionando dentro de la pestaña `"Análisis de requisitos"`.
- `npx tsc --noEmit` y `npx vite build` pasan sin errores y no hay scroll horizontal en resoluciones `1280px+`.
