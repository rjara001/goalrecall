export type SupportedEmailLocale = "es" | "en" | "pt" | "fr" | "de" | "ja";

export type AuthEmailType = "verifyEmail" | "resetPassword";

export interface AuthEmailCopy {
  lang: SupportedEmailLocale;
  subject: string;
  preheader: string;
  eyebrow: string;
  heading: string;
  greetingWithName: (name: string) => string;
  greetingGeneric: string;
  body: string;
  ctaLabel: string;
  fallbackLabel: string;
  expiryNote: string;
  securityNote: string;
  footer: string;
}

const VERIFY_EMAIL_COPY: Record<SupportedEmailLocale, AuthEmailCopy> = {
  es: {
    lang: "es",
    subject: "Verifica tu correo electrónico en GoalRecall",
    preheader: "Confirma tu dirección de correo para activar tu cuenta de GoalRecall.",
    eyebrow: "VERIFICACIÓN DE CUENTA",
    heading: "Confirma tu correo electrónico",
    greetingWithName: (name) => `Hola ${name},`,
    greetingGeneric: "Hola,",
    body: "Gracias por registrarte en GoalRecall. Para activar tu cuenta y sincronizar tu bitácora profesional de forma segura, confirma tu dirección de correo haciendo clic en el siguiente botón.",
    ctaLabel: "Verificar mi correo",
    fallbackLabel: "Si el botón no funciona, copia y pega este enlace en tu navegador:",
    expiryNote: "Este enlace expirará automáticamente por tu seguridad.",
    securityNote: "Si no creaste una cuenta en GoalRecall, puedes ignorar este correo de forma segura.",
    footer: "GoalRecall — Tu bitácora profesional y vitrina de logros.",
  },
  en: {
    lang: "en",
    subject: "Verify your email address on GoalRecall",
    preheader: "Confirm your email address to activate your GoalRecall account.",
    eyebrow: "ACCOUNT VERIFICATION",
    heading: "Confirm your email address",
    greetingWithName: (name) => `Hi ${name},`,
    greetingGeneric: "Hi there,",
    body: "Thanks for signing up for GoalRecall. To activate your account and securely sync your career log, please confirm your email address using the button below.",
    ctaLabel: "Verify my email",
    fallbackLabel: "If the button does not work, copy and paste this link into your browser:",
    expiryNote: "This link will expire automatically for your security.",
    securityNote: "If you did not create a GoalRecall account, you can safely ignore this email.",
    footer: "GoalRecall — Your career brag log & achievement showcase.",
  },
  pt: {
    lang: "pt",
    subject: "Verifique seu e-mail no GoalRecall",
    preheader: "Confirme seu endereço de e-mail para ativar sua conta GoalRecall.",
    eyebrow: "VERIFICAÇÃO DE CONTA",
    heading: "Confirme seu endereço de e-mail",
    greetingWithName: (name) => `Olá ${name},`,
    greetingGeneric: "Olá,",
    body: "Obrigado por se cadastrar no GoalRecall. Para ativar sua conta e sincronizar seu registro profissional com segurança, confirme seu e-mail clicando no botão abaixo.",
    ctaLabel: "Verificar meu e-mail",
    fallbackLabel: "Se o botão não funcionar, copie e cole este link no seu navegador:",
    expiryNote: "Este link expirará automaticamente para sua segurança.",
    securityNote: "Se você não criou uma conta no GoalRecall, pode ignorar este e-mail com segurança.",
    footer: "GoalRecall — Seu registro profissional e vitrine de conquistas.",
  },
  fr: {
    lang: "fr",
    subject: "Vérifiez votre adresse e-mail sur GoalRecall",
    preheader: "Confirmez votre adresse e-mail pour activer votre compte GoalRecall.",
    eyebrow: "VÉRIFICATION DU COMPTE",
    heading: "Confirmez votre adresse e-mail",
    greetingWithName: (name) => `Bonjour ${name},`,
    greetingGeneric: "Bonjour,",
    body: "Merci de vous être inscrit sur GoalRecall. Pour activer votre compte et synchroniser votre journal professionnel en toute sécurité, veuillez confirmer votre adresse e-mail via le bouton ci-dessous.",
    ctaLabel: "Vérifier mon e-mail",
    fallbackLabel: "Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :",
    expiryNote: "Ce lien expirera automatiquement pour votre sécurité.",
    securityNote: "Si vous n'avez pas créé de compte GoalRecall, vous pouvez ignorer cet e-mail en toute sécurité.",
    footer: "GoalRecall — Votre journal de réalisations professionnelles.",
  },
  de: {
    lang: "de",
    subject: "Bestätige deine E-Mail-Adresse bei GoalRecall",
    preheader: "Bestätige deine E-Mail-Adresse, um dein GoalRecall-Konto zu aktivieren.",
    eyebrow: "KONTOBESTÄTIGUNG",
    heading: "E-Mail-Adresse bestätigen",
    greetingWithName: (name) => `Hallo ${name},`,
    greetingGeneric: "Hallo,",
    body: "Vielen Dank für deine Registrierung bei GoalRecall. Um dein Konto zu aktivieren und dein Karriere-Log sicher zu synchronisieren, bestätige bitte deine E-Mail-Adresse über die Schaltfläche unten.",
    ctaLabel: "E-Mail bestätigen",
    fallbackLabel: "Falls die Schaltfläche nicht funktioniert, kopiere diesen Link in deinen Browser:",
    expiryNote: "Dieser Link läuft aus Sicherheitsgründen automatisch ab.",
    securityNote: "Wenn du kein GoalRecall-Konto erstellt hast, kannst du diese E-Mail einfach ignorieren.",
    footer: "GoalRecall — Dein Karriere-Logbuch & Erfolgs-Showcase.",
  },
  ja: {
    lang: "ja",
    subject: "GoalRecall メールアドレスの確認",
    preheader: "GoalRecall アカウントを有効にするためにメールアドレスを確認してください。",
    eyebrow: "アカウント確認",
    heading: "メールアドレスを確認してください",
    greetingWithName: (name) => `${name} 様`,
    greetingGeneric: "こんにちは。",
    body: "GoalRecall にご登録いただきありがとうございます。アカウントを有効化し、キャリアログを安全に同期するために、下のボタンからメールアドレスを確認してください。",
    ctaLabel: "メールアドレスを確認する",
    fallbackLabel: "ボタンが機能しない場合は、次のリンクをブラウザにコピー＆ペーストしてください：",
    expiryNote: "セキュリティ保護のため、このリンクは一定時間後に自動的に無効になります。",
    securityNote: "GoalRecall のアカウントを作成した覚えがない場合は、このメールを破棄してください。",
    footer: "GoalRecall — あなたのキャリアログ＆実績ショーケース。",
  },
};

const RESET_PASSWORD_COPY: Record<SupportedEmailLocale, AuthEmailCopy> = {
  es: {
    lang: "es",
    subject: "Restablece tu contraseña en GoalRecall",
    preheader: "Usa este enlace seguro para crear una nueva contraseña en GoalRecall.",
    eyebrow: "RECUPERACIÓN DE CONTRASEÑA",
    heading: "Restablece tu contraseña",
    greetingWithName: (name) => `Hola ${name},`,
    greetingGeneric: "Hola,",
    body: "Recibimos una solicitud para restablecer la contraseña de tu cuenta en GoalRecall. Haz clic en el siguiente botón para elegir una nueva contraseña.",
    ctaLabel: "Restablecer contraseña",
    fallbackLabel: "Si el botón no funciona, copia y pega este enlace en tu navegador:",
    expiryNote: "Este enlace es de un solo uso y expirará pronto por tu seguridad.",
    securityNote: "Si no solicitaste restablecer tu contraseña, ignora este correo; tu cuenta permanecerá sin cambios.",
    footer: "GoalRecall — Tu bitácora profesional y vitrina de logros.",
  },
  en: {
    lang: "en",
    subject: "Reset your GoalRecall password",
    preheader: "Use this secure link to set a new password for your GoalRecall account.",
    eyebrow: "PASSWORD RESET",
    heading: "Reset your password",
    greetingWithName: (name) => `Hi ${name},`,
    greetingGeneric: "Hi there,",
    body: "We received a request to reset the password for your GoalRecall account. Click the button below to choose a new password.",
    ctaLabel: "Reset password",
    fallbackLabel: "If the button does not work, copy and paste this link into your browser:",
    expiryNote: "This is a one-time link and will expire shortly for your security.",
    securityNote: "If you did not request a password reset, you can safely ignore this email; your account will remain unchanged.",
    footer: "GoalRecall — Your career brag log & achievement showcase.",
  },
  pt: {
    lang: "pt",
    subject: "Redefina sua senha no GoalRecall",
    preheader: "Use este link seguro para criar uma nova senha no GoalRecall.",
    eyebrow: "REDEFINIÇÃO DE SENHA",
    heading: "Redefina sua senha",
    greetingWithName: (name) => `Olá ${name},`,
    greetingGeneric: "Olá,",
    body: "Recebemos uma solicitação para redefinir a senha da sua conta no GoalRecall. Clique no botão abaixo para escolher uma nova senha.",
    ctaLabel: "Redefinir senha",
    fallbackLabel: "Se o botão não funcionar, copie e cole este link no seu navegador:",
    expiryNote: "Este link é de uso único e expirará em breve para sua segurança.",
    securityNote: "Se você não solicitou a redefinição de senha, ignore este e-mail; sua conta permanecerá inalterada.",
    footer: "GoalRecall — Seu registro profissional e vitrine de conquistas.",
  },
  fr: {
    lang: "fr",
    subject: "Réinitialisez votre mot de passe GoalRecall",
    preheader: "Utilisez ce lien sécurisé pour définir un nouveau mot de passe GoalRecall.",
    eyebrow: "RÉINITIALISATION DU MOT DE PASSE",
    heading: "Réinitialisez votre mot de passe",
    greetingWithName: (name) => `Bonjour ${name},`,
    greetingGeneric: "Bonjour,",
    body: "Nous avons reçu une demande de réinitialisation du mot de passe de votre compte GoalRecall. Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe.",
    ctaLabel: "Réinitialiser le mot de passe",
    fallbackLabel: "Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :",
    expiryNote: "Ce lien est à usage unique et expirera prochainement pour votre sécurité.",
    securityNote: "Si vous n'avez pas demandé cette réinitialisation, ignorez cet e-mail ; votre compte restera inchangé.",
    footer: "GoalRecall — Votre journal de réalisations professionnelles.",
  },
  de: {
    lang: "de",
    subject: "Setze dein GoalRecall-Passwort zurück",
    preheader: "Nutze diesen sicheren Link, um ein neues Passwort für GoalRecall festzulegen.",
    eyebrow: "PASSWORT ZURÜCKSETZEN",
    heading: "Passwort zurücksetzen",
    greetingWithName: (name) => `Hallo ${name},`,
    greetingGeneric: "Hallo,",
    body: "Wir haben eine Anfrage zum Zurücksetzen des Passworts für dein GoalRecall-Konto erhalten. Klicke auf die Schaltfläche unten, um ein neues Passwort zu wählen.",
    ctaLabel: "Passwort zurücksetzen",
    fallbackLabel: "Falls die Schaltfläche nicht funktioniert, kopiere diesen Link in deinen Browser:",
    expiryNote: "Dieser Link ist nur einmal gültig und läuft aus Sicherheitsgründen bald ab.",
    securityNote: "Wenn du kein Zurücksetzen angefordert hast, kannst du diese E-Mail ignorieren; dein Konto bleibt unverändert.",
    footer: "GoalRecall — Dein Karriere-Logbuch & Erfolgs-Showcase.",
  },
  ja: {
    lang: "ja",
    subject: "GoalRecall パスワードの再設定",
    preheader: "GoalRecall アカウントの新しいパスワードを設定するための安全なリンクです。",
    eyebrow: "パスワード再設定",
    heading: "パスワードを再設定する",
    greetingWithName: (name) => `${name} 様`,
    greetingGeneric: "こんにちは。",
    body: "GoalRecall アカウントのパスワード再設定リクエストを受け付けました。下のボタンをクリックして、新しいパスワードを設定してください。",
    ctaLabel: "パスワードを再設定する",
    fallbackLabel: "ボタンが機能しない場合は、次のリンクをブラウザにコピー＆ペーストしてください：",
    expiryNote: "セキュリティ保護のため、このリンクは1回限り有効で、まもなく無効になります。",
    securityNote: "パスワードの再設定をリクエストしていない場合は、このメールを無視してください。アカウントは変更されません。",
    footer: "GoalRecall — あなたのキャリアログ＆実績ショーケース。",
  },
};

const SUPPORTED_LOCALES = new Set<SupportedEmailLocale>(["es", "en", "pt", "fr", "de", "ja"]);

export function normalizeEmailLocale(raw?: unknown): SupportedEmailLocale {
  if (typeof raw !== "string") return "es";
  const base = raw.trim().toLowerCase().slice(0, 2) as SupportedEmailLocale;
  return SUPPORTED_LOCALES.has(base) ? base : "es";
}

export function getAuthEmailCopy(type: AuthEmailType, locale: SupportedEmailLocale): AuthEmailCopy {
  return type === "verifyEmail" ? VERIFY_EMAIL_COPY[locale] : RESET_PASSWORD_COPY[locale];
}

export type AuthEmailTemplateVariables = Record<string, string | number> & {
  LOCALE: SupportedEmailLocale;
  SUBJECT: string;
  BADGE: string;
  TITLE: string;
  GREETING: string;
  BODY: string;
  CTA_LABEL: string;
  ACTION_LINK: string;
  FALLBACK_NOTE: string;
  FOOTER: string;
};

function escapeHtmlValue(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Builds the localized variables map for Resend Templates, escaping displayName to prevent XSS. */
export function buildAuthEmailTemplateVariables(params: {
  type: AuthEmailType;
  locale: SupportedEmailLocale;
  actionLink: string;
  displayName?: string;
}): AuthEmailTemplateVariables {
  const copy = getAuthEmailCopy(params.type, params.locale);
  const safeName = params.displayName?.trim() ? escapeHtmlValue(params.displayName.trim()) : "";
  const greeting = safeName ? copy.greetingWithName(safeName) : copy.greetingGeneric;

  return {
    LOCALE: copy.lang,
    SUBJECT: copy.subject,
    BADGE: copy.eyebrow,
    TITLE: copy.heading,
    GREETING: greeting,
    BODY: copy.body,
    CTA_LABEL: copy.ctaLabel,
    ACTION_LINK: params.actionLink,
    FALLBACK_NOTE: copy.fallbackLabel,
    FOOTER: `${copy.expiryNote} ${copy.securityNote} · ${copy.footer}`,
  };
}
