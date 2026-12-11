import { AuthEmailCopy, AuthEmailType, getAuthEmailCopy, SupportedEmailLocale } from "./i18n";

export interface RenderedAuthEmail {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtml(copy: AuthEmailCopy, actionLink: string, displayName?: string): string {
  const safeName = displayName?.trim() ? escapeHtml(displayName.trim()) : "";
  const greeting = safeName ? copy.greetingWithName(safeName) : copy.greetingGeneric;
  const safeLink = escapeHtml(actionLink);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(copy.lang)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(copy.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${escapeHtml(copy.preheader)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #f1f5f9;">
              <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">
                GoalRecall
              </div>
              <div style="margin-top:10px;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#4f46e5;">
                ${escapeHtml(copy.eyebrow)}
              </div>
              <h1 style="margin:6px 0 0 0;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">
                ${escapeHtml(copy.heading)}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1e293b;">
                ${greeting}
              </p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#334155;">
                ${escapeHtml(copy.body)}
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="border-radius:8px;background-color:#4f46e5;">
                    <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      ${escapeHtml(copy.ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px 0;font-size:13px;line-height:1.5;color:#64748b;">
                ${escapeHtml(copy.fallbackLabel)}
              </p>
              <p style="margin:0 0 20px 0;font-size:12px;line-height:1.5;word-break:break-all;color:#4f46e5;">
                <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="color:#4f46e5;text-decoration:underline;">${safeLink}</a>
              </p>
              <div style="padding:12px 14px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#475569;">
                  ${escapeHtml(copy.expiryNote)}
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                  ${escapeHtml(copy.securityNote)}
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #f1f5f9;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                ${escapeHtml(copy.footer)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderText(copy: AuthEmailCopy, actionLink: string, displayName?: string): string {
  const cleanName = displayName?.trim();
  const greeting = cleanName ? copy.greetingWithName(cleanName) : copy.greetingGeneric;

  return [
    copy.heading,
    "",
    greeting,
    "",
    copy.body,
    "",
    `${copy.ctaLabel}: ${actionLink}`,
    "",
    copy.expiryNote,
    copy.securityNote,
    "",
    "---",
    copy.footer,
  ].join("\n");
}

export function renderAuthEmail(params: {
  type: AuthEmailType;
  locale: SupportedEmailLocale;
  actionLink: string;
  displayName?: string;
}): RenderedAuthEmail {
  const copy = getAuthEmailCopy(params.type, params.locale);
  return {
    subject: copy.subject,
    html: renderHtml(copy, params.actionLink, params.displayName),
    text: renderText(copy, params.actionLink, params.displayName),
  };
}
