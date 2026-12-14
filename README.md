# GoalRecall (v0.10.0)

**GoalRecall** es tu bóveda profesional de logros y trayectoria (*Single Source of Truth* de tu carrera). En lugar de mantener diez archivos Word desactualizados, registras tus experiencias, logros con métricas reales, certificaciones, productos propios, metas y respuestas de entrevistas en un solo lugar privado; desde ahí generas CVs enfocados por vacante, analizas ofertas sin inventar habilidades y publicas una vitrina selectiva para reclutadores.

> **Principio de honestidad estricta:** GoalRecall **nunca inventa ni infla** habilidades o métricas que no estén respaldadas por tu historial real. Si un requisito falta en tu trayectoria, lo separa claramente bajo **Te falta** para que tú decidas cómo abordarlo.

---

## Qué puedes hacer hoy en GoalRecall

### 1. Tu Bóveda Privada y Perfil Base (`/quarters`)
- **Captura rápida en 40 segundos (`⌘K` / `Ctrl+K`):** Solo el título y el impacto son obligatorios de entrada; los detalles de contexto, importancia y solución técnica se expanden opcionalmente cuando los necesitas.
- **Jerarquía Experiencia ➔ Logros:** Ancla cada logro a una empresa/rol real o a tu contenedor de *Proyectos Personales*, con orden manual e interruptor independiente **Incluir en CV** y **Público / Privado en Bóveda**.
- **Importador de CV (PDF, DOCX y texto):** Extrae empresas, cargos, fechas, stack tecnológico y viñetas reales, detectando campos pendientes por revisar y convirtiendo viñetas en logros cuantificados.
- **Certificaciones, Productos y Plan de Carrera:** Pestañas dedicadas para acreditar licencias/certificaciones, mostrar software o productos propios (URL, repositorio, stack y estado) y convertir metas profesionales cumplidas en logros o certificaciones en 1 clic.
- **Historial de Revisiones, Diff Visual y Papelera:** Compara versiones palabra por palabra, restaura ediciones anteriores y recupera elementos borrados sin riesgo.

### 2. Asistente de Impacto con IA (Google XYZ y STAR)
- **Fórmula Google XYZ:** Convierte notas técnicas informales en viñetas cuantificadas (`Logró [X], medido a través de [Y], mediante [Z]`) basadas únicamente en tus hechos.
- **Fichas STAR:** Organiza Situación, Tarea, Acción y Resultado para comités técnicos y entrevistas conductuales.

### 3. Ofertas, Match Honesto y Exportación de CV (`/offers`)
- **Ingesta tolerante de vacantes:** Pega la descripción completa o incluso solo la URL cuando estés en apuros; GoalRecall no bloquea la creación ni asume requisitos falsos.
- **Análisis en 3 bloques reales:**
  1. **En tu historial** — Requisitos con evidencia directa en tus logros, experiencias o productos.
  2. **Experiencia cercana** — Habilidades transferibles marcadas con transparencia.
  3. **Te falta** — Requisitos sin evidencia real (jamás entran automáticamente al CV ni a tu perfil).
- **Pipeline de 6 estados:** `Guardada` · `Enviada` · `En entrevistas` · `Avanzada` · `Rechazada` · `Archivada`.
- **Exportador de CV enfocado:** Elige tu plantilla (**ATS** o **Executive**), selecciona exactamente qué experiencias, logros y habilidades incluir (prellenado desde una oferta o desde cero) y descarga en **PDF vectorial seleccionable**, **Word (.docx)** o **Markdown**.
- **Plan Free y graceful downgrade:** El plan Free permite mantener hasta **3 curadurías activas** simultáneamente. Si tuviste más previamente, conservas intactas tus curadurías anteriores y todas tus brechas visibles; archiva alguna o actualiza a Pro para habilitar nuevas versiones enfocadas sin perder datos.

### 4. Banco Global de Preguntas y Respuestas (`/qa-bank` y pestaña *Preguntas* por oferta)
- **Memoria reutilizable e independiente:** Guarda preguntas frecuentes de postulación (*salario esperado, disponibilidad, inglés, modalidad, arquitectura*) una sola vez.
- **Detección determinista ES/EN sin IA inventada:** Al escribir una pregunta en cualquier oferta, GoalRecall normaliza tildes y puntuación en español e inglés para sugerir coincidencias exactas o similares de tu banco.
- **Control total:** Ante una coincidencia exacta editada, tú eliges si actualizar la respuesta global o guardar otra variante específica; nunca borra entradas al archivar ofertas ni por límites de plan.

### 5. Vitrina Pública Selectiva, Inbox, Respaldo JSON y Feedback
- **Vitrina Pública (`/u/tu-usuario`) + First Mate:** Comparte solo logros, productos y certificaciones marcadas explícitamente como públicas, con un asistente acotado únicamente a datos públicos.
- **Inbox Privado:** Recibe mensajes de reclutadores sin exponer tu correo personal.
- **Portabilidad total (Cero Lock-In):** Exporta e importa toda tu historia en **JSON estándar** en 1 clic.
- **Widget de Feedback Myfeedin (opcional):** Si se configura `VITE_MYFEEDIN_PROJECT_ID`, carga de forma no bloqueante dentro de Shadow DOM sin leer ni enviar nunca logros, bóveda ni ofertas (solo `email` opcional si hay sesión iniciada).

---

## Rutas Principales de la App

| Ruta | Propósito | Acceso |
|---|---|---|
| `/` | Portada y resumen de propuesta | Pública |
| `/quarters` | Mi Bitácora: experiencias, logros, productos, certificaciones, plan de carrera y papelera | Autenticada |
| `/offers` | Ofertas laborales, match honesto, curaduría de CV y pipeline de 6 estados | Autenticada |
| `/qa-bank` | Banco Global de Preguntas y Respuestas reutilizables | Autenticada |
| `/u/:username` | Vitrina Pública selectiva + First Mate + formulario de contacto | Pública |
| `/docs` | Guía de usuario in-app por capítulos, buscador instantáneo y FAQ (6 idiomas) | Pública / Autenticada |
| `/features` | Catálogo interactivo y simuladores en vivo (XYZ, STAR, CV, Match & Q&A, JSON) (6 idiomas) | Pública / Autenticada |

Idiomas soportados en la interfaz, `/docs` y `/features`: **Español (`es`)**, **English (`en`)**, **Português (`pt`)**, **Français (`fr`)**, **Deutsch (`de`)** y **日本語 (`ja`)**.

---

## Arranque Local y Scripts Útiles

### Requisitos previos
- Node.js 20+ y `npm`.
- [Bun](https://bun.sh) para la suite de tests: el runner del proyecto es **`bun test`** (los tests importan de `bun:test`). **No se usa Vitest.** CI lo instala con `oven-sh/setup-bun`.
- Archivo `.env` basado en `.env.example` (ver `docs/ci-cd-setup.md` para claves de Firebase, Gemini y variables opcionales de Myfeedin).

### Comandos principales

```bash
# Instalar dependencias
npm install

# Levantar servidor de desarrollo (Vite + Express en server.ts)
npm run dev

# Verificar puertos locales del proyecto antes de levantar emuladores
npm run check:ports

# Levantar emuladores de Firebase (Auth + Firestore)
npm run emulators

# Ejecutar suite de pruebas unitarias (bun test; NO Vitest)
npm test                      # equivale a `bun test`
bun test src/ruta/archivo.test.ts   # un archivo concreto
# Sin Bun instalado localmente (descarga Bun la primera vez; requiere red):
npx -y bun test

# Validación de tipos TypeScript (cliente y Cloud Functions)
npm run lint
npm run lint:functions

# Compilar build de producción
npm run build
```

---

## Documentación Adicional del Repositorio

- [Documento de Producto y Arquitectura (SSOT)](./docs/GOALRECALL_PRODUCT_AND_ARCHITECTURE_BRIEF.md)
- [Guía de CI/CD, Secrets y Firebase](./docs/ci-cd-setup.md)
- [Configuración de Dominio Personalizado](./docs/CUSTOM_DOMAIN_SETUP.md)
- [Guardrails de Costo Cero](./docs/ZERO_COST_GUARDRAILS.md)
