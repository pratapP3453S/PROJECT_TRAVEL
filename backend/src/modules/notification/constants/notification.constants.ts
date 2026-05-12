/**
 * Notification module — DI tokens and feature constants.
 *
 * Two strategy axes are exposed:
 *   • NOTIFICATION_CHANNEL  → how the message physically leaves the server
 *   • EMAIL_RENDERER        → how a (template, vars) becomes the final HTML/text
 *
 * Adding a real email provider (SES, SendGrid, Postmark) is a class + a
 * registry entry — `NotificationService` and every consumer stay untouched.
 */
export const NOTIFICATION_CHANNEL = Symbol('NOTIFICATION_CHANNEL');
export const EMAIL_RENDERER = Symbol('EMAIL_RENDERER');

export type NotificationChannelMode = 'console' | 'smtp' | 'ses';
export type EmailRendererMode = 'inline-template';

export const NOTIFICATION_DEFAULTS = {
  /** Default "from" address used when channel does not override it. */
  DEFAULT_FROM: 'noreply@tripkar.local',
  /** Display name used by the console adapter. */
  PRODUCT_NAME: 'TripKar',
} as const;
