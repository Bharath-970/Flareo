import { Controller, Get, Query, ParseIntPipe, DefaultValuePipe } from '@nestjs/common';
import { PlanTier, Role } from '@flareo/shared';
import { subDays } from 'date-fns';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, JwtUser } from '../decorators/current-user.decorator';
import { Roles } from '../decorators/roles.decorator';

const STARTER_RETENTION_DAYS = 7;
const PROFESSIONAL_RETENTION_DAYS = 90;
const STARTER_MAX_ROWS = 300;

@Controller('audit-logs')
@Roles(Role.ADMIN)
export class AuditLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(
    @CurrentUser() user: JwtUser,
    @Query('page', new DefaultValuePipe(0), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @Query('action') action?: string,
    @Query('resourceType') resourceType?: string,
  ) {
    const safeLimit = Math.min(limit, 100);
    const skip = Math.max(0, page) * safeLimit;
    const actionFilter = action?.trim();
    const resourceTypeFilter = resourceType?.trim();

    const subscription = await this.prisma.subscription.findUnique({
      where: { organizationId: user.organizationId },
      select: { tier: true },
    });

    const tier = subscription?.tier ?? PlanTier.STARTER;
    const retentionStart =
      tier === PlanTier.STARTER
        ? subDays(new Date(), STARTER_RETENTION_DAYS)
        : tier === PlanTier.PROFESSIONAL
          ? subDays(new Date(), PROFESSIONAL_RETENTION_DAYS)
          : undefined;
    const filtersEnabled = tier !== PlanTier.STARTER;
    const maxRows = tier === PlanTier.STARTER ? STARTER_MAX_ROWS : null;

    const where = {
      organizationId: user.organizationId,
      ...(retentionStart ? { createdAt: { gte: retentionStart } } : {}),
      ...(filtersEnabled && actionFilter
        ? { action: { contains: actionFilter, mode: 'insensitive' as const } }
        : {}),
      ...(filtersEnabled && resourceTypeFilter
        ? { resourceType: { contains: resourceTypeFilter, mode: 'insensitive' as const } }
        : {}),
    };

    const totalAvailable = await this.prisma.auditLog.count({ where });
    const total = maxRows === null ? totalAvailable : Math.min(totalAvailable, maxRows);
    const remainingRows = Math.max(0, total - skip);
    const take = Math.min(safeLimit, remainingRows);

    const logs = take > 0
      ? await this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          user: { select: { firstName: true, lastName: true, avatarUrl: true } },
        },
      })
      : [];

    return {
      logs,
      total,
      page,
      limit: safeLimit,
      tier,
      retentionDays:
        tier === PlanTier.STARTER
          ? STARTER_RETENTION_DAYS
          : tier === PlanTier.PROFESSIONAL
            ? PROFESSIONAL_RETENTION_DAYS
            : null,
      maxRows,
      filtersEnabled,
    };
  }
}
