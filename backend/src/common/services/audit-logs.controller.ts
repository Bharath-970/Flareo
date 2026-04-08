import { Controller, Get, Query, ParseIntPipe, DefaultValuePipe, UseGuards } from '@nestjs/common';
import { PlanTier } from '@flareo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, JwtUser } from '../decorators/current-user.decorator';
import { RequireTier } from '../decorators/require-tier.decorator';
import { TierGuard } from '../guards/tier.guard';

@Controller('audit-logs')
@UseGuards(TierGuard)
@RequireTier(PlanTier.PROFESSIONAL)
export class AuditLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(
    @CurrentUser() user: JwtUser,
    @Query('page', new DefaultValuePipe(0), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    const safeLimit = Math.min(limit, 100);
    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { organizationId: user.organizationId },
        orderBy: { createdAt: 'desc' },
        skip: page * safeLimit,
        take: safeLimit,
        include: {
          user: { select: { firstName: true, lastName: true, avatarUrl: true } },
        },
      }),
      this.prisma.auditLog.count({ where: { organizationId: user.organizationId } }),
    ]);
    return { logs, total, page, limit: safeLimit };
  }
}
