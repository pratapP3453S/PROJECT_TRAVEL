import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  EMAIL_RENDERER,
  NOTIFICATION_CHANNEL,
} from './constants/notification.constants';
import {
  EmailTemplateKey,
  IEmailRenderer,
} from './interfaces/email-renderer.interface';
import { INotificationChannel } from './interfaces/notification-channel.interface';

/**
 * NotificationService — facade over the email pipeline.
 *
 * Responsibility:
 *  Renders a (template, vars) pair into a `RenderedEmail` via IEmailRenderer,
 *  then ships it through the active INotificationChannel. Consumers (auth,
 *  agency, admin) call typed helpers like `sendEmailVerificationOtp(...)` so
 *  the variable bag for each template is enforced at the call site.
 *
 * Failures are intentionally NOT swallowed — if the channel throws, the
 * caller decides what to do (typically: surface a 503 or an audited warning).
 *
 * Used by: AuthService (OTP delivery), AgencyService (verification updates),
 *          AdminService (decision notifications).
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @Inject(NOTIFICATION_CHANNEL) private readonly channel: INotificationChannel,
    @Inject(EMAIL_RENDERER) private readonly renderer: IEmailRenderer,
  ) {}

  // ─── Typed helpers (call these, not `send` directly) ────────────────────

  sendEmailVerificationOtp(input: {
    to: string;
    firstName?: string;
    otp: string;
    ttlMinutes: number;
  }) {
    return this.dispatch('EMAIL_VERIFICATION_OTP', input.to, input, ['auth', 'verify-email']);
  }

  sendPasswordResetOtp(input: {
    to: string;
    firstName?: string;
    otp: string;
    ttlMinutes: number;
  }) {
    return this.dispatch('PASSWORD_RESET_OTP', input.to, input, ['auth', 'password-reset']);
  }

  sendLogin2faOtp(input: { to: string; firstName?: string; otp: string; ttlMinutes: number }) {
    return this.dispatch('LOGIN_2FA_OTP', input.to, input, ['auth', '2fa']);
  }

  sendAgencyVerified(input: { to: string; firstName?: string; agencyName: string }) {
    return this.dispatch('AGENCY_VERIFIED', input.to, input, ['agency', 'verified']);
  }

  sendAgencyRejected(input: {
    to: string;
    firstName?: string;
    agencyName: string;
    reason?: string;
  }) {
    return this.dispatch('AGENCY_REJECTED', input.to, input, ['agency', 'rejected']);
  }

  sendAgencyDocumentReviewed(input: {
    to: string;
    firstName?: string;
    documentType: string;
    status: 'APPROVED' | 'REJECTED';
    reviewerNotes?: string;
  }) {
    return this.dispatch('AGENCY_DOCUMENT_REVIEWED', input.to, input, ['agency', 'document']);
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  private async dispatch(
    template: EmailTemplateKey,
    to: string,
    vars: Record<string, unknown>,
    tags: string[],
  ): Promise<void> {
    const rendered = this.renderer.render(template, vars);
    try {
      await this.channel.send({ to, ...rendered, tags });
    } catch (err) {
      // Log the channel name + template for diagnosis. We re-throw so callers
      // can decide whether to fail loudly or quietly (e.g. password reset
      // typically returns 200 even if delivery failed, to avoid email-existence
      // probes — that decision belongs to AuthService, not here).
      this.logger.error(
        `Notification dispatch failed via channel="${this.channel.name}" template="${template}" to="${to}"`,
        err as Error,
      );
      throw err;
    }
  }
}
