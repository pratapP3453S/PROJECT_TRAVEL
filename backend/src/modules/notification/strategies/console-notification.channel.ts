import { Injectable, Logger } from '@nestjs/common';
import {
  INotificationChannel,
  NotificationMessage,
} from '../interfaces/notification-channel.interface';
import { NOTIFICATION_DEFAULTS } from '../constants/notification.constants';

/**
 * ConsoleNotificationChannel — default INotificationChannel.
 *
 * Logs the rendered message to the server console with a clear, scannable
 * banner. Designed for local development, CI smoke tests, and any deployment
 * where a real email provider is not yet wired.
 *
 * Why this is the default:
 *  We want every auth flow (verify-email, forgot-password, 2FA) to be testable
 *  end-to-end on a fresh checkout — no SMTP credentials, no ngrok, no provider
 *  account. The OTP shows up in the terminal where `pnpm start:dev` is running.
 *
 * Production swap:
 *  Set `NOTIFICATION_CHANNEL_MODE=smtp` (or `ses`) and `SesNotificationChannel`
 *  / `SmtpNotificationChannel` will be wired by NotificationModule.forRoot().
 *  No consumer changes.
 */
@Injectable()
export class ConsoleNotificationChannel implements INotificationChannel {
  readonly name = 'console';
  private readonly logger = new Logger('Notification:Console');

  async send(message: NotificationMessage): Promise<void> {
    const from = message.from ?? NOTIFICATION_DEFAULTS.DEFAULT_FROM;
    const banner = '─'.repeat(72);
    const lines = [
      '',
      banner,
      `📧  ${NOTIFICATION_DEFAULTS.PRODUCT_NAME} — outbound notification (console adapter)`,
      `From   : ${from}`,
      `To     : ${message.to}`,
      `Subject: ${message.subject}`,
      message.tags?.length ? `Tags   : ${message.tags.join(', ')}` : null,
      banner,
      message.text,
      banner,
      '',
    ].filter((l): l is string => l !== null);
    // Single log call so timestamp prefix appears once, not per-line.
    this.logger.log(lines.join('\n'));
  }
}
