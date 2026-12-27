import { CvExportDocument } from "../types";

export function generateCvMarkdown(doc: CvExportDocument): string {
  const lines: string[] = [];

  const titleName =
    doc.contact.name || (doc.language === "en" ? "Candidate" : "Candidato");
  lines.push(`# ${titleName}`);
  if (doc.contact.headline) {
    lines.push(`**${doc.contact.headline}**`);
  }

  const contactBits = [
    doc.contact.location,
    doc.contact.email,
    doc.contact.phone,
    doc.contact.linkedin,
    doc.contact.github,
    doc.contact.portfolio,
  ]
    .map((v) => v.trim())
    .filter(Boolean);

  if (contactBits.length > 0) {
    lines.push(contactBits.join(" | "));
  }
  lines.push("");

  for (const section of doc.sectionOrder) {
    if (section === "summary" && doc.summary) {
      lines.push(`## ${doc.labels.summary}`);
      lines.push(doc.summary);
      lines.push("");
    }

    if (section === "experiences" && doc.experiences.length > 0) {
      lines.push(`## ${doc.labels.experiences}`);
      lines.push("");
      doc.experiences.forEach((exp) => {
        const metaParts = [exp.parallelRoleLabel, exp.period, exp.location].filter(Boolean);
        const metaSuffix = metaParts.length > 0 ? ` (${metaParts.join(" · ")})` : "";
        lines.push(`### ${exp.role} — ${exp.company}${metaSuffix}`);

        if (exp.bullets.length > 0) {
          exp.bullets.forEach((bullet) => {
            lines.push(`- ${bullet}`);
          });
        } else if (exp.summary) {
          lines.push(exp.summary);
        }

        if (doc.showTechnologiesPerRole && exp.technologies.length > 0) {
          lines.push(
            `*${doc.labels.technologiesPrefix}: ${exp.technologies.join(", ")}*`
          );
        }
        lines.push("");
      });
    }

    if (section === "skills" && doc.flatSkills.length > 0) {
      lines.push(`## ${doc.labels.skills}`);
      if (doc.groupSkillsByCategory && doc.skillGroups.length > 1) {
        doc.skillGroups.forEach((group) => {
          lines.push(`- **${group.category}:** ${group.items.join(", ")}`);
        });
      } else {
        lines.push(doc.flatSkills.join(" · "));
      }
      lines.push("");
    }

    if (section === "certifications" && doc.certifications.length > 0) {
      lines.push(`## ${doc.labels.certifications}`);
      doc.certifications.forEach((cert) => {
        const meta = [cert.issuer, cert.date, cert.credentialId ? `ID: ${cert.credentialId}` : ""]
          .filter(Boolean)
          .join(" · ");
        lines.push(`- **${cert.name}**${meta ? ` — ${meta}` : ""}`);
      });
      lines.push("");
    }

    if (section === "education" && doc.education.length > 0) {
      lines.push(`## ${doc.labels.education}`);
      doc.education.forEach((edu) => {
        const meta = [edu.institution, edu.year, edu.status]
          .filter(Boolean)
          .join(" · ");
        lines.push(`- **${edu.degree}**${meta ? ` — ${meta}` : ""}`);
      });
      lines.push("");
    }

    if (section === "languages" && doc.languages.length > 0) {
      lines.push(`## ${doc.labels.languages}`);
      lines.push(
        doc.languages
          .map((l) => (l.level ? `${l.language} (${l.level})` : l.language))
          .join(" · ")
      );
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}
