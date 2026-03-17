import { Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CostSyncService } from './cost-sync.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { CloudProvider } from '@flareo/shared';
import { subDays } from 'date-fns';

@Controller('cost-sync')
export class CostSyncController {
  constructor(
    private readonly costSyncService: CostSyncService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('accounts/:accountId/sync')
  @Roles(Role.ADMIN, Role.FINANCE)
  @Throttle({ default: { ttl: 3600000, limit: 2 } }) // 2 per hour
  async triggerSync(
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @CurrentUser() user: JwtUser,
  ) {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id: accountId, organizationId: user.organizationId, isActive: true },
      select: { id: true, organizationId: true, provider: true },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    const startDate = subDays(new Date(), 30);
    const endDate = new Date();

    await this.costSyncService.syncAccount(
      { ...account, provider: account.provider as CloudProvider },
      startDate,
      endDate,
    );

    return { message: 'Sync triggered successfully' };
  }
}
