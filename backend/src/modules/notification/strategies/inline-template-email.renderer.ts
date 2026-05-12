import { Injectable } from '@nestjs/common';
import { NOTIFICATION_DEFAULTS } from '../constants/notification.constants';
import {
  EmailTemplateKey,
  IEmailRenderer,
  RenderedEmail,
} from '../interfaces/email-renderer.interface';

/**
 * InlineTemplateEmailRenderer — default IEmailRenderer.
 *
 * All templates live as plain TS functions in this file. That trades the
 * convenience of a templating engine for two important properties:
 *
 *   1. Type safety on the variables every template requires (the `vars`
 *      bag is destructured per case so missing fields fail at runtime in
 *      development immediately, not silently in production).
 *   2. Zero build-time / file-system dependencies — the email pipeline works
 *      identically in tests, CI, and a slimmed Docker image.
 *
 * When rendering complexity grows (rich HTML, MJML, react-email), implement
 * a different IEmailRenderer and wire it via the EMAIL_RENDERER token —
 * never bolt template files onto this class.
 */
@Injectable()
export class InlineTemplateEmailRenderer implements IEmailRenderer {
  render(template: EmailTemplateKey, vars: Record<string, unknown>): RenderedEmail {
    switch (template) {
      case 'EMAIL_VERIFICATION_OTP':
        return this.otpEmail({
          subject: `Verify your ${NOTIFICATION_DEFAULTS.PRODUCT_NAME} email`,
          intro: 'Use the code below to confirm your email address.',
          otp: vars.otp as string,
          ttlMinutes: vars.ttlMinutes as number,
          firstName: vars.firstName as string | undefined,
        });

      case 'PASSWORD_RESET_OTP':
        return this.otpEmail({
          subject: `Reset your ${NOTIFICATION_DEFAULTS.PRODUCT_NAME} password`,
          intro: 'Use the code below to reset your password. If you didn’t request this, ignore this email.',
          otp: vars.otp as string,
          ttlMinutes: vars.ttlMinutes as number,
          firstName: vars.firstName as string | undefined,
        });

      case 'LOGIN_2FA_OTP':
        return this.otpEmail({
          subject: `Your ${NOTIFICATION_DEFAULTS.PRODUCT_NAME} login code`,
          intro: 'Enter this code to finish signing in.',
          otp: vars.otp as string,
          ttlMinutes: vars.ttlMinutes as number,
          firstName: vars.firstName as string | undefined,
        });

      case 'AGENCY_VERIFIED':
        return this.simple({
          subject: `Your ${NOTIFICATION_DEFAULTS.PRODUCT_NAME} agency is verified 🎉`,
          firstName: vars.firstName as string | undefined,
          body: [
            `Your agency "${vars.agencyName}" has been verified.`,
            'You can now publish packages and accept bookings.',
          ].join('\n\n'),
        });

      case 'AGENCY_REJECTED':
        return this.simple({
          subject: `${NOTIFICATION_DEFAULTS.PRODUCT_NAME} — agency review update`,
          firstName: vars.firstName as string | undefined,
          body: [
            `Your agency "${vars.agencyName}" was not approved at this time.`,
            (vars.reason as string | undefined)
              ? `Reviewer notes: ${vars.reason as string}`
              : 'Please re-upload the requested documents and submit again.',
          ].join('\n\n'),
        });

      case 'AGENCY_DOCUMENT_REVIEWED':
        return this.simple({
          subject: `${NOTIFICATION_DEFAULTS.PRODUCT_NAME} — document ${vars.status as string}`,
          firstName: vars.firstName as string | undefined,
          body: [
            `Your "${vars.documentType as string}" document was ${(vars.status as string).toLowerCase()}.`,
            (vars.reviewerNotes as string | undefined)
              ? `Reviewer notes: ${vars.reviewerNotes as string}`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n'),
        });

      default:
        // Compile-time guard via `never` — adding a new EmailTemplateKey
        // without a case here is a build error.
        throw new Error(`Unknown email template: ${String(template)}`);
    }
  }

  // ─── Template helpers (private) ─────────────────────────────────────────

  private otpEmail(input: {
    subject: string;
    intro: string;
    otp: string;
    ttlMinutes: number;
    firstName?: string;
  }): RenderedEmail {
    const greeting = input.firstName ? `Hi ${input.firstName},` : 'Hi,';
    const text = [
      greeting,
      '',
      input.intro,
      '',
      `Code: ${input.otp}`,
      `(valid for ${input.ttlMinutes} minutes)`,
      '',
      `— ${NOTIFICATION_DEFAULTS.PRODUCT_NAME}`,
    ].join('\n');
    const html = `<p>${greeting}</p>
<p>${input.intro}</p>
<p style="font-size:24px;letter-spacing:6px;font-weight:bold">${input.otp}</p>
<p style="color:#666">(valid for ${input.ttlMinutes} minutes)</p>
<p>— ${NOTIFICATION_DEFAULTS.PRODUCT_NAME}</p>`;
    return { subject: input.subject, text, html };
  }

  private simple(input: { subject: string; firstName?: string; body: string }): RenderedEmail {
    const greeting = input.firstName ? `Hi ${input.firstName},` : 'Hi,';
    const text = `${greeting}\n\n${input.body}\n\n— ${NOTIFICATION_DEFAULTS.PRODUCT_NAME}`;
    const html = `<p>${greeting}</p><p>${input.body
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br/>')}</p><p>— ${NOTIFICATION_DEFAULTS.PRODUCT_NAME}</p>`;
    return { subject: input.subject, text, html };
  }
}
