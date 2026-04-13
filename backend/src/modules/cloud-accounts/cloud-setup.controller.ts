import {
  Controller,
  Get,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';

@Controller('cloud-setup')
export class CloudSetupController {
  // ─── AWS IAM Role Setup ─────────────────────────────────────────────────────

  /**
   * Returns temporary credentials/identifiers for AWS IAM role creation.
   * Moved to an isolated controller to prevent route shadowing by cloud-accounts/:id.
   */
  @Get('aws-info')
  @Roles(Role.ADMIN, Role.FINANCE)
  awsSetup() {
    return {
      externalId: randomUUID(),
      // Use the unified environment variable name
      flareoAccountId: process.env['AWS_MASTER_ACCOUNT_ID'] ?? '123456789012',
    };
  }
}
