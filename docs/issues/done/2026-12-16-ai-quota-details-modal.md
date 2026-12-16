# Plan: Modal dedicado de cuota de IA (enfoque centrado en usos, apertura automática en agotamiento y CTA de upgrade)

**Prioridad:** P2  
**Fecha:** 2026-12-16  
**Área:** Frontend (`src/features/offers`, `src/features/cv-export`)

---

## Contexto y Evaluación UX: ¿Usos o Tokens?

Para un usuario final, **"Usos / Intentos de IA"** es mucho más comprensible y accionable que **"Tokens"**:
- **Claridad:** `"Te quedan 9 de 15 usos este mes"` se entiende al instante; `"75.000 tokens"` es abstracto porque el usuario no sabe cuántos tokens consume cada acción.
- **Coherencia comercial:** El futuro botón invita a **"subir de plan o comprar más intentos"**, lo cual se alinea directamente con **usos/intentos** y no con tokens.
- **Rol de los tokens:** El `monthlyTokenCap` (75.000) sigue activo en backend como **protección técnica anti-abuso**. En el badge y en la vista principal se muestran **usos** (`X / 15`); los tokens solo se mencionan de forma secundaria (detalle técnico colapsable o nota discreta si excepcionalmente se alcanzó el tope de capacidad antes que el de usos).

---

## Objetivo

1. Convertir `OfferQuotaBadge` en un botón interactivo que abra un **Modal de Cuota Mensual de IA** (`AiQuotaModal.tsx`).
2. Abrir automáticamente ese modal cuando el usuario intente ejecutar una función de IA (`parseJobOffer`, `matchJobOffer`, `validateCvAgainstOffer`) y la cuota ya esté agotada o el backend responda `429` (`MONTHLY_QUOTA_EXCEEDED`), en lugar de limitarse a un mensaje de texto plano.
3. Incluir dentro del modal una invitación clara para **subir de plan** (reutilizando `ProUpgradeModal` cuando el usuario es `free`) o **comprar más intentos** (dejando el punto de extensión coherente para packs de recarga).

---

## Impacto Técnico

- **Nuevo componente:**
  - `src/features/offers/components/AiQuotaModal.tsx`:
    - Muestra plan actual (`Free` / `Pro`), periodo activo (`YYYY-MM`), fecha de reinicio (día 1 del mes siguiente UTC) y botón manual de refresco (`fetchCurrentOfferQuota`).
    - Barra de progreso principal centrada en **Usos de IA este mes** (`used / limit`, `remaining` disponibles).
    - Banner de estado cuando está agotado (diferenciando de forma simple si se agotaron los intentos del mes o si se alcanzó el tope técnico de capacidad por uso intensivo, con detalle técnico secundario opcional).
    - Bloque breve **"Cómo funciona"** (compartida entre *Analizar oferta*, *Match con IA* y *Validar CV*; resultados en caché = 0 consumo; alternativas gratis disponibles como edición manual y Match local).
    - Acciones de pie de modal:
      - Botón secundario para continuar gratis cuando aplique (ej. *"Usar Match local (gratis)"* en contexto de match, o *"Cerrar"*).
      - CTA principal **"Subir de plan o comprar intentos"**: abre `ProUpgradeModal` (o flujo de upgrade) si está disponible, o muestra estado coherente de ampliación de cuota.
- **Badge interactivo:**
  - `src/features/offers/components/OfferQuotaBadge.tsx`: simplificar etiqueta principal a usos (`IA · 3/15 usos`) manteniendo el detalle completo en tooltip y convirtiendo el badge en clicable (`onOpenDetails`) para abrir `AiQuotaModal` (conservando el botón de refresco).
- **Puntos de integración (apertura al hacer clic o al agotar cuota en acción IA):**
  - `src/features/offers/components/OffersWorkspace.tsx`:
    - Clic en `OfferQuotaBadge` abre `AiQuotaModal`.
    - Al pulsar **Match con IA** o **Validar CV** con cuota agotada o al recibir `429` (`MONTHLY_QUOTA_EXCEEDED`), abre `AiQuotaModal` con el contexto correspondiente (en Match permite disparar el Match local gratis desde el modal o directamente).
  - `src/features/offers/components/OfferIngestModal.tsx`:
    - Clic en `OfferQuotaBadge` o intento de **Analizar con IA** con cuota agotada / `429` abre `AiQuotaModal` (manteniendo acceso a carga manual).
  - `src/features/cv-export/components/CvExportModal.tsx`:
    - Clic en `OfferQuotaBadge` o intento de **Validar CV** con cuota agotada / `429` abre `AiQuotaModal`.
- **Tests:**
  - Actualizar/ampliar `src/features/offers/services/offerQuota.test.ts` para cubrir mensajes orientados a usos vs. tope de capacidad técnica.

---

## Plan de Pasos

1. Simplificar `OfferQuotaBadge.tsx` para priorizar **usos** (`IA · X/Y usos`) y añadir soporte `onClick` para abrir el modal de detalle.
2. Ajustar mensajes en `offerAiParser.ts` para hablar en términos de **usos/intentos** como concepto principal y dejar el detalle de tokens como nota secundaria cuando corresponda.
3. Crear `AiQuotaModal.tsx` con barra de usos, reglas claras, refresco manual, alternativa gratuita contextual y CTA **"Subir de plan o comprar intentos"** integrado con `ProUpgradeModal`.
4. Integrar `AiQuotaModal` en `OffersWorkspace.tsx`, `OfferIngestModal.tsx` y `CvExportModal.tsx` (apertura al hacer clic en el badge y apertura automática al intentar usar IA sin cuota o recibir `429`).
5. Actualizar tests en `offerQuota.test.ts` y validar `npx tsc --noEmit`, `bun test` (o verificación equivalente) y `npx vite build`.
6. Mover este plan a `docs/issues/done/` tras aprobación.

---

## Criterios de Aceptación

- La UI prioriza **usos/intentos** en lugar de exponer tokens técnicos como métrica principal.
- Hacer clic en `OfferQuotaBadge` abre `AiQuotaModal` desde cualquiera de las 3 pantallas (`OffersWorkspace`, `OfferIngestModal`, `CvExportModal`).
- Intentar ejecutar una acción de IA sin cuota disponible o recibir `429` (`MONTHLY_QUOTA_EXCEEDED`) abre automáticamente `AiQuotaModal` explicando el estado y las opciones.
- El modal incluye el CTA coherente para **subir de plan o comprar más intentos** conectado con `ProUpgradeModal` (y preparado para packs de intentos).
- `npx tsc --noEmit` y `npx vite build` pasan sin errores.
