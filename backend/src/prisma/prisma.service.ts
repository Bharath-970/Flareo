import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(private readonly configService: ConfigService) {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
      datasources: {
        db: {
          url: configService.get<string>('database.url'),
        },
      },
    });

    // Log slow queries (> 1 second)
    this.$on('query' as never, (e: { duration: number; query: string }) => {
      if (e.duration > 1000) {
        this.logger.warn(
          `Slow query detected (${e.duration}ms): ${e.query.substring(0, 200)}`,
        );
      }
    });

    this.$on('error' as never, (e: { message: string }) => {
      this.logger.error(`Prisma error: ${e.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    const queryTimeout = this.configService.get<number>(
      'database.queryTimeout',
      20000,
    );

    // Apply query timeout middleware
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore – $use is available at runtime; Prisma types incomplete until schema is generated
    this.$use(async (params: { model?: string; action: string }, next: (p: unknown) => Promise<unknown>) => {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                `Query timeout: ${params.model}.${params.action} exceeded ${queryTimeout}ms`,
              ),
            ),
          queryTimeout,
        ),
      );

      return Promise.race([next(params), timeoutPromise]);
    });

    try {
      await this.$connect();
      this.logger.log('Database connected successfully');
    } catch (err) {
      this.logger.error(`Database connection failed: ${(err as Error).message}`);
      // In production, fail-fast so container orchestrators can restart
      if (process.env['NODE_ENV'] === 'production') {
        this.logger.error('Exiting — database is required for production operation');
        process.exit(1);
      }
      this.logger.warn('App will start but database queries will fail until connection is established');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }
}
