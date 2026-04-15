import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { SanitizationPipe } from '../../common/pipes/sanitization.pipe';
import { Role } from '@flareo/shared';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';

const IS_PROD = process.env['NODE_ENV'] === 'production';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    domain: IS_PROD ? '.flareo.in' : undefined,
    maxAge: 3600 * 1000,           // 1 hour
    path: '/',
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    domain: IS_PROD ? '.flareo.in' : undefined,
    maxAge: 7 * 24 * 3600 * 1000, // 7 days
    path: '/api/v1/auth/refresh',  // scoped to refresh endpoint only
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('accessToken', { path: '/', domain: IS_PROD ? '.flareo.in' : undefined });
  res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh', domain: IS_PROD ? '.flareo.in' : undefined });
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { ttl: 3600000, limit: 3 } }) // 3 per hour per IP
  async register(
    @Body(SanitizationPipe) dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = (req.ip ?? req.socket.remoteAddress) as string;
    const result = await this.authService.register(dto, ipAddress);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    const { accessToken: _a, refreshToken: _r, ...safeData } = result;
    return safeData;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 5 } }) // 5 per minute per IP
  async login(
    @Body(SanitizationPipe) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = (req.ip ?? req.socket.remoteAddress) as string;
    const result = await this.authService.login(dto, ipAddress);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    const { accessToken: _a, refreshToken: _r, ...safeData } = result;
    return safeData;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies['refreshToken'] as string | undefined;
    if (!refreshToken) throw new UnauthorizedException('No refresh token');
    const ipAddress = (req.ip ?? req.socket.remoteAddress) as string;
    const result = await this.authService.refresh(refreshToken, ipAddress);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return { success: true };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @CurrentUser() user: JwtUser,
  ) {
    await this.authService.verifyEmail(user.sub, dto.otp);
    return { message: 'Email verified successfully' };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 3600000, limit: 3 } })
  async resendVerification(@CurrentUser() user: JwtUser) {
    const profile = await this.prisma.user.findUnique({
      where: { id: user.sub },
      select: { email: true, firstName: true },
    });
    if (!profile) throw new Error('User not found');
    await this.authService.resendVerification(user.sub, profile.email, profile.firstName);
    return { message: 'Verification email sent' };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(
    @CurrentUser() user: JwtUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logout(user.sub);
    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  // ── Org Invite ────────────────────────────────────────────────────────

  // ── Google OAuth ──────────────────────────────────────────────────────

  @Public()
  @Get('google')
  async googleAuth(@Res() res: Response) {
    const frontendUrl = this.configService.get<string>('app.frontendUrl')!;
    try {
      const { url } = await this.authService.getGoogleAuthUrl();
      return res.redirect(url);
    } catch {
      return res.redirect(`${frontendUrl}/login?error=google_unavailable`);
    }
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const query = req.query as Record<string, string>;
    const code = query['code'];
    const state = query['state'];
    const frontendUrl = this.configService.get<string>('app.frontendUrl')!;

    if (!code || !state) return res.redirect(`${frontendUrl}/login?error=google_failed`);

    // Verify CSRF state — must match what we stored in Redis
    const stateKey = `oauth:state:${state}`;
    const valid = await this.redis.exists(stateKey);
    if (!valid) return res.redirect(`${frontendUrl}/login?error=invalid_state`);
    await this.redis.del(stateKey);

    try {
      const ipAddress = (req.ip ?? req.socket.remoteAddress) as string;
      const result = await this.authService.handleGoogleCallback(code, ipAddress);
      setAuthCookies(res, result.accessToken, result.refreshToken);
      res.redirect(`${frontendUrl}/dashboard`);
    } catch {
      // Never reflect internal error messages — use a generic code
      res.redirect(`${frontendUrl}/login?error=google_failed`);
    }
  }

  @Public()
  @Get('invite/:token')
  async getInviteInfo(@Param('token') token: string) {
    const raw = await this.redis.get(`org:invite:${token}`);
    if (!raw) throw new BadRequestException('Invite link is invalid or has expired');
    const { organizationId, email, role } = JSON.parse(raw) as { organizationId: string; email: string; role: string };
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });
    return { email, role, organizationName: org?.name ?? 'Flareo' };
  }

  @Post('accept-invite/:token')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async acceptInvite(@Param('token') token: string, @CurrentUser() user: JwtUser) {
    const raw = await this.redis.get(`org:invite:${token}`);
    if (!raw) throw new BadRequestException('Invite link is invalid or has expired');
    const { organizationId, email, role } = JSON.parse(raw) as { organizationId: string; email: string; role: string };

    // Verify the current user's email matches the invite target
    const profile = await this.prisma.user.findUnique({ where: { id: user.sub }, select: { email: true } });
    if (!profile || profile.email.toLowerCase() !== email.toLowerCase()) {
      throw new BadRequestException('This invite was sent to a different email address');
    }

    await this.runSerializableTransaction(async (tx) => {
      // Check if already member
      const existing = await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId, userId: user.sub } },
      });
      if (existing) return;

      const subscription = await tx.subscription.findUnique({
        where: { organizationId },
        select: { seats: true },
      });
      if (subscription && subscription.seats !== -1) {
        const currentMembersCount = await tx.organizationMember.count({ where: { organizationId } });
        if (currentMembersCount >= subscription.seats) {
          throw new BadRequestException('Seat limit reached for this workspace.');
        }
      }

      await tx.organizationMember.create({
        data: { organizationId, userId: user.sub, role: role as Role },
      });
    });

    await this.redis.del(`org:invite:${token}`);
    return { success: true, organizationId };
  }

  private async runSerializableTransaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          (tx) => operation(tx),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        const code = (error as { code?: string }).code;
        const isSerializationConflict = code === 'P2034';

        if (!isSerializationConflict || attempt === maxRetries) {
          throw error;
        }
      }
    }

    throw new BadRequestException('Could not accept invite due to concurrent updates. Please retry.');
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  async me(@CurrentUser() user: JwtUser) {
    const profile = await this.prisma.user.findUnique({
      where: { id: user.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        isEmailVerified: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: {
          select: {
            role: true,
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                logoUrl: true,
                currency: true,
                timezone: true,
                subscription: {
                  select: {
                    tier: true,
                    status: true,
                    currentPeriodEnd: true,
                    cloudAccountLimit: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return profile;
  }
}
