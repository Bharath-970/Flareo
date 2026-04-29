import { Controller, Get, Param, ParseUUIDPipe, Post, Logger } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { CostSyncService } from './cost-sync.service';

@Controller('cost-sync')
export class CostSyncController {
  private readonly logger = new Logger(CostSyncController.name);

  constructor(
    private readonly costSyncService: CostSyncService,
  ) { }

  @Get('jobs')
  async getRecentJobs(@CurrentUser() user: JwtUser) {
    return this.costSyncService.getRecentJobs(user.organizationId);
  }

  @Post('accounts/:accountId/sync')
  @Roles(Role.ADMIN, Role.FINANCE)
  @Throttle({ default: { ttl: 3600000, limit: 2 } }) // 2 per hour
  async triggerSync(
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @CurrentUser() user: JwtUser,
  ) {
    try {
      await this.costSyncService.queueManualSync(accountId, user.organizationId);
      return { message: 'Sync started — check dashboard for results' };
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
