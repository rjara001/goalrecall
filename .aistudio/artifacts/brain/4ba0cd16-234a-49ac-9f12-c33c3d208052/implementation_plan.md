# Módulo de Exportación de Experiencias a CV (PDF, Word/Google Docs y Markdown)

Convierte la trayectoria laboral, logros verificados de Bitácora, perfil profesional y certificaciones en un CV estructurado y listo para postular, exportable en **PDF vectorial directo**, **Word (`.docx`)**, **Google Docs** y **Markdown (`.md`)** desde un estudio unificado accesible tanto desde **Experiencias** como desde **Ofertas Laborales**.

---

## Revisión y Decisiones Clave

> [!IMPORTANT]
> Todas las decisiones principales quedaron confirmadas con tus respuestas. El único paso interactivo adicional durante la implementación será la confirmación de permisos de Google Docs antes de habilitar la creación directa de documentos en tu cuenta.

- **Puntos de acceso confirmados:** el Estudio de Exportación a CV se abrirá desde **Experiencias** (exportación de CV maestro o selección personalizada) y desde **Ofertas Laborales** (pre-cargando la configuración enfocada de esa vacante: titular, resumen objetivo, experiencias y logros seleccionados).
- **Soporte dual para formato Doc confirmado:** incluirá descarga local directa de archivo **`.docx`** (compatible con Microsoft Word y Google Docs) **y** botón de **envío directo a Google Docs** usando tu cuenta de Google con permisos explícitos, confirmación previa del título/cuenta y enlace directo al documento generado.
- **Nivel de configuración confirmado:** editor interactivo con selección granular de **encabezado y datos de contacto**, **experiencias laborales**, **logros/viñetas individuales**, **habilidades, certificaciones, educación e idiomas**, **ordenamiento** y **vista previa en tiempo real** tamaño carta/A4 antes de exportar.
- **Estilos y salida PDF confirmados:** dos plantillas seleccionables — **ATS Limpia** (una columna, jerarquía tipográfica estricta optimizada para lectores automáticos) y **Ejecutiva** (acento sobrio, grilla editorial de resumen/competencias y mayor peso visual) — con **descarga directa de archivo `.pdf`** de texto seleccionable (sin depender del diálogo de impresión del navegador).

---

## 1. Visión General y Concepto Principal

- **Qué resuelve:** hoy los usuarios pueden organizar experiencias, vincular logros de Bitácora y preparar selecciones para ofertas, pero les falta un generador unificado que empaquete todo en documentos profesionales descargables (`.pdf`, `.docx`, `.md`) o creables directamente en Google Docs sin salir del flujo de trabajo.
- **Usuario objetivo:** profesionales técnicos, líderes de ingeniería y candidatos activos que mantienen un historial vivo en la app y necesitan generar rápidamente tanto su CV maestro como versiones adaptadas a vacantes específicas.
- **Valor principal:** elimina el copiado y formateo manual manteniendo una única fuente de verdad (las experiencias y logros verificados ya guardados en tu bóveda), asegurando que cada documento exportado conserve fechas normalizadas, métricas reales y formato consistente en los 4 destinos de salida.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos de Usuario Principales

1. **Entrada desde Experiencias (CV Maestro o Personalizado):**
   - En la cabecera de **Experiencia Laboral** aparece la acción principal **`Exportar CV`** (junto a *Cargar CV*).
   - Al abrir el Estudio de Exportación, se inicializa automáticamente con los datos de perfil, titular, resumen profesional, experiencias activas (no eliminadas), sus logros marcados para CV, habilidades, certificaciones e idiomas disponibles.
2. **Entrada desde Ofertas Laborales (CV Enfocado a la Vacante):**
   - En la pestaña de CV adaptado de cada oferta, los botones actuales se unifican/potencian con **`Abrir Exportador de CV`**, además de accesos rápidos de descarga directa.
   - El estudio hereda automáticamente el titular objetivo, el resumen adaptado, las tecnologías destacadas y únicamente los logros/experiencias seleccionados para esa oferta, permitiendo ajustarlos antes de descargar.
3. **Configuración en Panel Dividido (Controles + Vista Previa en Vivo):**
   - **Panel izquierdo de curaduría (scroll independiente):**
     - **Encabezado & Perfil:** edición no destructiva para esta exportación (nombre, titular profesional, correo, teléfono, ubicación, LinkedIn/GitHub/Portafolio y resumen profesional), además de selector de **idioma del documento (`ES` / `EN`)** y **plantilla (`ATS Limpia` / `Ejecutiva`)**.
     - **Experiencias y Logros:** lista colapsable por empresa con casilla para incluir/excluir la experiencia completa, casillas individuales por cada logro (respetando logros vinculados e incluyendo opción para mostrar logros privados de Bitácora si el usuario quiere incluir alguno puntual) y orden cronológico limpio.
     - **Secciones Complementarias:** interruptores y ajuste rápido de **Habilidades**, **Certificaciones**, **Educación** e **Idiomas** (con opción de agrupar habilidades por categoría o en lista compacta).
   - **Panel derecho de Vista Previa Documental:**
     - Lienzo de hoja blanca (`8.5 × 11` / A4 escalado con fluidez y zoom ajustable) que refleja instantáneamente cada cambio de plantilla, idioma, sección o viñeta seleccionada, mostrando un contador sobrio con cifras tabulares de secciones, experiencias y viñetas incluidas.
4. **Acciones de Salida (Barra Superior del Estudio):**
   - **`Descargar PDF`**: genera y descarga un `.pdf` vectorial con texto real seleccionable acorde a la plantilla elegida.
   - **`Descargar Word (.docx)`**: genera y descarga un documento `.docx` estructurado con estilos nativos de Word (títulos, fechas alineadas, viñetas reales).
   - **`Exportar a Google Docs`**:
     - Si el usuario aún no concedió permisos de Google Docs o no tiene token vigente en sesión, muestra un botón claro de **`Conectar con Google`** (estilo oficial de Google) dentro de un flujo guiado.
     - Antes de crear el documento, muestra un **diálogo de confirmación explícito** indicando el nombre del archivo, la cuenta destino y que se creará un nuevo documento en su Google Docs/Drive.
     - Al confirmar, crea el documento con estructura formateada y muestra un aviso de éxito con botón para **abrir el documento en Google Docs**.
   - **`Markdown (.md)`**: menú/acción doble para **Copiar Markdown** al portapapeles o **Descargar `.md`**.

### Identidad Visual, Tipografía y Disciplina de Interfaz

- **Postura de color (60-30-10):**
  - El entorno del Estudio conserva la atmósfera oscura de la app (`#080C14` / `#0F172A` con superficies `#111827` y bordes sutiles de `1px`) en el panel de curaduría, reservando el color de acento (`cyan`) únicamente para la acción primaria y estados activos de plantilla/tabs.
  - La vista previa documental vive sobre papel blanco limpio (`#FFFFFF`) con tipografía oscura de alto contraste (`#0F172A` y `#475569`) para representar fielmente la impresión real en PDF y Word.
- **Tipografía y jerarquía:**
  - En el estudio UI se mantiene el sistema sans de la plataforma (`Plus Jakarta Sans` / `Public Sans`) con cifras tabulares (`tabular-nums`) para rangos de fechas, conteos de logros y métricas.
  - **Plantilla ATS Limpia:** diseño monocolumna clásico de alta legibilidad para parsers ATS, encabezados en mayúsculas sobrias con divisor de `1px`, fechas alineadas a la derecha, sin barras de colores ni cajas anidadas.
  - **Plantilla Ejecutiva:** encabezado editorial equilibrado, acento cromático único y discreto (`azul pizarra` / `indigo` oscuro) en líneas divisorias y títulos de sección, bloque destacado de resumen ejecutivo y competencias clave agrupadas con separadores tipográficos limpios (`·`).
- **Higiene visual (Anti-Slop):**
  - Sin cápsulas/pills decorativas alrededor de fechas, habilidades o metadatos en la vista previa ni en el panel de control: separadores tipográficos limpios (`·`, `/`).
  - Sin barras laterales gruesas (`border-l-4`) ni tarjetas anidadas dentro de tarjetas: separación mediante espaciado generoso y divisores de `1px`.
  - Controles de una sola línea (`whitespace-nowrap shrink-0`), estados de carga explícitos por formato (`Generando PDF...`, `Creando en Google Docs...`) y estados vacíos accionables si el usuario aún no tiene experiencias cargadas.
  - Feedback inmediato ($\le 200\text{ ms}$) en filtros, selección de plantilla y vista previa.

---

## 3. Decisiones Clave de Producto y Trade-Offs

- **Decisión 1 — Generación de PDF vectorial directo en cliente frente a impresión del navegador (`window.print`) o backend:**
  - *Enfoque elegido:* construir un generador de documento vectorial en cliente que produce un archivo `.pdf` descargable directamente con texto seleccionable, enlaces clicables (LinkedIn/GitHub/Email) y saltos de página automáticos según la plantilla elegida.
  - *Por qué:* garantiza descarga instantánea en un clic con el mismo diseño exacto en desarrollo y en producción estática, evitando encabezados/pies feos del navegador (`window.print`) y asegurando que el PDF sea 100% legible por sistemas ATS (no una imagen rasterizada).
  - *Alternativas descartadas:* depender de `window.print()` (inconsistente entre navegadores) o de una función remota (latencia extra y requiere despliegue adicional de backend).
- **Decisión 2 — Modelo Único de Documento de CV (`CvExportDocument`) desacoplado de los renderizadores:**
  - *Enfoque elegido:* transformar los datos del workspace (`UserProfile`, `WorkExperience[]`, `LogEntry[]`, `TechnicalCertification[]`, `ExtractedCvData` y opcionalmente `JobOffer`) en una estructura intermedia normalizada e inmutable (`CvExportDocument`) antes de enviarla a los 4 exportadores (Vista Previa React, PDF, `.docx`, Google Docs y Markdown).
  - *Por qué:* asegura paridad total entre lo que el usuario ve en pantalla y lo que recibe en PDF, Word, Google Docs o Markdown, reutilizando la normalización de fechas (`v0.8.1`) y la proyección de viñetas vinculadas.
  - *Alternativas descartadas:* mantener lógica de formato duplicada dentro de cada componente o exportador.
- **Decisión 3 — Integración con Google Docs del lado del cliente con caché de token solo en memoria:**
  - *Enfoque elegido:* usar el cliente de autenticación Google ya inicializado en la app solicitando los alcances mínimos necesarios para crear y dar formato al documento (`documents` y `drive.file`), manteniendo el token de acceso únicamente en memoria durante la sesión y limpiándolo al cerrar sesión, junto con confirmación modal explícita antes de escribir en Drive/Docs.
  - *Por qué:* respeta las restricciones de entorno dinámico (sin redirecciones OAuth en servidor que fallan en vistas previas), minimiza permisos solicitados y protege la cuenta del usuario frente a escrituras accidentales o almacenamiento inseguro de tokens.
  - *Alternativas descartadas:* flujos OAuth en backend o guardar tokens en `localStorage`/`sessionStorage`.
- **Decisión 4 — Sin mutar la Bóveda Privada al personalizar un CV para exportar:**
  - *Enfoque elegido:* las ediciones realizadas dentro del Estudio de Exportación (ajustar un titular, abreviar el resumen o desmarcar una viñeta para una postulación puntual) aplican al documento exportado de esa sesión (y en Ofertas pueden guardarse dentro del borrador de la oferta si el usuario lo desea), sin sobrescribir ni borrar logros originales en la Bitácora.
  - *Por qué:* preserva la integridad de la Fuente Única de Verdad y evita pérdida accidental de historial.

---

## 4. Arquitectura Técnica y Estrategia de Datos

### Diagrama de Arquitectura

```
┌──────────────────────────── Puntos de Acceso ────────────────────────────┐
│                                                                          │
│  [Experiencias: Botón "Exportar CV"]   [Ofertas: "Exportar CV Enfocado"] │
│                 │                                    │                   │
└─────────────────┼────────────────────────────────────┼───────────────────┘
                  ▼                                    ▼
┌─────────────────── Orquestador del Estudio de Exportación ───────────────┐
│                                                                          │
│   Estado del Borrador (`CvExportDraft`):                                 │
│   • Plantilla ("ats" | "executive") · Idioma ("es" | "en")               │
│   • Contacto & Resumen editables · Secciones activas                     │
│   • IDs de experiencias, logros, skills, certificaciones, educación      │
│                                                                          │
│   Constructor Determinista ──► Modelo Canónico (`CvExportDocument`)      │
└─────────────────────────┬──────────────────────────────┬─────────────────┘
                          │                              │
            ┌─────────────▼─────────────┐  ┌─────────────▼─────────────────┐
            │   Panel Izquierdo (UI)    │  │   Vista Previa en Vivo (HTML) │
            │   • Plantilla & Idioma    │  │   • Hoja ATS Limpia           │
            │   • Selector Encabezado   │  │   • Hoja Ejecutiva            │
            │   • Selector Exp + Logros │  │   • Conteo tabular de piezas  │
            └───────────────────────────┘  └───────────────────────────────┘
                          │
        ┌─────────────────┼─────────────────┬──────────────────┐
        ▼                 ▼                 ▼                  ▼
┌──────────────┐  ┌──────────────┐  ┌────────────────┐  ┌──────────────┐
│ Generador    │  │ Generador    │  │ Servicio       │  │ Generador    │
│ PDF Vector   │  │ Word (.docx) │  │ Google Docs    │  │ Markdown     │
│ (descarga    │  │ (Packer Blob │  │ (Docs API v1 + │  │ (copiar /    │
│ directa .pdf)│  │ descarga)    │  │ Confirmación)  │  │ descargar)   │
└──────────────┘  └──────────────┘  └────────────────┘  └──────────────┘
                                            ▲
                                            │ Token OAuth solo en memoria
                                    ┌───────┴────────┐
                                    │ Sesión Google  │
                                    │ (Auth Cliente) │
                                    └────────────────┘
```

### Modelo de Datos y Estado

- **Entidades de entrada existentes (sin cambios destructivos en base de datos):** perfil de usuario, experiencias laborales activas (excluyendo elementos en papelera), logros activos vinculados o visibles, certificaciones técnicas, datos complementarios del último CV cargado (educación e idiomas) y configuración opcional de oferta laboral (`tailoredCv`).
- **Estado local del Estudio (`CvExportDraft`):**
  - `template`: `"ats"` | `"executive"`
  - `language`: `"es"` | `"en"`
  - `contact` y `summary`: precargados del perfil (o del CV adaptado de la oferta) y editables en el estudio.
  - `includedExperienceIds`, `includedLogIdsByExp`, `extraPrivateLogIds`, `includedSkillNames`, `includedCertIds`, `includeEducation`, `includeLanguages`.
  - `sectionOrder` y opciones visuales (`showTechnologiesPerRole`, `groupSkillsByCategory`, `includeContactLinks`).
- **Modelo canónico (`CvExportDocument`):** estructura plana y resuelta con fechas ya normalizadas (`formatExperiencePeriod`), viñetas ordenadas por `sortOrder`, contacto filtrado y secciones listas para consumir sin lógica condicional dispersa en cada exportador.

### Mapeo Interactivo de Componentes y Estados

1. **Apertura contextual:** abrir desde *Experiencias* inicializa todas las experiencias activas y sus viñetas/logros con `includeInCv !== false`; abrir desde *Ofertas* precarga el `headline`, `targetSummary`, `highlightedSkills` y `selectedLogIds` de la oferta activa.
2. **Selección y filtrado en vivo:** marcar o desmarcar una experiencia actualiza su estado y el conteo de viñetas; un botón rápido permite *"Solo marcados para CV"*, *"Incluir todos"* o *"Invertir selección"*. Los logros con `includeInCv === false` aparecen colapsados como opcionales para no contaminar por defecto el CV.
3. **Cambio de plantilla e idioma:** alternar entre `ATS Limpia` / `Ejecutiva` o `ES` / `EN` actualiza en tiempo real los encabezados de sección, etiquetas de actualidad (*Actualidad* / *Present*) y maquetación de la hoja previa, propagándose idénticamente a PDF, `.docx`, Google Docs y `.md`.
4. **Exportación PDF, DOCX y Markdown:** cada botón entra en estado `loading` breve durante la generación en cliente, dispara la descarga con nombre limpio (`Nombre_CV_ATS_2026-11.pdf` / `.docx` / `.md`) y muestra confirmación tipo toast o mensaje de error recuperable si faltan datos mínimos.
5. **Flujo de exportación a Google Docs:**
   - Si no hay `accessToken` válido en memoria para Google Docs, al pulsar **Enviar a Google Docs** se solicita primero autorización interactiva con Google (reutilizando la instancia de autenticación ya configurada en la app).
   - Con sesión autorizada, se abre el modal de confirmación con el título sugerido del documento y la cuenta Google conectada.
   - Al confirmar, se crea el documento vacío vía `documents.create` y se aplica el contenido completo en una sola operación ordenada (`documents.batchUpdate` con estilos de título, párrafos con negrita en empresa/rol, rangos de fecha y listas de viñetas reales). Si el token expiró (HTTP `401`), limpia la memoria y ofrece reautenticar sin perder la configuración actual del estudio.

### Secuencias e Integraciones Clave

- **Configuración OAuth previa a la implementación:** antes de escribir el código de integración con Google Docs, se configurarán los permisos mínimos requeridos en el flujo oficial de OAuth (`https://www.googleapis.com/auth/documents` y `https://www.googleapis.com/auth/drive.file`).
- **Pruebas automatizadas:** suite de pruebas unitarias para el constructor canónico `CvExportDocument` (validando herencia desde Experiencias y Ofertas, exclusión de papelera y ordenamiento), el generador de Markdown, el constructor de `.docx`, la generación de bytes PDF válidos y el constructor de solicitudes `batchUpdate` para Google Docs.
