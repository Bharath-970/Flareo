import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CloudActionsService } from './cloud-actions.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { SnoozeActionDto } from './dto/snooze-action.dto';
import { CloudActionStatus } from '@flareo/shared';
import { IsEnum, IsOptional } from 'class-validator';

class StatusQuery {
  @IsOptional()
  @IsEnum(CloudActionStatus)
  status?: CloudActionStatus;
}

@Controller('cloud-actions')
export class CloudActionsController {
  constructor(private readonly service: CloudActionsService) {}

  @Get()
  async findAll(@CurrentUser() user: JwtUser, @Query() query: StatusQuery) {
    return this.service.findAll(user.organizationId, query.status);
  }

  @Get('stats')
  async getStats(@CurrentUser() user: JwtUser) {
    return this.service.getStats(user.organizationId);
  }

  @Post(':id/approve')
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.approve(id, user.organizationId, user.sub);
    return { message: 'Action approved and queued for execution' };
  }

  @Post(':id/ignore')
  async ignore(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.ignore(id, user.organizationId);
    return { message: 'Action ignored' };
  }

  @Post(':id/snooze')
  async snooze(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SnoozeActionDto,
    @CurrentUser() user: JwtUser,
  ) {
    await this.service.snooze(id, user.organizationId, dto.days);
    return { message: `Action snoozed for ${dto.days} day(s)` };
  }
}
