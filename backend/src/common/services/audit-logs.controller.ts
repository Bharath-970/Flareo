import { Controller, Get, Query, ParseIntPipe, DefaultValuePipe } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, JwtUser } from '../decorators/current-user.decorator';

@Controller('audit-logs')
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
