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

const IS_PROD = process.env['NODE_ENV'] === 'production';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: IS_PROD ? 'strict' : 'lax',
    domain: IS_PROD ? '.flareo.in' : undefined,
    maxAge: 3600 * 1000,           // 1 hour
    path: '/',
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: IS_PROD ? 'strict' : 'lax',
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
    if (!refreshToken) {
      res.status(HttpStatus.UNAUTHORIZED).json({ message: 'No refresh token' });
      return;
    }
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
  googleAuth(@Res() res: Response) {
    const url = this.authService.getGoogleAuthUrl();
    res.redirect(url);
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const code = (req.query as Record<string, string>)['code'];
    const frontendUrl = process.env['FRONTEND_URL'] ?? 'http://localhost:3001';
    if (!code) return res.redirect(`${frontendUrl}/login?error=google_failed`);
    try {
      const ipAddress = (req.ip ?? req.socket.remoteAddress) as string;
      const result = await this.authService.handleGoogleCallback(code, ipAddress);
      setAuthCookies(res, result.accessToken, result.refreshToken);
      res.redirect(`${frontendUrl}/dashboard`);
    } catch (err) {
      const msg = encodeURIComponent((err as Error).message ?? 'google_failed');
      res.redirect(`${frontendUrl}/login?error=${msg}`);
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
    const { organizationId, role } = JSON.parse(raw) as { organizationId: string; role: string };

    // Check if already member
    const existing = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.sub } },
    });
    if (!existing) {
      await this.prisma.organizationMember.create({
        data: { organizationId, userId: user.sub, role: role as Role },
      });
    }
    await this.redis.del(`org:invite:${token}`);
    return { success: true, organizationId };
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
