import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { SentryModule } from '@sentry/nestjs/setup';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { BullModule } from '@nestjs/bull';

import { appConfig, appConfigSchema } from './config/app.config';
import { databaseConfig, databaseConfigSchema } from './config/database.config';
import { jwtConfig, jwtConfigSchema } from './config/jwt.config';
import { encryptionConfig, encryptionConfigSchema } from './config/encryption.config';
import { razorpayConfig, razorpayConfigSchema } from './config/razorpay.config';
import { sendgridConfig, sendgridConfigSchema } from './config/sendgrid.config';
import { redisConfig, redisConfigSchema } from './config/redis.config';

import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';

import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { CloudAccountsModule } from './modules/cloud-accounts/cloud-accounts.module';
import { CostSyncModule } from './modules/cost-sync/cost-sync.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RecommendationsModule } from './modules/recommendations/recommendations.module';
import { BudgetsModule } from './modules/budgets/budgets.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { BillingModule } from './modules/billing/billing.module';
import { ReportsModule } from './modules/reports/reports.module';
import { CloudActionsModule } from './modules/cloud-actions/cloud-actions.module';
import { HealthModule } from './modules/health/health.module';
import { AuditLogModule } from './common/services/audit-log.module';

import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ThrottlerGuard } from '@nestjs/throttler';

import * as Joi from 'joi';

@Module({
  imports: [
    // ─── Config ────────────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        jwtConfig,
        encryptionConfig,
        razorpayConfig,
        sendgridConfig,
        redisConfig,
      ],
      validationSchema: appConfigSchema
        .concat(databaseConfigSchema)
        .concat(jwtConfigSchema)
        .concat(encryptionConfigSchema)
        .concat(razorpayConfigSchema)
        .concat(sendgridConfigSchema)
        .concat(Joi.object(redisConfigSchema)),
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),

    // ─── Rate Limiting (In-memory) ────────────────────────────────────────
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: 60000,   // 1 minute
        limit: 100,   // 100 requests per minute per IP
      },
    ]),

    // ─── Redis & Bull ─────────────────────────────────────────────────────
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>('redis.url');
        if (!redisUrl) return { redis: {} };

        try {
          const url = new URL(redisUrl);
          const isUpstash = url.hostname.includes('upstash.io');
          const isTLS = url.protocol === 'rediss:' || isUpstash;

          return {
            redis: {
              host: url.hostname,
              port: parseInt(url.port, 10) || 6379,
              username: url.username || 'default',
              password: url.password,
              tls: isTLS ? { rejectUnauthorized: false } : undefined,
              maxRetriesPerRequest: null,
            },
          };
        } catch (err) {
          // Fallback to simple string if URL parsing fails
          return { redis: redisUrl };
        }
      },
    }),

    // ─── Cron Scheduling ──────────────────────────────────────────────────
    ScheduleModule.forRoot(),

    // ─── Event Emitter ────────────────────────────────────────────────────
    EventEmitterModule.forRoot(),

    // ─── Sentry ───────────────────────────────────────────────────────────
    SentryModule.forRoot(),

    // ─── Infrastructure ───────────────────────────────────────────────────
    PrismaModule,
    RedisModule,
    AuditLogModule,

    // ─── Feature Modules ──────────────────────────────────────────────────
    AuthModule,
    UsersModule,
    OrganizationsModule,
    CloudAccountsModule,
    CostSyncModule,
    AnalyticsModule,
    RecommendationsModule,
    CloudActionsModule,
    BudgetsModule,
    NotificationsModule,
    BillingModule,
    ReportsModule,
    HealthModule,
  ],
  providers: [
    // Global rate limiting — ThrottlerGuard must be first so it runs before auth
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Global JWT guard — all routes protected unless @Public()
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // Global RBAC guard — enforces @Roles() decorator
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule { }
