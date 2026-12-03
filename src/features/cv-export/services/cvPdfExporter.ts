import { jsPDF } from "jspdf";
import { CvExportDocument } from "../types";

/**
 * Normalizes text for standard WinAnsi PDF fonts (Helvetica) while preserving
 * Spanish/European accented characters, dashes, and common symbols.
 */
function sanitizePdfText(raw: string): string {
  return (raw || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    // Strip surrogate-pair emojis & non-WinAnsi pictographs cleanly
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeHref(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

export function buildCvPdfDocument(doc: CvExportDocument): jsPDF {
  const isExecutive = doc.template === "executive";
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "letter",
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 612pt
  const pageHeight = pdf.internal.pageSize.getHeight(); // 792pt
  const marginX = 46;
  const marginTop = 44;
  const marginBottom = 42;
  const contentWidth = pageWidth - marginX * 2;

  const accentRgb: [number, number, number] = isExecutive ? [30, 58, 138] : [15, 23, 42];
  const darkRgb: [number, number, number] = [15, 23, 42];
  const bodyRgb: [number, number, number] = [30, 41, 59];
  const mutedRgb: [number, number, number] = [71, 85, 105];
  const dividerRgb: [number, number, number] = isExecutive ? [147, 197, 253] : [203, 213, 225];

  let y = marginTop;

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > pageHeight - marginBottom) {
      pdf.addPage();
      y = marginTop;
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(34);
    y += 10;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10.5);
    pdf.setTextColor(...accentRgb);
    pdf.text(sanitizePdfText(title).toUpperCase(), marginX, y);
    y += 5;
    pdf.setDrawColor(...dividerRgb);
    pdf.setLineWidth(isExecutive ? 1.1 : 0.6);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 13;
  };

  const drawWrappedText = (
    text: string,
    opts: {
      x?: number;
      maxWidth?: number;
      fontSize?: number;
      lineHeight?: number;
      fontStyle?: "normal" | "bold" | "italic";
      color?: [number, number, number];
    } = {}
  ) => {
    const clean = sanitizePdfText(text);
    if (!clean) return;
    const x = opts.x ?? marginX;
    const maxWidth = opts.maxWidth ?? contentWidth;
    const fontSize = opts.fontSize ?? 9.5;
    const lineHeight = opts.lineHeight ?? fontSize * 1.38;

    pdf.setFont("helvetica", opts.fontStyle ?? "normal");
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...(opts.color ?? bodyRgb));

    const lines: string[] = pdf.splitTextToSize(clean, maxWidth);
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      pdf.text(line, x, y);
      y += lineHeight;
    }
  };

  // 1. Header
  const displayName = sanitizePdfText(doc.contact.name || "Candidato");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(isExecutive ? 20 : 18);
  pdf.setTextColor(...darkRgb);

  if (isExecutive) {
    pdf.text(displayName, marginX, y);
  } else {
    pdf.text(displayName, pageWidth / 2, y, { align: "center" });
  }
  y += isExecutive ? 18 : 16;

  if (doc.contact.headline) {
    const cleanHeadline = sanitizePdfText(doc.contact.headline);
    pdf.setFont("helvetica", isExecutive ? "bold" : "normal");
    pdf.setFontSize(11);
    pdf.setTextColor(...(isExecutive ? accentRgb : mutedRgb));
    if (isExecutive) {
      pdf.text(cleanHeadline, marginX, y);
    } else {
      pdf.text(cleanHeadline, pageWidth / 2, y, { align: "center" });
    }
    y += 15;
  }

  // Contact items with inline clickable links
  const contactTokens: Array<{ label: string; url?: string }> = [];
  if (doc.contact.location) {
    contactTokens.push({ label: sanitizePdfText(doc.contact.location) });
  }
  if (doc.contact.email) {
    contactTokens.push({
      label: sanitizePdfText(doc.contact.email),
      url: `mailto:${doc.contact.email.trim()}`,
    });
  }
  if (doc.contact.phone) {
    contactTokens.push({ label: sanitizePdfText(doc.contact.phone) });
  }
  [doc.contact.linkedin, doc.contact.github, doc.contact.portfolio].forEach((raw) => {
    if (!raw) return;
    contactTokens.push({
      label: sanitizePdfText(raw.replace(/^https?:\/\/(www\.)?/i, "")),
      url: normalizeHref(raw),
    });
  });

  if (contactTokens.length > 0) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.8);
    const separator = "  ·  ";

    // Wrap contact tokens across lines cleanly
    const tokenRows: Array<Array<{ label: string; url?: string; width: number }>> = [[]];
    let currentRowWidth = 0;
    const sepWidth = pdf.getTextWidth(separator);

    contactTokens.forEach((tok) => {
      if (!tok.label) return;
      const w = pdf.getTextWidth(tok.label);
      const currentRow = tokenRows[tokenRows.length - 1];
      const addedWidth = currentRow.length > 0 ? sepWidth + w : w;
      if (currentRow.length > 0 && currentRowWidth + addedWidth > contentWidth) {
        tokenRows.push([{ ...tok, width: w }]);
        currentRowWidth = w;
      } else {
        currentRow.push({ ...tok, width: w });
        currentRowWidth += addedWidth;
      }
    });

    tokenRows.forEach((row) => {
      const totalRowWidth = row.reduce(
        (acc, item, idx) => acc + item.width + (idx > 0 ? sepWidth : 0),
        0
      );
      let cursorX = isExecutive ? marginX : (pageWidth - totalRowWidth) / 2;

      row.forEach((item, idx) => {
        if (idx > 0) {
          pdf.setTextColor(148, 163, 184);
          pdf.text(separator, cursorX, y);
          cursorX += sepWidth;
        }
        if (item.url) {
          pdf.setTextColor(...(isExecutive ? accentRgb : bodyRgb));
          pdf.textWithLink(item.label, cursorX, y, { url: item.url });
        } else {
          pdf.setTextColor(...mutedRgb);
          pdf.text(item.label, cursorX, y);
        }
        cursorX += item.width;
      });
      y += 12;
    });
  }

  if (isExecutive) {
    pdf.setDrawColor(...accentRgb);
    pdf.setLineWidth(1.6);
    pdf.line(marginX, y + 2, pageWidth - marginX, y + 2);
    y += 10;
  } else {
    y += 4;
  }

  // 2. Ordered Sections
  for (const section of doc.sectionOrder) {
    if (section === "summary" && doc.summary) {
      drawSectionHeader(doc.labels.summary);
      drawWrappedText(doc.summary, { fontSize: 9.5, lineHeight: 13.5, color: bodyRgb });
      y += 4;
    }

    if (section === "experiences" && doc.experiences.length > 0) {
      drawSectionHeader(doc.labels.experiences);

      doc.experiences.forEach((exp, expIdx) => {
        // Keep role + company + first line together
        ensureSpace(46);
        if (expIdx > 0) y += 6;

        const cleanRole = sanitizePdfText(exp.role);
        const cleanPeriod = sanitizePdfText(exp.period);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10.5);
        pdf.setTextColor(...darkRgb);

        const periodWidth = cleanPeriod ? pdf.getTextWidth(cleanPeriod) + 14 : 0;
        const maxRoleWidth = Math.max(180, contentWidth - periodWidth);
        const roleLines: string[] = pdf.splitTextToSize(cleanRole, maxRoleWidth);

        if (cleanPeriod) {
          pdf.setFont("helvetica", isExecutive ? "bold" : "normal");
          pdf.setFontSize(9);
          pdf.setTextColor(...mutedRgb);
          pdf.text(cleanPeriod, pageWidth - marginX, y, { align: "right" });
        }

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10.5);
        pdf.setTextColor(...darkRgb);
        roleLines.forEach((rLine) => {
          pdf.text(rLine, marginX, y);
          y += 13;
        });

        const companyLine = sanitizePdfText(
          [exp.company, exp.location, exp.parallelRoleLabel]
            .filter(Boolean)
            .join("  ·  ")
        );
        if (companyLine) {
          pdf.setFont("helvetica", isExecutive ? "bold" : "italic");
          pdf.setFontSize(9.5);
          pdf.setTextColor(...(isExecutive ? accentRgb : mutedRgb));
          const companyLines: string[] = pdf.splitTextToSize(companyLine, contentWidth);
          companyLines.forEach((cLine) => {
            ensureSpace(13);
            pdf.text(cLine, marginX, y);
            y += 13;
          });
        }

        if (exp.bullets.length > 0) {
          exp.bullets.forEach((bullet) => {
            const cleanBullet = sanitizePdfText(bullet);
            if (!cleanBullet) return;
            const bulletIndent = marginX + 12;
            const bulletWidth = contentWidth - 14;
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9.3);
            const wrapped: string[] = pdf.splitTextToSize(cleanBullet, bulletWidth);
            ensureSpace(wrapped.length * 12.5 + 4);

            pdf.setTextColor(...accentRgb);
            pdf.text("•", marginX + 2, y);
            pdf.setTextColor(...bodyRgb);

            wrapped.forEach((wLine) => {
              ensureSpace(13);
              pdf.text(wLine, bulletIndent, y);
              y += 12.6;
            });
            y += 1.5;
          });
        } else if (exp.summary) {
          drawWrappedText(exp.summary, {
            fontSize: 9.3,
            lineHeight: 12.8,
            color: bodyRgb,
          });
        }

        if (doc.showTechnologiesPerRole && exp.technologies.length > 0) {
          const cleanTechs = sanitizePdfText(
            `${doc.labels.technologiesPrefix}: ${exp.technologies.join(", ")}`
          );
          drawWrappedText(cleanTechs, {
            fontSize: 8.6,
            lineHeight: 11.8,
            fontStyle: "italic",
            color: mutedRgb,
          });
          y += 2;
        }
      });
    }

    if (section === "skills" && doc.flatSkills.length > 0) {
      drawSectionHeader(doc.labels.skills);

      if (doc.groupSkillsByCategory && doc.skillGroups.length > 1) {
        doc.skillGroups.forEach((group) => {
          const prefix = sanitizePdfText(`${group.category}: `);
          const items = sanitizePdfText(group.items.join(" · "));
          drawWrappedText(`${prefix}${items}`, {
            fontSize: 9.2,
            lineHeight: 13,
            color: bodyRgb,
          });
          y += 2;
        });
      } else {
        drawWrappedText(doc.flatSkills.join(" · "), {
          fontSize: 9.2,
          lineHeight: 13,
          color: bodyRgb,
        });
      }
      y += 4;
    }

    if (section === "certifications" && doc.certifications.length > 0) {
      drawSectionHeader(doc.labels.certifications);
      doc.certifications.forEach((cert) => {
        const meta = [cert.issuer, cert.date, cert.credentialId ? `ID: ${cert.credentialId}` : ""]
          .filter(Boolean)
          .join(" · ");
        const full = meta ? `${cert.name} — ${meta}` : cert.name;
        const clean = sanitizePdfText(full);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9.2);
        const wrapped: string[] = pdf.splitTextToSize(clean, contentWidth - 14);
        ensureSpace(wrapped.length * 12.5 + 4);
        pdf.setTextColor(...accentRgb);
        pdf.text("•", marginX + 2, y);
        pdf.setTextColor(...bodyRgb);
        wrapped.forEach((line) => {
          pdf.text(line, marginX + 12, y);
          y += 12.5;
        });
        y += 2;
      });
    }

    if (section === "education" && doc.education.length > 0) {
      drawSectionHeader(doc.labels.education);
      doc.education.forEach((edu) => {
        const meta = [edu.institution, edu.year, edu.status].filter(Boolean).join(" · ");
        const full = meta ? `${edu.degree} — ${meta}` : edu.degree;
        const clean = sanitizePdfText(full);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9.2);
        const wrapped: string[] = pdf.splitTextToSize(clean, contentWidth - 14);
        ensureSpace(wrapped.length * 12.5 + 4);
        pdf.setTextColor(...accentRgb);
        pdf.text("•", marginX + 2, y);
        pdf.setTextColor(...bodyRgb);
        wrapped.forEach((line) => {
          pdf.text(line, marginX + 12, y);
          y += 12.5;
        });
        y += 2;
      });
    }

    if (section === "languages" && doc.languages.length > 0) {
      drawSectionHeader(doc.labels.languages);
      const langsText = doc.languages
        .map((l) => (l.level ? `${l.language} (${l.level})` : l.language))
        .join(" · ");
      drawWrappedText(langsText, {
        fontSize: 9.2,
        lineHeight: 13,
        color: bodyRgb,
      });
    }
  }

  return pdf;
}

export function generateCvPdfBlob(doc: CvExportDocument): Blob {
  const pdf = buildCvPdfDocument(doc);
  return pdf.output("blob");
}
