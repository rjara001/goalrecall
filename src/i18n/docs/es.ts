import { DocsViewLocale } from "./types";

export const DOCS_ES: DocsViewLocale = {
  badge: "Documentación y Guía",
  heroGuideDirect: "Guía completa GoalRecall · Acceso directo: /docs",
  heroTitlePrefix: "Domina ",
  heroTitleHighlight: "GoalRecall",
  heroTitleSuffix: " de principio a fin.",
  heroDescription:
    "Aprende paso a paso cómo capturar tus logros en 40 segundos, analizar ofertas sin inventar habilidades, reutilizar tus respuestas de entrevista en el Banco Q&A y exportar CVs enfocados.",
  navTitle: "Capítulos por flujo",
  searchPlaceholder: "Buscar módulo, duda o palabra clave (ej: PDF, Free, Q&A, brecha)...",
  searchEmptyTitle: "Sin coincidencias en la guía",
  searchEmptyDesc: "Prueba con otro término como logros, ofertas, CV, papelera, respaldo o privacidad.",
  clearSearchBtn: "Limpiar búsqueda",
  searchResultsLabel: (count: number) => `${count} resultado${count === 1 ? "" : "s"} encontrados`,
  searchChapterTag: "Capítulo",
  searchFaqTag: "FAQ",
  demoDeckBtn: "Ver Vitrina Pública",
  shortcutBtn: "Registrar Logro (⌘K)",
  accessAccount: "Iniciar Sesión",
  signInForToolLabel: "Inicia sesión para abrir este módulo",
  download: {
    buttonLabel: "Descargar guía",
    menuHeading: "Exportación automática desde la guía actual",
    markdownLabel: "Markdown (.md)",
    markdownDesc: "Texto estructurado con todos los capítulos y FAQ",
    pdfLabel: "PDF (.pdf)",
    pdfDesc: "Documento maquetado listo para leer o imprimir",
    downloadedNotice: (format) => `Guía completa descargada en ${format}.`,
    tocHeading: "Índice por flujo de trabajo",
    generatedLabel: "Generado automáticamente desde /docs",
  },
  stageLabels: {
    start: "1. Comenzar",
    grow: "2. Crecer y Evidenciar",
    apply: "3. Postular y Entrevistar",
    share: "4. Compartir y Control",
  },
  chapters: [
    {
      id: "overview",
      stage: "start",
      number: "01",
      title: "Visión General y Mapa Rápido",
      subtitle: "Tu trayectoria profesional en un solo lugar, sin hojas sueltas.",
      summary:
        "GoalRecall funciona como una única fuente de verdad para tu carrera: registras empresas, proyectos, certificaciones y logros una sola vez, y los reutilizas en evaluaciones de desempeño, vitrina pública y postulaciones.",
      whatItSolvesTitle: "Qué problema resuelve",
      whatItSolves:
        "Evita olvidar métricas meses después de terminar un proyecto y elimina los 10 archivos de Word desactualizados. Lo confidencial vive en tu Bóveda Privada; solo lo que apruebas pasa a tu Vitrina Pública.",
      howToTitle: "Flujo completo en 4 pasos",
      steps: [
        {
          title: "1. Crea tu base",
          desc: "Importa tu CV actual (PDF, Word o texto) o crea tus empresas y proyectos manualmente.",
        },
        {
          title: "2. Captura logros en caliente",
          desc: "Usa el botón Nuevo Logro o el atajo Ctrl+K / ⌘K para guardar impacto y métricas en menos de un minuto.",
        },
        {
          title: "3. Postula con honestidad",
          desc: "Analiza ofertas laborales en Ofertas & Match, exporta un CV enfocado en PDF/Word y guarda tus respuestas en el Banco Q&A.",
        },
        {
          title: "4. Comparte y respalda",
          desc: "Publica solo tus logros no confidenciales en tu enlace /u/usuario y descarga respaldos JSON cuando quieras.",
        },
      ],
      keyRulesTitle: "Principios clave de GoalRecall",
      keyRules: [
        "Todo registro nuevo es privado por defecto; nada sale a tu vitrina sin tu clic explícito.",
        "Nunca inventamos habilidades ni métricas en tu CV ni en tus respuestas de entrevista.",
        "Puedes exportar todo tu historial en JSON abierto en cualquier momento.",
      ],
      keywords: ["inicio", "resumen", "boveda", "ssot", "que es", "mapa", "flujo"],
      ctaLabel: "Ir a Mi Bitácora",
      ctaAction: "timeline",
    },
    {
      id: "base-profile",
      stage: "start",
      number: "02",
      title: "CV Base, Experiencias y Logros",
      subtitle: "Importa tu historial y registra logros reales en 40 segundos.",
      summary:
        "Tu bitácora organiza los logros debajo de cada empresa o proyecto personal. Puedes empezar subiendo un currículum existente o registrando logros uno por uno.",
      whatItSolvesTitle: "Cómo se conectan empresas, viñetas y logros",
      whatItSolves:
        "Cada experiencia agrupa cargo, fechas, stack y viñetas originales. Cuando conviertes una viñeta o creas un logro con la opción Incluir en CV activa, su resumen se proyecta automáticamente al exportar tu currículum.",
      howToTitle: "Dos caminos para construir tu base",
      steps: [
        {
          title: "Importar CV (PDF, DOCX o texto)",
          desc: "Sube tu currículum actual para detectar empresas, fechas, stack y viñetas; revisa los campos pendientes antes de guardar.",
        },
        {
          title: "Registrar logro en 40 segundos (⌘K / Ctrl+K)",
          desc: "Solo el título del logro y el impacto son obligatorios. Abre los tres acordeones (+) solo si deseas añadir contexto, importancia o detalle técnico.",
        },
        {
          title: "Pegar viñetas en lote o extraer desde experiencia",
          desc: "Si ya tienes una lista escrita, pégala en bloque o convierte viñetas sueltas de una empresa en logros estructurados con un clic.",
        },
        {
          title: "Ordenar y filtrar",
          desc: "Reordena logros dentro de cada experiencia y filtra tu bitácora por empresa, categoría, etiquetas o rango de fechas.",
        },
      ],
      keyRulesTitle: "Buenas prácticas",
      keyRules: [
        "Activa 'Incluir en CV' en logros concretos y desactívalo en notas internas de seguimiento.",
        "Usa la experiencia especial de Proyectos Personales para iniciativas fuera de un empleo formal.",
        "Cada logro puede quedar como privado en Bóveda o marcado como público para tu Vitrina.",
      ],
      keywords: ["importar cv", "pdf", "docx", "experiencia", "logro", "40 segundos", "acordeon", "viñetas", "ctrl+k"],
      ctaLabel: "Importar CV ahora",
      ctaAction: "cv_upload",
    },
    {
      id: "ai-assistant",
      stage: "grow",
      number: "03",
      title: "Asistente IA: Google XYZ y STAR",
      subtitle: "Convierte notas técnicas en impacto medible y respuestas conductuales.",
      summary:
        "A partir de lo que ya registraste, el asistente te ayuda a estructurar tus logros con el estándar de Google XYZ para CV y en formato STAR para entrevistas.",
      whatItSolvesTitle: "Para qué sirve cada formato",
      whatItSolves:
        "Muchos perfiles describen tareas ('hice una API') en lugar de resultados ('reduje latencia 40%'). XYZ destaca métricas en el currículum; STAR ordena la historia completa para responder preguntas de comité técnico.",
      howToTitle: "Cómo usarlo sin perder veracidad",
      steps: [
        {
          title: "Escribe tus hechos reales",
          desc: "Anota qué cambió, qué mediste (tiempo, dinero, errores, usuarios) y qué herramienta o arquitectura aplicaste.",
        },
        {
          title: "Estructura en Google XYZ",
          desc: "Combina Qué lograste [X], Cómo se midió [Y] y Qué hiciste exactamente [Z] en una viñeta directa.",
        },
        {
          title: "Desglosa en STAR para entrevistas",
          desc: "Revisa Situación, Tarea, Acción y Resultado antes de entrar a una entrevista de liderazgo o diseño.",
        },
      ],
      keyRulesTitle: "Límites de veracidad",
      keyRules: [
        "Si falta una métrica, añade un rango real o déjalo cualitativo; nunca inventes porcentajes.",
        "El uso de funciones de IA respeta la cuota mensual configurada para cuentas gratuitas.",
      ],
      keywords: ["ia", "google xyz", "star", "entrevista", "metricas", "redaccion", "cuota"],
      ctaLabel: "Registrar un logro",
      ctaAction: "quick_log",
    },
    {
      id: "career-portfolio",
      stage: "grow",
      number: "04",
      title: "Certificaciones, Productos y Plan de Carrera",
      subtitle: "Centraliza credenciales, proyectos propios y metas con checklist.",
      summary:
        "Dentro de Mi Bitácora cuentas con pestañas dedicadas para registrar productos/proyectos propios, certificaciones técnicas y objetivos de carrera con lista de acciones.",
      whatItSolvesTitle: "Más allá del empleo tradicional",
      whatItSolves:
        "Permite dar visibilidad a software propio, certificaciones cloud o cursos en progreso, y conectar tus metas cumplidas directamente con tu historial real.",
      howToTitle: "Qué puedes hacer en cada pestaña",
      steps: [
        {
          title: "Productos y Proyectos",
          desc: "Documenta título, tagline, enlace en vivo, repositorio y stack tecnológico, vinculándolo a logros específicos.",
        },
        {
          title: "Certificaciones Técnicas",
          desc: "Guarda emisor, fecha de emisión, expiración, ID/URL de credencial y habilidades validadas.",
        },
        {
          title: "Plan de Carrera",
          desc: "Define metas (en progreso o logradas), fecha objetivo y checklist accionable; al cumplir una meta, conviértela en certificación o logro en 1 clic.",
        },
      ],
      keyRulesTitle: "Control de visibilidad",
      keyRules: [
        "Tanto Productos como Certificaciones tienen interruptor público/privado independiente para tu Vitrina.",
        "Las metas del Plan de Carrera permanecen privadas en tu espacio personal.",
      ],
      keywords: ["certificaciones", "productos", "portafolio", "plan de carrera", "metas", "checklist"],
      ctaLabel: "Abrir Mi Bitácora",
      ctaAction: "timeline",
    },
    {
      id: "revisions-trash",
      stage: "grow",
      number: "05",
      title: "Historial de Revisiones, Diff y Papelera",
      subtitle: "Versionado automático, comparación visual y recuperación segura.",
      summary:
        "Cada edición significativa en un logro o experiencia guarda una versión histórica. Si borras algo por error, pasa primero a la Papelera antes de eliminarse definitivamente.",
      whatItSolvesTitle: "Cero miedo a editar o perder texto",
      whatItSolves:
        "Cuando adaptas un logro para distintos contextos o limpias tu bitácora, puedes comparar palabra por palabra qué cambió entre dos versiones y restaurar cualquier punto anterior.",
      howToTitle: "Cómo revisar o recuperar cambios",
      steps: [
        {
          title: "Abre el botón Historial en un logro o experiencia",
          desc: "Consulta la línea temporal de ediciones con el resumen automático de campos modificados.",
        },
        {
          title: "Compara dos versiones (Diff Visual)",
          desc: "Visualiza adiciones y eliminaciones por campo antes de decidir si restauras una versión anterior.",
        },
        {
          title: "Recupera desde Papelera",
          desc: "En la pestaña de Papelera dentro de la Bitácora, restaura logros o experiencias eliminadas o bórralas de forma permanente.",
        },
      ],
      keyRulesTitle: "Detalles del versionado",
      keyRules: [
        "Los cambios invisibles de espacios o saltos de línea no generan versiones duplicadas.",
        "Restaurar una versión crea un nuevo registro trazable sin borrar el historial previo.",
      ],
      keywords: ["historial", "revisiones", "diff", "comparar", "restaurar", "papelera", "versiones"],
      ctaLabel: "Ver Bitácora e Historial",
      ctaAction: "timeline",
    },
    {
      id: "offers-match",
      stage: "apply",
      number: "06",
      title: "Ofertas, Match Honesto y Plan Free/Pro",
      subtitle: "Compara vacantes contra tu historial real y gestiona tu pipeline.",
      summary:
        "En Ofertas & Match pegas una vacante (URL, descripción completa o nota breve), analizas qué requisitos respalda tu historial, seleccionas qué incluir en tu CV y sigues el avance de cada postulación.",
      whatItSolvesTitle: "Regla de honestidad y claridad sin jerga",
      whatItSolves:
        "En lugar de inflar porcentajes o agregar palabras clave falsas al CV, GoalRecall separa claramente lo que ya probaste, lo que es experiencia cercana y lo que te falta.",
      howToTitle: "Flujo de trabajo en Ofertas & Match",
      steps: [
        {
          title: "1. Guarda la oferta (aunque solo tengas el enlace)",
          desc: "La ingesta tolerante acepta solo una URL o una nota rápida, y se crea inicialmente en estado Guardada.",
        },
        {
          title: "2. Revisa Análisis de requisitos",
          desc: "Observa el resumen dinámico ('X de Y requisitos detectados están respaldados por tu historial') y edita requisitos manualmente si hace falta.",
        },
        {
          title: "3. Elige tu Selección de CV",
          desc: "Marca qué experiencias, logros y habilidades reales quieres incluir para esa vacante. Lo que figura en 'Te falta' jamás se añade automáticamente.",
        },
        {
          title: "4. Actualiza el estado del proceso",
          desc: "Mueve cada oferta entre Guardada, Enviada, En entrevistas, Avanzada, Rechazada o Archivada.",
        },
      ],
      keyRulesTitle: "Cómo funciona el límite Free (Graceful Downgrade)",
      keyRules: [
        "En el plan Free puedes tener hasta 3 ofertas activas (no archivadas) con selección personalizada de CV.",
        "Si tuviste más de 3 curadurías previas (por ejemplo, 5), conservas todas intactas y sigues viendo todas tus brechas sin perder datos.",
        "Para habilitar nuevas versiones enfocadas en Free, cambia a estado Archivada las ofertas antiguas con curaduría o actualiza a Pro.",
      ],
      keywords: ["ofertas", "match", "requisitos", "brecha", "te falta", "en tu historial", "free", "pro", "archivar", "estados", "guardada", "enviada"],
      ctaLabel: "Abrir Ofertas & Match",
      ctaAction: "offers",
    },
    {
      id: "cv-export",
      stage: "apply",
      number: "07",
      title: "Exportación de CV Enfocado (PDF y Word)",
      subtitle: "Genera CVs limpios en PDF vectorial, DOCX o Markdown en segundos.",
      summary:
        "Exporta tu currículum base desde la barra superior o lanza una versión enfocada directamente desde cualquier oferta en Ofertas & Match.",
      whatItSolvesTitle: "De una única base a múltiples formatos profesionales",
      whatItSolves:
        "Evita problemas de formato al copiar y pegar en editores externos y asegura que las versiones adaptadas a vacantes mantengan coherencia con tu historial.",
      howToTitle: "Pasos para exportar tu CV",
      steps: [
        {
          title: "Elige origen (CV Base u Oferta específica)",
          desc: "Si exportas desde una oferta, el borrador ya viene pre-filtrado con las experiencias y logros seleccionados en esa ficha.",
        },
        {
          title: "Ajusta resumen, titular y orden",
          desc: "Revisa contacto, titular del rol, experiencias visibles y habilidades destacadas reales.",
        },
        {
          title: "Selecciona plantilla y formato",
          desc: "Alterna entre diseño ATS (lectura automática limpia) o Executive, y descarga en PDF vectorial, Word (.docx) o Markdown.",
        },
      ],
      keyRulesTitle: "Reglas de seguridad al exportar",
      keyRules: [
        "Los logros eliminados o marcados con 'Incluir en CV' desactivado se omiten automáticamente.",
        "El PDF generado es texto vectorial seleccionable y compatible con lectores ATS, no una imagen plana.",
      ],
      keywords: ["exportar", "cv", "pdf", "docx", "word", "markdown", "ats", "executive", "plantilla"],
      ctaLabel: "Exportar CV",
      ctaAction: "cv_export",
    },
    {
      id: "qa-bank",
      stage: "apply",
      number: "08",
      title: "Banco Global de Preguntas y Respuestas (Q&A)",
      subtitle: "Responde una vez y reutiliza tus respuestas reales en cualquier proceso.",
      summary:
        "El Banco Q&A guarda de forma permanente las preguntas que te hacen en postulaciones y entrevistas junto con tus respuestas reales. Vive independiente de las ofertas, aunque puede registrar la vacante de origen.",
      whatItSolvesTitle: "Nunca repitas la misma respuesta desde cero",
      whatItSolves:
        "Las empresas repiten preguntas sobre disponibilidad, tarifa, arquitectura, idiomas o experiencia previa. Aquí las buscas en segundos con coincidencia determinista en español e inglés, sin respuestas inventadas por IA.",
      howToTitle: "Cómo usarlo desde /qa-bank o desde cada oferta",
      steps: [
        {
          title: "Consulta desde la oferta o la vista global",
          desc: "Abre la pestaña Preguntas (Q&A) dentro de cualquier oferta, o entra a la sub-vista Banco Q&A (ruta directa /qa-bank).",
        },
        {
          title: "Pega o escribe la pregunta recibida",
          desc: "El buscador normaliza mayúsculas, tildes y signos ('¿Cuál es tu disponibilidad?' coincide al instante con 'cual es tu disponibilidad').",
        },
        {
          title: "Copia o ajusta sin duplicados accidentales",
          desc: "Copia la respuesta con 1 clic (incrementando su contador de uso). Si ya existe una coincidencia exacta y la editas, elige entre actualizar la respuesta global o guardar una nueva variante.",
        },
      ],
      keyRulesTitle: "Garantías del Banco Q&A",
      keyRules: [
        "Es 100% permanente (graceful downgrade): tus preguntas y respuestas nunca se borran aunque cambie tu plan.",
        "Solo la pregunta y la respuesta son obligatorias; etiquetas y oferta de origen son opcionales.",
        "Cero IA inventada: todas las respuestas son escritas y validadas por ti.",
      ],
      keywords: ["qa", "q&a", "banco", "preguntas", "respuestas", "entrevista", "disponibilidad", "tarifa", "duplicados", "variante"],
      ctaLabel: "Abrir Banco Q&A",
      ctaAction: "qa_bank",
    },
    {
      id: "privacy-backup-faq",
      stage: "share",
      number: "09",
      title: "Vitrina Pública, Inbox, Respaldo y FAQ",
      subtitle: "Comparte solo lo público, recibe contactos y conserva el 100% de tus datos.",
      summary:
        "Controla tu presencia pública en /u/tu-usuario, recibe mensajes de reclutadores en tu Inbox privado, descarga copias completas en JSON y envíanos sugerencias desde el widget de feedback.",
      whatItSolvesTitle: "Visibilidad profesional sin exponer información bajo NDA",
      whatItSolves:
        "Tu Bóveda Privada permanece aislada. Solo los logros, productos y certificaciones que marcas como públicos se replican en tu Vitrina Pública y en las respuestas del asistente First Mate.",
      howToTitle: "Cómo controlar tu vitrina y tus respaldos",
      steps: [
        {
          title: "Configura tu enlace público (/u/handle)",
          desc: "Define tu usuario público en Configuración/Compartir y marca como públicos únicamente los logros que deseas mostrar.",
        },
        {
          title: "Recibe notas en tu Bandeja de Entrada (Inbox)",
          desc: "Los visitantes de tu vitrina pueden enviarte propuestas directas sin exponer tu correo personal hasta que tú respondas.",
        },
        {
          title: "Descarga o restaura tu respaldo JSON",
          desc: "Desde Configuración exporta un archivo JSON completo con todo tu historial, experiencias, certificaciones, metas y Q&A, o restáuralo cuando quieras.",
        },
        {
          title: "Envía feedback rápido (Widget Myfeedin)",
          desc: "Usa el botón flotante en la esquina inferior derecha para reportar errores o sugerir mejoras, tanto con sesión iniciada como visitante.",
        },
      ],
      keyRulesTitle: "Compromisos de privacidad",
      keyRules: [
        "Zero Lock-In: tus datos son exportables en formato abierto en todo momento.",
        "El widget de feedback nunca lee logros, ofertas ni datos privados de tu bóveda.",
      ],
      keywords: ["vitrina", "publica", "privacidad", "boveda", "inbox", "json", "respaldo", "backup", "myfeedin", "feedback", "faq"],
      ctaLabel: "Ver Vitrina Pública",
      ctaAction: "public_deck",
    },
  ],
  overviewMap: {
    title: "Tres pilares de GoalRecall",
    pillars: [
      {
        title: "Bóveda Privada (SSOT)",
        desc: "Empresas, logros con métricas, certificaciones, metas y Banco Q&A bajo tu cuenta.",
      },
      {
        title: "Empleabilidad Honesta",
        desc: "Análisis real de requisitos por oferta y exportación ATS en PDF/Word sin inventar datos.",
      },
      {
        title: "Vitrina y Soberanía",
        desc: "Enlace público selectivo /u/usuario, bandeja de contacto y respaldo JSON completo.",
      },
    ],
  },
  aiExample: {
    title: "Ejemplo real: de nota rápida a Google XYZ y STAR",
    copyBtn: "Copiar resultado XYZ",
    copiedBtn: "Copiado",
    beforeLabel: "Nota cruda en caliente",
    beforeText: "Arreglé el caché de Redis en pagos porque en horas pico se ponía muy lento.",
    afterLabel: "Redacción Google XYZ",
    afterText:
      "Redujo en 34% la latencia p99 de la pasarela de pagos durante picos de tráfico, medido en Datadog y Prometheus, al rediseñar la capa de caché distribuida con Redis Cluster.",
    xyzTitle: "Estructura Google XYZ",
    xyzFormula: "Logró [X: impacto], medido por [Y: métrica real], haciendo [Z: acción técnica]",
    starTitle: "Desglose STAR para entrevista",
    starItems: [
      { letter: "S", label: "Situación", desc: "Contexto y problema de negocio o técnico." },
      { letter: "T", label: "Tarea", desc: "Objetivo concreto y restricciones del equipo." },
      { letter: "A", label: "Acción", desc: "Decisiones, arquitectura y ejecución que lideraste." },
      { letter: "R", label: "Resultado", desc: "Impacto medible comprobable en métricas reales." },
    ],
  },
  offersMatrix: {
    title: "Qué significa cada etiqueta y estado en Ofertas & Match",
    subtitle: "Lenguaje directo para saber exactamente qué tienes respaldado y en qué punto va cada postulación.",
    metrics: [
      {
        label: "En tu historial",
        meaning: "Requisitos con evidencia real en tu bitácora listos para incluir en el CV.",
      },
      {
        label: "Experiencia cercana",
        meaning: "Stack, dominio o rol equivalente que puedes defender, aunque no sea idéntico.",
      },
      {
        label: "Te falta",
        meaning: "No aparece en tu historial y nunca se inventará ni se agregará al CV automáticamente.",
      },
    ],
    statusesTitle: "Los 6 estados del pipeline",
    statuses: [
      { name: "Guardada", desc: "Vacante recién capturada para analizar requisitos." },
      { name: "Enviada", desc: "Postulación ya enviada con tu CV." },
      { name: "En entrevistas", desc: "Proceso activo con entrevistas en curso." },
      { name: "Avanzada", desc: "Etapas finales, oferta o acuerdo en revisión." },
      { name: "Rechazada", desc: "La empresa cerró o descartó la candidatura." },
      { name: "Archivada", desc: "Pausada o cerrada por ti; libera cupo de curaduría en Free sin borrar datos." },
    ],
    freePlanNote:
      "Límite activo Free: hasta 3 ofertas no archivadas con selección personalizada de CV. Si tienes más previas, todas permanecen intactas y visibles (graceful downgrade); archiva las antiguas o pasa a Pro para crear nuevas versiones enfocadas.",
  },
  faq: {
    title: "Preguntas Frecuentes (FAQ)",
    subtitle: "Respuestas claras sobre privacidad, límites del plan, ofertas y datos.",
    items: [
      {
        q: "¿Qué significa 'Conservas X curadurías previas intactas (límite activo Free: 3)'?",
        a: "Significa que tu cuenta está en plan Free (que permite hasta 3 ofertas activas con selección personalizada de CV) y ya tenías más de 3 guardadas. No pierdes ningún dato ni análisis de brechas; simplemente cambia a estado 'Archivada' algunas ofertas pasadas para liberar cupo o actualiza a Pro.",
      },
      {
        q: "¿GoalRecall inventa habilidades faltantes en el CV si una oferta las pide?",
        a: "No. Lo que aparece en 'Te falta' sirve exclusivamente para que detectes brechas reales y decidas si prepararlo antes de postular. Nunca se inyecta automáticamente en tu CV exportado.",
      },
      {
        q: "¿Las preguntas del Banco Q&A se borran si archivo o elimino una oferta?",
        a: "No. El Banco Q&A vive en una colección global independiente de las ofertas. Aunque borres o archives la vacante original, tus preguntas y respuestas permanecen para siempre.",
      },
      {
        q: "¿El Banco Q&A usa IA para responder por mí?",
        a: "No. Todas las respuestas son tuyas. La detección de preguntas repetidas o similares funciona de forma determinista y local comparando texto normalizado y palabras clave en español e inglés.",
      },
      {
        q: "¿Mis logros privados pueden aparecer por accidente en la Vitrina Pública?",
        a: "No. Solo los elementos con visibilidad pública activada explícitamente se proyectan en tu enlace /u/handle.",
      },
      {
        q: "¿Cómo respaldo toda mi información fuera de la plataforma?",
        a: "Abre Configuración y haz clic en Exportar JSON para descargar tu historial completo (empresas, logros, certificaciones, metas, ofertas y Banco Q&A) en un archivo estándar.",
      },
    ],
  },
  footerReady: {
    title: "¿Listo para documentar tu próximo logro?",
    subtitle: "Guarda tu impacto en 40 segundos y úsalo luego en CVs, ofertas y entrevistas.",
    btn: "Nuevo Logro (⌘K)",
  },
};
