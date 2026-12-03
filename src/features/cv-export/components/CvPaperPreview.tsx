import React from "react";
import { CvExportDocument } from "../types";

interface CvPaperPreviewProps {
  doc: CvExportDocument;
  zoom?: number;
}

export const CvPaperPreview: React.FC<CvPaperPreviewProps> = ({
  doc,
  zoom = 100,
}) => {
  const isExecutive = doc.template === "executive";

  const contactItems = [
    doc.contact.location,
    doc.contact.email,
    doc.contact.phone,
    doc.contact.linkedin?.replace(/^https?:\/\/(www\.)?/i, ""),
    doc.contact.github?.replace(/^https?:\/\/(www\.)?/i, ""),
    doc.contact.portfolio?.replace(/^https?:\/\/(www\.)?/i, ""),
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean);

  return (
    <div
      className="origin-top mx-auto transition-transform duration-150"
      style={{
        width: "100%",
        maxWidth: "740px",
        transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
        transformOrigin: "top center",
      }}
    >
      <article className="bg-elevated text-text-primary rounded-[9px] shadow-lg border border-border px-8 sm:px-11 py-9 sm:py-11 space-y-5 text-[13px] leading-[1.5]">
        {/* Header */}
        <header
          className={
            isExecutive
              ? "pb-4 border-b-2 border-accent space-y-1.5 text-left"
              : "pb-3 border-b border-border space-y-1 text-center"
          }
        >
          <h1
            className={
              isExecutive
                ? "font-heading text-[26px] font-semibold tracking-[-0.02em] text-text-primary"
                : "font-heading text-[24px] font-semibold tracking-[-0.02em] text-text-primary"
            }
          >
            {doc.contact.name || "Tu Nombre Profesional"}
          </h1>

          {doc.contact.headline && (
            <p
              className={
                isExecutive
                  ? "text-[14px] font-semibold text-accent"
                  : "text-[14px] font-medium text-text-secondary"
              }
            >
              {doc.contact.headline}
            </p>
          )}

          {contactItems.length > 0 && (
            <p
              className={`font-mono text-[12px] text-text-secondary flex flex-wrap gap-x-2 gap-y-0.5 ${
                isExecutive ? "justify-start" : "justify-center"
              }`}
            >
              {contactItems.map((item, idx) => (
                <React.Fragment key={`${item}-${idx}`}>
                  {idx > 0 && (
                    <span className="text-text-muted" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </p>
          )}
        </header>

        {/* Sections */}
        {doc.sectionOrder.map((section) => {
          if (section === "summary" && doc.summary) {
            return (
              <section key="summary" className="space-y-1.5">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.summary}
                </h2>
                <p
                  className={`text-[13px] text-text-primary leading-[1.5] whitespace-pre-line ${
                    isExecutive ? "bg-canvas px-3 py-2.5 rounded-[6px] border border-border" : ""
                  }`}
                >
                  {doc.summary}
                </p>
              </section>
            );
          }

          if (section === "experiences" && doc.experiences.length > 0) {
            return (
              <section key="experiences" className="space-y-3">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.experiences}
                </h2>

                <div className="space-y-3.5">
                  {doc.experiences.map((exp) => (
                    <div key={exp.id} className="space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <h3 className="font-heading text-[15px] font-semibold text-text-primary">
                          {exp.role}
                        </h3>
                        {exp.period && (
                          <span className="text-[12px] font-mono tabular-nums text-text-secondary shrink-0">
                            {exp.period}
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-[13px] ${
                          isExecutive
                            ? "font-semibold text-accent"
                            : "italic text-text-secondary"
                        }`}
                      >
                        {[exp.company, exp.location, exp.parallelRoleLabel]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>

                      {exp.bullets.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-1 text-[13px] text-text-primary">
                          {exp.bullets.map((bullet, idx) => (
                            <li key={idx} className="leading-[1.45]">
                              {bullet}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        exp.summary && (
                          <p className="text-[13px] text-text-primary leading-[1.45]">
                            {exp.summary}
                          </p>
                        )
                      )}

                      {doc.showTechnologiesPerRole && exp.technologies.length > 0 && (
                        <p className="font-mono text-[12px] text-text-secondary pt-0.5">
                          <span className="font-medium text-text-primary">
                            {doc.labels.technologiesPrefix}:
                          </span>{" "}
                          {exp.technologies.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (section === "skills" && doc.flatSkills.length > 0) {
            return (
              <section key="skills" className="space-y-1.5">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.skills}
                </h2>
                {doc.groupSkillsByCategory && doc.skillGroups.length > 1 ? (
                  <div className="space-y-1 text-[13px] text-text-primary">
                    {doc.skillGroups.map((group) => (
                      <p key={group.category}>
                        <span className="font-semibold text-text-primary">
                          {group.category}:
                        </span>{" "}
                        {group.items.join(" · ")}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-text-primary">
                    {doc.flatSkills.join(" · ")}
                  </p>
                )}
              </section>
            );
          }

          if (section === "certifications" && doc.certifications.length > 0) {
            return (
              <section key="certifications" className="space-y-1.5">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.certifications}
                </h2>
                <ul className="list-disc pl-4 space-y-1 text-[13px] text-text-primary">
                  {doc.certifications.map((cert) => {
                    const meta = [
                      cert.issuer,
                      cert.date,
                      cert.credentialId ? `ID: ${cert.credentialId}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li key={cert.id}>
                        <span className="font-semibold text-text-primary">{cert.name}</span>
                        {meta ? ` — ${meta}` : ""}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }

          if (section === "education" && doc.education.length > 0) {
            return (
              <section key="education" className="space-y-1.5">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.education}
                </h2>
                <ul className="list-disc pl-4 space-y-1 text-[13px] text-text-primary">
                  {doc.education.map((edu) => {
                    const meta = [edu.institution, edu.year, edu.status]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li key={edu.id}>
                        <span className="font-semibold text-text-primary">{edu.degree}</span>
                        {meta ? ` — ${meta}` : ""}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }

          if (section === "languages" && doc.languages.length > 0) {
            return (
              <section key="languages" className="space-y-1.5">
                <h2
                  className={`font-mono text-[12px] font-medium tracking-[0.08em] uppercase pb-1 border-b ${
                    isExecutive
                      ? "text-accent border-border-strong"
                      : "text-text-primary border-border"
                  }`}
                >
                  {doc.labels.languages}
                </h2>
                <p className="text-[13px] text-text-primary">
                  {doc.languages
                    .map((l) => (l.level ? `${l.language} (${l.level})` : l.language))
                    .join(" · ")}
                </p>
              </section>
            );
          }

          return null;
        })}
      </article>
    </div>
  );
};
