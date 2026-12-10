# Ticket: Integración de CustomAgent con Myfeedin en GoalRecall (P1)

## Contexto y Objetivo
Integrar `CustomAgent` de **Myfeedin** (`Tenant → Project → CustomAgent`) en GoalRecall siguiendo la especificación de `custom-agents-api.md`, en tres piezas:
1. **Sincronización de perfil (Push API — Server-side):** Servicio `myfeedinClient` en backend (Express + Cloud Functions 2nd Gen) que serializa el portafolio público en Markdown compacto (<= 24,000 caracteres) y sincroniza vía `PUT /api/v1/projects/:projectId/agents/:agentId` al publicar/actualizar, o desactiva vía `DELETE` al despublicar.
2. **Asistente en la vista pública del portafolio (`widget.js`) — Dos proyectos según la ruta:**
   - Fuera de `/u/:slug` (workspace privado y resto de la app): mantener intacto el widget de soporte actual usando `VITE_MYFEEDIN_PROJECT_ID` (`SUPPORT_PROJECT_ID`), sin `data-agent`.
   - En la ruta pública `/u/:slug`: cambiar al proyecto multi-perfil `VITE_MYFEEDIN_SHOWCASE_PROJECT_ID` (`SHOWCASE_PROJECT_ID`) junto con `data-agent={slug}`, usando `window.MyfeedinWidget?.setAgent(slug)` al navegar entre distintos `/u/:slug`.
   - Al cruzar entre `/u/:slug` y el resto de la app, reiniciar/remontar limpiamente el script y nodos `<myfeedin-widget>` al cambiar `projectId` para no mezclar sesiones ni branding.
3. **Bandeja de Recados / Mensajes en el panel privado (Pull API — Server-side):**
   - Endpoint autenticado que consulta `GET /api/v1/projects/:projectId/agents/:agentId/tickets` (confirmado como endpoint principal en Paso 3 y Sección 2 de `custom-agents-api.md`, siendo `GET /api/v1/projects/:projectId/tickets?agentId=...` su alternativa general) para el usuario autenticado y los muestra en `InboxView` bajo **"Recados / Mensajes recibidos"** (remitente, email, mensaje y fecha).

## Impacto Técnico

### Backend / Server-side (sin exponer `MYFEEDIN_API_KEY` al cliente)
- `server/services/myfeedinClient.ts` (nuevo): Cliente HTTP para Myfeedin Push/Pull API (`PUT`, `DELETE`, `GET tickets`) y serializador Markdown compacto (`<= 24,000` chars).
- `server/routes/myfeedin.ts` (nuevo) + `server.ts`: Router `/api/myfeedin` para entorno local Express (`tsx server.ts`).
- `functions/src/myfeedinClient.ts` (nuevo) + `functions/src/index.ts`: Cloud Function 2nd Gen `apiMyfeedin` (`onRequest`) con verificación obligatoria de `Authorization: Bearer <idToken>` (`admin.auth().verifyIdToken`) y `admin.apps.length` check.
- `firebase.json`: Rewrite `/api/myfeedin/**` → `apiMyfeedin`.
- `.env.example`: Documentar variables server-side `MYFEEDIN_BASE_URL`, `MYFEEDIN_PROJECT_ID` (proyecto multi-perfil para Push/Pull API), `MYFEEDIN_API_KEY` y cliente `VITE_MYFEEDIN_PROJECT_ID` (soporte app), `VITE_MYFEEDIN_SHOWCASE_PROJECT_ID` (vitrina pública `/u/:slug`), `VITE_MYFEEDIN_SCRIPT_URL`.

### Frontend (Vite / React)
- `src/types/index.ts`: Tipos compartidos `MyfeedinTicket`, `MyfeedinSyncPayload`, `MyfeedinTicketsResponse`.
- `src/services/myfeedinService.ts` (nuevo): Llamadas autenticadas (con Firebase ID Token) a `/api/myfeedin/sync`, `/api/myfeedin/agent` (`DELETE`) y `/api/myfeedin/tickets`.
- `src/components/ShareDeckModal.tsx` y `src/hooks/useWorkspaceData.ts`: Disparar sincronización al publicar/actualizar vitrina y desactivación al despublicar.
- `src/components/MyfeedinWidget.tsx` y `src/App.tsx`: Soporte de `agentId` (`slug`), `window.MyfeedinWidget?.setAgent(slug)` en navegación SPA de portafolio público y limpieza/ocultamiento al salir.
- `src/components/InboxView.tsx`: Sección **"Recados / Mensajes recibidos"** consumiendo los tickets desde `/api/myfeedin/tickets`.

## Plan de Pasos Detallado

| # | Tarea | Archivo(s) | Descripción |
|---|---|---|---|
| 1 | Tipos compartidos y variables de entorno | `src/types/index.ts`, `.env.example` | Definir interfaces `MyfeedinTicket` y payloads de sync; documentar `MYFEEDIN_*` (server) y `VITE_MYFEEDIN_*` (cliente). |
| 2 | Cliente `myfeedinClient` y serializador Markdown | `server/services/myfeedinClient.ts`, `functions/src/myfeedinClient.ts` | Implementar `serializePortfolioToMarkdown` (límite estricto 24,000 chars), `syncCustomAgent`, `removeCustomAgent` y `fetchAgentTickets` usando `X-API-Key`. |
| 3 | Endpoints autenticados (Cloud Function + Express) | `functions/src/index.ts`, `server/routes/myfeedin.ts`, `server.ts`, `firebase.json` | Exponer `PUT /api/myfeedin/sync`, `DELETE /api/myfeedin/agent` y `GET /api/myfeedin/tickets` validando Firebase Bearer Token. |
| 4 | Servicio frontend y hooks de sincronización | `src/services/myfeedinService.ts`, `src/components/ShareDeckModal.tsx`, `src/hooks/useWorkspaceData.ts` | Conectar publicación, actualización de logros/experiencia visibles y despublicación con la Push API server-side. |
| 5 | Widget SPA dual-proyecto en app y portafolio público | `src/components/MyfeedinWidget.tsx`, `src/App.tsx` | Usar `VITE_MYFEEDIN_SHOWCASE_PROJECT_ID` + `data-agent={slug}` en `/u/:slug` (`setAgent(slug)` entre perfiles) y `VITE_MYFEEDIN_PROJECT_ID` sin `data-agent` en el resto de la app, remontando el widget al cruzar entre ambos modos. |
| 6 | Bandeja de Recados en Dashboard privado | `src/components/InboxView.tsx` | Mostrar sección **"Recados / Mensajes recibidos"** con remitente, email, mensaje y fecha desde `/api/myfeedin/tickets`. |
| 7 | Verificación y seguridad | `tsc --noEmit`, `vite build`, `dist/` | Verificar cero errores TypeScript, build exitoso y ausencia total de `MYFEEDIN_API_KEY` en el bundle del cliente. |

## Criterios de Aceptación
1. **Push API segura:** Publicar/actualizar el portafolio sincroniza el `CustomAgent` en Myfeedin con Markdown `<= 24,000` caracteres usando `slug` como `agentId`; despublicar llama a `DELETE` (soft-delete `inactive`).
2. **Widget SPA dual-proyecto:** En `/u/:slug` usa `VITE_MYFEEDIN_SHOWCASE_PROJECT_ID` + `data-agent={slug}` (`window.MyfeedinWidget?.setAgent(slug)` entre perfiles); fuera de `/u/:slug` mantiene el widget de soporte con `VITE_MYFEEDIN_PROJECT_ID` sin `data-agent`, remontando limpiamente al cruzar entre ambos modos.
3. **Pull API y Bandeja:** El usuario autenticado ve sus **"Recados / Mensajes recibidos"** (remitente, email, mensaje, fecha) en `InboxView` consultando el endpoint server-side autenticado.
4. **Cero secretos en cliente:** `MYFEEDIN_API_KEY` solo existe en server/functions (`process.env`) y no aparece en `dist/` ni en código `src/`.
5. **Validación:** `npx tsc --noEmit`, `npm run lint:functions` y `npx vite build` pasan sin errores.
