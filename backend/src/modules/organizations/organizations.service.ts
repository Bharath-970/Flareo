import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { Role } from '@flareo/shared';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(organizationId: string, requestingUserId: string) {
    await this.assertMembership(organizationId, requestingUserId);

    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
              },
            },
          },
        },
        subscription: true,
        _count: { select: { cloudAccounts: true } },
      },
    });
  }

  async update(
    organizationId: string,
    userId: string,
    data: Partial<CreateOrganizationDto>,
  ) {
    await this.assertRole(organizationId, userId, [Role.ADMIN]);

    return this.prisma.organization.update({
      where: { id: organizationId },
      data,
    });
  }

  async getMembers(organizationId: string, requestingUserId: string) {
    await this.assertMembership(organizationId, requestingUserId);

    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            lastLoginAt: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async inviteMember(
    organizationId: string,
    inviterUserId: string,
    dto: InviteMemberDto,
  ) {
    await this.assertRole(organizationId, inviterUserId, [Role.ADMIN]);

    // Find user by email
    const targetUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (!targetUser) {
      throw new NotFoundException('No user found with this email address');
    }

    // Check if already a member
    const existing = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: targetUser.id,
        },
      },
    });

    if (existing) {
      throw new ConflictException('User is already a member of this organization');
    }

    return this.prisma.organizationMember.create({
      data: {
        organizationId,
        userId: targetUser.id,
        role: dto.role,
        invitedByUserId: inviterUserId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async updateMemberRole(
    organizationId: string,
    targetUserId: string,
    adminUserId: string,
    role: Role,
  ) {
    await this.assertRole(organizationId, adminUserId, [Role.ADMIN]);

    // Prevent demoting self
    if (targetUserId === adminUserId) {
      throw new ForbiddenException('Cannot change your own role');
    }

    return this.prisma.organizationMember.update({
      where: {
        organizationId_userId: { organizationId, userId: targetUserId },
      },
      data: { role },
    });
  }

  async removeMember(
    organizationId: string,
    targetUserId: string,
    adminUserId: string,
  ) {
    await this.assertRole(organizationId, adminUserId, [Role.ADMIN]);

    if (targetUserId === adminUserId) {
      throw new ForbiddenException('Cannot remove yourself from the organization');
    }

    await this.prisma.organizationMember.delete({
      where: {
        organizationId_userId: { organizationId, userId: targetUserId },
      },
    });
  }

  private async assertMembership(organizationId: string, userId: string): Promise<void> {
    const member = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member) throw new ForbiddenException('Access denied');
  }

  private async assertRole(
    organizationId: string,
    userId: string,
    allowedRoles: Role[],
  ): Promise<void> {
    const member = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member || !allowedRoles.includes(member.role as Role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
  }
}
