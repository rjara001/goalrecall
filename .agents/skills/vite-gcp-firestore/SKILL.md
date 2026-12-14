name: vite-gcp-firestore
description: >
  Inspect and validate Vite/React frontend code, Firebase Cloud Functions (2nd gen), and Firestore rules/security.
  Activates when modifying frontend components, functions, Firestore data models, or emulator configuration.
globs: **/*.ts, **.tsx, functions/src/**/*.ts, firebase.json, firestore.rules

## PROTOCOLO DE GESTIÓN DE ISSUES (4 PASOS)

**Paso 1:** Antes de escribir código para cualquier feature, mejora o fix, crear el plan en `docs/issues/<prioridad>/YYYY-MM-DD-nombre-tarea.md` con:
- **Contexto**: Descripción del problema o solicitud, área afectada (frontend, funciones, firestore).
- **Impacto técnico**: Archivos, colecciones y líneas de código involucradas.
- **Plan paso a paso**: Lista ordenada de tareas a ejecutar.
- **Criterios de aceptación**: Definición clara de cuándo el issue se considera terminado.

**Paso 2:** Detenerse por completo y esperar la aprobación explícita del usuario antes de tocar código de producción. Mostrar el plan creado y no prosseguir hasta recibir luz verde.

**Paso 3:** Implementar siguiendo estrictamente las Reglas Técnicas de la Parte 1 de esta skill (Stack Vite + GCP + Firestore). Al finalizar, mover el archivo del plan a `docs/issues/done/`.

**Paso 4:** Presentar un resumen de cambios realizados y los pasos de prueba (con emuladores si corresponde). El issue se cerrará únicamente con la aprobación final del usuario.

### FASE 1: Inspección del Repositorio (Solo lectura) - REGLAS DE ACTIVACIÓN

1. **Cloud Functions**: Revisar que todo nuevo endpoint use `onRequest` from `firebase-functions/v2/https` con configuración tipo:
   - `cors: true` | `invoker: "public" | "functions"`, `maxInstances: 10`, `timeoutSeconds: 30`, `memory: "256MiB"`
   - Usar `firebase-functions/v2/https` (2nd gen). Nunca `v1` en código nuevo.
   - Verificar `admin.apps.length` antes de `admin.initializeApp()`.

2. **Firestore**: Toda escritura debe tener cobertura en `firestore.rules`. Nunca confiar solo en validaciones de UI.
   - Reglas deben verificar: `request.auth != null && request.auth.uid == <uid>` para operaciones por usuario.
   - Índices compuestos deben declararse en `firestore.indexes.json` para queries con >1 `where()` en misma colección.

3. **Frontend Firebase Init**: SDK modular importado desde `firebase/app` y `firebase/auth`. Conexión de emuladores solo cuando `VITE_EMULATOR === "true"` o `VITE_FIREBASE_USE_EMULATOR === "true"` y `window.location.hostname === "localhost"`.

4. **Type Sharing**: `src/types/index.ts` es la fuente única de verdad. Las Cloud Functions deben tipar payloads usando estos tipos o extensiones compatibles.

5. **Environment Variables**: Variables con prefijo `VITE_` expuestas al cliente. Secrets (`GEMINI_API_KEY`, `STRIPE_SECRET_KEY`) solo en Functions via `process.env` nunca hardcodeados.

### FASE 2: Instrucciones Imperativas (Siempre aplicar)

**Cloud Functions (nuevo código):**
- Usar `onRequest` from `firebase-functions/v2/https` con configuración mínima: `{ cors, invoker, maxInstances, timeoutSeconds, memory }`.
- Validar auth header Bearer token: `const idToken = req.headers.authorization?.split("Bearer ")[1]`.
- Usar `admin.auth().verifyIdToken(idToken)` para verificar sesión.
- Acceder a Firestore via `admin.firestore()` después de init check.

**Firestore Rules:**
- Toda regla debe empezar con `rules_version = '2023-10';`
- Verificar `request.auth` está presente antes de autorizar cualquier operación.
- Usar `request.auth.uid` para restricciones de usuario, nunca `request.auth.token` puro sin validación.
- Declarar todos los índices compuestos en `firestore.indexes.json` para queries con múltiples filtros.

**Frontend (Vite/React):**
- Importar solo lo necesario de `firebase/auth` y `firebase/firestore` (SDK modular).
- Nunca importar `firebase-admin` en código de cliente.
- Conectar emuladores condicionalmente usando `import.meta.env.VITE_*` variables.
- Usar tipos compartidos de `src/types/index.ts` para interfaces de datos.

### QUÉ EVITAR (Anti-Patrones)

1. **Importar `firebase-admin` completo en cliente**: Nunca en código de Vite/cliente. Solo `firebase/auth`, `firebase/firestore` modulares.

2. **Consultas Firestore sin índice compuesto**: Toda query `where()` en colección con >1 filtro debe tener índice declarado en `firestore.indexes.json`. Firestone.rejectará con error 400 si no existe.

3. **Validación de payload solo en UI**: Toda validación de body/respuesta debe tener cobertura en `firestore.rules` y tests de función.

4. **Hardcodear variables de entorno**: Nunca commitear `GEMINI_API_KEY` o secrets. Usar `process.env.GEMINI_API_KEY` en Functions y `import.meta.env.VITE_GEMINI_API_KEY` en cliente.

5. **Usar `firebase-functions/v1` en nuevo código**: Todo nuevo endpoint debe usar `firebase-functions/v2/https` (2nd gen). `v1` está en mantenimiento.

6. **Auth checks laxos en rules**: Reglas que permiten lectura escrita sin verificar `auth.token` presente = riesgo de exposición de datos.

7. **Falta de check `admin.apps.length`**: Siempre verificar antes de `admin.initializeApp()` en Functions.

### Plantillas de Referencia

#### 1. Cloud Function HTTP/Callable tipada y segura

Archivo: `functions/src/mi-endpoint.ts`
```typescript
import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import * as dotenv from "dotenv";

dotenv.config();
if (!admin.apps.length) admin.initializeApp();

export const miEndpoints = onRequest(
  { cors: true, invoker: "public", maxInstances: 10, timeoutSeconds: 30, memory: "256MiB" },
  async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Acceso no autorizado" });
      return;
    }
    const idToken = authHeader.split("Bearer ")[1].trim();
    const decoded = await admin.auth().verifyIdToken(idToken);

    const db = admin.firestore();
    const ref = db.collection("users").doc(decoded.uid).collection("state").doc("main");

    if (req.method === "GET") {
      const snap = await ref.get();
      res.json({ success: true, data: snap.exists ? snap.data() : null });
      return;
    }

    if (req.method === "POST") {
      const payload = req.body || {};
      await ref.set({ ...payload, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      res.json({ success: true, message: "Actualizado exitosamente" });
      return;
    }

    res.status(405).json({ error: `Método ${req.method} no permitido` });
  }
);
```

#### 2. Hook/servicio de lectura/escritura en Firestore desde Vite

Archivo: `src/hooks/use-mi-collection.ts`
```typescript
import { collection, getDocs, query, where, doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { UserProfile } from "../types";

export function useMiColeccion() {
  const [items, setItems] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchItems = async () => {
    setLoading(true);
    const user = auth.currentUser;
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    const colRef = collection(db, "users", user.uid, "miColeccion");
    const q = query(colRef, where("activo", "==", true));
    const snapshot = await getDocs(q);
    setItems(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as UserProfile)));
    setLoading(false);
  };

  const addItem = async (data: Omit<UserProfile, "id" | "createdAt" | "updatedAt">) => {
    setLoading(true);
    const user = auth.currentUser;
    if (!user) {
      console.error("Usuario no autenticado");
      setLoading(false);
      return;
    }
    await setDoc(doc(collection(db, "users", user.uid, "miColeccion")), {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    await fetchItems();
    setLoading(false);
  };

  return { items, loading, fetchItems, addItem };
}
```

#### 3. Regla tipo en `firestore.rules`

```javascript
rules_version = '2023-10';

service cloud.firestore {
  match /databases/{database}/documents {
    // Users can read/write their own state
    match /users/{userId}/state/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // Public showcases - read anyone, write authenticated with verified email
    match /publicShowcases/{username} {
      allow read: if true;
      allow create, update: if request.auth != null &&
        request.auth.token.email_verified == true &&
        request.resource.data.userId == request.auth.uid;
    }

    // Logs - owner only
    match /logs/{logId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
    }

    // Products - owner only
    match /products/{productId} {
      allow read: if true;
      allow create, update: if request.auth != null && request.auth.uid == resource.data.userId;
    }
  }
}
```

### FASE 3: Verificación y Hook

> **Test runner de este repo: `bun test` (NO Vitest).** Los tests importan `describe/it/expect` desde `"bun:test"`. En planes y validaciones usar `npm test` / `bun test` (o `npx -y bun test` si Bun no está instalado localmente; requiere red la primera vez). Nunca escribir `npx vitest run` en planes de `docs/issues/`.

1. Crear archivo `firestore.rules` en raíz del proyecto con reglas tipo anterior.
2. Ejecutar `firebase emulators:start --only firestore` y verificar que las reglas pasen.
3. Revisar que todos los nuevos `.ts` en `functions/src/` tengan:
   - `onRequest` from `firebase-functions/v2/https`
   - Check `admin.apps.length` antes de initialize
   - Validación Bearer token en header
4. Verificar que todos los nuevos queries Firestore en cliente tengan índice compuesto declarado.

### Resultado esperado

- Cero importaciones de `firebase-admin` en código cliente (src/).
- Todas las funciones usan `firebase-functions/v2/https` con configuración explícita.
- `firestore.rules` cubre todas las colecciones con validación de auth.
- `firestore.indexes.json` declara todos los índices compuestos necesarios.
- Los tipos se comparten entre frontend y backend via `src/types/index.ts`.

## Regla de Comunicación
- Sé directo, conciso y ve al grano.
- Para preguntas simples o de estado (ej. "leíste los skills?", "está listo?"), responde con una frase corta o un checklist directo, sin reportes de diagnóstico a menos que se pidan explícitamente.
