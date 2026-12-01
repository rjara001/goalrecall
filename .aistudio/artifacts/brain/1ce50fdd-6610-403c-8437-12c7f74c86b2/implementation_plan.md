# Historial de Revisiones y Comparador Visual (Logros y Experiencias)

Incorpora un historial de versiones ligero e inmutable para **Logros** y **Experiencias Laborales**, accesible desde un panel lateral bajo demanda ("Historial") y acompañado de una ventana visual de comparación campo por campo con soporte para vista lado a lado, vista unificada y restauración controlada hacia el editor.

## Revisión y Decisiones Confirmadas

> [!IMPORTANT]
> Este plan refleja las decisiones confirmadas para equilibrar trazabilidad real de carrera, baja latencia y consumo mínimo en la capa gratuita de Firestore (Spark).

- **Cobertura dual de entidades**: Activo tanto para **Logros** como para **Experiencias Laborales** en esta misma entrega.
- **Disparadores y semántica de `v1` vs `v2`**:
  - **`v1` siempre representa el estado inicial capturado** (`source: "initial"`, resumen `"Versión inicial"`): se escribe al crear un elemento nuevo o, en elementos antiguos preexistentes sin historial previo, se congela automáticamente con su estado previo en el instante de su primera edición real.
  - **`v2` (y sucesivas `vN`) representa cada cambio explícito posterior**: guardado de formularios o edición/reemplazo **JSON** (editor JSON en línea o carga de archivo JSON), mostrando el resumen exacto de campos alterados (`"Modificó: Viñeta, Impacto"`). Acciones rápidas de metadatos (`isPublic`, `includeInCv`, reordenamiento `sortOrder` por drag-and-drop) **no** generan revisiones.
- **Normalización canónica previa al guardado**: Antes de decidir si hubo cambios reales o calcular `changedFields[]`, se recortan espacios sobrantes (`trim`), se unifican saltos de línea y se normalizan arrays (`tags`, `technologies`, `bullets`) para que ajustes invisibles de formato o espacios sueltos nunca creen una versión nueva.
- **Retención y poda automática**: Máximo **25 revisiones por elemento**. Al guardar la revisión número 26, se eliminan automáticamente las más antiguas en el mismo flujo de escritura; al eliminar un logro o experiencia padre, también se depura su subcolección de revisiones para no dejar documentos huérfanos.
- **Comportamiento al restaurar**: Pulsar **Restaurar** nunca escribe directamente en la base de datos. Si se abre desde un editor ya abierto, precarga sus campos; si se abre desde una tarjeta (o desde el editor JSON), abre el formulario de edición correspondiente precargado con los datos de esa versión y exige confirmación explícita pulsando **Guardar**.

---

## 1. Visión General y Concepto Central

- **Qué resuelve**: Al refinar bullets del CV, iterar métricas de impacto en logros STAR o reemplazar sets completos mediante JSON, es fácil perder redacciones anteriores valiosas o dudar qué cambió exactamente entre versiones.
- **A quién sirve**: Al dueño de la bitácora privada dentro de su espacio de trabajo autenticado (*Quarters*). La **Vitrina Pública** permanece completamente aislada y jamás lee ni expone historiales privados.
- **Valor principal**: Permite auditar la evolución de cada logro y experiencia, comparar cualquier par de versiones con resaltado palabra por palabra o línea por línea, y recuperar versiones previas de forma segura sin sobrescrituras accidentales ni lecturas extra en la carga inicial de la app.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales de Usuario

1. **Acceso al Historial (Bajo Demanda)**
   - Se añade un botón compacto **"Historial"** en las tarjetas de **Logro**, encabezados de **Experiencia**, y cabeceras de los modales de edición (Logro, Experiencia y Editor JSON de Experiencia — oculto únicamente al crear un borrador nuevo sin guardar).
   - Al pulsarlo, se desliza un **Flyout lateral derecho** con estado de carga inmediato; **solo en este instante** se consultan las revisiones en Firestore.

2. **Exploración y Selección en el Flyout**
   - Lista en orden cronológico inverso (`vActual` arriba → `v1` abajo).
   - Cada fila muestra: número de versión (`v4`, `v3`... con etiqueta `Actual` en la más reciente), fecha/hora exacta y relativa en tipografía tabular, etiqueta discreta de origen (`Formulario`, `Editor JSON`, `Archivo JSON`, `Restauración`, `Inicial`) y un resumen automático calculado al guardar (ej.: *"Modificó: Viñeta, Impacto, Tags"*).
   - Acciones directas por versión:
     - **Comparar contra anterior** (atajo de 1 clic en cualquier versión posterior a `v1`).
     - **Comparar seleccionadas**: el usuario puede marcar **Versión A** y **Versión B** en dos revisiones cualesquiera (por defecto preselecciona `vActual` vs. la versión inmediatamente anterior si existen al menos 2) y abrir el comparador visual.
     - **Restaurar**: carga esa instantánea en el editor correspondiente sin guardar hasta que el usuario pulse Guardar.

3. **Ventana Visual de Comparación (Diff Modal)**
   - Ventana amplia dedicada con barra superior de controles en una sola línea:
     - Selectores interactivos para cambiar **Versión A (Base)** y **Versión B (Comparada)** + botón rápido de intercambio.
     - Selector segmentado **Vista Lado a Lado** vs. **Vista Unificada**.
     - Interruptor **Ocultar sin cambios / Mostrar todos** (activo por defecto en *Ocultar sin cambios* para ir directo a lo modificado).
   - Muestra tarjetas campo por campo con encabezados claros en español/inglés:
     - *Para Logros*: Viñeta / Título, Impacto (XYZ), ¿Qué se buscaba lograr?, ¿Por qué era importante?, ¿Cómo se aplicó?, Descripción, Tags, Proyecto, Fecha, Categoría, Empresa vinculada.
     - *Para Experiencias*: Empresa, Rol/Cargo, Misión / Resumen, Viñetas activas, Tecnologías, Fechas, Ubicación, Tipo de entidad.
   - Resalta diferencias con doble señalización visual (color + marcador textual/ícono accesible, nunca solo color):
     - **Añadido**: fondo esmeralda oscuro translúcido, texto esmeralda brillante y marcador `+`.
     - **Eliminado**: fondo carmesí oscuro translúcido, texto rojo suave tachado y marcador `−`.

4. **Restauración Segura al Editor**
   - Al elegir **Restaurar** sobre una revisión (desde tarjeta o desde modal):
     - Se cierra el flyout y el formulario de Logro o Experiencia se abre (o actualiza en vivo si ya estaba abierto) con los valores exactos de esa revisión.
     - Un aviso discreto dentro del editor indica *"Borrador restaurado desde v2 — revisa los campos y pulsa Guardar para registrar una nueva versión"*.
     - Al guardar, si hubo cambios respecto al estado actual guardado, se crea una nueva revisión (`vN+1`) con origen `Restauración`, preservando intacta la línea temporal completa (sin borrar historia).

### Identidad Visual y Estética

- **Postura visual**: Misma atmósfera oscura técnica de consola profesional del workspace (`#0B101D` para el panel del flyout y modal comparador, `#080C14` para bloques de contenido y comparación, bordes nítidos `slate-800` de `1px`, sin desenfoques ni efectos difusos).
- **Jerarquía tipográfica**: Títulos de versión y fechas en monoespaciado con `tabular-nums` para alineación vertical limpia; cuerpos narrativos en sans-serif legible con saltos de línea preservados.
- **Disciplina de componentes**: Controles segmentados limpios, ausencia de bordes laterales gruesos decorativos, y señales de cambio explícitas (íconos `+` / `−` y etiquetas textuales junto al contraste cromático esmeralda/rojo).

### Retroalimentación Interactiva y Estados Límite

- **Elementos antiguos preexistentes (semántica `v1` inicial → `v2` primer cambio)**:
  - Para elementos creados tras esta actualización, `v1` queda fijada desde el primer momento como **Versión inicial** (sin lista de "Modificó:") y su primera edición pasa a ser `v2` con los campos exactos que cambiaron respecto a `v1`.
  - Para elementos creados *antes* de esta actualización (con `0` revisiones almacenadas): al abrir el flyout de historial sin haber editado aún, se muestra el estado vivo actual como referencia inicial (`Estado actual sin cambios registrados`). En cuanto el usuario realice y guarde su **primera edición con cambios reales**, el sistema guarda atómicamente `v1` (el estado inmediatamente anterior, etiquetado `"Versión inicial"`) y `v2` (el nuevo estado guardado con su `changedFields[]`), manteniendo numeración y resumen 100% coherentes desde el inicio.
- **Detección anti-ruido y normalización al comparar**: Si el usuario guarda con espacios extra al principio/final, saltos de línea CRLF vs LF, tags vacíos/repetidos o simplemente sin cambiar contenido relevante, la comparación canónica devuelve 0 diferencias y **no crea revisión ni consume escrituras**.
- **Estados de carga y error**: Esqueletos ligeros dentro del flyout al consultar bajo demanda y mensajes claros de recuperación si ocurre un fallo de red o permisos en Firestore.

---

## 3. Decisiones Clave de Producto y Compensaciones

- **Decisión 1: Subcolecciones independientes vs. arreglo incrustado en el documento**
  - *Enfoque elegido*: Documentos independientes por revisión dentro de subcolecciones privadas bajo cada Logro y cada Experiencia.
  - *Por qué*: Mantiene intacto el peso de la carga inicial de la app (0 lecturas extra hasta que el usuario abre el flyout) y evita acercarse al límite de 1 MB por documento en Firestore.
  - *Alternativas descartadas*: Guardar un array `history[]` dentro del propio Logro/Experiencia habría multiplicado el tráfico de lectura en cada sesión y degradado el rendimiento de sincronización.

- **Decisión 2: Calcular `changedFields[]` al escribir y el diff granular en el cliente**
  - *Enfoque elegido*: Al persistir un cambio se almacena un arreglo compacto con los nombres de los campos que difieren respecto a la versión previa; el diff palabra por palabra (`diffWords`) o línea por línea (`diffLines`) se calcula en memoria al abrir el Comparador Visual.
  - *Por qué*: Listar las 25 revisiones en el flyout muestra al instante *"Modificó: Viñeta, Impacto"* sin descargar documentos extra ni ejecutar algoritmos de diff mientras el usuario solo explora la lista.
  - *Alternativas descartadas*: Guardar los diffs precalculados en formato HTML o deltas dependientes de la versión anterior rompería el acceso directo a instantáneas independientes y dificultaría restaurar versiones arbitrarias.

- **Decisión 3: Límite fijo de 25 revisiones con poda automática en escritura**
  - *Enfoque elegido*: Conservar hasta 25 revisiones por ítem y eliminar en lote las más antiguas cuando se supera ese umbral.
  - *Por qué*: Acota el almacenamiento y las lecturas por elemento de por vida en la capa gratuita Spark, permitiendo además limpieza completa cuando el usuario borra un elemento padre.
  - *Alternativas descartadas*: Retención ilimitada (riesgo de crecimiento descontrolado y costos ocultos en operaciones de borrado/listado).

- **Decisión 4: Alcance bidireccional Experiencia ↔ Logros al editar en bloque**
  - *Enfoque elegido*: Cuando el usuario guarda cambios desde el modal de Experiencia o mediante JSON y eso modifica textos de viñetas/logros vinculados o añade nuevos logros, se registra la revisión de la Experiencia (con su lista consolidada de viñetas y campos propios) y también la revisión individual de los Logros que realmente cambiaron de contenido o se crearon en ese acto.
  - *Por qué*: Mantiene coherentes ambos historiales sin duplicar revisiones en logros cuyo texto no sufrió modificaciones.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura y Flujo de Datos

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Espacio de Trabajo Privado (Quarters)                                   │
│                                                                         │
│  ┌──────────────────────┐        ┌───────────────────────────────────┐  │
│  │ Tarjetas y Editores  │        │ Flujo de Guardado Explícito       │  │
│  │ • Tarjeta / Modal    │───────▶│ • Normaliza instantánea editable  │  │
│  │   de Logro           │        │ • Detecta no-op vs campos reales  │  │
│  │ • Tarjeta / Modal    │        │ • Calcula changedFields[]         │  │
│  │   de Experiencia     │        │ • Escribe revisión + poda > 25    │  │
│  │ • Editor/Carga JSON  │        └─────────────────┬─────────────────┘  │
│  └──────────┬───────────┘                          │                    │
│             │ Clic en "Historial"                  ▼                    │
│             ▼                           ┌─────────────────────────────┐ │
│  ┌──────────────────────┐               │ Cloud Firestore (Privado)   │ │
│  │ Flyout de Historial  │◀──────────────┤ • .../logs/{id}/revisions   │ │
│  │ (Carga bajo demanda) │  Máx. 25 docs │ • .../experiences/{id}/rev. │ │
│  │ • Lista vActual → v1 │               │   (Inmutables; sin update)  │ │
│  └──────┬──────────┬────┘               └─────────────────────────────┘ │
│         │          │                                                    │
│  Comparar A/B      │ Restaurar                                          │
│         ▼          ▼                                                    │
│  ┌──────────────┐ ┌─────────────────────────────────────────────────┐   │
│  │ Modal Visual │ │ Prellenado en Editor (Logro o Experiencia)      │   │
│  │ de Diff      │ │ • Nunca auto-guarda                             │   │
│  │ • Lado/Lado  │ │ • Exige clic explícito en Guardar               │   │
│  │ • Unificado  │ └─────────────────────────────────────────────────┘   │
│  │ • Motor LCS  │                                                       │
│  └──────────────┘                                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

### Modelo de Datos y Reglas de Seguridad

- **Subcolecciones privadas por propietario**:
  - Revisiones de logros bajo cada documento de logro del usuario.
  - Revisiones de experiencias bajo cada documento de experiencia del usuario.
- **Estructura de cada documento de revisión**:
  - Metadatos inmutables: identificador, propietario, identificador del elemento padre, tipo de entidad, número de versión secuencial entero, origen del cambio, lista `changedFields`, marca temporal de servidor.
  - Objeto `snapshot`: copia limpia únicamente de los campos editables de contenido de esa entidad en ese punto del tiempo (excluyendo flags de orden/visibilidad que no versionan).
- **Seguridad e inmutabilidad en Firestore**:
  - Acceso estricto únicamente al propietario autenticado con correo verificado (sin lectura pública ni listados abiertos).
  - Validación estricta de claves permitidas, límites de longitud equivalentes a las entidades padre, integridad del propietario y fecha de creación de servidor.
  - **Escritura única (`create` y `delete` para poda/borrado padre; `update` explícitamente denegado)** para garantizar que ninguna revisión histórica pueda alterarse tras ser guardada.
  - Validación obligatoria del blueprint de esquema y de las reglas mediante el linter oficial de seguridad de Firebase.

### Mapeo Interactivo de Estado y Motor de Comparación

- **Normalización Canónica Pre-Guardado (Cero Versiones Fantasma)**:
  - Antes de comparar dos estados (y antes de guardar cualquier `snapshot`), una función pura normaliza ambos lados de forma determinista:
    - Textos escalares: `trim()`, normalización de saltos `\r\n` a `\n`, y unificación de ausencia (`undefined`/`null` → `""`).
    - Listas de etiquetas y tecnologías (`tags`, `technologies`): `trim()` por elemento, eliminación de vacíos, deduplicación y comparación ordenada canónicamente para ignorar reordenamientos accidentales sin contenido nuevo (mientras que en `bullets` sí se preserva y compara el orden exacto de cada viñeta recortada).
    - Fechas y banderas booleanas de experiencia: si `isCurrent` es verdadero, `endDate` se normaliza a `""` antes de comparar.
  - Solo si la comparación campo a campo tras normalizar arroja `changedFields.length > 0` se emite la nueva revisión (`v2`, `v3`, etc.), y los mismos valores normalizados alimentan al motor de diff para no resaltar espacios invisibles.
- **Motor de Diff en Cliente (Puro y Testeable)**:
  - Algoritmo de comparación basado en subsecuencia común más larga (LCS) sobre tokens de palabras (para campos narrativos como viñeta, impacto y secciones STAR) y sobre líneas/elementos (para listas de viñetas de experiencia, tags y tecnologías).
  - Clasificación de cada campo entre *modificado*, *añadido*, *eliminado* o *sin cambios*, exponiendo los conteos y segmentos resaltados tanto para vista unificada como alineada lado a lado.
- **Aislamiento de Lecturas**:
  - La hidratación inicial del workspace, los cambios rápidos de visibilidad pública (`isPublic`), inclusión en CV (`includeInCv`), reordenamiento manual y la Vitrina Pública permanecen totalmente aislados sin disparar lecturas ni escrituras de revisiones.
- **Restauración Desacoplada**:
  - Una acción de estado centralizada en el controlador de modales recibe el `snapshot` seleccionado desde el flyout: si es una Experiencia, abre o actualiza el editor de Experiencias con esos campos y viñetas como borrador pendiente de guardar; si es un Logro, abre o actualiza el editor rápido de Logros con el detalle STAR completo de esa versión y marca el origen pendiente como restauración.
