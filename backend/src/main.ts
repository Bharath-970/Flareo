import * as Sentry from '@sentry/nestjs';
import { nodeProfilingIntegration } from '@sentry/profiling-node';

// Sentry must be initialized before anything else
if (process.env['SENTRY_DSN']) {
  Sentry.init({
    dsn: process.env['SENTRY_DSN'],
    environment: process.env['NODE_ENV'] ?? 'development',
    integrations: [nodeProfilingIntegration()],
    tracesSampleRate: process.env['NODE_ENV'] === 'production' ? 0.2 : 1.0,
    profilesSampleRate: 1.0,
  });
}

import { NestFactory, Reflector } from '@nestjs/core';
import { json, urlencoded } from 'express';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const cookieParser = require('cookie-parser') as () => ReturnType<typeof import('cookie-parser')>;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const compression = require('compression') as () => ReturnType<typeof import('compression')>;
import { ValidationPipe, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { SanitizationPipe } from './common/pipes/sanitization.pipe';

async function bootstrap(): Promise<void> {
  const IS_PROD = process.env['NODE_ENV'] === 'production';

  // Trust Railway/Vercel reverse proxy so req.ip returns the real client IP
  process.env['TRUST_PROXY'] = IS_PROD ? '1' : '0';

  const app = await NestFactory.create(AppModule, {
    logger: IS_PROD ? ['error', 'warn'] : ['error', 'warn', 'log', 'debug'],
    bufferLogs: true,
  });

  const isDev = !IS_PROD;

  // ─── Middleware Initialization ──────────────────────────────────────────────
  // cookieParser must be registered before any guards or pipes that use cookies
  app.use(cookieParser());

  // Trust reverse proxy when deployed (Railway/Vercel)
  if (IS_PROD) {
    const expressApp = app.getHttpAdapter().getInstance() as import('express').Application;
    expressApp.set('trust proxy', 1);
  }

  // ─── Security Headers ───────────────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          scriptSrc: ["'self'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      frameguard: { action: 'deny' },
      noSniff: true,
      xssFilter: true,
    }),
  );

  // ─── CORS ───────────────────────────────────────────────────────────────────
  const configuredOrigins = process.env['ALLOWED_ORIGINS']
    ? process.env['ALLOWED_ORIGINS'].split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  const requiredProdOrigins = ['https://www.flareo.in', 'https://flareo.in', 'https://app.flareo.in'];
  const requiredDevOrigins = ['http://localhost:3001', 'http://localhost:3000'];

  const allowedOrigins = isDev
    ? Array.from(new Set([...requiredDevOrigins, ...configuredOrigins]))
    : Array.from(new Set([...requiredProdOrigins, ...configuredOrigins]));

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    exposedHeaders: [
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
      'Retry-After',
    ],
  });

  // ─── API Prefix & Versioning ────────────────────────────────────────────────
  // ─── API Prefix — Unified path for production stability ──────────────────────
  app.setGlobalPrefix('api/v1');

  // ─── Global Pipes — sanitization runs first, then validation ────────────────
  app.useGlobalPipes(
    new SanitizationPipe(),          // strip HTML + block SQLi/XSS on all inputs
    new ValidationPipe({
      whitelist: true,               // strip unknown fields
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      stopAtFirstError: false,
    }),
  );

  // ─── Global Filters, Interceptors ───────────────────────────────────────────
  const reflector = app.get(Reflector);
  void reflector; // used by guards registered in modules

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  // ─── Compression (gzip responses) ────────────────────────────────────────────
  app.use(compression());

  // ─── Request Size Limits ─────────────────────────────────────────────────────
  // Capture rawBody for webhook signature verification (Razorpay)
  app.use(json({ limit: '1mb', verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
  app.use(urlencoded({ extended: true, limit: '1mb', verify: (req: any, _res, buf) => { req.rawBody = buf; } }));

  const port = parseInt(process.env['PORT'] ?? '3000', 10);
  await app.listen(port);

  console.log(`Flareo API running on: http://localhost:${port}/api`);
  console.log(`Environment: ${process.env['NODE_ENV'] ?? 'development'}`);
}

bootstrap().catch((err) => {
  console.error('Failed to start application:', err);
  process.exit(1);
});
