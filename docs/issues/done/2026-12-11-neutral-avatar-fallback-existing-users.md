# P1: Fallback de avatar genérico en barra lateral y usuarios ya creados

## Contexto y Objetivo

Tras el fix anterior, el usuario `rjara001@yahoo.com` sigue viendo la foto de la mujer de Unsplash en la esquina inferior izquierda (`WorkspaceSidebar.tsx`).

### Causa raíz
1. El documento `users/OXZhG8LWNSWuQeS4Q2vzbpRt91j1` en Firestore se creó antes del fix anterior, por lo que su campo `avatar` quedó guardado en base de datos con la URL heredada `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80`.
2. `docToUserProfile` (`src/utils/firestore/sanitizer.ts`) lee `raw.avatar` tal cual, y los componentes (`WorkspaceSidebar.tsx`, `Navbar.tsx`, `AuthenticatedProfileView.tsx`) usan `src={user.avatar}` sin fallback a `DEFAULT_NEUTRAL_AVATAR` cuando viene vacío o con la URL por defecto anterior.

**Objetivo:** Garantizar que cualquier usuario sin foto (tanto nuevos como ya existentes con el avatar por defecto anterior) muestre siempre el avatar genérico neutro (`DEFAULT_NEUTRAL_AVATAR`) en toda la UI, incluyendo la esquina inferior izquierda (`WorkspaceSidebar.tsx`).

---

## Impacto Técnico

- `src/utils/storage/keys.ts` (agregar helper `resolveAvatarUrl` y constante del avatar por defecto heredado)
- `src/utils/firestore/sanitizer.ts` (`docToUserProfile`: normalizar avatar vacío o heredado hacia `DEFAULT_NEUTRAL_AVATAR`)
- `src/components/WorkspaceSidebar.tsx`, `src/components/Navbar.tsx`, `src/components/auth/AuthenticatedProfileView.tsx` (usar `resolveAvatarUrl(user.avatar)` como respaldo en `<img>`)

---

## Plan de Pasos

1. Exportar `resolveAvatarUrl(avatar?: string | null): string` en `src/utils/storage/keys.ts` que devuelva `DEFAULT_NEUTRAL_AVATAR` si `avatar` está vacío o coincide con la URL por defecto anterior (`photo-1534528741775-53994a69daeb?w=150...`).
2. Aplicar `resolveAvatarUrl` en `docToUserProfile` (`src/utils/firestore/sanitizer.ts`) y en `WorkspaceSidebar.tsx`, `Navbar.tsx` y `AuthenticatedProfileView.tsx`.
3. Validar con `npx tsc --noEmit` y `npx vite build`, mover el plan a `docs/issues/done/`, y hacer commit + push.

---

## Criterios de Aceptación

- [ ] En la esquina inferior izquierda (`WorkspaceSidebar`), usuarios sin foto (incluyendo `rjara001@yahoo.com`) muestran el avatar genérico neutro.
- [ ] `npx tsc --noEmit` y `npx vite build` pasan sin errores.
