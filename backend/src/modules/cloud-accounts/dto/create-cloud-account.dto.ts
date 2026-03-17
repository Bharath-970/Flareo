import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { CloudProvider } from '@flareo/shared';

export class CreateCloudAccountDto {
  @IsEnum(CloudProvider)
  provider!: CloudProvider;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsObject()
  credentials!: Record<string, string>;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
