# Plan: Agregar logo de Goal Recall a nivel de página y navegador (favicon)

## Contexto y Objetivo
Actualmente Goal Recall utiliza un ícono genérico (`Compass` de `lucide-react`) como isotipo de marca en la barra de navegación, el sidebar del workspace y vistas clave, y no cuenta con un `favicon` ni `apple-touch-icon` configurado en `index.html`.

El objetivo es incorporar el nuevo logo generado (`/Users/rodrigo.jara/Downloads/Gemini_Generated_Image_6o6uo06o6uo06o6u.jpeg`) como identidad visual oficial tanto en el navegador (pestaña/marcadores/dispositivos) como en los puntos de marca dentro de la aplicación.

## Impacto Técnico
- **Assets estáticos (`public/`)**:
  - `public/logo.png` (optimizado a 512×512 para uso en UI)
  - `public/favicon.png` (64×64 para pestaña del navegador)
  - `public/apple-touch-icon.png` (180×180 para iOS / PWA / accesos directos)
- **HTML raíz**:
  - `index.html`: agregar `<link rel="icon">`, `<link rel="apple-touch-icon">` y meta `og:image`.
- **Componentes React (reemplazo del isotipo de marca `Compass` por el logo)**:
  - `src/components/BrandLogo.tsx` (nuevo componente reutilizable para renderizar `/logo.png` de forma uniforme en distintos tamaños)
  - `src/components/Navbar.tsx`
  - `src/components/WorkspaceSidebar.tsx`
  - `src/components/AuthModal.tsx`
  - `src/components/FeaturesView.tsx` (sección CTA final)
  - `src/App.tsx` (vista de invitación a Vitrina Pública)

## Plan de Pasos Detallado
1. **Preparar assets del logo en `public/`**:
   - Copiar `/Users/rodrigo.jara/Downloads/Gemini_Generated_Image_6o6uo06o6uo06o6u.jpeg` y generar versiones optimizadas en `public/logo.png` (512×512), `public/favicon.png` (64×64) y `public/apple-touch-icon.png` (180×180) usando `sips`.
2. **Configurar iconos a nivel de navegador en `index.html`**:
   - Añadir `<link rel="icon" type="image/png" href="/favicon.png" />`, `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />` y `<meta property="og:image" content="/logo.png" />`.
3. **Crear componente `src/components/BrandLogo.tsx`**:
   - Encapsular `<img src="/logo.png" alt="Goal Recall" ... />` con soporte de tamaño/clases consistentes (bordes redondeados y `object-cover`).
4. **Integrar `BrandLogo` en la UI de la página**:
   - Reemplazar el ícono `Compass` de marca en `Navbar.tsx`, `WorkspaceSidebar.tsx`, `AuthModal.tsx`, `FeaturesView.tsx` (CTA final) y `App.tsx` (empty state de Vitrina Pública).
5. **Validación**:
   - Ejecutar `npx tsc --noEmit` y `npx vite build` sin errores.
   - Mover este plan a `docs/issues/done/`.

## Criterios de Aceptación
- El nuevo logo aparece en la pestaña del navegador (`favicon.png`) y como `apple-touch-icon`.
- El nuevo logo reemplaza al isotipo `Compass` en la cabecera (`Navbar`), el sidebar del workspace (`WorkspaceSidebar`), el modal de autenticación (`AuthModal`) y las vistas principales de marca.
- `npx tsc --noEmit` y `npx vite build` pasan con cero errores.
