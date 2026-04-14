import {
  UseGuards,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  HttpException,
} from '@nestjs/common';
import { BudgetsService } from './budgets.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role, PlanTier } from '@flareo/shared';
import { RequireTier } from '../../common/decorators/require-tier.decorator';
import { TierGuard } from '../../common/guards/tier.guard';

@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) { }

  // ── Read-only endpoints (accessible to all tiers) ───────────────────────────

  @Get()
  async findAll(@CurrentUser() user: JwtUser) {
    return this.budgetsService.findAll(user.organizationId);
  }

  // ── Alert endpoints (MUST be before :id to avoid param collision) ─────────

  @Get('alerts/stats')
  async getAlertStats(@CurrentUser() user: JwtUser) {
    return this.budgetsService.getAlertStats(user.organizationId);
  }

  @Get('alerts')
  async findAlerts(@CurrentUser() user: JwtUser) {
    return this.budgetsService.findAlerts(user.organizationId);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.budgetsService.findOne(id, user.organizationId);
  }

  // ── Mutation endpoints (PROFESSIONAL+ only) ─────────────────────────────────

  @Post()
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  async create(@Body() dto: CreateBudgetDto, @CurrentUser() user: JwtUser) {
    return this.budgetsService.create(user.organizationId, dto);
  }

  @Post('alerts/read-all')
  @HttpCode(HttpStatus.OK)
  async markAllAlertsRead(@CurrentUser() user: JwtUser) {
    return this.budgetsService.markAllAlertsRead(user.organizationId);
  }

  @Post('alerts/:id/read')
  @HttpCode(HttpStatus.OK)
  async markAlertRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    try {
      return await this.budgetsService.markAlertRead(user.organizationId, id);
    } catch {
      throw new HttpException('Alert not found', HttpStatus.NOT_FOUND);
    }
  }

  @Delete(':id')
  @UseGuards(TierGuard)
  @RequireTier(PlanTier.PROFESSIONAL)
  @Roles(Role.ADMIN, Role.FINANCE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    await this.budgetsService.delete(id, user.organizationId);
  }
}
