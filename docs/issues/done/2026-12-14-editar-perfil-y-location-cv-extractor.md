# Plan P2: Acceso a Edición de Perfil (Ubicación/Datos) y Corrección en Extractor Local de CV

**Prioridad:** P2
**Fecha:** 2026-12-14
**Estado:** Cerrado (`done`)

---

## 1. Contexto y Problema

1. **Modal de perfil inaccesible con sesión iniciada:**
   - `AuthenticatedProfileView.tsx` (renderizado por `AuthModal.tsx`) ya permite editar nombre, título y `location` y persiste en Firestore (`user.location`).
   - Todos los disparadores de `onOpenAuth` están condicionados a `!user` (Navbar, Landing, Footer). En `WorkspaceSidebar` la tarjeta de usuario solo permite cambiar avatar, abrir Ajustes o cerrar sesión → el perfil es inaccesible para usuarios autenticados.
2. **Regla hardcodeada en el extractor local de CV (`src/utils/localCvExtractor.ts` ~L106-108):**
   - Si no hay una línea `"Ciudad, País"` en las primeras 20 líneas, se asigna `"Santiago, Chile"` cuando `Santiago` y `Chile` aparecen en **cualquier** parte del texto (p. ej. educación/experiencia). Ese valor luego sobrescribe `user.location` en `cvImportMapper.ts:144` (`extractedCv.contact.location || currentUser.location`).

> Diagnóstico verificado en código el 2026-12-14.

---

## 2. Objetivo

1. Permitir que un usuario autenticado abra el **Modal de Perfil** (`AuthModal` → `AuthenticatedProfileView`) desde la tarjeta de usuario de `WorkspaceSidebar` (y opcionalmente desde `Settings`).
2. Eliminar el fallback `"Santiago, Chile"` en `localCvExtractor.ts` y asegurar que `cvImportMapper.ts` no sobrescriba `user.location` con vacío o valores inferidos.

---

## 3. Impacto Técnico (Archivos Afectados)

- **UI / Navegación:**
  - `src/components/WorkspaceSidebar.tsx`: botón/acción `"Editar perfil"` (o clic en el bloque nombre/rol/ubicación, separado del botón de avatar) que abra `AuthModal`.
  - Componente padre del workspace que monta `WorkspaceSidebar` y `AuthModal`: propagar el callback de apertura (`onOpenAuth` / `onOpenProfile`).
  - `src/components/AuthModal.tsx` y `src/components/auth/AuthenticatedProfileView.tsx`: verificar precarga de `name`, `title`, `location`, persistencia en Firestore y toast `"Perfil actualizado"`.
  - *(Opcional)* `Settings`: botón `"Editar datos de perfil"` que abra el mismo modal.
  - Strings i18n `es` / `en` y tokens CSS actuales (`Atardecer Tropical`).
- **Extracción e Importación de CV:**
  - `src/utils/localCvExtractor.ts`: eliminar la rama `Santiago + Chile` del fallback; si no hay ubicación explícita en cabecera → `""` (se mantiene el fallback `"Remoto"` limitado a las primeras 45 líneas).
  - `src/features/cv-upload/services/cvImportMapper.ts`: `location: extractedCv.contact.location?.trim() || currentUser.location || ""`.
- **Tests:**
  - Nuevo `src/utils/localCvExtractor.test.ts`: texto con `Santiago` / `Chile` solo en educación/experiencia → `location === ""`.
  - `src/features/cv-upload/services/cvImportMapper.test.ts`: caso que conserva `currentUser.location` cuando la extracción trae `location` vacío o solo espacios.
- **Firestore:** sin cambios de colecciones ni reglas (se reutiliza el guardado existente del perfil).

---

## 4. Plan de Pasos Detallado

1. **Conectar apertura de Perfil en `WorkspaceSidebar`:**
   - Rastrear dónde se monta `AuthModal` y cómo se controla su estado `open` en el layout autenticado.
   - Añadir prop de callback a `WorkspaceSidebar` y la acción `"Editar perfil"` en la tarjeta de usuario (accesible: `button`, `aria-label`).
   - Bilingüe `es` / `en`, estilos con tokens existentes.
2. **Corregir `localCvExtractor.ts` y blindar `cvImportMapper.ts`.**
3. **Validación y Cierre:**
   - Tests unitarios nuevos.
   - `npx tsc --noEmit`, `npx vitest run`, `npx vite build`.
   - Mover el plan a `docs/issues/done/`.

---

## 5. Criterios de Aceptación

- [x] Con sesión iniciada, el usuario abre el modal de perfil desde `WorkspaceSidebar` y edita `location`, nombre y título.
- [x] Al guardar, `user.location` persiste en Firestore (`handleUpdateProfile` → `saveUserProfileFirestore` + `setUser`) y `CvExportModal` lo lee del mismo estado `user` (verificación manual pendiente).
- [x] `localCvExtractor.ts` ya no asigna `"Santiago, Chile"` por menciones sueltas en el PDF.
- [x] Importar un CV sin ubicación explícita conserva la `location` previa del usuario.
- [x] `npx tsc --noEmit` y `npx vite build` pasan. Tests: los nuevos pasan; la suite completa da 197/198 por un fallo previo y ajeno en `offersCore.test.ts` (registrado en `docs/issues/p2/2026-12-14-test-fallido-vault-match-summary-certs.md`).

### Notas de ejecución
- Cerrar `AuthModal` solo hace `setIsAuthOpen(false)`. `handleUpdateProfile` no dispara `onAuthenticatedNavigate`, así que la vista activa del workspace se mantiene.
- `AuthModal` vuelve a cargar los valores actuales del perfil cada vez que se abre (descarta ediciones no guardadas).
- El test runner del proyecto es `bun test` (no Vitest).
- El botón en `Settings` (opcional) no se implementó.

---

## 6. Hallazgo secundario (fuera de alcance)

- El regex de cabecera usa flag `/i` y busca en las primeras 20 líneas: una línea como `"Universidad Central, Chile"` en la cabecera podría capturarse como `"Central, Chile"`. No se aborda en este issue; registrar en backlog si se confirma en CVs reales.
