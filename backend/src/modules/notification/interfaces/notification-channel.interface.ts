/**
 * NotificationMessage — a fully-rendered, ready-to-send envelope.
 *
 * The renderer produces this; the channel ships it. Keeping the shape stable
 * decouples *what* we send from *how* it leaves the server, which is the
 * whole point of the channel/renderer split.
 */
export interface NotificationMessage {
  to: string;
  subject: string;
  /** Plain-text body — always present so terminal-only channels work. */
  text: string;
  /** Optional HTML body — used by SMTP / SES style channels. */
  html?: string;
  /** Optional override; channel uses NOTIFICATION_DEFAULTS.DEFAULT_FROM otherwise. */
  from?: string;
  /** Free-form tags for analytics / observability (channel may ignore). */
  tags?: string[];
}

/**
 * INotificationChannel — strategy that physically delivers a message.
 *
 * Implementations:
 *   • ConsoleNotificationChannel  — default; logs to stdout (dev / CI).
 *   • SmtpNotificationChannel     — production stub (placeholder).
 *   • SesNotificationChannel      — production stub (placeholder).
 *
 * The interface is intentionally async + idempotent: the caller treats
 * "the channel returned without throwing" as success and never retries on
 * its own. Retry policy belongs to the channel implementation.
 */
export interface INotificationChannel {
  /** Human-friendly identifier for logs / metrics ("console", "smtp", …). */
  readonly name: string;

  send(message: NotificationMessage): Promise<void>;
}
