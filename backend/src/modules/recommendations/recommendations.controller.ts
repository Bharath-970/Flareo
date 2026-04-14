import { UseGuards, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { RecommendationsService } from './recommendations.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { IsEnum, IsOptional } from 'class-validator';
import { RecommendationStatus, Role, PlanTier } from '@flareo/shared';
import { RequireTier } from '../../common/decorators/require-tier.decorator';
import { TierGuard } from '../../common/guards/tier.guard';

class UpdateStatusDto {
  @IsEnum(RecommendationStatus)
  status!: RecommendationStatus;
}

class FilterQuery {
  @IsOptional()
  @IsEnum(RecommendationStatus)
  status?: RecommendationStatus;
}

@Controller('recommendations')
@UseGuards(TierGuard)
@RequireTier(PlanTier.PROFESSIONAL)
export class RecommendationsController {
  constructor(private readonly service: RecommendationsService) { }

  @Get()
  async findAll(@CurrentUser() user: JwtUser, @Query() query: FilterQuery) {
    return this.service.findAll(user.organizationId, query.status);
  }

  @Get('savings-opportunity')
  async getSavingsOpportunity(@CurrentUser() user: JwtUser) {
    const total = await this.service.getTotalSavingsOpportunity(user.organizationId);
    return { totalMonthlySavingsOpportunity: total };
  }

  @Patch(':id/status')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @Roles(Role.ADMIN, Role.FINANCE)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.service.updateStatus(id, user.organizationId, dto.status, user.sub);
  }
}
