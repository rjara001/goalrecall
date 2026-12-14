# Plan P1: Corrección de 3 bugs de renderizado en exportación PDF del CV

## Contexto y Objetivo
Al exportar el CV a PDF desde `src/features/cv-export/services/cvPdfExporter.ts` (basado en `jsPDF` con fuentes estándar WinAnsi `Helvetica`), se presentan tres defectos visuales:
1. **Caracteres corruptos (`%Ï`) y espaciado roto (`T y p e S c r i p t`):** cuando cualquier texto contiene caracteres fuera del rango WinAnsi/Windows-1252 (por ejemplo `●` `\u25CF`, variation selectors `\uFE0F` residuales de emojis como `🛠️`, ZWJ `\u200D`, ZWSP `\u200B`, flechas o pictogramas), `jsPDF` cambia toda la línea a codificación de 2 bytes UTF-16BE, generando artefactos como `%Ï` (`0x25 0xCF` para `\u25CF`) e insertando bytes nulos entre letras (`T y p e S c r i p t`).
2. **Desbordamiento horizontal sin wrap efectivo:** al corromperse el encoding a 2 bytes por carácter, las líneas de `TECHNICAL SKILLS`, `EDUCATION` y `LANGUAGES` se renderizan al doble de ancho respecto al cálculo de `splitTextToSize`, recortándose fuera del margen derecho. Además, `sanitizePdfText(`${group.category}: `)` elimina el espacio tras `:` por el `.trim()`.
3. **Encabezado huérfano (`LANGUAGES`) al final de página:** `drawSectionHeader` reserva solo `34pt` (`ensureSpace(34)`), cuando el propio encabezado ocupa `28pt` (`10 + 5 + 13`), dejando apenas `6pt` para la primera línea de contenido y provocando que el contenido salte a la página siguiente.

## Impacto Técnico
- **Frontend (sin cambios en Firestore ni Cloud Functions):**
  - `src/features/cv-export/services/cvPdfExporter.ts`
  - `src/features/cv-export/services/cvExport.test.ts`

## Plan de Pasos Detallado
1. **Exportar y endurecer `sanitizePdfText(value: string): string` en `src/features/cv-export/services/cvPdfExporter.ts`:**
   - Normalizar comillas tipográficas (`‘’` -> `'`, `“”` -> `"`), elipsis (`…` -> `...`), espacios no separables/tipográficos (`\u00A0`, `\u2000-\u200A`, etc. -> `' '`), guiones/menos especiales (`\u2010-\u2012`, `\u2212` -> `-`), flechas (`→` -> `->`, `←` -> `<-`) y viñetas geométricas no WinAnsi (`●`, `▪`, `▸`, etc. -> `•`).
   - Eliminar variation selectors (`\uFE00-\uFE0F`), caracteres de ancho cero (`\u200B-\u200F`, `\u2060-\u206F`, `\uFEFF`), emojis, surrogate pairs, pictogramas y dingbats.
   - Aplicar una lista blanca estricta de caracteres WinAnsi soportados por `jsPDF` (ASCII imprimible, Latin-1 imprimible con tildes/ñ/·, y caracteres WinAnsi `0x80–0x9F` como `—`, `–`, `•`, `€`), garantizando que `jsPDF` nunca caiga en fallback UTF-16BE.
   - Colapsar espacios múltiples (`\s{2,}` -> `' '`) y hacer `.trim()`.
2. **Restablecer `charSpace` y garantizar sanitización/wrap universal en `buildCvPdfDocument`:**
   - Centralizar la impresión de texto con `pdf.setCharSpace(0)` antes de cada llamada a `pdf.text(...)` / `pdf.textWithLink(...)`.
   - Aplicar `sanitizePdfText` antes de todo `pdf.splitTextToSize(...)` y `pdf.text(...)`.
   - Corregir el concatenado de categoría en `TECHNICAL SKILLS` para preservar el espacio tras `:` (`${category}: ${items}`).
3. **Prevenir encabezados huérfanos en `drawSectionHeader`:**
   - Aumentar la reserva de espacio en `drawSectionHeader(title, minContentHeight = 44)` a `28 + minContentHeight` (`>= 72pt`, ~25.4 mm), de modo que todo título de sección (`TECHNICAL SKILLS`, `EDUCATION`, `LANGUAGES`, etc.) garantice espacio para al menos su primera línea de contenido antes de dibujarse; en caso contrario, inserta `pdf.addPage()` antes del título.
4. **Tests unitarios y validación:**
   - Añadir tests en `src/features/cv-export/services/cvExport.test.ts` para:
     - `sanitizePdfText`: eliminación de emojis (`🎓`, `🌐`, `🛠️`), `\uFE0F`, `\u200D`, normalización de `●` (`\u25CF`), preservación de tildes/ñ/símbolos WinAnsi (`á, é, í, ó, ú, ñ, —, ·`).
     - Verificación en el stream PDF generado de que no existen bytes nulos (`\u0000`) ni secuencias corruptas (`%Ï`) al incluir emojis o `●` en skills/education/languages.
     - Prevención de encabezado huérfano (`LANGUAGES` no queda solo al final de una página).
   - Ejecutar `npx tsc --noEmit`, tests (`npm test` / `bun test`) y `npx vite build`.
   - Mover este plan a `docs/issues/done/`.

## Criterios de Aceptación
- Ningún texto en el PDF generado produce artefactos WinAnsi (`%Ï`, `\u0000`, letras separadas) ante emojis, variation selectors o símbolos Unicode.
- Todas las líneas de `TECHNICAL SKILLS`, `EDUCATION` y `LANGUAGES` se envuelven dentro de `contentWidth` con `splitTextToSize`.
- Ningún encabezado de sección queda huérfano al final de una página.
- `npx tsc --noEmit`, los tests unitarios y `npx vite build` pasan sin errores.
