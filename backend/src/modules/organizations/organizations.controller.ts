import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { IsEnum } from 'class-validator';

class UpdateRoleDto {
  @IsEnum(Role)
  role!: Role;
}

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgService: OrganizationsService) {}

  @Get(':id')
  async getOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.findById(id, user.sub);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  async updateOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.update(id, user.sub, dto);
  }

  @Get(':id/members')
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.getMembers(id, user.sub);
  }

  @Post(':id/members')
  @Roles(Role.ADMIN)
  @Throttle({ default: { ttl: 60000, limit: 10 } }) // 10 invites per minute
  async inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.inviteMember(id, user.sub, dto);
  }

  @Patch(':id/members/:userId/role')
  @Roles(Role.ADMIN)
  async updateMemberRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.updateMemberRole(id, userId, user.sub, dto.role);
  }

  @Delete(':id/members/:userId')
  @Roles(Role.ADMIN)
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: JwtUser,
  ) {
    await this.orgService.removeMember(id, userId, user.sub);
    return { message: 'Member removed successfully' };
  }
}
