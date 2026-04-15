import { Controller, Get, Param, ParseUUIDPipe, Post, Logger } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role, CloudProvider } from '@flareo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { subDays } from 'date-fns';

export const COST_SYNC_QUEUE = 'cost-sync';

@Controller('cost-sync')
export class CostSyncController {
  private readonly logger = new Logger(CostSyncController.name);
  
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(COST_SYNC_QUEUE) private readonly syncQueue: Queue,
  ) { }

  @Get('jobs')
  async getRecentJobs(@CurrentUser() user: JwtUser) {
    const jobs = await this.prisma.syncJob.findMany({
      where: {
        cloudAccount: {
          organizationId: user.organizationId,
        },
      },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
        cloudAccount: {
          select: {
            name: true,
            provider: true,
          },
        },
      },
      orderBy: [
        { startedAt: 'desc' },
        { createdAt: 'desc' },
      ],
      take: 25,
    });

    return jobs;
  }

  @Post('accounts/:accountId/sync')
  @Roles(Role.ADMIN, Role.FINANCE)
  @Throttle({ default: { ttl: 3600000, limit: 2 } }) // 2 per hour
  async triggerSync(
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @CurrentUser() user: JwtUser,
  ) {
    try {
      const account = await this.prisma.cloudAccount.findFirst({
        where: { id: accountId, organizationId: user.organizationId, isActive: true },
        select: { id: true, organizationId: true, provider: true },
      });

      if (!account) throw new NotFoundException('Cloud account not found');

      const startDate = subDays(new Date(), 30);
      const endDate = new Date();

      // Enqueue instead of blocking HTTP request
      const jobId = `manual-sync-${account.id}-${Date.now()}`;
      await this.syncQueue.add(
        {
          cloudAccountId: account.id,
          organizationId: account.organizationId,
          provider: account.provider as CloudProvider,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        { jobId, attempts: 3, backoff: { type: 'exponential', delay: 10000 } },
      );

      return { message: 'Sync queued — check dashboard for results' };
    } catch (error) {
      // Log the full error for debugging
      this.logger.error(
        `Failed to queue sync for account ${accountId}: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}
