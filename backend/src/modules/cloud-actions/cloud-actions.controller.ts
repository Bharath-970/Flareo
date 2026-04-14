import { UseGuards, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CloudActionsService } from './cloud-actions.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequireTier } from '../../common/decorators/require-tier.decorator';
import { TierGuard } from '../../common/guards/tier.guard';
import { SnoozeActionDto } from './dto/snooze-action.dto';
import { CloudActionStatus, Role, PlanTier } from '@flareo/shared';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

class ScheduleActionDto {
  @IsDateString()
  scheduledAt!: string;
}

class StatusQuery {
  @IsOptional()
  @IsEnum(CloudActionStatus)
  status?: CloudActionStatus;
}

class ProtectResourceDto {
  @IsString()
  resourceId!: string;

  @IsString()
  cloudProvider!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  label?: string;
}

@Controller('cloud-actions')
export class CloudActionsController {
  constructor(private readonly service: CloudActionsService) { }

  // ── Read-only endpoints (accessible to all tiers) ───────────────────────────

  @Get()
  async findAll(@CurrentUser() user: JwtUser, @Query() query: StatusQuery) {
    return this.service.findAll(user.organizationId, query.status);
  }

  @Get('stats')
  async getStats(@CurrentUser() user: JwtUser) {
    return this.service.getStats(user.organizationId);
  }

  @Get('protected-resources')
  async listProtected(@CurrentUser() user: JwtUser) {
    return this.service.listProtectedResources(user.organizationId);
  }

  // ── Mutation endpoints (PROFESSIONAL+ only) ─────────────────────────────────

  @Post(':id/approve')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.approve(id, user.organizationId, user.sub);
    return { message: 'Action approved and queued for execution' };
  }

  @Post('execute-recommendation/:id')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  async executeRecommendation(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.executeFromRecommendation(id, user.organizationId, user.sub);
    return { message: 'Action initialized and queued for execution' };
  }

  @Post(':id/ignore')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE, Role.ENGINEER)
  async ignore(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.ignore(id, user.organizationId);
    return { message: 'Action ignored' };
  }

  @Post(':id/snooze')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE, Role.ENGINEER)
  async snooze(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SnoozeActionDto,
    @CurrentUser() user: JwtUser,
  ) {
    await this.service.snooze(id, user.organizationId, dto.days);
    return { message: `Action snoozed for ${dto.days} day(s)` };
  }

  @Post(':id/rollback')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  async rollback(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.rollback(id, user.organizationId, user.sub);
    return { message: 'Rollback queued. Resource will be restored shortly.' };
  }

  @Patch(':id/schedule')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  async schedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ScheduleActionDto,
    @CurrentUser() user: JwtUser,
  ) {
    await this.service.scheduleAction(id, user.organizationId, new Date(dto.scheduledAt), user.sub);
    return { message: `Action scheduled for ${dto.scheduledAt}` };
  }

  // ── Protected Resources ────────────────────────────────────────────────────

  @Post('protected-resources')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  async protect(@Body() dto: ProtectResourceDto, @CurrentUser() user: JwtUser) {
    const resource = await this.service.addProtectedResource(
      user.organizationId,
      dto.resourceId,
      dto.cloudProvider,
      dto.label,
      user.sub,
    );
    return { message: 'Resource protected. Flareo will never touch this resource.', resource };
  }

  @Delete('protected-resources/:id')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  async unprotect(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    await this.service.removeProtectedResource(user.organizationId, id, user.role);
    return { message: 'Protection removed' };
  }
}
