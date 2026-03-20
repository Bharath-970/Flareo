import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  @Get('me')
  async getMe(@CurrentUser() user: JwtUser) {
    return this.usersService.findById(user.sub);
  }

  @Patch('me')
  async updateMe(@CurrentUser() user: JwtUser, @Body() dto: UpdateUserDto) {
    return this.usersService.update(user.sub, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  async deleteMe(@CurrentUser() user: JwtUser, @Res({ passthrough: true }) res: Response) {
    await this.usersService.deleteAccount(user.sub);
    // Clear the auth cookie
    res.clearCookie('token', { httpOnly: true, sameSite: 'strict', secure: process.env['NODE_ENV'] === 'production' });
    return { success: true };
  }

  @Post('me/avatar')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE } }))
  async uploadAvatar(
    @CurrentUser() user: JwtUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP or GIF images are allowed');
    }

    const supabaseUrl = this.config.get<string>('SUPABASE_URL') ?? process.env['SUPABASE_URL'];
    const serviceRoleKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? process.env['SUPABASE_SERVICE_ROLE_KEY'];
    if (!supabaseUrl || !serviceRoleKey) {
      throw new BadRequestException('Storage not configured');
    }

    const ext = file.originalname.split('.').pop() ?? 'jpg';
    const objectPath = `${user.sub}/avatar.${ext}`;
    const uploadUrl = `${supabaseUrl}/storage/v1/object/avatars/${objectPath}`;

    await axios.put(uploadUrl, file.buffer, {
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': file.mimetype,
        'x-upsert': 'true',
      },
    });

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/avatars/${objectPath}`;
    const updated = await this.usersService.update(user.sub, { avatarUrl: publicUrl });
    return updated;
  }
}
