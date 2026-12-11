# AGENTS.md - Master Agent Rules & Skills (Vite + GCP + Firestore)

## ➊ OBLIGATORIO: Directivas del Sistema (Siempre aplicar)

### Eficiencia de Cuota, Contexto y Selección de Modelos:
- **1 Feature / 1 Fix = 1 Sesión limpia:** Cada tarea independiente debe hacerse en una sesión nueva (`+`) para no reenviar historiales inflados en cada turno. Al cerrar una tarea o ver que un hilo supera ~6–8 turnos / ~40k tokens, sugiere abrir una sesión limpia.
- **Lectura mínima de contexto:** Leer únicamente los archivos objetivo y sus tipos/tests directos. Nunca volcar directorios completos, `node_modules`, lockfiles ni archivos irrelevantes.
- **Escalado disciplinado de modelos (calidad/precio):**
  - Usar por defecto **`Gemini 4 Hydrogen` (Medium)** para tareas cotidianas, UI/CSS, tests, scripts y cambios acotados (menor consumo de cuota).
  - Usar **`Claude Sonnet 5.5` (Medium)** como segundo pulmón para lógica compleja, refactorizaciones multi-archivo o cuando convenga alternar bolsa de cuota.
  - Escalar a **`Gemini 4 Neon` (Medium/High)**, **`Gemini 4 Carbon`** o **`Claude Opus 5.5`** **solo** tras un bloqueo real o decisión de arquitectura crítica—nunca como default fijo.
  - Evitar **`Orchestrator`** (multi-agente) en tareas de una sola *feature* para no multiplicar el consumo de cuota.
- **Respeto a nivel gratuito / créditos:** Aprovechar autocompletado local/IDE y claves gratuitas (`Free tier`) para pruebas aisladas antes de gastar créditos de Cloud Billing (`Main-Account`).
- **Señales explícitas al usuario (UI/Sesión):** Como no puedes cambiar el selector de modelo de la interfaz ni abrir una sesión nueva por tu cuenta, **avisa con una línea clara** cuando:
  1. Convenga cambiar el selector a `Gemini 4 Hydrogen (Medium)` o `Claude Sonnet 5.5 (Medium)` (por ejemplo, tras un fallo o para ahorrar cuota).
  2. Convenga abrir una sesión nueva (`+`) por cierre de tarea o exceso de contexto (~6–8 turnos).

### Disciplina de Ingeniería, Verificación y Comunicación:
- **Idioma de comunicación:** Comunicarse con el usuario en **español neutro** (términos técnicos como funciones, rutas, hooks, tipos o commits se mantienen en inglés).
- **Leer antes de modificar y actualizar todos los call sites:** Nunca editar un archivo sin leerlo primero; al cambiar una firma, tipo o ruta, buscar y actualizar todos los consumidores y tests afectados.
- **Control de alcance (hallazgos secundarios):** Si encuentras un bug o mejora no relacionada con la tarea actual, **no** la mezcles en el diff; regístrala en `docs/issues/` según su prioridad.
- **Cero alucinación y evidencia obligatoria:** No declarar éxito ni reportar tests/builds como aprobados sin haberlos ejecutado y observado su salida real tras el último cambio.
  
### Cloud Functions (2nd Gen) - Nueva implementación:
- Usar `onRequest` from `firebase-functions/v2/https` con configuración explícita: `{ cors, invoker, maxInstances, timeoutSeconds, memory }`.
- **NUNCA** usar `firebase-functions/v1` en código nuevo.
- Verificar `admin.apps.length` antes de `admin.initializeApp()`.
- Validar auth mediante Bearer Token: `req.headers.authorization?.split("Bearer ")[1]` y `await admin.auth().verifyIdToken(idToken)`.

### Firestore & Seguridad - Toda escritura/lectura:
- Toda regla debe empezar con `rules_version = '2023-10';`.
- **Siempre** verificar `request.auth != null` antes de autorizar cualquier operación.
- Restringir por usuario: `request.auth.uid == userId` (nunca `request.auth.token` puro).
- **Siempre** declarar índices compuestos en `firestore.indexes.json` para queries con >1 `where()` en misma colección.
- **NUNCA** confiar solo en validaciones de UI - toda validación debe tener cobertura en `firestore.rules`.

### Frontend (Vite / React) - Inicialización Firebase:
- Importar únicamente SDK modular: `firebase/app`, `firebase/auth`, `firebase/firestore`.
- **PROHIBIDO** importar `firebase-admin` en código cliente.
- Conectar emuladores condicionalmente: solo cuando `VITE_EMULATOR === "true"` O `VITE_FIREBASE_USE_EMULATOR === "true"` Y `window.location.hostname === "localhost"`.
- Usar `src/types/index.ts` como fuente única de verdad para tipos compartidos.

### Variables de Entorno y Secretos:
- Variables con prefijo `VITE_` expuestas al cliente vía `import.meta.env.VITE_`.
- Secrets sensibles (`GEMINI_API_KEY`, `STRIPE_SECRET_KEY`) **solo** en Cloud Functions vía `process.env`.
- **NUNCA** hardcodear secrets en commits o código cliente.

### Tipo Sharing:
- `src/types/index.ts` es la fuente única de verdad para interfaces compartidas entre cliente y backend.
- Las Cloud Functions deben tipar payloads usando estos tipos o extensiones compatibles.

---

## ➋ OBLIGATORIO: Protocolo de Gestión de Issues (4 Pasos)

Para cualquier tarea, mejora, feature o fix: ejecuta este ciclo **exactamente** así:

### **Paso 1: Creación del Plan**
- Antes de escribir código de producción, crear el plan en:
  - `docs/issues/backlog/` (Ideas futuras)
  - `docs/issues/p0/` (Crítico / Hotfix producción rota)
  - `docs/issues/p1/` (Alta prioridad / Feature clave)
  - `docs/issues/p2/` (Media prioridad / Mejora o refactor)
  - `docs/issues/p3/` (Baja prioridad / Cosmético)
- El archivo **must include**: Contexto y Objetivo, Impacto técnico (archivos/colecciones afectadas), Plan de pasos detallado, Criterios de aceptación.
- **Guardar el archivo en disco** antes de continuar.
- ⚠️ **Directorio canónico**: `docs/issues/<prioridad>/`. **NUNCA** crear planes en `.kilo/plans/` — ese directorio pertenece al CLI de Kilo y no es parte del protocolo del proyecto. Los planes heredados en `.kilo/plans/` deben migrarse a `docs/issues/` según su estado.

### **Paso 2: Espera de Aprobación Explícita**
- **DETENCION INMEDIATA**: Mostrar el plan creado y esperar aprobación explícita del usuario.
- **No escribir ni un solo línea de código de producción** hasta recibir luz verde.
- Si el plan es grande, sugerir dividir en sub-tareas más pequeñas en `docs/issues/`.

### 🛑 Modo Solo Lectura - Máxima de Seguridad
- **Si el agente está en modo Plan/Read-only**: No puede crear/escritura en `docs/issues/` directamente.
- **Acción obligatoria**: El agente debe detenerse inmediatamente y solicitar al usuario que cambie de modo a "Build" (ej. en OpenCode: pulsar Tab para cambiar de Plan a Build mode).
- **Luego de cambiar de modo**: Reanudar el Paso 1 (crear el plan en docs/issues/) y continuar el protocolo.
- **Esto es una máxima innegociable**: Sin modo Build, no se pueden crear ni mover archivos del plan.

### **Paso 3: Implementación Controlada**
- Ejecutar cambios paso a paso cumpliendo las Reglas Técnicas (sección ➊).
- **Armonizar con la Skill**: Cada vez que tocar `.ts`, `.tsx` o `.rules`, verificar contra `.agents/skills/vite-gcp-firestore/SKILL.md` para evitar anti-patrones.
- Al finalizar, **mover el archivo del plan** a `docs/issues/done/`.

### **Paso 4: Espera de Aprobación del Issue**
- Presentar resumen breve de hallazgos y pasos de prueba (con emuladores si corresponde).
- **El issue SÓLO se cierra** con aprobación final del usuario.
- Si el agente intenta cerrar sin aprobación, debe explicitar: "Wait for user approval" y detenerse.

---

## ➌ ESTRUCTURA DE ARCHIVOS (Verificar en disco)

### Directorio canónico de skills:
```
.agents/skills/
  vite-gcp-firestore/
    SKILL.md              ← Habilidad canónica (referencia opcional después de AGENTS.md)
    .gitkeep
```

### Directorios de issues (deben existir vacíos):
```
docs/issues/
  backlog/.gitkeep
  p0/.gitkeep
  p1/.gitkeep
  p2/.gitkeep
  p3/.gitkeep
  done/.gitkeep
```

### Symlinks para agentes (crearlos al iniciar):
Desde la raíz del proyecto:
```bash
ln -sf AGENTS.md .agents/AGENTS.md
ln -sfn ../.agents/skills .opencode/skills
ln -sfn ../.agents/skills .claude/skills
ln -sfn ../.agents/skills .agent/skills
ln -sfn ../.agents/skills .cursor/skills
ln -sf AGENTS.md CLAUDE.md
ln -sf AGENTS.md GEMINI.md
ln -sf AGENTS.md .cursorrules
mkdir -p .github && ln -sf ../AGENTS.md .github/copilot-instructions.md
```

### Referencias rápidas (copiar pegar en nuevos archivos):

#### Cloud Function 2nd Gen template:
```typescript
import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import * as dotenv from "dotenv";

dotenv.config();
if (!admin.apps.length) admin.initializeApp();

export const miFuncion = onRequest(
  { cors: true, invoker: "public", maxInstances: 10, timeoutSeconds: 30, memory: "256MiB" },
  async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Acceso no autorizado" });
      return;
    }
    const idToken = authHeader.split("Bearer ")[1].trim();
    const decoded = await admin.auth().verifyIdToken(idToken);
    // ... resto de lógica
  }
);
```

#### Firestore Rules template:
```javascript
rules_version = '2023-10';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/state/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /publicShowcases/{username} {
      allow read: if true;
      allow create, update: if request.auth != null &&
        request.auth.token.email_verified == true &&
        request.resource.data.userId == request.auth.uid;
    }
  }
}
```

#### Frontend Firebase Init template:
```typescript
import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";

if (import.meta.env.VITE_EMULATOR === "true" && window.location.hostname === "localhost") {
  connectAuthEmulator(auth, "http://localhost:9399", { disableWarnings: true });
}
```

---

## ➍ ANTI-PATRONES CRÍTICOS (NUNCA violar)

1. ✗ Importar `firebase-admin` completo en cliente (Vite/React) → usa SDK modular solo
2. ✗ Hacer queries Firestore con >1 `where()` sin índice compuesto en `firestore.indexes.json`
3. ✗ Confiar solo en validaciones de UI sin respaldar en `firestore.rules`
4. ✗ Hardcodear `GEMINI_API_KEY`, `STRIPE_SECRET_KEY` u otros secrets
5. ✗ Usar `firebase-functions/v1` en código nuevo (siempre `v2/https`)
6. ✗ Reglas que permiten lectura/escritura sin verificar `auth.token` presente
7. ✗ `admin.initializeApp()` sin antes verificar `admin.apps.length === 0`
8. ✗ Saltarse el Paso 1 (plan) o Paso 2 (aprobación) del protocolo de issues
9. ✗ Reutilizar hilos largos (>6–8 turnos) para múltiples features o dejar `Neon High` / `Carbon` / `Opus` / `Orchestrator` fijos sin necesidad
10. ✗ Ejecutar o proponer `firebase deploy` manual → el CD de Git despliega automáticamente al hacer push a `main`

---

## ➎ GLOBs DE ACTIVACIÓN DE SKILL

La skill `.agents/skills/vite-gcp-firestore/SKILL.md` se activa automáticamente cuando el agente ve en el código:

- Archivos matching: `**/*.ts`, `**/*.tsx`, `functions/src/**/*.ts`
- Configuración: `firebase.json`, `firestore.rules`, `.env*`, `vite.config.ts`
- Patrones: `onRequest`, `collection(`, `doc(`, `where(`, `admin.auth()`

Cuando el agente ve estos patrones, **debe** cargar y aplicar las reglas de `.agents/skills/vite-gcp-firestore/SKILL.md` antes de proseguir con la implementación.

---

## ➏ VALIDACIÓN AL FINALIZAR CADA FASE

Antes de marcar una tarea como terminada, el agente debe verificar:

- [ ] `npx tsc --noEmit` pasa con cero errores (o al menos sin errores nuevos)
- [ ] Build: `npx vite build` exitoso
- [ ] Si hay funciones: revisar que usen `v2/https` y tengan check `admin.apps.length`
- [ ] Si hay firestore rules: `firestore.rules` cubre las colecciones modificadas
- [ ] El archivo de plan fue creado en `docs/issues/` y movido a `docs/issues/done/`
- [ ] No se introdujeron anti-patrones de la sección ➍

Si alguna validación falla, detener y corregir antes de proseguir.

> **Despliegue vía Git CD:** No ejecutar ni proponer `firebase deploy` manual al cerrar una tarea; el pipeline de CD en Git despliega automáticamente al hacer push a `main`.

---

## ❼ REGISTRO ÚNICO DE PUERTOS (local-first)

Antes de levantar servidores o configurar emuladores, consulta `~/.ports-registry.json`.
Cada proyecto tiene un `offset` de 100 y puertos asignados (`firebase = base + offset`).
No inventes puertos: lee el registro y respeta el rango de ESTE proyecto.
Auditoría rápida en terminal: `ports` (tabla + puertos escuchando) y `ports-audit` (colisiones).

---

## ❽ HERDR - Leer pestañas/terminales (Log de pestaña)

**Herdr está instalado en este proyecto** (binary: `~/.local/bin/herdr`). Para leer el log de cualquier pestaña:

### 1. Listar tabs y encontrar la target
```bash
~/.local/bin/herdr tab list
```
Busca el `tab_id` y `label` de la pestaña deseada (ej: `w2:t3` con label `"run-emulators"`).

### 2. Listar panes de ese tab
```bash
~/.local/bin/herdr pane list
```
Busca el `pane_id` que coincida con el `tab_id` (ej: `w2:p3` para tab `w2:t3`).

### 3. Leer el log del pane
```bash
# Últimas N líneas (default: todo el scrollback)
~/.local/bin/herdr pane read <PANE_ID> --lines 100

# Ejemplo real:
~/.local/bin/herdr pane read w2:p3 --lines 100
```

### Opciones útiles:
- `--lines <N>`: últimas N líneas
- `--format text|ansi`: formato salida
- `--source visible|recent|recent-unwrapped|detection`: fuente del snapshot

### Shortcut combinado (si conoces el label):
```bash
# Encontrar pane_id por label de tab y leer
~/.local/bin/herdr pane list | jq -r '.result.panes[] | select(.tab_id=="w2:t3") | .pane_id'
~/.local/bin/herdr pane read w2:p3 --lines 200
```

**Nota**: El binary `herdr` expone la API del socket del servidor Herdr local. No requiere `hc` (herdr-core CLI legacy).
