import { jsPDF } from "jspdf";
import { DocStageId, DocsViewLocale } from "../../i18n/docs/types";
import { SupportedLanguage } from "../../i18n/types";

const STAGE_ORDER: DocStageId[] = ["start", "grow", "apply", "share"];

export function buildDocsExportFilename(
  language: SupportedLanguage,
  ext: "md" | "pdf"
): string {
  return `goalrecall-docs-${language}.${ext}`;
}

/**
 * Generates complete Markdown documentation directly from the live DocsViewLocale object.
 * Any future edit to chapter copy, steps, matrices, or FAQs is reflected transitively.
 */
export function buildDocsMarkdown(
  locale: DocsViewLocale,
  language: SupportedLanguage
): string {
  const fullTitle = `${locale.heroTitlePrefix}${locale.heroTitleHighlight}${locale.heroTitleSuffix}`
    .replace(/\s+/g, " ")
    .trim();

  const lines: string[] = [];

  lines.push(`# ${fullTitle}`);
  lines.push("");
  lines.push(
    `> **GoalRecall — ${locale.badge}** · \`${language.toUpperCase()}\` · ${locale.download.generatedLabel}`
  );
  lines.push("");
  lines.push(locale.heroDescription);
  lines.push("");

  // Table of contents grouped by workflow stage
  lines.push(`## ${locale.download.tocHeading}`);
  lines.push("");
  for (const stage of STAGE_ORDER) {
    const stageChapters = locale.chapters.filter((ch) => ch.stage === stage);
    if (stageChapters.length === 0) continue;
    lines.push(`- **${locale.stageLabels[stage]}**`);
    for (const ch of stageChapters) {
      lines.push(`  - \`${ch.number}\` **${ch.title}** — ${ch.subtitle}`);
    }
  }
  lines.push("");
  lines.push("---");
  lines.push("");

  // Chapters
  for (const ch of locale.chapters) {
    lines.push(`## ${ch.number}. ${ch.title}`);
    lines.push("");
    lines.push(`*${locale.stageLabels[ch.stage]}* — **${ch.subtitle}**`);
    lines.push("");
    lines.push(ch.summary);
    lines.push("");
    lines.push(`### ${ch.whatItSolvesTitle}`);
    lines.push("");
    lines.push(`> ${ch.whatItSolves}`);
    lines.push("");
    lines.push(`### ${ch.howToTitle}`);
    lines.push("");
    for (const step of ch.steps) {
      lines.push(`- **${step.title}:** ${step.desc}`);
    }
    lines.push("");

    if (ch.id === "overview") {
      lines.push(`### ${locale.overviewMap.title}`);
      lines.push("");
      for (const pillar of locale.overviewMap.pillars) {
        lines.push(`- **${pillar.title}:** ${pillar.desc}`);
      }
      lines.push("");
    }

    if (ch.id === "ai-assistant") {
      lines.push(`### ${locale.aiExample.xyzTitle}`);
      lines.push("");
      lines.push(`\`${locale.aiExample.xyzFormula}\``);
      lines.push("");
      lines.push(`### ${locale.aiExample.starTitle}`);
      lines.push("");
      for (const item of locale.aiExample.starItems) {
        lines.push(`- **${item.letter} · ${item.label}:** ${item.desc}`);
      }
      lines.push("");
      lines.push(`#### ${locale.aiExample.title}`);
      lines.push("");
      lines.push(`- **${locale.aiExample.beforeLabel}:** ${locale.aiExample.beforeText}`);
      lines.push(`- **${locale.aiExample.afterLabel}:** ${locale.aiExample.afterText}`);
      lines.push("");
    }

    if (ch.id === "offers-match") {
      lines.push(`### ${locale.offersMatrix.title}`);
      lines.push("");
      lines.push(locale.offersMatrix.subtitle);
      lines.push("");
      for (const metric of locale.offersMatrix.metrics) {
        lines.push(`- **${metric.label}:** ${metric.meaning}`);
      }
      lines.push("");
      lines.push(`#### ${locale.offersMatrix.statusesTitle}`);
      lines.push("");
      for (const status of locale.offersMatrix.statuses) {
        lines.push(`- **${status.name}:** ${status.desc}`);
      }
      lines.push("");
      lines.push(`> ${locale.offersMatrix.freePlanNote}`);
      lines.push("");
    }

    if (ch.id === "privacy-backup-faq") {
      lines.push(`### ${locale.faq.title}`);
      lines.push("");
      lines.push(locale.faq.subtitle);
      lines.push("");
      for (const item of locale.faq.items) {
        lines.push(`#### ${item.q}`);
        lines.push("");
        lines.push(item.a);
        lines.push("");
      }
    }

    lines.push(`### ${ch.keyRulesTitle}`);
    lines.push("");
    for (const rule of ch.keyRules) {
      lines.push(`- ${rule}`);
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push(`## ${locale.footerReady.title}`);
  lines.push("");
  lines.push(locale.footerReady.subtitle);
  lines.push("");

  return lines.join("\n").trimEnd() + "\n";
}

function containsNonWinAnsi(text: string): boolean {
  // Detects CJK and other scripts outside standard WinAnsi range (after replacing ⌘)
  const normalized = text.replace(/\u2318/g, "Cmd+");
  return /[^\u0000-\u024F\u2013-\u2026\u20AC\u00A0]/.test(normalized);
}

function sanitizeWinAnsiPdfText(raw: string): string {
  return (raw || "")
    .replace(/\u2318/g, "Cmd+")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/\u00B7/g, "·")
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface RenderBlock {
  kind: "h1" | "meta" | "h2" | "h3" | "subtitle" | "body" | "callout" | "bullet";
  text: string;
  label?: string;
}

function collectOrderedBlocks(
  locale: DocsViewLocale,
  language: SupportedLanguage
): RenderBlock[] {
  const blocks: RenderBlock[] = [];
  const fullTitle = `${locale.heroTitlePrefix}${locale.heroTitleHighlight}${locale.heroTitleSuffix}`
    .replace(/\s+/g, " ")
    .trim();

  blocks.push({ kind: "h1", text: fullTitle });
  blocks.push({
    kind: "meta",
    text: `GoalRecall · ${locale.badge} · ${language.toUpperCase()} · ${locale.download.generatedLabel}`,
  });
  blocks.push({ kind: "body", text: locale.heroDescription });

  blocks.push({ kind: "h2", text: locale.download.tocHeading });
  for (const stage of STAGE_ORDER) {
    const stageChapters = locale.chapters.filter((ch) => ch.stage === stage);
    if (stageChapters.length === 0) continue;
    blocks.push({ kind: "h3", text: locale.stageLabels[stage] });
    for (const ch of stageChapters) {
      blocks.push({ kind: "bullet", label: `${ch.number} · ${ch.title}`, text: ch.subtitle });
    }
  }

  for (const ch of locale.chapters) {
    blocks.push({
      kind: "h2",
      text: `${ch.number}. ${ch.title}`,
      label: locale.stageLabels[ch.stage],
    });
    blocks.push({ kind: "subtitle", text: ch.subtitle });
    blocks.push({ kind: "body", text: ch.summary });
    blocks.push({ kind: "callout", label: ch.whatItSolvesTitle, text: ch.whatItSolves });

    blocks.push({ kind: "h3", text: ch.howToTitle });
    for (const step of ch.steps) {
      blocks.push({ kind: "bullet", label: step.title, text: step.desc });
    }

    if (ch.id === "overview") {
      blocks.push({ kind: "h3", text: locale.overviewMap.title });
      for (const pillar of locale.overviewMap.pillars) {
        blocks.push({ kind: "bullet", label: pillar.title, text: pillar.desc });
      }
    }

    if (ch.id === "ai-assistant") {
      blocks.push({ kind: "h3", text: locale.aiExample.xyzTitle });
      blocks.push({ kind: "callout", text: locale.aiExample.xyzFormula });
      blocks.push({ kind: "h3", text: locale.aiExample.starTitle });
      for (const item of locale.aiExample.starItems) {
        blocks.push({
          kind: "bullet",
          label: `${item.letter} · ${item.label}`,
          text: item.desc,
        });
      }
      blocks.push({ kind: "h3", text: locale.aiExample.title });
      blocks.push({
        kind: "bullet",
        label: locale.aiExample.beforeLabel,
        text: locale.aiExample.beforeText,
      });
      blocks.push({
        kind: "bullet",
        label: locale.aiExample.afterLabel,
        text: locale.aiExample.afterText,
      });
    }

    if (ch.id === "offers-match") {
      blocks.push({ kind: "h3", text: locale.offersMatrix.title });
      blocks.push({ kind: "body", text: locale.offersMatrix.subtitle });
      for (const metric of locale.offersMatrix.metrics) {
        blocks.push({ kind: "bullet", label: metric.label, text: metric.meaning });
      }
      blocks.push({ kind: "h3", text: locale.offersMatrix.statusesTitle });
      for (const st of locale.offersMatrix.statuses) {
        blocks.push({ kind: "bullet", label: st.name, text: st.desc });
      }
      blocks.push({ kind: "callout", text: locale.offersMatrix.freePlanNote });
    }

    if (ch.id === "privacy-backup-faq") {
      blocks.push({ kind: "h3", text: locale.faq.title });
      blocks.push({ kind: "body", text: locale.faq.subtitle });
      for (const item of locale.faq.items) {
        blocks.push({ kind: "bullet", label: item.q, text: item.a });
      }
    }

    blocks.push({ kind: "h3", text: ch.keyRulesTitle });
    for (const rule of ch.keyRules) {
      blocks.push({ kind: "bullet", text: rule });
    }
  }

  return blocks;
}

function renderUnicodeCanvasPdf(blocks: RenderBlock[]): jsPDF {
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const scale = 2;
  const cw = pageWidth * scale;
  const ch = pageHeight * scale;
  const marginX = 46 * scale;
  const marginTop = 44 * scale;
  const marginBottom = 42 * scale;
  const contentWidth = cw - marginX * 2;

  const pages: HTMLCanvasElement[] = [];
  const createCanvasPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#E85D2A";
    ctx.fillRect(0, 0, cw, 6 * scale);
    pages.push(canvas);
    return { canvas, ctx };
  };

  let current = createCanvasPage();
  let y = marginTop;

  const ensureSpace = (neededPx: number) => {
    if (y + neededPx > ch - marginBottom) {
      current = createCanvasPage();
      y = marginTop;
    }
  };

  const wrapCanvasLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const lines: string[] = [];
    let currentLine = "";
    for (const char of Array.from(text)) {
      const testLine = currentLine + char;
      if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine.trimEnd());
        currentLine = char === " " ? "" : char;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine.trim().length > 0) {
      lines.push(currentLine);
    }
    return lines;
  };

  for (const block of blocks) {
    const ctx = current.ctx;
    if (block.kind === "h1") {
      ctx.font = `800 ${19 * scale}px sans-serif`;
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      ensureSpace(lines.length * 25 * scale + 10 * scale);
      ctx.fillStyle = "#2B1810";
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 24 * scale;
      }
      y += 4 * scale;
    } else if (block.kind === "meta") {
      ctx.font = `600 ${9.5 * scale}px sans-serif`;
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      ensureSpace(lines.length * 14 * scale + 6 * scale);
      ctx.fillStyle = "#E85D2A";
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 14 * scale;
      }
      y += 6 * scale;
    } else if (block.kind === "h2") {
      ensureSpace(44 * scale);
      y += 10 * scale;
      if (block.label) {
        ctx.font = `700 ${8.5 * scale}px sans-serif`;
        ctx.fillStyle = "#E85D2A";
        ctx.fillText(block.label, marginX, y);
        y += 14 * scale;
      }
      ctx.font = `800 ${13.5 * scale}px sans-serif`;
      ctx.fillStyle = "#2B1810";
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 18 * scale;
      }
      ctx.strokeStyle = "#F5C9B3";
      ctx.lineWidth = 1 * scale;
      ctx.beginPath();
      ctx.moveTo(marginX, y - 8 * scale);
      ctx.lineTo(cw - marginX, y - 8 * scale);
      ctx.stroke();
      y += 6 * scale;
    } else if (block.kind === "subtitle") {
      ctx.font = `600 ${10 * scale}px sans-serif`;
      ctx.fillStyle = "#7A5646";
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      ensureSpace(lines.length * 15 * scale + 4 * scale);
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 14.5 * scale;
      }
      y += 4 * scale;
    } else if (block.kind === "h3") {
      ensureSpace(24 * scale);
      y += 6 * scale;
      ctx.font = `700 ${10.5 * scale}px sans-serif`;
      ctx.fillStyle = "#2B1810";
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 15 * scale;
      }
      y += 2 * scale;
    } else if (block.kind === "callout") {
      ctx.font = `500 ${9.5 * scale}px sans-serif`;
      const combined = block.label ? `${block.label}: ${block.text}` : block.text;
      const lines = wrapCanvasLines(ctx, combined, contentWidth - 20 * scale);
      const boxH = lines.length * 14 * scale + 16 * scale;
      ensureSpace(boxH + 8 * scale);
      ctx.fillStyle = "#FFF6F0";
      ctx.fillRect(marginX, y - 10 * scale, contentWidth, boxH);
      ctx.fillStyle = "#2B1810";
      let innerY = y + 4 * scale;
      for (const line of lines) {
        ctx.fillText(line, marginX + 10 * scale, innerY);
        innerY += 14 * scale;
      }
      y += boxH + 2 * scale;
    } else if (block.kind === "bullet") {
      const fullText = block.label ? `• ${block.label}: ${block.text}` : `• ${block.text}`;
      ctx.font = `400 ${9.5 * scale}px sans-serif`;
      const lines = wrapCanvasLines(ctx, fullText, contentWidth - 10 * scale);
      ensureSpace(lines.length * 14 * scale + 4 * scale);
      ctx.fillStyle = "#2B1810";
      for (const line of lines) {
        ctx.fillText(line, marginX + 8 * scale, y);
        y += 14 * scale;
      }
      y += 2 * scale;
    } else {
      ctx.font = `400 ${9.8 * scale}px sans-serif`;
      const lines = wrapCanvasLines(ctx, block.text, contentWidth);
      ensureSpace(lines.length * 14.5 * scale + 4 * scale);
      ctx.fillStyle = "#2B1810";
      for (const line of lines) {
        ctx.fillText(line, marginX, y);
        y += 14.5 * scale;
      }
      y += 4 * scale;
    }
  }

  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext("2d")!;
    ctx.font = `500 ${8.5 * scale}px sans-serif`;
    ctx.fillStyle = "#7A5646";
    ctx.fillText(`${idx + 1} / ${pages.length}`, cw - marginX - 36 * scale, ch - 20 * scale);

    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL("image/png");
    pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pageHeight);
  });

  return pdf;
}

/**
 * Generates a formatted, paginated PDF directly from the live DocsViewLocale object.
 */
export function buildDocsPdf(
  locale: DocsViewLocale,
  language: SupportedLanguage
): jsPDF {
  const blocks = collectOrderedBlocks(locale, language);
  const sampleText = blocks.map((b) => `${b.label || ""} ${b.text}`).join(" ");

  if (containsNonWinAnsi(sampleText) && typeof document !== "undefined") {
    return renderUnicodeCanvasPdf(blocks);
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "letter",
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 612pt
  const pageHeight = pdf.internal.pageSize.getHeight(); // 792pt
  const marginX = 46;
  const marginTop = 44;
  const marginBottom = 44;
  const contentWidth = pageWidth - marginX * 2;

  const darkRgb: [number, number, number] = [15, 23, 42];
  const accentRgb: [number, number, number] = [8, 145, 178];
  const bodyRgb: [number, number, number] = [51, 65, 85];
  const mutedRgb: [number, number, number] = [100, 116, 139];
  const dividerRgb: [number, number, number] = [203, 213, 225];
  const calloutBgRgb: [number, number, number] = [241, 245, 249];

  // Top accent strip on first page
  pdf.setFillColor(...accentRgb);
  pdf.rect(0, 0, pageWidth, 5, "F");

  let y = marginTop;

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > pageHeight - marginBottom) {
      pdf.addPage();
      pdf.setFillColor(...accentRgb);
      pdf.rect(0, 0, pageWidth, 4, "F");
      y = marginTop;
    }
  };

  for (const block of blocks) {
    if (block.kind === "h1") {
      const clean = sanitizeWinAnsiPdfText(block.text);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(20);
      pdf.setTextColor(...darkRgb);
      const lines: string[] = pdf.splitTextToSize(clean, contentWidth);
      ensureSpace(lines.length * 24 + 8);
      for (const line of lines) {
        pdf.text(line, marginX, y);
        y += 24;
      }
      y += 2;
    } else if (block.kind === "meta") {
      const clean = sanitizeWinAnsiPdfText(block.text);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.setTextColor(...accentRgb);
      const lines: string[] = pdf.splitTextToSize(clean, contentWidth);
      ensureSpace(lines.length * 13 + 6);
      for (const line of lines) {
        pdf.text(line, marginX, y);
        y += 13;
      }
      y += 6;
    } else if (block.kind === "h2") {
      ensureSpace(46);
      y += 10;
      if (block.label) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8.5);
        pdf.setTextColor(...accentRgb);
        pdf.text(sanitizeWinAnsiPdfText(block.label).toUpperCase(), marginX, y);
        y += 13;
      }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(13.5);
      pdf.setTextColor(...darkRgb);
      const titleLines: string[] = pdf.splitTextToSize(
        sanitizeWinAnsiPdfText(block.text),
        contentWidth
      );
      for (const line of titleLines) {
        pdf.text(line, marginX, y);
        y += 17;
      }
      pdf.setDrawColor(...dividerRgb);
      pdf.setLineWidth(0.75);
      pdf.line(marginX, y - 9, pageWidth - marginX, y - 9);
      y += 4;
    } else if (block.kind === "subtitle") {
      const clean = sanitizeWinAnsiPdfText(block.text);
      pdf.setFont("helvetica", "italic");
      pdf.setFontSize(10);
      pdf.setTextColor(...accentRgb);
      const lines: string[] = pdf.splitTextToSize(clean, contentWidth);
      ensureSpace(lines.length * 14 + 4);
      for (const line of lines) {
        pdf.text(line, marginX, y);
        y += 14;
      }
      y += 4;
    } else if (block.kind === "h3") {
      const clean = sanitizeWinAnsiPdfText(block.text);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10.5);
      pdf.setTextColor(...darkRgb);
      const lines: string[] = pdf.splitTextToSize(clean, contentWidth);
      ensureSpace(lines.length * 14 + 10);
      y += 6;
      for (const line of lines) {
        pdf.text(line, marginX, y);
        y += 14;
      }
      y += 2;
    } else if (block.kind === "callout") {
      const cleanLabel = block.label ? sanitizeWinAnsiPdfText(block.label) : "";
      const cleanBody = sanitizeWinAnsiPdfText(block.text);
      const fullText = cleanLabel ? `${cleanLabel}: ${cleanBody}` : cleanBody;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.3);
      const lines: string[] = pdf.splitTextToSize(fullText, contentWidth - 20);
      const boxHeight = lines.length * 13.2 + 14;
      ensureSpace(boxHeight + 8);
      pdf.setFillColor(...calloutBgRgb);
      pdf.roundedRect(marginX, y - 9, contentWidth, boxHeight, 4, 4, "F");
      pdf.setTextColor(...bodyRgb);
      let boxY = y + 4;
      for (const line of lines) {
        pdf.text(line, marginX + 10, boxY);
        boxY += 13.2;
      }
      y += boxHeight + 2;
    } else if (block.kind === "bullet") {
      const cleanLabel = block.label ? sanitizeWinAnsiPdfText(block.label) : "";
      const cleanText = sanitizeWinAnsiPdfText(block.text);
      const fullText = cleanLabel ? `${cleanLabel}: ${cleanText}` : cleanText;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.4);
      const lines: string[] = pdf.splitTextToSize(fullText, contentWidth - 14);
      ensureSpace(lines.length * 13.2 + 4);
      pdf.setTextColor(...accentRgb);
      pdf.text("•", marginX + 2, y);
      pdf.setTextColor(...bodyRgb);
      for (const line of lines) {
        ensureSpace(14);
        pdf.text(line, marginX + 12, y);
        y += 13.2;
      }
      y += 2;
    } else {
      const clean = sanitizeWinAnsiPdfText(block.text);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.6);
      pdf.setTextColor(...bodyRgb);
      const lines: string[] = pdf.splitTextToSize(clean, contentWidth);
      for (const line of lines) {
        ensureSpace(14);
        pdf.text(line, marginX, y);
        y += 13.6;
      }
      y += 4;
    }
  }

  // Stamp page numbers on every page
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...mutedRgb);
    pdf.text(
      `GoalRecall Docs (${language.toUpperCase()})`,
      marginX,
      pageHeight - 20
    );
    pdf.text(`${i} / ${totalPages}`, pageWidth - marginX, pageHeight - 20, {
      align: "right",
    });
  }

  return pdf;
}

export function generateDocsPdfBlob(
  locale: DocsViewLocale,
  language: SupportedLanguage
): Blob {
  const pdf = buildDocsPdf(locale, language);
  return pdf.output("blob");
}

export function generateDocsMarkdownBlob(
  locale: DocsViewLocale,
  language: SupportedLanguage
): Blob {
  const md = buildDocsMarkdown(locale, language);
  return new Blob([md], { type: "text/markdown;charset=utf-8" });
}

export function triggerDocsFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
