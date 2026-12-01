# GoalRecall: Documento de Producto, Visión & Arquitectura Estratégica (SSOT)

**Versión:** 0.9.0  
**Fecha:** 26 de Noviembre, 2026  
**Clasificación:** Documento Oficial de Producto & Arquitectura  
**Autor:** Equipo de Ingeniería & Producto GoalRecall  
**Estado:** Vigente / Consolidado (Fase 1 y Fase 2 completadas; Fase 3 planificada)

---

## 1. Resumen Ejecutivo & Propósito del Documento

Este documento consolida la definición integral de **GoalRecall**: su razón de existir, los perfiles profesionales a los que sirve, su arquitectura conceptual como **Única Fuente de Verdad Profesional (Single Source of Truth - SSOT)** y el mapa completo de capacidades implementadas hasta la versión `0.9.0`.

GoalRecall no es un simple editor de currículums ni una libreta de notas: es el **Sistema Operativo de Trayectoria Profesional** que desacopla la captura diaria del logro real de su explotación en múltiples destinos (análisis honesto de vacantes, CVs enfocados en PDF/DOCX/MD, banco reutilizable de respuestas de postulación, evaluaciones de desempeño y vitrinas públicas selectivas).

---

## 2. Por Qué Existe GoalRecall (El Problema Raíz)

### 2.1. El Síndrome de la "Amnesia de Logros" (Career Amnesia)
En el día a día laboral, los profesionales de ingeniería, consultoría, producto y liderazgo técnico resuelven problemas de alta complejidad: reducen latencias p99, rescatan migraciones críticas, rediseñan pipelines de datos y optimizan costos cloud.

Sin embargo, cuando llega el momento de:
1. Una **evaluación anual de desempeño (Performance Review)**,
2. Una **negociación salarial o ascenso**, o
3. Una **postulación a un nuevo rol**,

el profesional se enfrenta a la "página en blanco". Los detalles finos de métricas, decisiones arquitectónicas, porcentajes de impacto y contexto técnico de hace 8 meses se han diluido.

### 2.2. La Trampa del Mantenimiento Manual y los "15 Words Desincronizados"
El enfoque tradicional consiste en mantener decenas de archivos (`CV_Backend_2025.docx`, `CV_TechLead_Final.pdf`, `CV_Data_AWS_v2.pdf`), además de respuestas sueltas para formularios de postulación en Google Docs o Notion.
* **Resultado:** Desincronización crónica. Actualizar un logro implica editar varios documentos a mano y reescribir las mismas respuestas de salario, disponibilidad o experiencia una y otra vez.

### 2.3. Entornos Corporativos Restringidos y Confidencialidad
Muchos consultores e ingenieros trabajan en equipos corporativos con políticas estrictas de seguridad o con información sensible del cliente que jamás debe mezclarse con un perfil público.
* **Consecuencia:** Se necesita una bóveda privada donde cada registro sea **privado por defecto** y el usuario controle de forma granular qué entra en su CV y qué se expone en su vitrina pública (`/u/usuario`).

---

## 3. Quiénes lo Necesitan (User Personas & Target Audience)

| Perfil de Usuario | Dolores Principales | Solución GoalRecall |
|---|---|---|
| **1. Consultores & Contratistas Corporativos** | Información sensible mezclada con notas personales y poca claridad para separar lo privado de lo publicable. | **Bóveda Privada por defecto** con interruptor independiente de visibilidad pública, backup JSON portátil y control estricto de datos en el cliente. |
| **2. Ingenieros de Software, DevOps & Tech Leads** | Dificultad para traducir trabajo técnico complejo en impacto cuantificable de negocio para recruiters y hiring managers. | **Asistencia Google XYZ** (`Logró [X], medido a través de [Y], mediante [Z]`) y fichas conductuales **STAR**. |
| **3. Profesionales en Búsqueda Activa & Transición** | Cada vacante pide un enfoque distinto y formularios repetitivos; adaptar el CV a mano toma horas y tienta a exagerar habilidades. | **Motor de Ofertas & Match Honesto**, exportación de **CV enfocado (PDF/DOCX/MD)** y **Banco Global Q&A** reutilizable. |
| **4. Product, Engineering Managers & Especialistas** | Llegar a evaluaciones o comités con memoria incompleta sobre proyectos, productos propios, certificaciones y metas cumplidas. | **Trayectoria trazable** por empresa/experiencia, productos propios, certificaciones, plan de carrera con checklist e historial de revisiones. |

---

## 4. La Visión de Producto: El SSOT de la Carrera Profesional

### 4.1. Principio Fundamental: "Capture Once, Replicate Everywhere — Never Fabricate"

```
                          ┌───────────────────────────┐
                          │       ENTRADA RÁPIDA      │
                          │ • Atajo ⌘K / 40 seg       │
                          │ • Ingesta CV PDF/DOCX/TXT │
                          │ • Certificaciones y Metas │
                          └─────────────┬─────────────┘
                                        │
                                        ▼
             ┌─────────────────────────────────────────────────────┐
             │           GOALRECALL CORE VAULT (SSOT)              │
             │   Empresa / Experiencia ➔ Logro ➔ Métricas & Stack │
             │   • Historial de revisiones con diff visual         │
             │   • Papelera recuperable                            │
             │   • Banco Global Q&A permanente (/qa-bank)          │
             └──────┬─────────────┬─────────────┬─────────────┬────┘
                    │             │             │             │
                    ▼             ▼             ▼             ▼
             ┌────────────┐┌────────────┐┌────────────┐┌────────────┐
             │OFERTAS &   ││CV ENFOCADO ││ENTREVISTAS ││  VITRINA   │
             │MATCH       ││ATS / EXEC  ││& FORMULARS ││  PUBLICA   │
             │En historial││PDF Vector  ││STAR & Q&A  ││ /u/usuario │
             │Cercano/Falt││DOCX y MD   ││Reutilizable││+ First Mate│
             └────────────┘└────────────┘└────────────┘└────────────┘
```

### 4.2. Regla Inquebrantable de Honestidad
1. **Evidencia real primero:** Ningún análisis de oferta, viñeta XYZ o exportación de CV inventa habilidades, cargos ni números que no existan en el historial del usuario.
2. **Separación explícita de brechas:** Lo clasificado bajo *Te falta* permanece visible como brecha de aprendizaje o preparación, jamás se inyecta automáticamente en el currículum exportado.
3. **Banco Q&A determinista:** El empate de preguntas en español e inglés normaliza texto, tildes y puntuación sin alucinaciones ni reescrituras automáticas no autorizadas.

---

## 5. Capacidades Implementadas (v0.9.0)

### 5.1. Captura, Bóveda y Trazabilidad (`/quarters`)
* **Captura en 40 segundos (`⌘K` / `Ctrl+K`):** Título e impacto obligatorios; tres acordeones opcionales (`+`) para contexto, relevancia y solución técnica.
* **Jerarquía Empresa / Experiencia ➔ Logros:** Agrupación bajo experiencias reales o *Proyectos Personales*, con ordenamiento manual y doble control por registro: *Incluir en CV* y *Público / Privado*.
* **Importador de CV (PDF, DOCX y texto):** Extrae empresas, fechas, cargo, stack y viñetas; identifica campos pendientes de confirmación y permite convertir viñetas en logros XYZ con vínculo al texto original.
* **Certificaciones, Productos Propios y Plan de Carrera:** Módulos integrados en la bitácora. Las metas cumplidas del plan de carrera se convierten en logros o certificaciones en 1 clic.
* **Historial de Revisiones, Diff Visual y Papelera:** Versionado automático en ediciones relevantes con comparador visual palabra/línea y papelera con recuperación o borrado definitivo.

### 5.2. Asistencia IA Controlada (Google XYZ & STAR)
* **Constructor Google XYZ:** Traduce notas informales en viñetas medibles (`Logró [X], medido a través de [Y], mediante [Z]`) respetando la cuota mensual visible del plan Free.
* **Fichas STAR:** Organiza Situación, Tarea, Acción y Resultado con métricas guardadas para entrevistas conductuales.

### 5.3. Motor de Ofertas, Match Honesto y Exportación de CV (`/offers`)
* **Ingesta tolerante:** Permite crear vacantes desde descripción completa o incluso únicamente con URL/título básico cuando falta el texto completo.
* **Matriz de Match Honesto:** Separa cada requisito detectado en **En tu historial**, **Experiencia cercana** y **Te falta**.
* **Pipeline de 6 estados:** `Guardada`, `Enviada`, `En entrevistas`, `Avanzada`, `Rechazada` y `Archivada`.
* **Exportador de CV Enfocado:** Plantillas **ATS** y **Executive** con selección granular de experiencias, logros y habilidades (libre o prellenado desde una oferta) descargable en **PDF vectorial seleccionable**, **Word (.docx)** y **Markdown**. Omite automáticamente elementos borrados o privados no seleccionados.
* **Límites claros Free vs Pro y Graceful Downgrade:** El plan Free habilita hasta **3 curadurías activas**. Si un usuario excede ese límite tras un cambio de plan, conserva intactas todas sus curadurías previas y todas sus brechas visibles; basta con archivar alguna o actualizar a Pro para crear nuevas versiones enfocadas sin perder datos.

### 5.4. Banco Global de Preguntas y Respuestas (`/qa-bank`)
* **Persistencia independiente:** Colección permanente en Firestore (`/qa-bank` y cuarta pestaña *Preguntas* dentro de cada oferta).
* **Búsqueda determinista ES/EN:** Normalización sin distinción de tildes ni signos para detectar preguntas exactas o cercanas mientras escribes.
* **Control de variantes:** Si una pregunta ya existe con coincidencia exacta y cambias la respuesta, puedes elegir entre **actualizar la respuesta global** o **guardar otra variante**. Incluye copia en 1 clic y contador de uso.

### 5.5. Vitrina Pública, Inbox, Portabilidad y Feedback
* **Vitrina Pública (`/u/handle`) + First Mate:** Muestra únicamente logros, productos y certificaciones marcadas como públicas. First Mate responde a reclutadores exclusivamente sobre evidencia pública.
* **Inbox Privado:** Permite recibir mensajes desde la vitrina sin exponer el correo personal del usuario.
* **Backup JSON Abierto (Cero Lock-In):** Exportación e importación completa de bóveda, experiencias, ofertas, metas y Banco Q&A en formato JSON estándar.
* **Multilenguaje completo (6 idiomas):** Interfaz, `/docs` y `/features` disponibles en **ES, EN, PT, FR, DE y JA**.
* **Widget de Feedback Myfeedin:** Integración desacoplada y no bloqueante activada por `VITE_MYFEEDIN_PROJECT_ID`, aislada en Shadow DOM y con privacidad estricta (sin acceso a bóveda, logros ni ofertas).

---

## 6. Arquitectura de Fases & Roadmap Estratégico

### Fase 1: Core Técnico & Bóveda de Trayectoria (`COMPLETADA`)
* ✅ Bóveda jerárquica: Empresa / Experiencia ➔ Logros.
* ✅ Captura rápida con modales desacoplados y atajo `⌘K` / `Ctrl+K`.
* ✅ Ingesta y parseo de CVs en PDF / DOCX / Texto.
* ✅ Síntesis con IA: Google XYZ e Historias STAR.
* ✅ Certificaciones, Productos Propios, Plan de Carrera, Historial de Revisiones (Diff) y Papelera.
* ✅ Avatar Engine con compresión en Canvas.
* ✅ Vitrina Pública (`/u/:username`), First Mate e Inbox privado.
* ✅ Respaldo JSON completo y Cloud Sync continuo.

### Fase 2: Motor de Ofertas, CV Enfocado y Banco Q&A (`COMPLETADA en v0.9.0`)
* ✅ Ficha de Oferta Laboral con ingesta tolerante (texto o URL) y análisis honesto en 3 bloques (*En tu historial*, *Experiencia cercana*, *Te falta*).
* ✅ Pipeline visual de 6 estados (`Guardada` a `Archivada`).
* ✅ Exportador de CV Enfocado con plantillas **ATS** y **Executive** en **PDF vectorial**, **Word (.docx)** y **Markdown**.
* ✅ Banco Global de Preguntas y Respuestas (`/qa-bank` + pestaña *Preguntas* en cada oferta) con coincidencia determinista ES/EN y control de variantes.
* ✅ Planes Free/Pro con graceful downgrade (conserva curadurías previas y brechas visibles al superar el límite activo de 3).
* ✅ Guía in-app `/docs` (9 capítulos con buscador) y catálogo `/features` (con 5 simuladores) en 6 idiomas, más widget no bloqueante Myfeedin.

### Fase 3: Automatización en Portales ATS (`FUTURO`)
* ⏳ Extensión de navegador para apoyar el llenado de formularios en Greenhouse, Lever, Workday y LinkedIn leyendo únicamente respuestas aprobadas de tu Banco Q&A y el CV curado seleccionado.

---

## 7. Criterios de Calidad, Privacidad & No Negociables Técnicos

1. **Privacidad por defecto:** Todo registro nace privado en la bóveda y nunca entra a la vitrina ni a widgets externos sin acción explícita del usuario.
2. **Aislamiento público/privado:** La Vitrina Pública y First Mate consultan únicamente la proyección pública autorizada.
3. **Cero invención:** Las brechas de oferta y las métricas no comprobadas jamás se maquilan como habilidades verificadas.
4. **Respaldo abierto:** Exportación e importación íntegra en JSON estándar en cualquier momento.
