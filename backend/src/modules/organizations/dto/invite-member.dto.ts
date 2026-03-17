import { IsEmail, IsEnum, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@flareo/shared';

export class InviteMemberDto {
  @IsEmail()
  @MaxLength(255)
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email!: string;

  @IsEnum(Role)
  role!: Role;
}
