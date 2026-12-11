# P1: Migrar correos de autenticación a Resend Templates (`email-verification`)

## Contexto y Objetivo
Actualizar el envío de correos de autenticación (`verifyEmail` y `resetPassword`) en GoalRecall para utilizar la plantilla publicada en **Resend Templates** (`email-verification`, configurable vía `RESEND_TEMPLATE_AUTH_ID`) en lugar del HTML embebido en `functions/src/email/templates.ts`, manteniendo intacto el sistema `i18n` (`es`, `en`, `pt`, `fr`, `de`, `ja`), la seguridad y el fallback en texto plano (`text`) para el emulador local.

## Impacto Técnico
- **Archivos modificados:**
  - `functions/src/email/i18n.ts`: Exponer `AuthEmailTemplateVariables` y `buildAuthEmailTemplateVariables(...)` con las claves exactas esperadas por Resend (`LOCALE`, `SUBJECT`, `BADGE`, `TITLE`, `GREETING`, `BODY`, `CTA_LABEL`, `ACTION_LINK`, `FALLBACK_NOTE`, `FOOTER`), escapando `displayName` en `GREETING` para prevenir XSS.
  - `functions/src/email/sendAuthEmail.ts`: Usar `template: { id: templateId, variables }` en `resend.emails.send(...)` omitiendo `html` y `text` (por exclusividad mutua en `resend@6.43.2`), manteniendo `from`, `to`, `subject` y el fallback a consola con `renderAuthEmail` en emulador local.
- **Seguridad y DX:**
  - Se conservan `defineSecret("RESEND_API_KEY")`, reescritura determinista de `actionLink` a `https://goalrecall.com`, rate-limiting con TTL en `authEmailRateLimits` y anti-enumeración en `resetPassword`.

## Plan de Pasos
1. Actualizar `functions/src/email/i18n.ts` para exportar la interfaz `AuthEmailTemplateVariables` y el helper `buildAuthEmailTemplateVariables`.
2. Actualizar `functions/src/email/sendAuthEmail.ts` para resolver `RESEND_TEMPLATE_AUTH_ID || "email-verification"` y enviar el correo mediante `resend.emails.send` con `template: { id, variables }`, conservando el fallback de consola en emulador con `renderAuthEmail` (`text`).
3. Validar compilación y tipos con `npm --prefix functions run build`, `npx tsc --noEmit` y `npx vite build`.
4. Desplegar `functions:sendAuthEmail` en `goalrecall-bb4d0` y mover este plan a `docs/issues/done/`.

## Criterios de Aceptación
- `npm --prefix functions run build`, `npx tsc --noEmit` y `npx vite build` finalizan con cero errores.
- `sendAuthEmail` envía `template.id` (`RESEND_TEMPLATE_AUTH_ID || "email-verification"`) y todas las variables localizadas sin `html` ni `text` en producción.
- Despliegue exitoso de `functions:sendAuthEmail` en `goalrecall-bb4d0`.
