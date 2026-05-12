import { CacheModule } from '@nestjs/cache-manager';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { redisStore } from 'cache-manager-ioredis-yet';
import { CacheService } from './services/cache.service';
import { EncryptionService } from './services/encryption.service';

/**
 * SharedModule — @Global() module exposing cross-cutting services to the whole app.
 *
 * Cache backend: Redis via `cache-manager-ioredis-yet`.
 *  Key prefix `tripkar:` isolates app cache keys from BullMQ keys in the same DB.
 *  TTL default: redis.ttl config (3600 s). CacheService.set() converts s → ms.
 *  Redis failures are swallowed — the request falls through to the database,
 *  so a Redis outage degrades performance but never crashes the API.
 *
 * Cache TTL guide (enforced at each service call-site):
 *  user profile         300 s   — stale on profile update
 *  agency by id/slug    300 s   — stale on update / status change
 *  package by slug/id   120 s   — stale on update / unpublish
 *  subscription plans  3600 s   — mutated only by SUPER_ADMIN
 *  active subscription  300 s   — stale on checkout completion / cancellation
 *  admin dashboard       60 s   — counts shift every booking / approval
 *  analytics            300 s   — expensive aggregations, snapshotted by cron
 */
@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        store: redisStore,
        host: configService.get<string>('redis.host', 'localhost'),
        port: configService.get<number>('redis.port', 6379),
        password: configService.get<string>('redis.password') || undefined,
        db: configService.get<number>('redis.db', 0),
        ttl: configService.get<number>('redis.ttl', 3600) * 1000,
        keyPrefix: 'tripkar:',
      }),
    }),
  ],
  providers: [CacheService, EncryptionService],
  exports: [CacheService, EncryptionService, CacheModule],
})
export class SharedModule {}
