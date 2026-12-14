# Refactorización visual de "Ofertas & Match" — Patrón Curaduría por Excepción (Alternativa C)

## Contexto y Objetivo
Reducir la sobrecarga visual de la vista **Ofertas & Match** reemplazando la implementación actual (Alternativa A) **únicamente** por la **Alternativa C ("Curaduría por Excepción")** con los tokens **Atardecer Tropical**, poniendo el foco inmediato en lo que falta y lo cercano, resumiendo los requisitos cubiertos en chips compactos y moviendo la lista de ofertas y el alta manual de requisitos al panel lateral derecho.

## Impacto técnico
- **Archivos a modificar:**
  - `src/index.css`: eliminar las clases `.a-*` de la Alternativa A e implementar exclusivamente las clases `.c-*` de la Alternativa C (`.c-viewport`, `.c-top`, `.c-title`, `.c-sub`, `.c-body`, `.c-main`, `.c-attention`, `.c-attention-card`, `.c-attention-card.warn`, `.c-attention-card.bad`, `.c-attention-title`, `.c-attention-item`, `.c-ok-summary`, `.c-ok-head`, `.c-ok-title`, `.c-chips`, `.c-chip`, `.c-side`, `.c-side-card`, `.c-side-title`, `.c-offer-mini`, `.c-input-row`, `.c-input`, `.c-tabs`, `.c-tab`, `.c-btn`), usando exclusivamente los tokens de Atardecer Tropical (sin colores hardcodeados fuera de la paleta).
  - `src/features/offers/components/OffersWorkspace.tsx`:
    - Reestructurar la vista al layout de Alternativa C:
      - **Cabecera (`.c-top`):** Título en `Fraunces` `24px` (`{headerTitle.primaryTitle}{company ? " · " + company : ""}`), subtítulo (`"{total} requisitos detectados · {matched} cubiertos por tu historial · {gap} te faltan · {partial} cercano"`), y botones a la derecha: `"Exportar CV"` (secundario) y `"Recalcular con tu historial"` (primario `--accent`). Mantener el selector de estado y `+ Nueva oferta` de forma limpia sin romper el flujo ni usar barras de Alternativa A/B.
      - **Cuerpo (`.c-body`):** Grid de 2 columnas (`1fr 340px`, `gap: 20px`, `padding: 20px`, responsive en móvil).
      - **Columna principal (`.c-main`):** Pestañas existentes (`Análisis de requisitos`, `Selección de CV`, `Ficha y notas`, `Preguntas (Q&A)`) y, en la pestaña activa de análisis, renderizar `OfferHonestReviewPanel` con la estructura de `.c-attention` + `.c-ok-summary`.
      - **Columna lateral (`.c-side`):**
        1. Tarjeta `"Ofertas registradas · N"` (`OfferListSidebar` refactorizado a `.c-side-card` + `.c-offer-mini`, resaltando la oferta activa en `--accent`).
        2. Tarjeta `"Añadir requisito manualmente"` con input de texto, selector de prioridad discreto o por defecto, botón `"+"` (primario) y la nota `"Los requisitos manuales se cruzan con tu historial igual que los detectados por la IA."`.
  - `src/features/offers/components/OfferHonestReviewPanel.tsx`:
    - Refactorizar al patrón de **Curaduría por Excepción**:
      - **Bloque de atención (`.c-attention`):** grid de 2 columnas con:
        - Tarjeta `"Te falta · {gap.length} (no aparecen en tu historial)"` (`.c-attention-card.bad`) con lista compacta de requisitos faltantes y su tipo (`Requerido` / `Deseable`) a la derecha.
        - Tarjeta `"Experiencia cercana · {partial.length} (matiz para entrevista)"` (`.c-attention-card.warn`) con tecnología, nota de equivalencia y tipo a la derecha.
      - **Resumen de cubiertos (`.c-ok-summary`):**
        - Cabecera `"✓ En tu historial con evidencia real · {matched.length}"` + botón/enlace `"Mostrar todos ▾"` / `"Ocultar ▴"`.
        - Contenedor `.c-chips` con pills `.c-chip` (`"Python · 3 logros"`, etc.) sin mostrar la evidencia completa por defecto; al hacer clic en un chip o en `"Mostrar todos ▾"`, se expande la evidencia detallada.
      - Mover el bloque de **"Añadir requisito manualmente"** fuera de este panel hacia la columna lateral `.c-side` (o pasarlo mediante callback desde `OffersWorkspace`), manteniendo intacta la lógica de `createManualRequirement` + `handleUpdateRequirements`.
  - `src/features/offers/components/OfferListSidebar.tsx`:
    - Refactorizar a `.c-side-card` con título `"Ofertas registradas · {offers.length}"` (`.c-side-title`) y lista compacta `.c-offer-mini` (nombre + badge de estado, resaltando la activa en `--accent`), conservando búsqueda/filtro compacto sin sobrecarga visual.
- **Lógica / Backend:** Sin cambios en `honestAlignmentEngine.ts`, `offerParser.ts`, `offerEntitlements.ts`, `offerSorting.ts`, Firestore ni llamadas a la IA.

## Plan de pasos detallado
1. **Estilos Alternativa C (`src/index.css`):** Reemplazar las clases `.a-*` por las clases exactas `.c-*` usando únicamente tokens de Atardecer Tropical y reglas responsive seguras (`min-width: 0`).
2. **Workspace y columna lateral (`OffersWorkspace.tsx` + `OfferListSidebar.tsx`):** Implementar `.c-top`, `.c-body` (`1fr 340px`), `.c-side` con `"Ofertas registradas · N"` (`.c-offer-mini`) y `"Añadir requisito manualmente"` (input + botón `"+"` + nota explicativa).
3. **Panel de Curaduría por Excepción (`OfferHonestReviewPanel.tsx`):** Implementar `.c-attention` (tarjetas `.bad` y `.warn` en grid de 2 columnas) y `.c-ok-summary` con `.c-chips` expandibles al pulsar un chip o `"Mostrar todos ▾"`.
4. **Verificación:** Ejecutar `npx tsc --noEmit` y `npx vite build`, y confirmar ausencia de clases `.a-*` o rastros de Alternativa A/B.

## Criterios de aceptación
- La vista renderiza **únicamente** el patrón de la **Alternativa C** (sin rastros de A ni B).
- Los requisitos cubiertos aparecen como chips (`.c-chip`), no como tarjetas grandes, y su evidencia se expande solo bajo demanda.
- Los bloques `"Te falta"` y `"Experiencia cercana"` son los primeros elementos visuales destacados en `.c-main`.
- La lista de ofertas y el input `"Añadir requisito manualmente"` están en la columna lateral derecha (`.c-side`).
- El botón `"Recalcular con tu historial"` está en `.c-top` junto a `"Exportar CV"`.
- Todos los colores provienen de los tokens CSS definidos; `npx tsc --noEmit` y `npx vite build` pasan sin errores.
