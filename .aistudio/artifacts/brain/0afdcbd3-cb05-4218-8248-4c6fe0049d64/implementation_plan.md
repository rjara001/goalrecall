# Destacado y Selector de Logros Editados Recientemente (Ventana de 8 Horas)

Incorpora un indicador visual sobrio para los logros modificados en las últimas 8 horas y un selector rápido de **Últimos editados** compartido entre **Experiencia Laboral** y **Logros / Bitácora**, permitiendo retomar la edición exactamente donde se dejó sin alterar el orden personalizado del CV.

## User Review & Critical Decisions

> [!IMPORTANT]
> Este plan refleja tus elecciones confirmadas durante la definición de requisitos e incluye un criterio recomendado sobre cómo se calcula la actividad reciente frente al reordenamiento manual.

- **Presentación confirmada**: Indicador visual de actualización reciente en cada logro modificado + un selector interactivo de últimos editados.
- **Ventana temporal confirmada**: Fija en las últimas **8 horas** respecto a la hora local actual del navegador (calculada con actualización periódica automática cada minuto mientras la pantalla permanezca abierta).
- **Alcance confirmado**: Visible y navegable tanto en **Experiencia Laboral** como en **Logros / Bitácora**.
- **Decisión abierta con valor recomendado — ¿Qué cuenta como "editado recientemente"?**:
  - *Por defecto recomendado*: Usar la marca de tiempo `updatedAt` existente en cada logro (que se actualiza al crear, editar texto/detalles STAR, cambiar visibilidad o incluir/quitar del CV) **y**, al seleccionar un ítem desde el selector de últimos editados, realizar desplazamiento suave hasta el logro correspondiente (sin alterar el `sortOrder` elegido en tu CV).
  - *Nota técnica sobre reordenamiento*: Actualmente, arrastrar una tarjeta actualiza la marca de tiempo de las tarjetas renumeradas; mantendremos la lógica limpia basada en `updatedAt` para reflejar la actividad real más reciente sin migraciones adicionales en base de datos, con opción a separar `lastEditedAt` más adelante si prefieres ignorar movimientos de orden.

---

## 1. Overview & Core Concept

- **Qué resuelve**: Al refinar descripciones de logros, métricas Google XYZ o campos STAR tras importar un CV o revisar varias empresas, es fácil perder el hilo de qué elementos ya fueron trabajados hoy frente a los que siguen en borrador.
- **Usuario objetivo**: Profesionales técnicos revisando, puliendo y ordenando múltiples experiencias y logros en sesiones continuas o dentro de un mismo día laboral.
- **Valor principal**: Visibilidad inmediata del trabajo reciente sin romper la jerarquía cronológica ni el orden manual (`sortOrder`) configurado en el currículum.

---

## 2. User Experience & Visual Design

### Flujos Principales de Usuario

1. **Detección visual inmediata al explorar listas**:
   - En **Experiencia Laboral**, los logros vinculados (tanto visibles en CV como en el cajón *Logros solo en Bitácora*) actualizados en las últimas 8 horas muestran:
     - Un resaltado sutil en la superficie de la fila (contraste controlado sobre `#0F172A` con borde fino cian translúcido) para distinguirse del resto sin ruido visual.
     - Un texto indicador discreto y legible junto a la fecha de actualización cursiva (por ejemplo: `Reciente · hace 25 min` en tono cian/esmeralda legible), sin puntos parpadeantes ni barras laterales gruesas.
   - En **Logros / Bitácora**, las tarjetas editadas dentro de las últimas 8 horas muestran la misma marca tipográfica limpia junto a la fecha (`hace X min` / `hace X h`) y un borde fino diferenciado para identificarlas rápidamente dentro de cada empresa.
2. **Selector rápido de "Últimos editados (8 h)"**:
   - En la barra superior de contexto de **Experiencia Laboral** y en la cabecera de filtros de **Logros / Bitácora** se presenta un control desplegable compacto con contador numérico tabular (ej. `Editados (8 h) · 4`).
   - Al abrir el selector, se muestra una lista ordenada del más reciente al más antiguo (máximo últimos 8–10 elementos dentro de las últimas 8 horas; y si no hay ediciones en 8 h, muestra un estado vacío claro con la opción de ver los últimos 3 editados históricos o un mensaje informativo sin clutter).
   - Cada fila del selector muestra en una sola línea: título resumido del logro (truncado limpio), empresa/contexto y tiempo relativo exacto (`hace 12 min`, `hace 3 h`) en tipografía monoespaciada tabular.
   - Al hacer clic en un logro del selector:
     - Si el ítem pertenece al cajón oculto *Logros solo en Bitácora* dentro de Experiencia Laboral, ese cajón se expande automáticamente.
     - Si en Bitácora hubiera filtros que ocultaran el ítem, se ofrece limpiar filtros o localizar directamente los elementos visibles.
     - La vista hace desplazamiento suave (`scrollIntoView`) hacia el logro seleccionado y aplica un destello transitorio de foco (`~1.5 s`, solo opacidad/borde sin animaciones infinitas) para ubicarlo al instante, dejando abierta la opción de editarlo con un clic.

### Identidad Visual, Tipografía y Disciplina de Diseño

- **Dirección estética**: Utilitaria de consola profesional en modo oscuro (`SaaS & Developer Console`), coherente con el fondo profundo existente (`#080C14`) y superficies estructurales `#0F172A` / `#1E293B`.
- **Disciplina Cero-Píldoras (Zero-Pill) y Metadatos Limpios**:
  - La etiqueta de tiempo relativo (`Reciente · hace 18 min`) se renderiza como tipografía limpia con separador `·` y contraste accesible (sin encapsularla en múltiples pastillas redondeadas apiladas).
  - El botón disparador del selector es un control interactivo funcional con padding horizontal equilibrado (`whitespace-nowrap shrink-0`), nunca un indicador decorativo.
- **Presupuesto de Color 60-30-10 y Cero Parpadeo**:
  - Acento cian funcional (`cyan-400`/`cyan-500/40`) reservado únicamente para señalar la ventana activa de 8 horas y el elemento enfocado al saltar desde el selector.
  - Prohibido el uso de `backdrop-blur`, puntos pulsantes (`animate-pulse`) o bordes izquierdos gruesos (`border-l-4`).
- **Tipografía Numérica Tabular**: Todos los contadores del selector y tiempos relativos usan `font-mono tabular-nums` para evitar saltos horizontales al actualizarse el reloj.

---

## 3. Key Product Decisions & Trade-Offs

- **Decisión 1 — Reloj reactivo cliente vs. recalculado solo al montar**:
  - *Enfoque elegido*: Calcular la ventana de 8 horas (`28 800 000 ms`) usando un estado temporal compartido que se refresca cada 60 segundos mientras la vista está abierta (además de aceptar un parámetro `nowMs` en utilidades puras para pruebas deterministas).
  - *Por qué*: Evita que un logro editado hace 7 h 59 min quede marcado eternamente como reciente en sesiones largas sin recargar la página, y garantiza pruebas unitarias deterministas.
  - *Alternativa descartada*: Evaluar `Date.now()` una sola vez al montar el componente, lo que quedaría desactualizado con la pestaña abierta.

- **Decisión 2 — Alcance del resaltado frente al orden de viñetas**:
  - *Enfoque elegido*: Mantener intacto el orden configurado por el usuario (`sortOrder` / orden de experiencia) y usar tanto la marca en sitio como el selector desplegable para acceder a los cambios recientes.
  - *Por qué*: Mover automáticamente los logros editados al inicio rompería el orden manual que el usuario definió para su CV mediante arrastrar y soltar.

- **Decisión 3 — Persistencia sin cambios de esquema**:
  - *Enfoque elegido*: Aprovechar el campo `updatedAt` ya existente y sincronizado en Firestore y en el estado local optimista.
  - *Por qué*: Cero migraciones, cero cambios de reglas de seguridad y compatibilidad total con logros históricos existentes.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Diagrama de Arquitectura y Flujo de Datos

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Estado Central de Logros (logs[])                    │
│                 Cada LogEntry expone updatedAt (epoch ms)               │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             Utilidades Puras de Actividad Reciente (8 horas)            │
│  • RECENT_EDIT_WINDOW_MS = 8 * 60 * 60 * 1000                           │
│  • isRecentlyUpdatedLog(log, nowMs): boolean                            │
│  • getRecentlyEditedLogs(logs, nowMs): ordenado por updatedAt desc      │
│  • formatRelativeUpdatedTime(updatedAt, nowMs, lang): texto tabular     │
└──────────────┬───────────────────────────────────────┬──────────────────┘
               │                                       │
               ▼                                       ▼
┌──────────────────────────────┐       ┌──────────────────────────────────┐
│ Selector Compartido de       │       │ Resaltado en Fila / Tarjeta      │
│ "Últimos editados (8 h)"     │       │ • Experiencia Laboral (filas CV  │
│ • Menú desplegable accesible │       │   y cajón Solo en Bitácora)      │
│ • Cierra al click fuera/Esc  │       │ • Tarjetas de Logros / Bitácora  │
│ • Emite onJumpToLog(log)     │       │ • Anclaje DOM data-log-id        │
└──────────────┬───────────────┘       └───────────────▲──────────────────┘
               │                                       │
               └───────► Scroll suave + foco temporal ─┘
                         (expande cajón oculto si aplica)
```

### Modelo de Datos y Estado

- **Fuente de verdad**: El arreglo `logs` ya cargado en memoria contiene `updatedAt` actualizado tras cada edición, cambio de visibilidad o sincronización optimista desde los hooks del espacio de trabajo.
- **Estado temporal en la vista de línea de tiempo**: Un único `nowMs` actualizado cada minuto alimenta memorizaciones (`useMemo`) para listar los logros modificados en las últimas 8 horas ordenados por `updatedAt` descendente.
- **Estado de navegación y foco**: Un estado transitorio `highlightedLogId` (limpiado automáticamente tras `~1.6 s`) junto con referencias de anclaje por `data-log-id` permite enfocar el elemento exacto desde el selector en cualquiera de las dos pestañas, abriendo automáticamente el cajón de ocultos del CV si el logro seleccionado está ahí.

### Mapeo de Interacciones y Validación

- **Edición o guardado de logro**: Actualiza `updatedAt`, recalcula automáticamente la lista del selector y refleja de inmediato el indicador `Reciente · hace unos segundos` en ambas pestañas.
- **Clic en elemento del selector**: Cierra el menú desplegable, expande contenedores colapsados necesarios, desplaza suavemente la vista al logro y resalta su contorno temporalmente. Si en **Logros / Bitácora** el logro está excluido por filtros activos (búsqueda/empresa/tag), el selector muestra un aviso claro y restablece filtros antes de desplazarse para evitar clics muertos.
- **Cobertura de pruebas**: Pruebas unitarias deterministas (inyectando `nowMs`) para la frontera exacta de 8 horas (`7h59m` incluido vs. `8h01m` excluido), orden descendente de recientes y formato localizado (`es`/`en`) de tiempo relativo.
