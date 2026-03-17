import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { BudgetsService } from './budgets.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';

@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.FINANCE)
  async create(@Body() dto: CreateBudgetDto, @CurrentUser() user: JwtUser) {
    return this.budgetsService.create(user.organizationId, dto);
  }

  @Get()
  async findAll(@CurrentUser() user: JwtUser) {
    return this.budgetsService.findAll(user.organizationId);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.budgetsService.findOne(id, user.organizationId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.FINANCE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    await this.budgetsService.delete(id, user.organizationId);
  }
}
