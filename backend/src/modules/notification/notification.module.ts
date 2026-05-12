import { DynamicModule, Global, Module, Provider, Type } from '@nestjs/common';
import {
  EMAIL_RENDERER,
  EmailRendererMode,
  NOTIFICATION_CHANNEL,
  NotificationChannelMode,
} from './constants/notification.constants';
import { IEmailRenderer } from './interfaces/email-renderer.interface';
import { INotificationChannel } from './interfaces/notification-channel.interface';
import { NotificationService } from './notification.service';
import { ConsoleNotificationChannel } from './strategies/console-notification.channel';
import { InlineTemplateEmailRenderer } from './strategies/inline-template-email.renderer';

/**
 * Notification strategy registries — the OCP extension surface.
 *
 *   • NOTIFICATION_CHANNEL_MODE → console (default), smtp, ses
 *   • EMAIL_RENDERER_MODE       → inline-template (default)
 *
 * Adding a real provider:
 *   1. Implement INotificationChannel under ./strategies/<name>.channel.ts
 *   2. Add ONE entry to CHANNEL_REGISTRY below
 *   3. Set NOTIFICATION_CHANNEL_MODE=<name> in the target environment
 *
 * NotificationService and every consumer stay untouched.
 *
 * Note: smtp / ses entries below are intentionally absent — wiring them in is
 * the moment to also configure the provider's SDK + env validation. Until
 * then, a misconfigured env value fails fast with a clear error message.
 */
type ChannelClass = Type<INotificationChannel>;
type RendererClass = Type<IEmailRenderer>;

const CHANNEL_REGISTRY: Partial<Record<NotificationChannelMode, ChannelClass>> = {
  console: ConsoleNotificationChannel,
  // smtp: SmtpNotificationChannel,
  // ses:  SesNotificationChannel,
};

const RENDERER_REGISTRY: Record<EmailRendererMode, RendererClass> = {
  'inline-template': InlineTemplateEmailRenderer,
};

/**
 * NotificationModule — global module so any feature can `inject` NotificationService
 * without re-importing this module everywhere. The notification service is
 * cross-cutting (auth, agency, admin, future booking events) so the @Global
 * decorator keeps wiring boilerplate out of every consuming module.
 */
@Global()
@Module({})
export class NotificationModule {
  static forRoot(): DynamicModule {
    const channelMode = (process.env.NOTIFICATION_CHANNEL_MODE ||
      'console') as NotificationChannelMode;
    const ChannelClass = CHANNEL_REGISTRY[channelMode];
    if (!ChannelClass) {
      throw new Error(
        `NotificationModule: no channel registered for NOTIFICATION_CHANNEL_MODE="${channelMode}". ` +
          `Supported: ${Object.keys(CHANNEL_REGISTRY).join(', ')}.`,
      );
    }

    const rendererMode = (process.env.EMAIL_RENDERER_MODE ||
      'inline-template') as EmailRendererMode;
    const RendererClass = RENDERER_REGISTRY[rendererMode];
    if (!RendererClass) {
      throw new Error(
        `NotificationModule: no renderer registered for EMAIL_RENDERER_MODE="${rendererMode}". ` +
          `Supported: ${Object.keys(RENDERER_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      ChannelClass,
      RendererClass,
      NotificationService,
      { provide: NOTIFICATION_CHANNEL, useExisting: ChannelClass },
      { provide: EMAIL_RENDERER, useExisting: RendererClass },
    ];

    return {
      module: NotificationModule,
      providers,
      exports: [NotificationService, NOTIFICATION_CHANNEL, EMAIL_RENDERER],
    };
  }

  static register(): DynamicModule {
    return NotificationModule.forRoot();
  }
}
