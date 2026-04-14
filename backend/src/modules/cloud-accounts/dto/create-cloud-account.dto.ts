import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength, Matches } from 'class-validator';
import { CloudProvider } from '@flareo/shared';

export class CreateCloudAccountDto {
  @IsEnum(CloudProvider)
  provider!: CloudProvider;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  // Standard credentials (access keys, service account key, etc.)
  // Optional when roleArn is present (AWS IAM Role flow)
  @IsOptional()
  @IsObject()
  credentials?: Record<string, string>;

  // AWS IAM Role flow — validated against ARN format
  @IsOptional()
  @IsString()
  @Matches(/^arn:aws:iam::\d{12}:role\/[\w+=,.@-]+$/, {
    message: 'roleArn must be a valid AWS IAM Role ARN (e.g., arn:aws:iam::123456789012:role/FlareoRole)',
  })
  roleArn?: string;

  @IsOptional()
  @IsString()
  externalId?: string;

  @IsOptional()
  @IsString()
  permissionLevel?: 'READ_ONLY' | 'READ_WRITE';

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
