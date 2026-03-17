import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { SanitizationPipe } from '../../common/pipes/sanitization.pipe';

const IS_PROD = process.env['NODE_ENV'] === 'production';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: IS_PROD ? 'strict' : 'lax',
    maxAge: 3600 * 1000,           // 1 hour
    path: '/',
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: IS_PROD ? 'strict' : 'lax',
    maxAge: 7 * 24 * 3600 * 1000, // 7 days
    path: '/api/v1/auth/refresh',  // scoped to refresh endpoint only
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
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
    @Body() body: { otp: string },
    @CurrentUser() user: JwtUser,
  ) {
    await this.authService.verifyEmail(user.sub, body.otp);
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
