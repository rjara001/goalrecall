# Plan Integral de Actualización Documental — GoalRecall (v0.9.0)

Este plan unifica y actualiza toda la documentación de GoalRecall —la guía interactiva en `/docs`, el catálogo de capacidades en `/features` y los documentos de producto y configuración del repositorio— para que cualquier persona entienda de inmediato qué hace cada módulo, cómo se conectan entre sí y cómo usarlos sin fricción en los 6 idiomas soportados.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Decisiones confirmadas contigo antes de redactar este plan:
> - **Alcance integral**: Se actualizarán las tres capas documentales: guía interactiva in-app (`/docs`), catálogo y simuladores (`/features`), y documentos markdown del repositorio (guía general para cualquier lector, brief de arquitectura/producto y guía de despliegue).
> - **Cobertura multilingüe completa**: Toda la guía in-app (`/docs`) y el catálogo (`/features`), incluidas las cadenas que hoy estaban fijas en español, quedarán traducidas y tipadas en los **6 idiomas soportados** (`es`, `en`, `pt`, `fr`, `de`, `ja`).
> - **Estructura de `/docs` por flujo real**: Se reorganizará la guía por capítulos orientados al recorrido real del usuario (desde capturar el primer logro hasta preparar postulaciones y entrevistas), con **buscador instantáneo** e índice lateral claro.

---

## 1. Overview & Core Concept

- **Qué resuelve esta actualización**: Desde la primera versión de la guía, GoalRecall incorporó módulos completos de empleabilidad y control de datos (Ofertas & Match honesto, Banco Global de Preguntas y Respuestas, Exportador de CV ATS/Executive en PDF y Word, Certificaciones, Plan de Carrera, Portafolio de Productos, Historial de Revisiones con Diff visual, Papelera recuperable y Widget de Feedback). Hoy esos módulos no aparecen en `/docs` y figuran como "Próximamente" en `/features` y en el documento maestro del repositorio.
- **Público objetivo**:
  - *Nuevos usuarios y candidatos*: Que entienden en 5 minutos el flujo completo sin jerga técnica ni términos internos.
  - *Reclutadores y visitantes*: Que exploran la Vitrina Pública o quieren entender qué valida GoalRecall.
  - *Colaboradores y mantenedores del proyecto*: Que consultan la documentación del repositorio para entender arquitectura, estado real de funcionalidades y variables de entorno.
- **Valor principal**: Cero brecha entre lo que la aplicación hace hoy (`v0.9.0`) y lo que explica su documentación, manteniendo un lenguaje humano, honesto y verificable.

---

## 2. User Experience & Visual Design

### Recorrido en `/docs` (Capítulos por Flujo Real + Buscador)

La guía in-app abandonará la lista genérica de 7 secciones antiguas para estructurarse en **9 capítulos secuenciales por flujo real**, agrupados en 4 etapas claras en el índice lateral:

1. **Comenzar (Fundamentos)**
   - **01. Visión General y Mapa Rápido**: Qué problema resuelve GoalRecall, diferencia entre Bóveda Privada y Vitrina Pública, y mapa visual de extremo a extremo.
   - **02. Tu Base Profesional (CV, Experiencias y Logros)**: Cómo crear empresas/proyectos, importar un CV existente (PDF/DOCX/texto) y registrar logros en 40 segundos (atajo rápido, acordeones `+`, vínculo `includeInCv`).
2. **Crecer y Evidenciar (Historial y Carrera)**
   - **03. Asistente IA (Google XYZ y STAR)**: Cómo redactar impacto medible sin inventar métricas, con ejemplo interactivo copiar-y-pegar.
   - **04. Certificaciones, Productos y Plan de Carrera**: Cómo gestionar metas con checklist accionable, convertir logros en certificaciones y mostrar productos propios con código/demo.
   - **05. Historial de Revisiones, Comparador Visual y Papelera**: Versionado automático de logros y experiencias, comparación palabra a palabra, restauración de versiones y recuperación desde papelera.
3. **Postular y Entrevistar (Empleabilidad Honesta)**
   - **06. Ofertas, Análisis de Requisitos y Plan Free/Pro**: Cómo añadir una oferta (URL, texto o nota), qué significa `En tu historial` / `Experiencia cercana` / `Te falta` (regla estricta de cero invención), los 6 estados del pipeline (`Guardada`, `Enviada`, `En entrevistas`, `Avanzada`, `Rechazada`, `Archivada`), y cómo funciona el límite Free de 3 curadurías activas sin perder datos (*graceful downgrade*).
   - **07. Exportación de CV Enfocado (PDF, Word y Markdown)**: Selección manual por oferta o CV base, plantillas ATS y Executive, y exportación vectorial limpia.
   - **08. Banco Global de Preguntas y Respuestas (Q&A)**: Qué es el banco independiente de ofertas (`/qa-bank` y pestaña dedicada dentro de cada oferta), cómo detecta preguntas iguales o parecidas en español e inglés sin IA inventada, conteo de uso y elección entre actualizar globalmente o guardar variante.
4. **Compartir, Controlar y Resolver Dudas**
   - **09. Vitrina Pública, Inbox, Respaldo JSON, Feedback y FAQ**: URL `/u/handle`, mensajes de reclutadores, exportación/importación JSON sin *lock-in*, widget de feedback y preguntas frecuentes ampliadas (incluyendo límites Free/Pro, privacidad y datos).

### Buscador Instantáneo e Índice Claro

- **Barra de búsqueda superior en `/docs`**: Filtra al instante capítulos, subtemas y preguntas frecuentes en el idioma activo (por palabra clave, módulo o duda como *"PDF"*, *"Free"*, *"Q&A"*, *"brecha"*, *"papelera"*).
- **Resultados claros**: Cuando hay consulta de búsqueda, muestra coincidencias directas agrupadas por capítulo con salto en 1 clic a la sección exacta; si no hay coincidencias, ofrece estado vacío claro con botón para limpiar el filtro.
- **Acciones contextuales reales dentro de cada capítulo**: Botones directos según el estado de sesión (ej. abrir registro rápido, abrir importador de CV, ir a Ofertas & Match, abrir Banco Q&A o previsualizar Vitrina Pública), sin botones muertos ni enlaces decorativos.

### Mejoras en `/features` (Catálogo Real + Simuladores)

- **Sincronización real de capacidades**: Reemplazar la tarjeta obsoleta de *"Roadmap Etapa 2 (Próximamente)"* por tarjetas reales y verificables de los módulos ya lanzados: **Ofertas & Match Honesto**, **Banco Global Q&A**, **Exportación ATS/Executive PDF y Word**, **Certificaciones y Plan de Carrera**, e **Historial de Revisiones con Diff**.
- **Simulador interactivo actualizado**: Mantener los simuladores en vivo (Fórmula Google XYZ, Narrativa STAR, Extractor de CV) y añadir una pestaña práctica de **Match Honesto de Oferta / Q&A** para probar en vivo cómo GoalRecall separa evidencia real de brechas sin inventar habilidades.
- **Limpieza i18n total**: Eliminar textos fijos en español dentro del cuerpo y la tabla comparativa para que los 6 idiomas muestren cada etiqueta, encabezado y celda traducidos.

### Identidad Visual & Reglas de Diseño (SaaS Editorial Oscuro)

- **Paleta y contraste 60-30-10**: Mantiene la atmósfera oscura existente de GoalRecall (`#070B14` / `#080C14` lienzo neutro dominante, superficies estructurales `slate-900` con bordes finos de `1px`, y acentos funcionales acotados `cyan` para navegación/acciones principales, `emerald` para vitrina/evidencia real, `amber` para advertencias/límites).
- **Disciplina tipográfica y cero ruido ("Zero-Pill" & Anti-Slop)**:
  - Sustituir cápsulas decorativas (`rounded-full`) en metadatos estáticos, puntos de estado decorativos y bordes izquierdos gruesos (`border-l-2`/`border-l-4`) por texto limpio separado con `·` y divisores finos de `1px`.
  - Numeración editorial limpia (`01.`, `02.`) sin prefijos tipo código ni etiquetas técnicas inventadas.
  - Numeración tabular (`tabular-nums`) en conteos de capítulos, resultados de búsqueda, métricas y límites.
  - Controles en una sola línea (`whitespace-nowrap shrink-0`) y tarjetas de elevación única (sin tarjetas anidadas dentro de otras tarjetas con bordes gruesos).

---

## 3. Key Product Decisions & Trade-Offs

- **Decisión 1 — Esquema único tipado en 6 idiomas vs. documentación solo en español/inglés**:
  - *Enfoque elegido*: Extender los esquemas tipados de traducción para `/docs` y `/features` cubriendo los **6 idiomas (`es`, `en`, `pt`, `fr`, `de`, `ja`)** con estructura uniforme verificable por TypeScript.
  - *Por qué*: Garantiza que al cambiar de idioma en cualquier parte de la guía o del catálogo no aparezcan mezclas de idiomas ni claves faltantes en compilación.
  - *Alternativa descartada*: Mantener secciones nuevas solo en español con fallback a inglés (rompería la experiencia coherente para usuarios internacionales).

- **Decisión 2 — Buscador cliente instantáneo sobre capítulos estructurados vs. índice estático**:
  - *Enfoque elegido*: Indexación en memoria de títulos, resúmenes, pasos y FAQs en el idioma activo para filtrar sin latencia y saltar directo al capítulo o pregunta coincidente.
  - *Por qué*: Con 9 capítulos extensos y un FAQ ampliado, un usuario que busca *"qué significa límite activo Free: 3"* o *"cómo funciona el Banco Q&A"* debe encontrar la respuesta en menos de un segundo sin leer todo el índice.
  - *Alternativa descartada*: Página única infinita con anclas (fatiga visual) o backend de búsqueda (innecesario y lento para contenido estático).

- **Decisión 3 — Documentación del repositorio orientada a dos audiencias claras**:
  - *Enfoque elegido*: Crear una guía general legible para cualquier persona (qué es GoalRecall, recorrido completo por módulo, privacidad y puesta en marcha rápida) y actualizar el documento estratégico de producto y la guía de CI/CD con las variables recientes (`VITE_MYFEEDIN_PROJECT_ID` y `VITE_MYFEEDIN_SCRIPT_URL`).
  - *Por qué*: Quien abre el repositorio obtiene una visión clara de extremo a extremo sin leer planes históricos fragmentados, mientras el brief técnico refleja fielmente lo ya construido.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Diagrama de Arquitectura Documental y Sincronización

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    FUENTE DE CAPACIDADES REALES (v0.9.0)                │
│  Bitácora SSOT · IA XYZ/STAR · Certificaciones & Metas · Productos      │
│  Historial/Papelera · Ofertas & Match · Export PDF/DOCX · Banco Q&A     │
│  Vitrina Pública (/u/handle) & Inbox · Respaldo JSON · Widget Myfeedin  │
└───────────────┬───────────────────────────────────┬─────────────────────┘
                │                                   │
                ▼                                   ▼
┌───────────────────────────────┐   ┌─────────────────────────────────────┐
│   DOCUMENTACIÓN IN-APP        │   │   DOCUMENTACIÓN DEL REPOSITORIO     │
│                               │   │                                     │
│ ┌───────────────────────────┐ │   │ ┌─────────────────────────────────┐ │
│ │ Guía Interactiva (/docs)  │ │   │ │ Guía General / README           │ │
│ │ • Buscador instantáneo    │ │   │ │ • Qué hace cada módulo en claro │ │
│ │ • 9 capítulos por flujo   │ │   │ │ • Flujo completo + inicio rápido│ │
│ │ • CTAs reales al espacio  │ │   │ └─────────────────────────────────┘ │
│ └─────────────┬─────────────┘ │   │ ┌─────────────────────────────────┐ │
│               │               │   │ │ Brief Producto & Arquitectura   │ │
│ ┌─────────────▼─────────────┐ │   │ │ • Fases 1 y 2 marcadas reales   │ │
│ │ Catálogo & Sim (/features)│ │   │ │ • Reglas de honestidad & Q&A    │ │
│ │ • Tarjetas reales v0.9.0  │ │   │ └─────────────────────────────────┘ │
│ │ • Simuladores en vivo     │ │   │ ┌─────────────────────────────────┐ │
│ │ • Tabla comparativa i18n  │ │   │ │ Guía CI/CD & Entorno            │ │
│ └─────────────┬─────────────┘ │   │ │ • Secretos Firebase + Myfeedin  │ │
│               │               │   │ └─────────────────────────────────┘ │
│               ▼               │   └─────────────────────────────────────┘
│ ┌───────────────────────────┐ │
│ │ Diccionarios Tipados (x6) │ │
│ │  ES · EN · PT · FR · DE   │ │
│ │            · JA           │ │
│ └───────────────────────────┘ │
└───────────────────────────────┘
```

### Modelo de Contenido y Flujo Interactivo

- **Estructura de Capítulos (`/docs`)**:
  - Cada capítulo define `id`, `group` (etapa del flujo), `title`, `subtitle`, `summary`, bloques estructurados de flujo (`para qué sirve`, `cómo se usa paso a paso`, `reglas importantes`), keywords de búsqueda y acción opcional conectada a los callbacks reales de navegación (`onOpenQuickLog`, `onOpenCvUpload`, `onGoToTimeline`, `onGoToOffers`, `onGoToQaBank`, `onGoToPublicDeck`, `onOpenAuth`).
  - Se extenderán las propiedades de navegación desde el contenedor raíz de la app para que los capítulos de **Ofertas & Match** y **Banco Global Q&A** puedan abrir directamente esas vistas con 1 clic cuando el usuario tenga sesión iniciada (o abrir el acceso si es visitante).
- **Motor de Búsqueda Local en `/docs`**:
  - Normalización ligera insensible a mayúsculas y tildes (`NFD`) para emparejar consultas contra títulos, subtítulos, contenido de pasos y preguntas del FAQ en cualquiera de los 6 idiomas.
  - Al seleccionar un resultado, se actualiza el capítulo activo, se limpia o mantiene visible la barra según acción del usuario y, si es una pregunta del FAQ, se abre automáticamente ese acordeón específico.
- **Catálogo e I18n en `/features`**:
  - Categorías claras alineadas con el producto actual (`Todas`, `Captura & Carrera`, `IA & Síntesis`, `CV & Exportación`, `Ofertas & Banco Q&A`, `Vitrina & Privacidad`, `Respaldo & Feedback`).
  - Todas las etiquetas visibles de botones, subtítulos, simuladores y matriz comparativa pasan a formar parte del esquema i18n tipado en los 6 idiomas.
- **Verificación al ejecutar**:
  - Validación estricta de tipos TypeScript (`tsc --noEmit`) para asegurar paridad completa de claves en los 6 idiomas.
  - Pruebas unitarias para el motor de filtrado/búsqueda de `/docs` y consistencia de capítulos e idiomas.
  - Compilación completa de producción para validar cero errores de renderizado o rutas.
