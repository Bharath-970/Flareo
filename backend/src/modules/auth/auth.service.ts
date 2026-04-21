import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload, AuthTokens } from './types/jwt-payload.type';
import { hashSha256, generateSecureToken } from '../../common/utils/encryption.util';
import { Role } from '@flareo/shared';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_LOGINS = 10;
const LOCK_DURATION_MINUTES = 15;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) { }

  async register(dto: RegisterDto, ipAddress?: string): Promise<AuthTokens> {
    // Check if email already exists
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    // Create slug from organization name
    const slug = await this.generateUniqueSlug(dto.organizationName);

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // Create user + organization + membership in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          lastLoginIp: ipAddress,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
        },
      });

      await tx.organizationMember.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          role: Role.ADMIN,
        },
      });

      // Create trial subscription
      await tx.subscription.create({
        data: {
          organizationId: organization.id,
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
          cloudAccountLimit: 3,
        },
      });

      return { user, organization };
    });

    this.logger.log(
      `New user registered: id=${result.user.id} | org=${result.organization.slug}`,
    );

    // Fire-and-forget: send OTP verification email (non-blocking)
    this.sendOtpEmail(result.user.id, dto.email, dto.firstName).catch((err: Error) => {
      this.logger.error(`Failed to send OTP email to ${dto.email}: ${err.message}`);
    });

    return this.generateTokens(
      result.user.id,
      result.user.email,
      result.organization.id,
      Role.ADMIN,
      ipAddress,
    );
  }

  async login(dto: LoginDto, ipAddress?: string): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        failedLoginCount: true,
        lockedUntil: true,
        memberships: {
          take: 1,
          orderBy: { joinedAt: 'asc' },
          select: {
            organizationId: true,
            role: true,
          },
        },
      },
    });

    if (!user) {
      // Constant-time comparison to prevent user enumeration
      // Use a real bcrypt hash with the same cost factor for timing consistency
      await bcrypt.compare(dto.password, await bcrypt.hash('dummy', 12));
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check account lock — generic message to avoid timing/enumeration attacks
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        'Account temporarily locked due to too many failed attempts. Please try again later.',
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isPasswordValid) {
      await this.handleFailedLogin(user.id, user.failedLoginCount);
      this.logger.warn(`Failed login attempt for user id=${user.id} from ${ipAddress}`);
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.memberships[0]) {
      throw new UnauthorizedException('No organization found for this user');
    }

    // Reset failed login count on success
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: ipAddress,
      },
    });

    const { organizationId, role } = user.memberships[0];

    return this.generateTokens(user.id, user.email, organizationId, role as Role, ipAddress);
  }

  async refresh(refreshToken: string, ipAddress?: string): Promise<AuthTokens> {
    const tokenHash = hashSha256(refreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            memberships: {
              take: 1,
              orderBy: { joinedAt: 'asc' },
              select: { organizationId: true, role: true },
            },
          },
        },
      },
    });

    if (!storedToken || storedToken.isRevoked || storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate: revoke the old token atomically (only if still unrevoked)
    const result = await this.prisma.refreshToken.updateMany({
      where: { id: storedToken.id, isRevoked: false },
      data: { isRevoked: true },
    });
    if (result.count === 0) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    const { user } = storedToken;
    if (!user.memberships[0]) {
      throw new UnauthorizedException('No organization found');
    }

    return this.generateTokens(
      user.id,
      user.email,
      user.memberships[0].organizationId,
      user.memberships[0].role as Role,
      ipAddress,
    );
  }

  async logout(userId: string): Promise<void> {
    // Revoke ALL refresh tokens for this user
    await this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
    this.logger.log(`User logged out: ${userId}`);
  }

  // ── Email Verification ───────────────────────────────────────────────

  async verifyEmail(userId: string, otp: string): Promise<void> {
    const key = `email:verify:${userId}`;
    const stored = await this.redis.get(key);
    if (!stored) {
      throw new BadRequestException('Verification code has expired. Please request a new one.');
    }
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    if (stored !== otpHash) {
      throw new BadRequestException('Invalid verification code.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { isEmailVerified: true },
    });
    await this.redis.del(key);
    this.logger.log(`Email verified for user ${userId}`);
  }

  async resendVerification(userId: string, email: string, firstName: string): Promise<void> {
    // Rate-limit: 3 resends per hour
    const rateKey = `email:verify:resend:${userId}`;
    const count = await this.redis.incr(rateKey);
    if (count === 1) await this.redis.expire(rateKey, 3600);
    if (count > 3) {
      throw new HttpException('Too many resend requests. Please wait before trying again.', HttpStatus.TOO_MANY_REQUESTS);
    }
    await this.sendOtpEmail(userId, email, firstName);
  }

  private async sendOtpEmail(userId: string, email: string, firstName: string): Promise<void> {
    const otp = String(crypto.randomInt(100000, 1000000)); // 6-digit crypto-random
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    // Store in Redis (15 min TTL)
    await this.redis.set(`email:verify:${userId}`, otpHash, 900);
    this.logger.debug(`[DEV] Verification OTP for ${email}: ${otp}`);
    await this.notifications.sendVerificationEmail(email, firstName, otp);
  }

  private async generateTokens(
    userId: string,
    email: string,
    organizationId: string,
    role: Role,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, email, organizationId, role };

    const jwtExpiry = this.configService.get<number>('jwt.expiry', 3600);
    const refreshExpiry = this.configService.get<number>('jwt.refreshExpiry', 604800);

    const accessToken = this.jwtService.sign(payload, { expiresIn: jwtExpiry });

    // Generate raw refresh token and store only its hash
    const rawRefreshToken = generateSecureToken(32);
    const tokenHash = hashSha256(rawRefreshToken);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + refreshExpiry * 1000),
        ipAddress,
        userAgent,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: jwtExpiry,
    };
  }

  private async handleFailedLogin(userId: string, _currentCount: number): Promise<void> {
    // Use atomic increment to prevent race condition on concurrent login attempts
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });

    const shouldLock = user.failedLoginCount >= MAX_FAILED_LOGINS;

    if (shouldLock) {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          lockedUntil: new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000),
        },
      });
    }
  }

  private static readonly RESERVED_SLUGS = new Set([
    'api', 'auth', 'admin', 'login', 'register', 'signup', 'logout',
    'dashboard', 'settings', 'billing', 'webhook', 'health', 'static',
    'www', 'mail', 'flareo', 'support', 'help', 'about', 'pricing',
  ]);

  /** Google OAuth redirect URL — returns URL + a CSRF state token stored in Redis */
  async getGoogleAuthUrl(): Promise<{ url: string; state: string }> {
    const clientId = this.configService.get<string>('GCP_OAUTH_CLIENT_ID');
    const apiBaseUrl = this.configService.get<string>('app.apiBaseUrl');

    if (!clientId || !apiBaseUrl) {
      this.logger.error('Google OAuth is not configured: missing GCP_OAUTH_CLIENT_ID or API_BASE_URL');
      throw new ServiceUnavailableException('Google login is not configured');
    }

    const redirectUri = `${apiBaseUrl}/api/v1/auth/google/callback`;
    const client = new OAuth2Client(clientId, undefined, redirectUri);

    try {
      // Generate a cryptographically random state value and store it in Redis for 10 minutes
      const state = crypto.randomBytes(32).toString('hex');
      await this.redis.set(`oauth:state:${state}`, 'PENDING', 600);

      const url = client.generateAuthUrl({
        access_type: 'offline',
        scope: ['openid', 'email', 'profile'],
        prompt: 'select_account',
        state,
      });
      return { url, state };
    } catch (error) {
      this.logger.error(`Failed to initialize Google OAuth: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Google login is temporarily unavailable');
    }
  }

  /** Exchange Google auth code → find or create user → return tokens */
  async handleGoogleCallback(code: string, ipAddress?: string): Promise<AuthTokens> {
    const clientId = this.configService.get<string>('GCP_OAUTH_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GCP_OAUTH_CLIENT_SECRET');
    const apiBaseUrl = this.configService.get<string>('app.apiBaseUrl');

    if (!clientId || !clientSecret || !apiBaseUrl) {
      this.logger.error('Google OAuth callback is not configured: missing GCP_OAUTH_CLIENT_ID, GCP_OAUTH_CLIENT_SECRET, or API_BASE_URL');
      throw new ServiceUnavailableException('Google login is not configured');
    }

    const redirectUri = `${apiBaseUrl}/api/v1/auth/google/callback`;

    const client = new OAuth2Client(clientId, clientSecret, redirectUri);
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token!, audience: clientId! });
    const payload = ticket.getPayload();
    if (!payload?.email) throw new UnauthorizedException('Google did not return an email address');

    const { email, given_name, family_name } = payload;

    // Find existing user by email
    let user = await this.prisma.user.findUnique({
      where: { email },
      include: { memberships: { take: 1, orderBy: { joinedAt: 'asc' }, select: { organizationId: true, role: true } } },
    });

    if (!user) {
      // Auto-register via Google
      const slug = await this.generateUniqueSlug(given_name ? `${given_name}'s Org` : 'My Org');
      const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

      const result = await this.prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            email,
            passwordHash: randomHash,
            firstName: given_name ?? email.split('@')[0]!,
            lastName: family_name ?? '',
            isEmailVerified: true, // Google emails are verified
            lastLoginIp: ipAddress,
          },
        });
        const org = await tx.organization.create({ data: { name: given_name ? `${given_name}'s Workspace` : 'My Workspace', slug } });
        await tx.organizationMember.create({ data: { userId: newUser.id, organizationId: org.id, role: Role.ADMIN } });
        await tx.subscription.create({ data: { organizationId: org.id, trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), cloudAccountLimit: 3 } });
        return { user: newUser, org };
      });

      this.logger.log(`New user via Google OAuth: id=${result.user.id}`);
      return this.generateTokens(result.user.id, email, result.org.id, Role.ADMIN, ipAddress);
    }

    if (!user.memberships[0]) throw new UnauthorizedException('No organization found for this user');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), lastLoginIp: ipAddress, isEmailVerified: true } });
    return this.generateTokens(user.id, email, user.memberships[0].organizationId, user.memberships[0].role as Role, ipAddress);
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50) || 'org';

    // Append suffix if base hits a reserved word
    const safeBase = AuthService.RESERVED_SLUGS.has(base) ? `${base}-org` : base;

    let slug = safeBase;
    let attempt = 0;

    while (attempt < 100) {
      const existing = await this.prisma.organization.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!existing) break;
      attempt++;
      slug = `${safeBase}-${attempt}`;
    }
    if (attempt >= 100) throw new Error(`Could not generate unique slug for "${name}" after 100 attempts`);

    return slug;
  }
}
