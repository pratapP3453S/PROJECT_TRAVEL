/**
 * EmailTemplateKey — every templated email the platform sends. Adding a new
 * one is: extend this union + add the case in the renderer + (optionally) a
 * helper on NotificationService. Consumers always reference the union, never
 * raw strings.
 */
export type EmailTemplateKey =
  | 'EMAIL_VERIFICATION_OTP'
  | 'PASSWORD_RESET_OTP'
  | 'LOGIN_2FA_OTP'
  | 'AGENCY_VERIFIED'
  | 'AGENCY_REJECTED'
  | 'AGENCY_DOCUMENT_REVIEWED';

/** Rendered shape — what the channel receives from the renderer. */
export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

/**
 * IEmailRenderer — turns a (template, vars) pair into a RenderedEmail.
 *
 * Today: inline TS templates (`InlineTemplateEmailRenderer`). Tomorrow:
 * MJML-compiled templates, react-email, Mustache from disk. Swappable via
 * the EMAIL_RENDERER token.
 *
 * Implementations MUST throw if `template` is unknown — callers rely on the
 * exception (rather than rendering an empty subject) to surface the bug.
 */
export interface IEmailRenderer {
  render(template: EmailTemplateKey, vars: Record<string, unknown>): RenderedEmail;
}
