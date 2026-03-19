import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(@CurrentUser() user: JwtUser) {
    return this.prisma.notification.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: JwtUser) {
    const count = await this.prisma.notification.count({
      where: { organizationId: user.organizationId, isRead: false },
    });
    return { count };
  }

  @Post(':id/read')
  async markRead(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.prisma.notification.updateMany({
      where: { id, organizationId: user.organizationId },
      data: { isRead: true },
    });
    return { message: 'Marked as read' };
  }

  @Post('read-all')
  async markAllRead(@CurrentUser() user: JwtUser) {
    await this.prisma.notification.updateMany({
      where: { organizationId: user.organizationId, isRead: false },
      data: { isRead: true },
    });
    return { message: 'All notifications marked as read' };
  }
}
