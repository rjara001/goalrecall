import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  ShadingType,
  TabStopType,
  TextRun,
} from "docx";
import { CvExportDocument } from "../types";

const CONTENT_WIDTH_TWIPS = 10080; // Letter (12240) minus 0.75in margins (1080 * 2)

function normalizeHref(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function buildSectionHeading(title: string, isExecutive: boolean): Paragraph {
  const accentColor = isExecutive ? "1E3A8A" : "0F172A";
  const borderColor = isExecutive ? "93C5FD" : "CBD5E1";

  return new Paragraph({
    spacing: { before: 220, after: 100 },
    border: {
      bottom: {
        color: borderColor,
        space: 4,
        style: BorderStyle.SINGLE,
        size: isExecutive ? 8 : 6,
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 21, // 10.5pt
        color: accentColor,
        font: isExecutive ? "Calibri" : "Arial",
      }),
    ],
  });
}

export function buildCvDocxDocument(doc: CvExportDocument): Document {
  const isExecutive = doc.template === "executive";
  const fontFamily = isExecutive ? "Calibri" : "Arial";
  const primaryColor = isExecutive ? "1E3A8A" : "0F172A";
  const bodyColor = "1E293B";
  const mutedColor = "475569";

  const children: Paragraph[] = [];

  // 1. Header: Name & Headline
  children.push(
    new Paragraph({
      alignment: isExecutive ? AlignmentType.LEFT : AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text:
            doc.contact.name ||
            (doc.language === "en" ? "Candidate" : "Candidato"),
          bold: true,
          size: isExecutive ? 40 : 36, // 20pt / 18pt
          color: "0F172A",
          font: fontFamily,
        }),
      ],
    })
  );

  if (doc.contact.headline) {
    children.push(
      new Paragraph({
        alignment: isExecutive ? AlignmentType.LEFT : AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: doc.contact.headline,
            bold: isExecutive,
            size: 22, // 11pt
            color: isExecutive ? primaryColor : mutedColor,
            font: fontFamily,
          }),
        ],
      })
    );
  }

  // Contact line with clickable hyperlinks
  const contactChildren: Array<TextRun | ExternalHyperlink> = [];
  const pushSeparator = () => {
    if (contactChildren.length > 0) {
      contactChildren.push(
        new TextRun({
          text: "  ·  ",
          size: 18,
          color: "94A3B8",
          font: fontFamily,
        })
      );
    }
  };

  if (doc.contact.location) {
    pushSeparator();
    contactChildren.push(
      new TextRun({
        text: doc.contact.location,
        size: 18,
        color: mutedColor,
        font: fontFamily,
      })
    );
  }

  if (doc.contact.email) {
    pushSeparator();
    contactChildren.push(
      new ExternalHyperlink({
        link: `mailto:${doc.contact.email}`,
        children: [
          new TextRun({
            text: doc.contact.email,
            size: 18,
            color: isExecutive ? primaryColor : bodyColor,
            underline: {},
            font: fontFamily,
          }),
        ],
      })
    );
  }

  if (doc.contact.phone) {
    pushSeparator();
    contactChildren.push(
      new TextRun({
        text: doc.contact.phone,
        size: 18,
        color: mutedColor,
        font: fontFamily,
      })
    );
  }

  [doc.contact.linkedin, doc.contact.github, doc.contact.portfolio].forEach((rawUrl) => {
    if (!rawUrl) return;
    pushSeparator();
    contactChildren.push(
      new ExternalHyperlink({
        link: normalizeHref(rawUrl),
        children: [
          new TextRun({
            text: rawUrl.replace(/^https?:\/\/(www\.)?/i, ""),
            size: 18,
            color: isExecutive ? primaryColor : bodyColor,
            underline: {},
            font: fontFamily,
          }),
        ],
      })
    );
  });

  if (contactChildren.length > 0) {
    children.push(
      new Paragraph({
        alignment: isExecutive ? AlignmentType.LEFT : AlignmentType.CENTER,
        spacing: { after: 140 },
        border: isExecutive
          ? {
              bottom: {
                color: primaryColor,
                space: 8,
                style: BorderStyle.SINGLE,
                size: 12,
              },
            }
          : undefined,
        children: contactChildren,
      })
    );
  }

  // 2. Ordered Sections
  for (const section of doc.sectionOrder) {
    if (section === "summary" && doc.summary) {
      children.push(buildSectionHeading(doc.labels.summary, isExecutive));
      children.push(
        new Paragraph({
          spacing: { after: 100, line: 276 },
          shading: isExecutive
            ? {
                type: ShadingType.CLEAR,
                fill: "F8FAFC",
              }
            : undefined,
          children: [
            new TextRun({
              text: doc.summary,
              size: 20, // 10pt
              color: bodyColor,
              font: fontFamily,
            }),
          ],
        })
      );
    }

    if (section === "experiences" && doc.experiences.length > 0) {
      children.push(buildSectionHeading(doc.labels.experiences, isExecutive));

      doc.experiences.forEach((exp) => {
        // Role + Right-aligned Period
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 20 },
            tabStops: [
              {
                type: TabStopType.RIGHT,
                position: CONTENT_WIDTH_TWIPS,
              },
            ],
            children: [
              new TextRun({
                text: exp.role,
                bold: true,
                size: 21, // 10.5pt
                color: "0F172A",
                font: fontFamily,
              }),
              ...(exp.period
                ? [
                    new TextRun({
                      text: `\t${exp.period}`,
                      bold: isExecutive,
                      size: 19,
                      color: mutedColor,
                      font: fontFamily,
                    }),
                  ]
                : []),
            ],
          })
        );

        // Company + Location + Optional Parallel Role Label
        const companyLine = [exp.company, exp.location, exp.parallelRoleLabel]
          .filter(Boolean)
          .join("  ·  ");
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: companyLine,
                bold: isExecutive,
                italics: !isExecutive,
                size: 20,
                color: isExecutive ? primaryColor : mutedColor,
                font: fontFamily,
              }),
            ],
          })
        );

        // Bullets
        if (exp.bullets.length > 0) {
          exp.bullets.forEach((bullet) => {
            children.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 45, line: 264 },
                children: [
                  new TextRun({
                    text: bullet,
                    size: 20,
                    color: bodyColor,
                    font: fontFamily,
                  }),
                ],
              })
            );
          });
        } else if (exp.summary) {
          children.push(
            new Paragraph({
              spacing: { after: 60, line: 264 },
              children: [
                new TextRun({
                  text: exp.summary,
                  size: 20,
                  color: bodyColor,
                  font: fontFamily,
                }),
              ],
            })
          );
        }

        if (doc.showTechnologiesPerRole && exp.technologies.length > 0) {
          children.push(
            new Paragraph({
              spacing: { before: 20, after: 80 },
              children: [
                new TextRun({
                  text: `${doc.labels.technologiesPrefix}: `,
                  bold: true,
                  size: 18,
                  color: mutedColor,
                  font: fontFamily,
                }),
                new TextRun({
                  text: exp.technologies.join(", "),
                  size: 18,
                  color: mutedColor,
                  font: fontFamily,
                }),
              ],
            })
          );
        }
      });
    }

    if (section === "skills" && doc.flatSkills.length > 0) {
      children.push(buildSectionHeading(doc.labels.skills, isExecutive));

      if (doc.groupSkillsByCategory && doc.skillGroups.length > 1) {
        doc.skillGroups.forEach((group) => {
          children.push(
            new Paragraph({
              spacing: { after: 50, line: 264 },
              children: [
                new TextRun({
                  text: `${group.category}: `,
                  bold: true,
                  size: 19,
                  color: "0F172A",
                  font: fontFamily,
                }),
                new TextRun({
                  text: group.items.join(" · "),
                  size: 19,
                  color: bodyColor,
                  font: fontFamily,
                }),
              ],
            })
          );
        });
      } else {
        children.push(
          new Paragraph({
            spacing: { after: 80, line: 264 },
            children: [
              new TextRun({
                text: doc.flatSkills.join(" · "),
                size: 19,
                color: bodyColor,
                font: fontFamily,
              }),
            ],
          })
        );
      }
    }

    if (section === "certifications" && doc.certifications.length > 0) {
      children.push(buildSectionHeading(doc.labels.certifications, isExecutive));
      doc.certifications.forEach((cert) => {
        const meta = [cert.issuer, cert.date, cert.credentialId ? `ID: ${cert.credentialId}` : ""]
          .filter(Boolean)
          .join(" · ");
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 45 },
            children: [
              new TextRun({
                text: cert.name,
                bold: true,
                size: 19,
                color: "0F172A",
                font: fontFamily,
              }),
              ...(meta
                ? [
                    new TextRun({
                      text: ` — ${meta}`,
                      size: 19,
                      color: mutedColor,
                      font: fontFamily,
                    }),
                  ]
                : []),
            ],
          })
        );
      });
    }

    if (section === "education" && doc.education.length > 0) {
      children.push(buildSectionHeading(doc.labels.education, isExecutive));
      doc.education.forEach((edu) => {
        const meta = [edu.institution, edu.year, edu.status]
          .filter(Boolean)
          .join(" · ");
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 45 },
            children: [
              new TextRun({
                text: edu.degree,
                bold: true,
                size: 19,
                color: "0F172A",
                font: fontFamily,
              }),
              ...(meta
                ? [
                    new TextRun({
                      text: ` — ${meta}`,
                      size: 19,
                      color: mutedColor,
                      font: fontFamily,
                    }),
                  ]
                : []),
            ],
          })
        );
      });
    }

    if (section === "languages" && doc.languages.length > 0) {
      children.push(buildSectionHeading(doc.labels.languages, isExecutive));
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: doc.languages
                .map((l) => (l.level ? `${l.language} (${l.level})` : l.language))
                .join(" · "),
              size: 19,
              color: bodyColor,
              font: fontFamily,
            }),
          ],
        })
      );
    }
  }

  return new Document({
    creator: doc.contact.name || "GoalRecall",
    title: `${doc.contact.name || "CV"} — ${doc.contact.headline || "Curriculum Vitae"}`,
    description: "CV exportado desde GoalRecall",
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1000,
              bottom: 1000,
              left: 1080,
              right: 1080,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function generateCvDocxBlob(doc: CvExportDocument): Promise<Blob> {
  const docxDoc = buildCvDocxDocument(doc);
  return Packer.toBlob(docxDoc);
}
